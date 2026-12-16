/*
 * Keeps the app's files on the phone, so it opens with no signal after the
 * first visit. Anything not in the list is fetched, then kept for next time.
 *
 * The page can also ask this worker to compare the kept files with the server
 * ("CHECK_VERSION"). The worker downloads the ones that changed and says so,
 * so a reload shows the new version.
 */
var CACHE = "glaze-shell-v10";
var SHELL = [
  "./",
  "./index.html",
  "./app.css",
  "./app.js",
  "./core/chemistry.js",
  "./core/recipes.js",
  "./core/firings.js",
  "./core/photo_store.js",
  "./core/library.js",
  "./core/export.js",
  "./core/match.js",
  "./core/desktop_import.js",
  "./core/update.js",
  "./core/dbfile.js",
  "./data/materials.js",
  "./vendor/sql-wasm.js",
  "./vendor/sql-wasm.wasm",
  "./manifest.webmanifest",
  "./icons/icon-180.png",
  "./icons/icon-512.png"
];

/* The files whose text can change. The .wasm and the icons are left out: they
   are large, they hardly change, and the checks below read text. */
var WATCHED = [
  "./index.html",
  "./app.css",
  "./app.js",
  "./core/chemistry.js",
  "./core/recipes.js",
  "./core/firings.js",
  "./core/photo_store.js",
  "./core/library.js",
  "./core/export.js",
  "./core/match.js",
  "./core/desktop_import.js",
  "./core/update.js",
  "./core/dbfile.js",
  "./data/materials.js",
  "./manifest.webmanifest"
];

importScripts("./core/update.js");

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE)
      .then(function (cache) {
        /* "reload" skips the browser's own copy, so a new version never
           installs files the browser kept from before. */
        return Promise.all(SHELL.map(function (url) {
          return fetch(new Request(url, { cache: "reload" })).then(function (response) {
            if (!response.ok) throw new Error("Could not fetch " + url);
            return cache.put(url, response);
          });
        }));
      })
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

/* Compare what the phone keeps with the server, and keep the newer files.
   "no-cache" asks the server to check its copy, so unchanged files cost a
   short answer and no download. Answers true when it downloaded something. */
function downloadNewer() {
  return caches.open(CACHE).then(function (cache) {
    var keptTexts = {};
    var serverTexts = {};
    var fresher = {};

    return Promise.all(WATCHED.map(function (url) {
      return Promise.all([
        cache.match(url, { ignoreSearch: true })
          .then(function (hit) { return hit ? hit.text() : null; })
          .then(function (text) { keptTexts[url] = text === null ? "not kept" : text; }),
        fetch(new Request(url, { cache: "no-cache" }))
          .then(function (response) {
            if (!response.ok) return null;
            var copy = response.clone();
            return response.text().then(function (text) {
              serverTexts[url] = text;
              fresher[url] = copy;
            });
          })
          .catch(function () { /* no signal: this file cannot be judged */ })
      ]);
    })).then(function () {
      var changed = self.GlazeUpdate.changed(WATCHED, keptTexts, serverTexts);
      if (!changed.length) return false;
      return Promise.all(changed.map(function (url) {
        return cache.put(url, fresher[url]);
      })).then(function () { return true; });
    });
  });
}

self.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type !== "CHECK_VERSION") return;
  var port = event.ports && event.ports[0];
  function reply(updated) { if (port) port.postMessage({ updated: updated }); }
  event.waitUntil(
    downloadNewer().then(reply).catch(function () { reply(false); })
  );
});

self.addEventListener("fetch", function (event) {
  if (event.request.method !== "GET") return;
  /* A page load asks for the folder, but the copied page is kept under
     "./index.html", which is the entry the check below updates. */
  var wanted = event.request.mode === "navigate" ? "./index.html" : event.request;
  event.respondWith(
    caches.match(wanted, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(event.request).then(function (response) {
        var copy = response.clone();
        var request = event.request;
        caches.open(CACHE).then(function (cache) { cache.put(request, copy); });
        return response;
      }).catch(function () {
        return caches.match("./index.html");
      });
    })
  );
});
