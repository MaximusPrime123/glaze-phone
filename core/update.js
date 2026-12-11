/*
 * Compares the files kept on the phone with the copies on the server.
 * No page, no browser: the service worker passes in the text of each file.
 */
(function (root) {
  "use strict";

  /* urls: the files to look at. cached: what the phone keeps. server: what the
     server sent for this check. A file the server did not answer for is left
     out, so a dropped request never looks like a new version. */
  function changed(urls, cached, server) {
    return urls.filter(function (url) {
      if (typeof server[url] !== "string") return false;
      return cached[url] !== server[url];
    });
  }

  root.GlazeUpdate = { changed: changed };
})(typeof self !== "undefined" ? self : this);
