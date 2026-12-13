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

  /* The desktop keeps one row per material and expects a percent recipe's
     base rows to read 100. It has to settle both before it writes a recipe,
     so the phone says so first and the file can be fixed at its source. The
     same 0.5 allowance the desktop uses, so the two agree on "close enough". */
  var TOLERANCE = 0.5;

  function basePercent(recipe) {
    var total = 0;
    (recipe.items || []).forEach(function (item) {
      var amount = Number(item.amount) || 0;
      if (!item.isAddition && amount > 0) total += amount;
    });
    return total;
  }

  /* The names a recipe lists more than once, in the order they appear. A row
     with no name or no amount is not a row on the screen, so it is skipped
     here as the save skips it. */
  function repeats(recipe) {
    var counts = {};
    var order = [];
    (recipe.items || []).forEach(function (item) {
      var key = String(item.name || "").trim();
      if (!key || !(Number(item.amount) > 0)) return;
      if (!counts[key]) {
        counts[key] = 1;
        order.push(key);
      } else {
        counts[key] += 1;
      }
    });
    return order.filter(function (key) { return counts[key] > 1; });
  }

  /* What the desktop would have to settle, one sentence per problem. */
  function problems(list) {
    var lines = [];
    (list || []).forEach(function (recipe) {
      var name = String(recipe.name || "").trim() || "Untitled";
      repeats(recipe).forEach(function (key) {
        lines.push("\"" + name + "\" writes " + key +
          " twice. Add the amounts into one row, or remove one of the rows.");
      });
      if (recipe.unit === "grams") return;
      var total = basePercent(recipe);
      if (total <= 0 || Math.abs(total - 100) <= TOLERANCE) return;
      lines.push("\"" + name + "\" adds up to " + Math.round(total * 10) / 10 +
        " %, not 100 %. Check the amounts.");
    });
    return lines;
  }

  /* The question the phone asks before it exports, or "" when the file is
     ready. One place builds the words, so the screen and the tests agree. */
  function question(list) {
    var lines = problems(list);
    if (!lines.length) return "";
    var lead = lines.length === 1
      ? "One recipe needs a fix before export:"
      : lines.length + " recipes need a fix before export:";
    return lead + "\n\n" + lines.join("\n") + "\n\nExport anyway?";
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
    filename: filename,
    repeats: repeats,
    problems: problems,
    question: question
  };
})(window);
