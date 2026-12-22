const CACHE_NAME = 'portfolio-tracker-v2';
const CHART_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './manifest.json',
  './favicon.svg', './icon-192.png', './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS.map(path => new Request(path, { cache: 'reload' })));
    // A CDN outage must not block installation of the local app.
    await cache.add(CHART_URL).catch(() => {});
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => /^portfolio-tracker-v\d+$/.test(key) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const isChart = request.url === CHART_URL;
  if (!isChart && !request.url.startsWith(self.registration.scope)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME).catch(() => null);
    // The Chart.js URL pins its version. Reuse it on every launch.
    if (isChart && cache) {
      const chart = await cache.match(request);
      if (chart) return chart;
    }
    try {
      const response = await fetch(request);
      if (isChart && cache && response.ok) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch {
      const fallback = request.mode === 'navigate' ? './index.html' : request;
      return (await cache?.match(fallback, { ignoreSearch: true })) ||
        new Response('Offline', { status: 503 });
    }
  })());
});

// Handle messages from client
self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') {
    self.skipWaiting();
  }
});