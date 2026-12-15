// Web edition only. The APK serves the same assets directly through Capacitor.
const prefix = 'atelier-lip-1.1:' + self.registration.scope + ':';
const cacheName = prefix + 'ee906bef2defce21';
const files = ["./assets/index-CMxbOKpo.js","./assets/index-CjR2gw-O.css","./icons/icon-192.png","./icons/icon-512.png","./index.html","./manifest.webmanifest","./models/face_landmarker.task","./samples/demo-portrait.jpg","./wasm/vision_wasm_internal.js","./wasm/vision_wasm_internal.wasm","./wasm/vision_wasm_module_internal.js","./wasm/vision_wasm_module_internal.wasm","./wasm/vision_wasm_nosimd_internal.js","./wasm/vision_wasm_nosimd_internal.wasm","./wechat-admin-qr.png"];
const urls = new Set(files.map(f => new URL(f, self.registration.scope).href));
const page = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(files.map(f => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const stale = (await caches.keys()).filter(k => k.startsWith(prefix) && k !== cacheName);
    await Promise.all(stale.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const key = req.mode === 'navigate' ? page : req.url;
  if (!urls.has(key)) return;
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(key)) || fetch(req)));
});
