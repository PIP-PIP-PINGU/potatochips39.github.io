const CACHE_NAME = 'my-apps-cache';
const ASSETS = [
  './',
  './index.html',
  './common.css',
  './script.js',
  './manifest.json',
  './favicon.svg',
  './icon.jpg',
  './memo/',
  './memo/index.html',
  './todo/',
  './todo/index.html',
  './karaoke/',
  './karaoke/index.html',
  './count/',
  './count/index.html'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const resClone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, resClone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
