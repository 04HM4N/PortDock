// PortDeck service worker: app shell + local assets offline.
// Cross-origin requests (game builds, wasm.rip thumbnails) are never touched.
const VERSION = "portdeck-v1";

// The worker lives next to index.html, so "./" is the app root — at a domain
// root as well as in a subdirectory (e.g. GitHub Pages /portdeck/).
const BASE = new URL("./", self.location.href);
const at = (path) => new URL(path, BASE).href;

const INDEX = at("index.html");
const SHELL = [BASE.href, INDEX, at("manifest.webmanifest"), at("icons/icon-192.png")];

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .catch(() => undefined),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  // Cross-origin = game builds, thumbnails on wasm.rip etc. Let the network handle it.
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(INDEX, copy));
          return response;
        })
        .catch(async () => (await caches.match(INDEX)) || (await caches.match(BASE.href)) || Response.error()),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(VERSION).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
