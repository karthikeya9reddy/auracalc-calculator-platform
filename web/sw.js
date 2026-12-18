const CACHE_NAME = 'auracalc-shell-v55';
const RUNTIME_CACHE = 'auracalc-runtime-v35';
const RUNTIME_LIMIT = 180;
const APP_SHELL = [
  '/', '/offline-registration.mjs', '/app.css', '/aura-theme.css', '/lenis.css', '/scroll.mjs', '/vendor/lenis.mjs', '/eclipse/system.css', '/eclipse/opening.mjs', '/eclipse/tool-specimen.mjs', '/eclipse/formula-thumb.mjs', '/eclipse/annular-section.mjs', '/eclipse/opening.css', '/eclipse/workspace-nav.mjs', '/eclipse/sensitivity.mjs', '/eclipse/survey-print.webp', '/eclipse/survey-mobile.webp', '/eclipse/instrument-engraving.webp', '/eclipse/instrument-engraving-mobile.webp', '/eclipse/dmsans-regular.woff2', '/eclipse/barlow-condensed-bold.woff2',  '/app.mjs', '/home-app.mjs', '/catalog-topics.mjs', '/unified-search.mjs', '/search-spelling.mjs', '/conversion-query.mjs', '/measurement-search.mjs', '/result-report.mjs', '/conversion-handoff.mjs', '/currency-core.mjs', '/currency/', '/currency/currency.mjs', '/scientific/', '/scientific/pad.css', '/scientific/pad.mjs', '/builder-core.mjs', '/builder/', '/result-number.mjs', '/field-directory-page.mjs', '/storage.mjs', '/ads.mjs', '/manifest.webmanifest', '/icon.svg', '/unit-converter/', '/converters/', '/fields/', '/measure/', '/measure/photo/', '/measure/ar/', '/measure/speed/', '/measure/measure.css', '/measure/measure.mjs', '/measure/speed-core.mjs', '/measure/color-span.mjs', '/measure/ar.mjs', '/measure/ar-core.mjs', '/measure/ar-image-target.mjs', '/measurement-core.mjs', '/measurement-handoff.mjs',
  '/catalog/public/index.mjs', '/catalog/public/formula-registry.mjs',
  '/catalog/public/converter-registry.mjs', '/catalog/public/unit-conversion-expansion.mjs', '/catalog/field-directory.mjs', '/catalog/field-tool-index.mjs', '/catalog/field-route.mjs', '/catalog/topic-index.mjs',
  '/catalog/public/science-helpers.mjs', '/catalog/public/everyday-helpers.mjs', '/catalog/public/equation-definition.mjs', '/catalog/public/educational-definition.mjs',
  '/catalog/public/percentage-change.mjs', '/catalog/public/rectangle-area.mjs',
  '/catalog/public/rectangular-prism-volume.mjs', '/catalog/public/average-speed.mjs',
  '/src/calculation-core/index.mjs', '/src/calculation-core/errors.mjs', '/src/calculation-core/dimensions.mjs',
  '/src/calculation-core/units.mjs', '/src/calculation-core/rectangle-projection.mjs', '/src/calculation-core/number-input.mjs', '/src/calculation-core/quantity.mjs',
  '/src/calculation-core/definition.mjs', '/src/calculation-core/registry.mjs', '/src/calculation-core/engine.mjs',
  '/src/calculation-core/workflow.mjs',
  '/experience.css', '/report.css', '/builder/studio.mjs', '/builder/studio.css', '/measure/lab.css', '/measure/demo.svg', '/offline.html',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => (key.startsWith('nexora-shell-') || key.startsWith('auracalc-shell-') || key.startsWith('auracalc-runtime-')) && ![CACHE_NAME,RUNTIME_CACHE].includes(key)).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

function supportsNavigationQuery(url) {
  const keys = [...url.searchParams.keys()];
  if (new Set(keys).size !== keys.length) return false;
  if (url.pathname === '/') {
    return keys.every(key => ['feedback', 'calculator', 'field'].includes(key))
      && ['idea', 'usability', 'calculation', 'accessibility'].includes(url.searchParams.get('feedback'));
  }
  if (!['/measure/', '/measure/photo/', '/measure/ar/', '/measure/speed/'].includes(url.pathname)) return false;
  return keys.every(key => key === 'mode' || key === 'locale')
    && (!url.searchParams.has('mode') || ['photo', 'ar', 'speed'].includes(url.searchParams.get('mode')))
    && (!url.searchParams.has('locale') || ['en-US', 'en-GB', 'de-DE', 'fr-FR', 'hi-IN'].includes(url.searchParams.get('locale')));
}

let cacheWrite = Promise.resolve();

function writeRuntime(entries) {
  cacheWrite = cacheWrite.then(async () => {
    const cache = await caches.open(RUNTIME_CACHE);
    for (const [key, response] of entries) await cache.put(key, response);
    const keys = await cache.keys();
    for (const key of keys.slice(0, Math.max(0, keys.length - RUNTIME_LIMIT))) await cache.delete(key);
  }).catch(() => {}); // A full/private browser cache must not break calculations.
  return cacheWrite;
}

async function cacheVisitedWorkspace(page, assets) {
  const assetPath = /^\/(?:[\w-]+\/)*[\w.-]+\.(?:mjs|css)$/;
  const requested = [page, ...new Set(assets.slice(0, RUNTIME_LIMIT - 1)
    .filter(path => typeof path === 'string' && assetPath.test(path) && !path.startsWith('/api/')))];
  for (let i = 0; i < requested.length; i += 8) {
    const entries = await Promise.all(requested.slice(i, i + 8).map(async path => {
      if (await caches.match(path)) return null;
      try {
        const response = await fetch(path, { redirect: 'error' });
        const type = response.headers.get('Content-Type')?.split(';')[0].trim();
        const expected = path === page ? ['text/html'] : path.endsWith('.css')
          ? ['text/css'] : ['text/javascript', 'application/javascript'];
        return response.ok && expected.includes(type) ? [path, response] : null;
      } catch { return null; }
    }));
    const available = entries.filter(Boolean);
    if (available.length) await writeRuntime(available);
  }
}

self.addEventListener('message', event => {
  if (event.data?.type !== 'cache-visited-workspace' || event.source?.type !== 'window' ||
      !Array.isArray(event.data.assets)) return;
  const url = new URL(event.source.url);
  if (url.origin !== self.location.origin || (url.search && !supportsNavigationQuery(url))) return;
  const page = url.pathname;
  const catalogPage = /^\/(?:calculators|converters|fields|conversion-directory)\/[a-z0-9-]+\/$/;
  if (!catalogPage.test(page) && !(page.endsWith('/') && APP_SHELL.includes(page))) return;
  event.waitUntil(cacheVisitedWorkspace(page, event.data.assets).catch(() => {}));
});
self.addEventListener('fetch', event => {
  const requestUrl = new URL(event.request.url);
  if (requestUrl.pathname.startsWith('/api/')) return;
  if (event.request.method !== 'GET' || requestUrl.origin !== self.location.origin) return;
  if (requestUrl.search && (event.request.mode !== 'navigate' || !supportsNavigationQuery(requestUrl))) return;
  // These routes serve static HTML. Query state remains in the address bar for
  // the page to interpret. The worker fetches and caches only the bare route.
  const cacheKey = requestUrl.search ? requestUrl.origin + requestUrl.pathname : event.request;
  const responseTask = fetch(cacheKey).then(response => {
    if (response.ok) writeRuntime([[cacheKey, response.clone()]]);
    return response;
  }).catch(async () => {
    const cached = await caches.match(cacheKey, { cacheName: RUNTIME_CACHE })
      || await caches.match(cacheKey, { cacheName: CACHE_NAME });
    if (cached) return cached;
    // A just-visited page can reload offline while its imports are still being
    // written. Finish the pending writes before classifying a resource as absent.
    await cacheWrite;
    const justStored = await caches.match(cacheKey, { cacheName: RUNTIME_CACHE });
    if (justStored) return justStored;
    if (event.request.mode === 'navigate') return (await caches.match('/offline.html')) || new Response('Offline. Reconnect to open this tool.', { status: 503 });
    return new Response('Offline and this resource has not been cached.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  });
  event.respondWith(responseTask);
  event.waitUntil(responseTask.then(() => cacheWrite).catch(() => {}));
});
