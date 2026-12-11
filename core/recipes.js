/*
 * Saving and loading recipes on the phone.
 *
 * The functions take a store with getItem and setItem, so the browser passes
 * localStorage and a test can pass a plain object. No DOM, no Qt, no network.
 *
 * A recipe is {id, name, cone, unit, items: [{name, amount, isAddition}], savedAt}.
 * A row with no name or no amount is dropped on save: it is an empty row on
 * the screen, not a recipe line.
 *
 * `unit` is "grams" for a fixed-gram recipe read from the computer, and
 * "percent" for everything else. It is kept because the computer needs it:
 * a 300 g row sent back without the unit becomes 300 % there.
 */
(function (global) {
  "use strict";

  var KEY = "phone-glaze-recipes-v1";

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

  function tidy(recipe) {
    var items = (recipe.items || [])
      .filter(function (item) {
        return String(item.name || "").trim().length > 0 && Number(item.amount) > 0;
      })
      .map(function (item) {
        return {
          name: String(item.name).trim(),
          amount: Number(item.amount),
          isAddition: Boolean(item.isAddition)
        };
      });
    return {
      id: recipe.id || String(Date.now()) + "-" + Math.random().toString(36).slice(2, 7),
      name: String(recipe.name || "").trim() || "Untitled",
      cone: String(recipe.cone || "").trim(),
      unit: recipe.unit === "grams" ? "grams" : "percent",
      /* Carried for the computer: a note, a tag list and the batch size travel
         with the recipe so they are not blank when it comes back. */
      notes: String(recipe.notes || "").trim(),
      tags: String(recipe.tags || "").trim(),
      batchWeight: Number(recipe.batchWeight) > 0 ? Number(recipe.batchWeight) : 0,
      batchWeightUnit: String(recipe.batchWeightUnit || "").trim(),
      items: items,
      savedAt: Date.now()
    };
  }

  /* Save a new recipe, or update the one with the same id. Returns the copy kept. */
  function save(store, recipe) {
    var kept = tidy(recipe);
    var list = all(store);
    var found = false;
    list = list.map(function (entry) {
      if (entry.id !== kept.id) return entry;
      found = true;
      return kept;
    });
    if (!found) list.push(kept);
    write(store, list);
    return kept;
  }

  function remove(store, id) {
    return write(store, all(store).filter(function (entry) { return entry.id !== id; }));
  }

  function find(store, id) {
    var list = all(store);
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  /* The base weight of a recipe: additions sit on top of it, as on a card. */
  function baseTotal(recipe) {
    var total = 0;
    (recipe.items || []).forEach(function (item) {
      if (!item.isAddition) total += Number(item.amount) || 0;
    });
    return total;
  }

  /* The base total as the screen shows it: "100%" or "1140 g". */
  function baseText(recipe) {
    var total = Math.round(baseTotal(recipe));
    return String(total) + (recipe.unit === "grams" ? " g" : "%");
  }

  global.GlazeRecipes = {
    KEY: KEY,
    all: all,
    save: save,
    remove: remove,
    find: find,
    tidy: tidy,
    baseTotal: baseTotal,
    baseText: baseText
  };
})(window);
