import './scroll.mjs';

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const worker = navigator.serviceWorker;
  const firstVisit = !worker.controller;
  try {
    await worker.register('/sw.js');
    if (!firstVisit) return;
    const { active } = await worker.ready;
    if (document.readyState !== 'complete') {
      await new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
    }
    const assets = new Set();
    for (const entry of performance.getEntriesByType('resource')) {
      const url = new URL(entry.name);
      if (url.protocol === location.protocol && url.origin === location.origin && !url.search &&
          /\.(?:mjs|css)$/.test(url.pathname)) assets.add(url.pathname);
    }
    active?.postMessage({ type: 'cache-visited-workspace', assets: [...assets] });
  } catch {
    // The current calculation is available even when offline storage is unavailable.
  }
}
