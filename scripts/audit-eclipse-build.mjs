// Run after building with AURACALC_PUBLIC_URL. Writes the audit to stdout.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { indexablePublicRoutes } from '../catalog/public-routes.mjs';
import { publicDefinitions } from '../catalog/public/index.mjs';
import { createFieldToolIndex } from '../catalog/field-tool-index.mjs';
import { fieldRoute } from '../catalog/field-route.mjs';

const root = process.argv[2] || 'dist';
const publishedFiles = await readdir(root, { recursive: true, withFileTypes: true });
for (const entry of publishedFiles) {
  assert.ok(!['prototype', 'docs', 'sources'].includes(entry.name), 'Local review material in public build: ' + entry.name);
  assert.ok(!/\.(mp4|webm|mov)$/i.test(entry.name), 'Recording in public build: ' + entry.name);
}
for (const notice of ['LICENSE', 'THIRD_PARTY_NOTICES.md']) {
  assert.deepEqual(await readFile(join(root, notice)), await readFile(notice));
}
const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
const listedUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
const urls = new Set(listedUrls);
assert.equal(urls.size, listedUrls.length, 'Duplicate sitemap URL');
const origin = new URL([...urls][0]).origin;
const expectedRoutes=indexablePublicRoutes();
assert.equal(new Set(expectedRoutes).size,expectedRoutes.length,'Two registry entries own the same route');
assert.deepEqual(urls,new Set(expectedRoutes.map(route=>origin+route)),'Sitemap must exactly cover eligible public routes');
const expectedFieldListings=new Map([...createFieldToolIndex(publicDefinitions)].map(([name,tools])=>
  [fieldRoute(name),new Set(tools.map(tool=>'/calculators/'+encodeURIComponent(tool.id)+'/'))]));
const verifiedUrls = new Set();
const internalLinks = new Map();
const localScripts = new Set();
const localStyles = new Set();
function auditPageMarkup(html, route) {
  const links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([, href]) => new URL(href, origin + route));
  internalLinks.set(route, links.filter(link => link.origin === origin).map(link => link.pathname));
  assert.equal((html.match(/<h1\b/g) || []).length, 1, route + ' needs one page title');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, route + ' has duplicate IDs');
  for (const match of html.matchAll(/<script\b[^>]*\bsrc="(\/[^"]+)"/g)) localScripts.add(match[1]);
  for (const match of html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="(\/[^"]+)"/g)) localStyles.add(match[1]);
}
const robots = await readFile(join(root, 'robots.txt'), 'utf8');
assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));
for (const url of urls) {
  const { origin: routeOrigin, pathname } = new URL(url);
  assert.equal(routeOrigin, origin);
  if (/^\/(calculators|converters|fields)\/.+\/$/.test(pathname)) continue;
  const html = await readFile(join(root, pathname.slice(1), 'index.html'), 'utf8');
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'), url);
  assert.ok(html.includes('<meta property="og:url" content="' + url + '">'), url + ' needs a matching social preview URL');
  auditPageMarkup(html, pathname);
  verifiedUrls.add(url);
}
const aboutRoute = origin + '/about/';
assert.ok(urls.has(aboutRoute), 'The public information page belongs in the sitemap');
const about = await readFile(join(root, 'about/index.html'), 'utf8');
assert.ok(about.includes('<link rel="canonical" href="' + aboutRoute + '">'));
assert.equal(about.replace(/^ *<link rel="canonical" href="[^"]+">\r?\n/m, '').replace(/^ *<meta property="og:url" content="[^"]+">\r?\n/m, '').replaceAll('\r\n', '\n'),
  (await readFile('web/about/index.html', 'utf8')).replaceAll('\r\n', '\n'));
const counts = {};
const excluded = [];
for (const family of ['calculators', 'converters', 'fields']) {
  const folders = (await readdir(join(root, family), { withFileTypes: true })).filter(entry => entry.isDirectory());
  counts[family] = folders.length;
  for (let i = 0; i < folders.length; i += 48) {
    await Promise.all(folders.slice(i, i + 48).map(async entry => {
      const route = '/' + family + '/' + entry.name + '/';
      const html = await readFile(join(root, family, entry.name, 'index.html'), 'utf8');
      if (family === 'fields') {
        const actual=new Set([...html.matchAll(/href="(\/calculators\/[^"]+\/)"/g)].map(m=>m[1]));
        assert.deepEqual(actual,expectedFieldListings.get(route),route+' directory membership differs from registry');
      }
      assert.ok(html.includes('/aura-theme.css'), route);
      auditPageMarkup(html, route);
      if (html.includes('content="noindex,follow"')) {
        assert.equal(family, 'fields', route);
        assert.ok(!urls.has(origin + route), route);
        excluded.push(route);
      } else {
        assert.ok(html.includes('<link rel="canonical" href="' + origin + route + '">'), route);
        assert.ok(html.includes('<meta property="og:url" content="' + origin + route + '">'), route + ' needs a matching social preview URL');
        const structuredData = html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
        assert.ok(structuredData, route + ' needs structured page data');
        assert.equal(JSON.parse(structuredData).url, origin + route, route + ' structured data must use its canonical URL');
        assert.ok(urls.has(origin + route), route);
        verifiedUrls.add(origin + route);
      }
    }));
  }
}
assert.deepEqual(verifiedUrls, urls, 'Each sitemap entry must have a corresponding page');
const reachable = new Set(['/']);
for (const route of reachable) {
  for (const link of internalLinks.get(route) || []) {
    if (internalLinks.has(link)) reachable.add(link);
  }
}
const unlinked = expectedRoutes.filter(route => !reachable.has(route));
assert.equal(unlinked.length, 0, 'Sitemap pages unreachable through HTML links: ' + unlinked.slice(0, 12).join(', '));
const assets = (await readdir('web/eclipse')).map(name => 'eclipse/' + name);
assets.push('vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'app.mjs', 'home-app.mjs', 'sw.js', 'aura-theme.css', 'report.css',
  'offline-registration.mjs', 'scientific/pad.mjs', 'scientific/pad.css',
  'measure/measure.mjs', 'measure/lab.css', 'measure/speed-core.mjs',
  'google107c576fa62d0500.html', 'BingSiteAuth.xml', 'vendor/LENIS-LICENSE.txt', 'icon.svg', '404.html', '_headers');
for (const path of assets) {
  assert.deepEqual(await readFile(join(root, path)), await readFile(join('web', path)), path);
}
const deployedHome = await readFile(join(root, 'index.html'), 'utf8');
for (const path of [...localScripts, ...localStyles]) await readFile(join(root, path));
for (const name of ['survey-print.webp', 'survey-mobile.webp', 'instrument-engraving.webp', 'instrument-engraving-mobile.webp']) {
  const bytes = await readFile(join(root, 'eclipse', name));
  assert.ok(bytes.length < 120 * 1024, name + ' exceeds the homepage artwork budget');
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
}
assert.equal(deployedHome.replace(/^ *<link rel="canonical" href="[^"]+">\r?\n/m, '').replace(/^ *<meta property="og:url" content="[^"]+">\r?\n/m, '').replaceAll('\r\n', '\n'),
  (await readFile('web/index.html', 'utf8')).replaceAll('\r\n', '\n'));
const worker = await readFile(join(root,'sw.js'),'utf8');
const shell = /const APP_SHELL = \[([\s\S]+?)\];/.exec(worker)?.[1];
assert.ok(shell, 'The service worker must declare its install-time shell');
for (const [, route] of shell.matchAll(/'(\/[^']*)'/g)) {
  await readFile(join(root, route.endsWith('/') ? route + 'index.html' : route));
}
assert.ok(worker.includes('/eclipse/opening.mjs') && worker.includes('/eclipse/survey-mobile.webp') && worker.includes('const justStored'));
console.log(JSON.stringify({ generated: counts, verifiedSitemapEntries: urls.size,
  intentionallyExcludedEmptyFields: excluded.sort(), assetsVerified: assets.length,
  htmlLinkedSitemapEntries: expectedRoutes.length - unlinked.length,
  sharedPageScripts: localScripts.size, sharedPageStyles: localStyles.size, titlesAndIdsVerified: true,
  verificationFilesMatch: true, indexedCanonicalsAndThemeVerified: true }, null, 2));

