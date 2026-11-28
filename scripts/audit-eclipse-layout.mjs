import { readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.AURACALC_PLAYWRIGHT || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:4173');
if (!['127.0.0.1', 'localhost'].includes(origin.hostname)) throw new Error('Use a local preview.');
const routes = [];
for (const family of ['calculators', 'converters', 'fields']) {
  const entries = await readdir('dist/' + family, { withFileTypes: true });
  routes.push(...entries.filter(entry => entry.isDirectory()).map(entry => '/' + family + '/' + entry.name + '/'));
}
const browser = await chromium.launch({ executablePath: process.env.AURACALC_CHROME_PATH || undefined });
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const harness = new URL('/__layout_audit__', origin).href;
  await page.route(harness, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.goto(harness);
  // Reuse two live viewports with scripting disabled for the route bodies.
  // This isolates generated layout from calculator startup and network timing.
  // Interactive workspaces are exercised separately by the browser regression suite.
  await page.evaluate(async () => {
    document.body.replaceChildren();
    const template = await (await fetch('/calculators/rectangle-area/')).text();
    const source = new DOMParser().parseFromString(template, 'text/html');
    await Promise.all([390, 1440].map(async width => {
      const frame = document.createElement('iframe');
      frame.width = width;
      frame.height = 850;
      frame.setAttribute('sandbox', 'allow-same-origin');
      const ready = new Promise(resolve => frame.addEventListener('load', resolve, { once: true }));
      const head = [...source.querySelectorAll('link[rel=stylesheet]')].map(link => link.outerHTML).join('');
      frame.srcdoc = '<!doctype html><html lang="en"><head>' + head + '</head><body></body></html>';
      document.body.append(frame);
      await ready;
      const fonts = frame.contentDocument.fonts;
      await Promise.all([fonts.load('700 32px "Barlow Condensed"'), fonts.load('400 16px "DM Sans"')]);
    }));
  });
  const issues = [];
  for (let start = 0; start < routes.length; start += 32) {
    const batch = routes.slice(start, start + 32);
    issues.push(...await page.evaluate(async paths => {
      const frames = [...document.querySelectorAll('iframe')];
      const html = await Promise.all(paths.map(async path => {
        const response = await fetch(path);
        if (!response.ok) throw new Error(path + ' returned ' + response.status);
        return response.text();
      }));
      const findings = [];
      for (const [i, markup] of html.entries()) {
        const parsed = new DOMParser().parseFromString(markup, 'text/html');
        parsed.querySelectorAll('script').forEach(script => script.remove());
        for (const frame of frames) {
          const doc = frame.contentDocument;
          doc.body.replaceWith(doc.importNode(parsed.body, true));
          const title = doc.querySelector('h1');
          const overflow = doc.documentElement.scrollWidth - doc.documentElement.clientWidth;
          if (!title?.getBoundingClientRect().height || overflow > 1) {
            findings.push({ route: paths[i], width: frame.width, overflow, title: title?.textContent });
          }
        }
      }
      return findings;
    }, batch));
  }
  console.log(JSON.stringify({ generatedPages: routes.length, widths: [390, 1440], layouts: routes.length * 2, issues }, null, 2));
  assert.equal(issues.length, 0, 'Generated pages have layout issues.');
} finally {
  await browser.close();
}
