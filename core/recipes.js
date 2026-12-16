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

  /* The same tag rule as the desktop: trim each tag, lower-case it, drop
     empty and repeated tags, and join them with a comma and no space, so
     "blue, matte" is stored and sent as "blue,matte" on both sides. */
  function normalizeTags(tags) {
    var seen = [];
    String(tags || "").split(",").forEach(function (tag) {
      var clean = tag.trim().toLowerCase();
      if (clean && seen.indexOf(clean) === -1) seen.push(clean);
    });
    return seen.join(",");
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
      tags: normalizeTags(recipe.tags),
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

  /* One row for a material listed twice: the amounts added, in the place of
     the first row, with the other rows where they were. It stays an addition
     only when every one of them was. A resolver, when given, treats two names
     for one material as the same row. Null when the material is used once, so
     a press with nothing to merge changes nothing. */
  function mergeItems(items, name, resolve) {
    var wanted = String(name || "").trim();
    var wantedMaterial = resolve ? resolve(wanted) : null;
    var label = wantedMaterial && wantedMaterial.name
      ? String(wantedMaterial.name).trim()
      : wanted;
    var uses = 0;
    var row = null;
    var rows = [];
    function matches(item) {
      var text = String(item && item.name || "").trim();
      if (!text || !wanted) return false;
      if (resolve) {
        var found = resolve(text);
        if (found && wantedMaterial) {
          return String(found.name || "").trim().toLowerCase() ===
            String(wantedMaterial.name || "").trim().toLowerCase();
        }
      }
      return text.toLowerCase() === wanted.toLowerCase();
    }
    (items || []).forEach(function (item) {
      if (!matches(item)) {
        rows.push(item);
        return;
      }
      uses += 1;
      if (!row) {
        row = { name: label, amount: 0, isAddition: true };
        rows.push(row);
      }
      row.amount += Number(item.amount) || 0;
      row.isAddition = row.isAddition && Boolean(item.isAddition);
    });
    return uses < 2 ? null : rows;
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

  /* The batch size as the screen shows it: "2000 g", or "" when there is none. */
  function batchText(recipe) {
    var weight = Number(recipe.batchWeight) || 0;
    if (!(weight > 0)) return "";
    var unit = String(recipe.batchWeightUnit || "").trim() || "g";
    return String(weight) + " " + unit;
  }

  /* The short line under a saved recipe: its tags, batch size and the first
     line of its note, so the list says what the recipe is about. */
  function summaryText(recipe) {
    var parts = [];
    var tags = normalizeTags(recipe.tags);
    if (tags) parts.push(tags);
    var batch = batchText(recipe);
    if (batch) parts.push(batch);
    var note = String(recipe.notes || "").split(/\r?\n/)[0].trim();
    if (note) {
      if (note.length > 60) note = note.slice(0, 57).trim() + "\u2026";
      parts.push(note);
    }
    return parts.join(" \u00b7 ");
  }

  /* The recipe as plain text, for a message or a note app. */
  function asText(recipe) {
    var lines = [String(recipe.name || "Untitled")];
    var facts = [];
    var cone = String(recipe.cone || "").trim();
    if (cone) facts.push(cone);
    if (recipe.unit === "grams") facts.push("grams");
    var tags = normalizeTags(recipe.tags);
    if (tags) facts.push(tags);
    var batch = batchText(recipe);
    if (batch) facts.push(batch);
    if (facts.length) lines.push(facts.join(" \u00b7 "));
    (recipe.items || []).forEach(function (item) {
      var unit = recipe.unit === "grams" ? " g" : "%";
      lines.push("- " + String(item.name || "") + " " + String(Number(item.amount) || 0) + unit);
    });
    var note = String(recipe.notes || "").trim();
    if (note) lines.push("", note);
    return lines.join("\n");
  }

  global.GlazeRecipes = {
    KEY: KEY,
    all: all,
    save: save,
    remove: remove,
    find: find,
    tidy: tidy,
    mergeItems: mergeItems,
    normalizeTags: normalizeTags,
    baseTotal: baseTotal,
    baseText: baseText,
    batchText: batchText,
    summaryText: summaryText,
    asText: asText
  };
})(window);
