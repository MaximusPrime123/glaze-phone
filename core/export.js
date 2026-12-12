/*
 * A file of the recipes saved on the phone, for the desktop program.
 *
 * It holds names, cone, unit and amounts. The desktop already has the material
 * data, and it matches each row by the material name. The unit travels with
 * the recipe because 300 g and 300 % are different recipes. The functions
 * take plain lists, so a test can call them. No DOM, no network, no Qt.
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
          /* "grams" for a fixed-gram recipe, else "percent". Without this
             the desktop writes a gram recipe back as a percent one. */
          unit: recipe.unit === "grams" ? "grams" : "percent",
          /* When the phone last saved this recipe. The desktop uses it so an
             older file can never write over newer work. */
          savedAt: Number(recipe.savedAt) || 0,
          /* A note, tag list or batch size made on the phone. The
             desktop keeps its own value when a file does not say. */
          notes: String(recipe.notes || ""),
          /* The desktop stores tags without spaces; send the same text so
             a round trip does not change it. */
          tags: global.GlazeRecipes && global.GlazeRecipes.normalizeTags
            ? global.GlazeRecipes.normalizeTags(recipe.tags)
            : String(recipe.tags || "").trim(),
          batchWeight: Number(recipe.batchWeight) || 0,
          batchWeightUnit: String(recipe.batchWeightUnit || "").trim(),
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
