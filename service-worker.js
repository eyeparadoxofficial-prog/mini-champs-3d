const CACHE_PREFIX = 'mini-champs-3d-';
const CACHE_NAME = 'mini-champs-3d-v1';
const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];
const THREE_CDN_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const isThreeCDN = request.url === THREE_CDN_URL;
  const isSameOrigin = request.url.startsWith(self.location.origin);

  if (!isSameOrigin && !isThreeCDN) return;

  event.respondWith(
    (async () => {
      const cachedResponse = await caches.match(request);

      if (isThreeCDN) {
        if (cachedResponse) {
          return cachedResponse;
        }
        try {
          const networkResponse = await fetch(request);
          if (
            networkResponse &&
            (networkResponse.ok || networkResponse.type === 'opaque')
          ) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch (err) {
          if (cachedResponse) {
            return cachedResponse;
          }
          return new Response('', {
            status: 503,
            statusText: 'Service Unavailable'
          });
        }
      }

      // Same-origin app shell: network-first for fresh updates with offline cache fallback
      try {
        const networkResponse = await fetch(request);
        if (networkResponse && networkResponse.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch (err) {
        if (cachedResponse) {
          return cachedResponse;
        }
        if (request.mode === 'navigate') {
          const fallback = await caches.match('./index.html');
          if (fallback) {
            return fallback;
          }
        }
        return new Response('', {
          status: 503,
          statusText: 'Service Unavailable'
        });
      }
    })()
  );
});
