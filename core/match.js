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

  /* Calls visit(text, material) for every name the library answers to. */
  function each(list, visit) {
    (list || []).forEach(function (material) {
      [material.name].concat(material.aliases || []).forEach(function (name) {
        var text = String(name || "").trim();
        if (text) visit(text, material);
      });
    });
  }

  /* {lower-case name: material}; the first name wins a clash. */
  function index(list) {
    var map = {};
    each(list, function (text, material) {
      var k = text.toLowerCase();
      if (!map[k]) map[k] = material;
    });
    return map;
  }

  /* Every name the library answers to, once each, in library order. */
  function names(list) {
    var strings = [];
    var seen = {};
    each(list, function (text) {
      var k = text.toLowerCase();
      if (seen[k]) return;
      seen[k] = true;
      strings.push(text);
    });
    return strings;
  }

  function find(map, name) {
    return map[String(name || "").trim().toLowerCase()] || null;
  }

  global.GlazeMatch = { index: index, names: names, find: find };
})(window);
