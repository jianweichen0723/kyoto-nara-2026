const CACHE_NAME = 'kyoto-nara-2026-v49';
const RUNTIME_CACHE = 'kyoto-nara-runtime-v1';

const CORE_ASSETS = [
  './',
  './index.html',
  './kit.js',
  './css/kit.css',
  './css/00-tokens.css',
  './css/01-base.css',
  './css/02-shell.css',
  './css/03-components.css',
  './css/view-overview.css',
  './css/view-today.css',
  './css/view-day.css',
  './css/view-weather.css',
  './css/view-booking.css',
  './css/view-decision.css',
  './css/view-transit.css',
  './css/view-guide.css',
  './css/view-prep.css',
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

  // Live APIs (Weather & FX): always try network first, never fake stale data if offline
  if (
    url.hostname === 'api.open-meteo.com' ||
    url.hostname === 'open.er-api.com' ||
    url.hostname === 'cdn.jsdelivr.net'
  ) {
    event.respondWith(fetch(req));
    return;
  }

  // Navigation & same-origin HTML: Network-First so online users always see the latest version, with instant offline fallback
  if (url.origin === self.location.origin) {
    if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('.css') || url.pathname.endsWith('/')) {
      event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        } catch {
          return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html'));
        }
      })());
      return;
    }
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true });
      const fetchPromise = fetch(req).then(res => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (cached) {
        event.waitUntil(fetchPromise);
        return cached;
      }
      return (await fetchPromise) || Response.error();
    })());
    return;
  }

  // External static assets (Leaflet, Google Fonts, GSI map tiles): Cache-First with runtime caching
  if (
    url.hostname === 'unpkg.com' ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com' ||
    url.hostname === 'cyberjapandata.gsi.go.jp' ||
    url.hostname === 'tile.openstreetmap.org'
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
