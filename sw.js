/*
 * Keeps the app's files on the phone, so it opens with no signal after the
 * first visit. Anything not in the list is fetched, then kept for next time.
 */
var CACHE = "glaze-shell-v4";
var SHELL = [
  "./",
  "./index.html",
  "./app.css",
  "./app.js",
  "./core/chemistry.js",
  "./core/recipes.js",
  "./core/library.js",
  "./core/dbfile.js",
  "./data/materials.js",
  "./vendor/sql-wasm.js",
  "./vendor/sql-wasm.wasm",
  "./manifest.webmanifest",
  "./icons/icon-180.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          return key === CACHE ? null : caches.delete(key);
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(event.request).then(function (response) {
        var copy = response.clone();
        caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        return response;
      }).catch(function () {
        return caches.match("./index.html");
      });
    })
  );
});
