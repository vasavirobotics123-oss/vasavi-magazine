/* Vasavi Magazine offline cache — GitHub Pages compatible */
const CACHE_VERSION = "vasavi-magazine-v1";
const APP_CACHE = `${CACHE_VERSION}-app`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css?v=4",
  "./config.js?v=2",
  "./app.js?v=2",
  "./cover.png",
  "./magzine.pdf.pdf"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    // The PDF is included so the reader can open with no network at all.
    await cache.addAll(APP_FILES.map(path => new Request(new URL(path, self.registration.scope), { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("vasavi-magazine-") &&
      name !== APP_CACHE && name !== RUNTIME_CACHE).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Don't interfere with browser extensions, data URLs, or unrelated schemes.
  if (url.protocol !== "https:" && url.protocol !== "http:") return;

  // For this app's own files, serve the precached copy first. A Range request
  // for the PDF receives the complete cached PDF (HTTP 200); PDF.js can then
  // read the local full document without needing a server range response.
  if (url.origin === self.location.origin && url.pathname.startsWith(new URL(self.registration.scope).pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      const key = request.headers.has("range") ? new Request(url.href) : request;
      const cached = await cache.match(key, { ignoreSearch: false });
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok && !request.headers.has("range")) await cache.put(request, response.clone());
        return response;
      } catch (error) {
        return new Response("This magazine resource is not available offline yet.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
    return;
  }

  // Cache the original CDN scripts, PDF.js worker, Google Fonts CSS and font
  // files after the service worker controls the page (the first reload).
  // Opaque cross-origin responses are cacheable with Cache.put as well.
  if (request.destination === "script" || request.destination === "style" ||
      request.destination === "font" || request.destination === "worker") {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") {
          try { await cache.put(request, response.clone()); } catch (_) {}
        }
        return response;
      } catch (error) {
        const fallback = await cache.match(request);
        if (fallback) return fallback;
        return new Response("This online library has not been cached yet. Reconnect and reload the magazine once.", {
          status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" }
        });
      }
    })());
  }
});
