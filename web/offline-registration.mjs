export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  try {
    await navigator.serviceWorker.register('/sw.js');
  } catch {
    // The current calculation is available even when offline storage is unavailable.
  }
}
