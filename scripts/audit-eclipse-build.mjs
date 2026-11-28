// Run after building with AURACALC_PUBLIC_URL. Writes the audit to stdout.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = 'dist';
const sitemap = await readFile(join(root, 'sitemap.xml'), 'utf8');
const urls = new Set([...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]));
const origin = new URL([...urls][0]).origin;
const counts = {};
const excluded = [];
for (const family of ['calculators', 'converters', 'fields']) {
  const folders = (await readdir(join(root, family), { withFileTypes: true })).filter(entry => entry.isDirectory());
  counts[family] = folders.length;
  for (let i = 0; i < folders.length; i += 48) {
    await Promise.all(folders.slice(i, i + 48).map(async entry => {
      const route = '/' + family + '/' + entry.name + '/';
      const html = await readFile(join(root, family, entry.name, 'index.html'), 'utf8');
      assert.ok(html.includes('/aura-theme.css'), route);
      if (html.includes('content="noindex,follow"')) {
        assert.equal(family, 'fields', route);
        assert.ok(!urls.has(origin + route), route);
        excluded.push(route);
      } else {
        assert.ok(html.includes('<link rel="canonical" href="' + origin + route + '">'), route);
        assert.ok(urls.has(origin + route), route);
      }
    }));
  }
}
const assets = (await readdir('web/eclipse')).map(name => 'eclipse/' + name);
assets.push('vendor/gsap.min.js', 'app.mjs', 'home-app.mjs', 'sw.js', 'aura-theme.css', 'report.css',
  'google107c576fa62d0500.html', 'BingSiteAuth.xml');
for (const path of assets.filter(path => path !== 'sw.js')) {
  assert.deepEqual(await readFile(join(root, path)), await readFile(join('web', path)), path);
}
const deployedHome = await readFile(join(root, 'index.html'), 'utf8');
assert.equal(deployedHome.replace(/^ *<link rel="canonical" href="[^"]+">\r?\n/m, '').replaceAll('\r\n', '\n'),
  (await readFile('web/index.html', 'utf8')).replaceAll('\r\n', '\n'));
const worker = await readFile(join(root,'sw.js'),'utf8');
assert.ok(worker.includes('/eclipse/winding-path.mjs') && worker.includes('const justStored'));
console.log(JSON.stringify({ generated: counts, verifiedSitemapEntries: urls.size,
  intentionallyExcludedEmptyFields: excluded.sort(), assetsVerified: assets.length,
  verificationFilesMatch: true, indexedCanonicalsAndThemeVerified: true }, null, 2));

