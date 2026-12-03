import { cp, lstat, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publicDefinitions, publicConverterDefinitions } from '../catalog/public/index.mjs';
import { FIELD_DIRECTORY } from '../catalog/field-directory.mjs';
import { createFieldToolIndex } from '../catalog/field-tool-index.mjs';
import { fieldRoute } from '../catalog/field-route.mjs';
import { generateCalculatorPages } from './generate-pages-lib.mjs';
import { generateMeasurePages } from './generate-measure-pages.mjs';
import { generateStudioPage } from './generate-studio-page.mjs';
import { getPublicUrl } from './public-url.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputRoot = resolve(projectRoot, 'dist');
const marker = '.auracalc-generated-output';

async function hasOwnedOutput() {
  const info = await lstat(outputRoot).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!info) return false;
  if (info.isDirectory()) {
    for (const name of [marker, '.nexora-generated-output']) {
      try {
        await readFile(resolve(outputRoot, name), 'utf8');
        return true;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  }
  throw new Error('Refusing to replace dist because it does not contain an AuraCalc build marker. Move or rename it yourself if it is your generated build output.');
}

async function writeSearchMetadata(root, baseUrl) {
  const fieldToolMap = createFieldToolIndex(publicDefinitions);
  const indexableFieldRoutes = FIELD_DIRECTORY.filter(field => fieldToolMap.get(field).length > 0).map(fieldRoute);
  const routes = ['/', '/about/', '/converters/', '/currency/', '/builder/', '/fields/', '/measure/', '/measure/photo/', '/measure/ar/', '/measure/speed/', ...publicDefinitions.map(definition => `/calculators/${definition.id}/`), ...publicConverterDefinitions.map(definition => `/converters/${definition.id}/`), ...indexableFieldRoutes];
  const entries = routes.map(route => `  <url><loc>${new URL(route, baseUrl).href}</loc></url>`).join('\n');
  await writeFile(resolve(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`, 'utf8');
  for (let start = 0; start < routes.length; start += 32) {
    await Promise.all(routes.slice(start, start + 32).map(async route => {
      const pageFile = resolve(root, route.slice(1), 'index.html');
      const html = await readFile(pageFile, 'utf8');
      const canonicalUrl = new URL(route, baseUrl).href;
      const canonical = `<link rel="canonical" href="${canonicalUrl}">`;
      const openGraphUrl = `<meta property="og:url" content="${canonicalUrl}">`;
      let updated = /<link rel="canonical" href="[^"]*">/.test(html)
        ? html.replace(/<link rel="canonical" href="[^"]*">/, canonical)
        : html.replace('</head>', `  ${canonical}\n</head>`);
      updated = /<meta property="og:url" content="[^"]*">/.test(updated)
        ? updated.replace(/<meta property="og:url" content="[^"]*">/, openGraphUrl)
        : updated.replace('</head>', `  ${openGraphUrl}\n</head>`);
      if (updated !== html) await writeFile(pageFile, updated, 'utf8');
    }));
  }
  await writeFile(resolve(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${new URL('/sitemap.xml', baseUrl).href}\n`, 'utf8');
}

const publicUrl = getPublicUrl();
const baseUrl = publicUrl ? new URL(publicUrl) : null;
if (baseUrl && (baseUrl.protocol !== 'https:' || baseUrl.pathname !== '/' || baseUrl.search || baseUrl.hash
  || baseUrl.username || baseUrl.password)) {
  throw new Error('AURACALC_PUBLIC_URL must be the HTTPS origin for the deployed site, such as https://example.org/.');
}

await hasOwnedOutput();
const workspace = await mkdtemp(resolve(projectRoot, '.auracalc-build-'));
const stagedRoot = resolve(workspace, 'next');
const previousRoot = resolve(workspace, 'previous');
let preserveWorkspace = false;
try {
  console.log('Staging static deployment files…');
  await cp(resolve(projectRoot, 'web'), stagedRoot, { recursive: true });
  await mkdir(resolve(stagedRoot, 'src'), { recursive: true });
  await cp(resolve(projectRoot, 'src', 'calculation-core'), resolve(stagedRoot, 'src', 'calculation-core'), { recursive: true });
  await cp(resolve(projectRoot, 'catalog'), resolve(stagedRoot, 'catalog'), { recursive: true });
  await cp(resolve(projectRoot, 'LICENSE'), resolve(stagedRoot, 'LICENSE'));
  await cp(resolve(projectRoot, 'THIRD_PARTY_NOTICES.md'), resolve(stagedRoot, 'THIRD_PARTY_NOTICES.md'));

  console.log('Generating catalog routes in staging…');
  await generateCalculatorPages(projectRoot, stagedRoot);
  await generateMeasurePages(projectRoot, stagedRoot);
  await generateStudioPage(projectRoot, stagedRoot);
  if (baseUrl) await writeSearchMetadata(stagedRoot, baseUrl);
  await writeFile(resolve(stagedRoot, marker), 'Generated by npm run build. Safe to replace during the next AuraCalc build.\n', 'utf8');

  const hadOutput = await hasOwnedOutput();
  if (hadOutput) await rename(outputRoot, previousRoot);
  try {
    await rename(stagedRoot, outputRoot);
  } catch (error) {
    if (hadOutput) {
      try {
        await rename(previousRoot, outputRoot);
      } catch (restoreError) {
        preserveWorkspace = true;
        throw new AggregateError([error, restoreError], `Could not replace dist. Previous output is preserved at ${previousRoot}.`);
      }
    }
    throw error;
  }
} finally {
  if (!preserveWorkspace) await rm(workspace, { recursive: true, force: true });
}

console.log(`AuraCalc static site built in dist with ${publicDefinitions.length} formula calculator pages, ${publicConverterDefinitions.length} converter pages, and ${FIELD_DIRECTORY.length} field pages.`);
