const CACHE_NAME = 'tw-midnight-trilogy-pwa-v22';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css?v=22',
  './script.js?v=22',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  // iPhone Safari 播 MP3 嚴格要求 206 Partial Content，不可被 SW 攔截成 200 快取
  if (event.request.headers.has('range') || /\.(mp3|wav|ogg)(\?|$)/i.test(event.request.url)) return;
  // HTML/JS/CSS 改採 Network-First，確保手機重新整理立刻吃到最新修復版
  if (/\.(html|js|css)(\?|$)/i.test(event.request.url) || event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(resp => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return resp;
      }).catch(() => caches.match(event.request))
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(resp => {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return resp;
      });
    })
  );
});
