const cacheName = "kisan-offline-v5";
const PRECACHE = ["/offline.html", "/manifest.webmanifest", "/icon192.png", "/icon512.png", "/brand/logo.svg", "/brand/logo-icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((c) => c.addAll(PRECACHE).catch(() => c.add("/offline.html"))),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== cacheName).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin === location.origin && PRECACHE.includes(url.pathname)) {
    event.respondWith(caches.match(event.request).then((hit) => hit || fetch(event.request)));
    return;
  }
  if (
    event.request.mode === "navigate" &&
    url.origin === location.origin &&
    /^\/([a-z]{2}\/)?farmer(\/|$)/.test(url.pathname)
  ) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline.html")),
    );
  }
});
