/*
 * A file of the recipes saved on the phone, for the desktop program.
 *
 * It holds names and amounts only. The desktop already has the material data,
 * and it matches each row by the material name. The functions take plain
 * lists, so a test can call them. No DOM, no network, no Qt.
 */
(function (global) {
  "use strict";

  var FORMAT = "glaze-phone-recipes";
  var VERSION = 1;

  function pad(value) {
    return value < 10 ? "0" + value : String(value);
  }

  /* "phone-recipes-2026-12-11.json" */
  function filename(when) {
    var date = when || new Date();
    return "phone-recipes-" + date.getFullYear() + "-" + pad(date.getMonth() + 1) +
      "-" + pad(date.getDate()) + ".json";
  }

  /* The text of the file. `source` is "database" or "builtin". */
  function build(list, source, when) {
    var date = when || new Date();
    return JSON.stringify({
      format: FORMAT,
      version: VERSION,
      made: date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()),
      materials: source === "database" ? "database" : "builtin",
      recipes: (list || []).map(function (recipe) {
        return {
          id: String(recipe.id || ""),
          name: String(recipe.name || "").trim() || "Untitled",
          cone: String(recipe.cone || "").trim(),
          /* When the phone last saved this recipe. The desktop uses it so an
             older file can never write over newer work. */
          savedAt: Number(recipe.savedAt) || 0,
          items: (recipe.items || []).map(function (item) {
            return {
              name: String(item.name || "").trim(),
              amount: Number(item.amount) || 0,
              isAddition: Boolean(item.isAddition)
            };
          })
        };
      })
    }, null, 1);
  }

  global.GlazeExport = {
    FORMAT: FORMAT,
    VERSION: VERSION,
    build: build,
    filename: filename
  };
})(window);
