/*
 * Bringing recipes from the desktop program onto the phone.
 *
 * The desktop sends recipes in a small JSON file
 * (desktop-recipes-YYYY-MM-DD.json) and its database carries the same recipes.
 * Both name a recipe with the desktop's "desktop-<id>" marker. This module
 * turns either one into phone recipes and says which saved phone recipes would
 * be kept or replaced, without a page or a store, so the tests can call it.
 */
(function (global) {
  "use strict";

  function text(value) {
    return String(value === null || value === undefined ? "" : value).trim();
  }

  /* The phone saves a recipe copied from the desktop as desktop-desktop-<id>.
     That is the id the desktop expects back, so the same recipe sends home to
     the right place. A plain desktop-<id> gets the extra prefix once. */
  function localId(id) {
    var value = text(id);
    if (/^desktop-desktop-/.test(value)) return value;
    if (/^desktop-\d+$/.test(value)) return "desktop-" + value;
    return value;
  }

  function recipeFrom(entry) {
    entry = entry || {};
    var unit = entry.unit === undefined ? entry.amountUnit : entry.unit;
    return {
      id: localId(entry.id),
      name: text(entry.name),
      cone: text(entry.cone),
      unit: unit === "grams" ? "grams" : "percent",
      notes: text(entry.notes),
      tags: text(entry.tags),
      batchWeight: Number(entry.batchWeight) > 0 ? Number(entry.batchWeight) : 0,
      batchWeightUnit: text(entry.batchWeightUnit) || "g",
      items: (Array.isArray(entry.items) ? entry.items : []).map(function (item) {
        return {
          name: text(item && item.name),
          amount: Number(item && item.amount) || 0,
          isAddition: Boolean(item && item.isAddition)
        };
      })
    };
  }

  /* Read the text of a desktop recipe file. Throws a sentence the screen can
     show when the file is not a version 1 glaze-phone-recipes file. */
  function parse(source) {
    var data;
    try {
      data = JSON.parse(String(source || ""));
    } catch (err) {
      throw new Error("That file is not a JSON recipe file.");
    }
    if (!data || data.format !== "glaze-phone-recipes") {
      throw new Error("That JSON file is not a Glaze Analyzer recipe file.");
    }
    if (Number(data.version) !== 1) {
      throw new Error("That recipe file uses a version this app cannot read.");
    }
    if (!Array.isArray(data.recipes)) {
      throw new Error("That recipe file has no recipe list.");
    }
    return data.recipes.map(recipeFrom);
  }

  /* Recipes read from a desktop database by core/dbfile.js. */
  function fromDatabase(list) {
    return (Array.isArray(list) ? list : []).map(recipeFrom);
  }

  function shaped(recipe) {
    var tidy = global.GlazeRecipes.tidy(recipe || {});
    return {
      name: tidy.name,
      cone: tidy.cone,
      unit: tidy.unit,
      notes: tidy.notes,
      tags: tidy.tags,
      batchWeight: tidy.batchWeight,
      batchWeightUnit: tidy.batchWeightUnit || "g",
      items: tidy.items.map(function (item) {
        return {
          name: item.name,
          amount: item.amount,
          isAddition: item.isAddition
        };
      })
    };
  }

  function sameContent(left, right) {
    return JSON.stringify(shaped(left)) === JSON.stringify(shaped(right));
  }

  /* Sort incoming recipes into new, unchanged, and changed. A changed recipe
     is one the phone already has under the same id with different content. */
  function plan(existing, incoming) {
    var byId = {};
    (existing || []).forEach(function (recipe) {
      if (recipe && recipe.id) byId[recipe.id] = recipe;
    });
    var result = { add: [], same: [], changed: [] };
    (incoming || []).forEach(function (recipe) {
      var current = recipe.id ? byId[recipe.id] : null;
      if (!current) result.add.push(recipe);
      else if (sameContent(current, recipe)) result.same.push(recipe);
      else result.changed.push(recipe);
    });
    return result;
  }

  /* Save the new recipes and, only when asked, the changed ones. Unchanged
     recipes are not written again, so their save time is not changed. */
  function apply(store, planned, replaceChanged) {
    var save = global.GlazeRecipes.save;
    (planned.add || []).forEach(function (recipe) { save(store, recipe); });
    if (replaceChanged) {
      (planned.changed || []).forEach(function (recipe) { save(store, recipe); });
    }
    return {
      added: (planned.add || []).length,
      replaced: replaceChanged ? (planned.changed || []).length : 0,
      same: (planned.same || []).length,
      kept: replaceChanged ? 0 : (planned.changed || []).length
    };
  }

  global.GlazeDesktopImport = {
    localId: localId,
    parse: parse,
    fromDatabase: fromDatabase,
    sameContent: sameContent,
    plan: plan,
    apply: apply
  };
})(window);
