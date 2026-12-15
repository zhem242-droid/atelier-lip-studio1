const CACHE_NAME = 'atelier-lip-cache-v11';
const PRECACHE_URLS = [
  './',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './models/face_landmarker.task',
  './samples/demo-portrait.jpg'
];

function isValidBinaryOrAssetResponse(pathname, res) {
  if (!res || !res.ok) return false;
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (
    (pathname.includes('/models/') || pathname.includes('/wasm/') || pathname.includes('/samples/')) &&
    ct.includes('text/html')
  ) {
    return false;
  }
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url).catch(() => {})))
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/')) return;

  // Cache-first for heavy offline ML models, WASM, icons, and samples (rejecting poisoned HTML fallbacks)
  if (
    url.pathname.includes('/models/') ||
    url.pathname.includes('/wasm/') ||
    url.pathname.includes('/icons/') ||
    url.pathname.includes('/samples/')
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached && isValidBinaryOrAssetResponse(url.pathname, cached)) {
          return cached;
        }
        return fetch(event.request).then((res) => {
          if (isValidBinaryOrAssetResponse(url.pathname, res)) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with cache fallback for HTML & JS assets
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
