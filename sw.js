/* VibraGuard — Service Worker: يعمل أوفلاين، ويجيب التحديثات أول ما النت متاح. */
const CACHE = 'vibraguard-20261228e';
const ASSETS = [
  './',
  './index.html?v=20261228e',
  './manifest.webmanifest?v=20261228e',
  './assets/styles.css?v=20261228e',
  './assets/app.js?v=20261228e',
  './assets/standards.js?v=20261228e',
  './assets/physics.js?v=20261228e',
  './assets/diagnostics.js?v=20261228e',
  './assets/charts.js?v=20261228e',
  './assets/store.js?v=20261228e',
  './assets/live.js?v=20261228e',
  './assets/diagram.js?v=20261228e',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/favicon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  // صفحات التنقل: الشبكة أولاً (علشان التحديثات توصل)، والكاش احتياطي أوفلاين
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match('./index.html?v=20261228e'))
    );
    return;
  }

  // الملفات: من الكاش فوراً مع تحديث في الخلفية
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
