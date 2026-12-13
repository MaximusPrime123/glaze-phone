/*
 * Which material a row's name means.
 *
 * A material answers to its own name and to each alias. The desktop app
 * matches both, so a book that writes "Silica 400 mesh" or "Custer Spar"
 * still finds the material. The phone compared the name alone, so the row
 * was left out. Matching ignores case and the spaces around the name.
 *
 * Takes and returns plain objects, so a test can pass a small list.
 */
(function (global) {
  "use strict";

  function key(name) {
    return String(name || "").trim().toLowerCase();
  }

  /* {name or alias: material}; the first name wins a clash. */
  function index(list) {
    var map = {};
    (list || []).forEach(function (material) {
      [material.name].concat(material.aliases || []).forEach(function (name) {
        var k = key(name);
        if (k && !map[k]) map[k] = material;
      });
    });
    return map;
  }

  function find(map, name) {
    return map[key(name)] || null;
  }

  global.GlazeMatch = { index: index, find: find };
})(window);
