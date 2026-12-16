/*
 * Firing results kept on the phone for one saved recipe.
 *
 * Records live in localStorage, one list for the whole phone. A photo's bytes
 * live in IndexedDB (core/photo_store.js); the record keeps only the photo's
 * id, name and type. The functions take a store with getItem and setItem, so a
 * test can pass a plain object. No DOM, no network.
 */
(function (global) {
  "use strict";

  var KEY = "phone-glaze-firings-v1";

  function all(store) {
    try {
      var text = store.getItem(KEY);
      if (!text) return [];
      var list = JSON.parse(text);
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  }

  function write(store, list) {
    store.setItem(KEY, JSON.stringify(list));
    return list;
  }

  function newId() {
    return "f-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8);
  }

  /* A typed list, such as "Crazing, pinholing", becomes one clean entry per
     defect. Commas and new lines separate them; empty and repeated entries
     are dropped. */
  function splitDefects(value) {
    var parts = Array.isArray(value) ? value : String(value || "").split(/[,\r\n]+/);
    var seen = {};
    var out = [];
    parts.forEach(function (part) {
      var text = String(part || "").trim();
      var key = text.toLowerCase();
      if (!text || seen[key]) return;
      seen[key] = true;
      out.push(text);
    });
    return out;
  }

  function tidy(record) {
    record = record || {};
    return {
      id: String(record.id || "").trim() || newId(),
      recipeId: String(record.recipeId || "").trim(),
      date: String(record.date || "").trim(),
      cone: String(record.cone || "").trim(),
      atmosphere: String(record.atmosphere || "").trim(),
      surface: String(record.surface || "").trim(),
      defects: splitDefects(record.defects),
      notes: String(record.notes || "").trim(),
      photoId: String(record.photoId || "").trim(),
      photoName: String(record.photoName || "").trim(),
      savedAt: Number(record.savedAt) || Date.now()
    };
  }

  function forRecipe(store, recipeId) {
    var wanted = String(recipeId || "");
    if (!wanted) return [];
    return all(store).filter(function (record) {
      return record && String(record.recipeId || "") === wanted;
    });
  }

  function add(store, record) {
    var kept = tidy(record);
    var list = all(store);
    list.push(kept);
    write(store, list);
    return kept;
  }

  function remove(store, id) {
    var list = all(store);
    var removed = null;
    var kept = list.filter(function (record) {
      if (record && record.id === id) {
        removed = record;
        return false;
      }
      return true;
    });
    if (removed) write(store, kept);
    return removed;
  }

  /* Drop every firing of a deleted recipe, and return the records so the
     caller can drop their photos from IndexedDB too. */
  function removeRecipe(store, recipeId) {
    var wanted = String(recipeId || "");
    if (!wanted) return [];
    var removed = [];
    var kept = all(store).filter(function (record) {
      if (record && String(record.recipeId || "") === wanted) {
        removed.push(record);
        return false;
      }
      return true;
    });
    if (removed.length) write(store, kept);
    return removed;
  }

  /* Turn "data:image/jpeg;base64,AAAA" into the photo part of an export. */
  function photoFromDataUrl(dataUrl, name) {
    var text = String(dataUrl || "");
    var comma = text.indexOf(",");
    if (text.slice(0, 5) !== "data:" || comma < 0) return null;
    var data = text.slice(comma + 1);
    if (!data) return null;
    return {
      name: String(name || "").trim() || "firing-photo.jpg",
      data: data
    };
  }

  /* The firing records for the computer's file. A record with a stored photo
     carries the photo's name, type and base64 data. */
  function exportList(records, photoById) {
    var photos = photoById || {};
    return (records || []).map(function (record) {
      var out = {
        id: String(record.id || ""),
        date: String(record.date || "").trim(),
        cone: String(record.cone || "").trim(),
        atmosphere: String(record.atmosphere || "").trim(),
        surface: String(record.surface || "").trim(),
        defects: splitDefects(record.defects),
        notes: String(record.notes || "").trim()
      };
      var photo = record.photoId ? photos[record.photoId] : null;
      if (photo && photo.data) {
        out.photo = {
          name: String(photo.name || record.photoName || "firing-photo.jpg").trim(),
          data: String(photo.data)
        };
      }
      return out;
    });
  }

  global.GlazeFirings = {
    KEY: KEY,
    all: all,
    add: add,
    remove: remove,
    removeRecipe: removeRecipe,
    forRecipe: forRecipe,
    newId: newId,
    splitDefects: splitDefects,
    tidy: tidy,
    photoFromDataUrl: photoFromDataUrl,
    exportList: exportList
  };
})(window);
