const CACHE_NAME = 'kyoto-nara-2026-v3';
const RUNTIME_CACHE = 'kyoto-nara-runtime-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './travel-ui.css',
  './kyoto-higashiyama.webp',
  './kyoto-kamogawa.webp',
  './kyoto-arashiyama.webp',
  './kyoto-station.webp',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

const OPTIONAL_CDN = [
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE_ASSETS);
    for (const url of OPTIONAL_CDN) {
      try {
        const res = await fetch(url, { mode: 'cors' });
        if (res.ok) await cache.put(url, res);
      } catch (e) {}
    }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(k => k.startsWith('kyoto-nara-') && k !== CACHE_NAME && k !== RUNTIME_CACHE)
        .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Weather API: always try network first, never fake stale data if offline
  if (url.hostname === 'api.open-meteo.com') {
    event.respondWith(fetch(req));
    return;
  }

  // Navigation & same-origin app shell: Stale-While-Revalidate (0ms offline open + background refresh)
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./index.html') : null);
      const fetchPromise = fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);

      if (cached) {
        event.waitUntil(fetchPromise);
        return cached;
      }
      const fresh = await fetchPromise;
      if (fresh) return fresh;
      return req.mode === 'navigate' ? cache.match('./index.html') : Response.error();
    })());
    return;
  }

  // External static assets (Leaflet, Google Fonts, GSI map tiles): Cache-First with runtime caching
  if (
    url.hostname === 'unpkg.com' ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'cyberjapandata.gsi.go.jp'
  ) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === 'opaque')) {
          cache.put(req, res.clone());
        }
        return res;
      } catch (e) {
        return cached || Response.error();
      }
    })());
  }
});
