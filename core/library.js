/*
 * Which material library the app is using.
 *
 * Two are possible: the 87 built-in materials (data/materials.js) and the ones
 * read from a chosen desktop database. The chosen one is a copy kept in the
 * store, so it survives a reload. Nothing is lost by choosing one: `clear`
 * goes back to the built-in list, and the built-in list is never overwritten.
 *
 * Takes a store with getItem, setItem and removeItem, so a test can pass a
 * plain object.
 */
(function (global) {
  "use strict";

  var KEY = "phone-glaze-materials-v1";

  function builtIn() {
    return (global.GLAZE_MATERIALS || []).slice();
  }

  /* The imported library, or null when the built-in one is in use. */
  function stored(store) {
    try {
      var text = store.getItem(KEY);
      if (!text) return null;
      var list = JSON.parse(text);
      return Array.isArray(list) && list.length ? list : null;
    } catch (err) {
      return null;
    }
  }

  /* {list, source: "builtin" | "database"} for the library in use now. */
  function current(store) {
    var own = stored(store);
    if (own) return { list: own, source: "database" };
    return { list: builtIn(), source: "builtin" };
  }

  function save(store, list) {
    store.setItem(KEY, JSON.stringify(list || []));
    return current(store);
  }

  function clear(store) {
    try { store.removeItem(KEY); } catch (err) { /* nothing stored */ }
    return current(store);
  }

  global.GlazeLibrary = {
    KEY: KEY,
    builtIn: builtIn,
    stored: stored,
    current: current,
    save: save,
    clear: clear
  };
})(window);
