/*
 * Firing photos kept offline on the phone.
 *
 * IndexedDB holds the photos that would not fit in localStorage. If it is
 * unavailable (some private browsing modes) or does not answer, the photo
 * falls back to localStorage. Each value is a data URL, ready for an <img>
 * and for the export.
 */
(function (global) {
  "use strict";

  var DB_NAME = "glaze-phone-photos";
  var STORE = "photos";
  var PREFIX = "phone-glaze-photo-";
  var WAIT_MS = 800;
  var opening = null;

  function open() {
    if (opening) return opening;
    opening = new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("This browser cannot keep photos on the phone."));
        return;
      }
      var request = global.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = function () {
        var db = request.result;
        db.onversionchange = function () { db.close(); opening = null; };
        resolve(db);
      };
      request.onerror = function () {
        opening = null;
        reject(request.error || new Error("Could not open the photo store."));
      };
    });
    opening.catch(function () { opening = null; });
    return opening;
  }

  function transact(mode, action) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode);
        var request = action(tx.objectStore(STORE));
        tx.oncomplete = function () { resolve(request ? request.result : undefined); };
        tx.onerror = function () { reject(tx.error || new Error("The photo store failed.")); };
        tx.onabort = function () { reject(tx.error || new Error("The photo store stopped.")); };
      });
    });
  }

  /* A store that never answers must not leave the Save button spinning. */
  function timed(promise) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = global.setTimeout(function () {
        if (settled) return;
        settled = true;
        reject(new Error("The photo store is slow."));
      }, WAIT_MS);
      promise.then(function (value) {
        if (settled) return;
        settled = true;
        global.clearTimeout(timer);
        resolve(value);
      }, function (err) {
        if (settled) return;
        settled = true;
        global.clearTimeout(timer);
        reject(err);
      });
    });
  }

  function local(action, id, value) {
    try {
      var storage = global.localStorage;
      if (!storage) return null;
      var key = PREFIX + String(id);
      if (action === "get") return storage.getItem(key);
      if (action === "put") { storage.setItem(key, String(value)); return true; }
      storage.removeItem(key);
      return true;
    } catch (err) {
      return null;
    }
  }

  function put(id, dataUrl) {
    var text = String(dataUrl || "");
    return timed(transact("readwrite", function (store) {
      store.put(text, String(id));
      return null;
    })).then(function () {
      local("remove", id);
      return true;
    }, function (err) {
      if (local("put", id, text) === true) return true;
      throw err || new Error("Could not save the photo on this phone.");
    });
  }

  function get(id) {
    var stored = local("get", id);
    if (stored !== null) return Promise.resolve(stored);
    return timed(transact("readonly", function (store) {
      return store.get(String(id));
    })).then(function (value) {
      return value === undefined ? null : value;
    }, function () {
      return null;
    });
  }

  function remove(id) {
    local("remove", id);
    return timed(transact("readwrite", function (store) {
      store.delete(String(id));
      return null;
    })).then(function () { return true; }, function () { return false; });
  }

  global.GlazePhotos = {
    DB_NAME: DB_NAME,
    put: put,
    get: get,
    remove: remove
  };
})(window);
