/*
 * Read a desktop `glaze_analyzer.db` in the browser.
 *
 * The desktop file is an ordinary SQLite database, and the phone has no SQLite.
 * sql.js (vendor/sql-wasm.js + .wasm) is SQLite built for the browser: this
 * file hands it the bytes and asks for the three tables that matter here.
 *
 * Only these are read: materials, recipes, recipe_items. Firings, photos,
 * stock, suppliers and settings stay on the desktop for now.
 */
(function (global) {
  "use strict";

  var SQL_PROMISE = null;

  // The .wasm sits in vendor/ beside this file's folder, not beside the page:
  // the app's page is at the site root and the test page is one folder down.
  var BASE = (function () {
    var script = document.currentScript;
    if (script && script.src) return new URL("../", script.src).href;
    return "./";
  })();

  function loadSql() {
    if (!SQL_PROMISE) {
      if (typeof global.initSqlJs !== "function") {
        return Promise.reject(new Error("sql.js is not loaded."));
      }
      SQL_PROMISE = global.initSqlJs({
        locateFile: function (file) { return BASE + "vendor/" + file; }
      });
    }
    return SQL_PROMISE;
  }

  function query(db, sql) {
    var result = db.exec(sql);
    if (!result.length) return [];
    var columns = result[0].columns;
    return result[0].values.map(function (row) {
      var out = {};
      columns.forEach(function (name, index) { out[name] = row[index]; });
      return out;
    });
  }

  function json(text, fallback) {
    try {
      var value = JSON.parse(text);
      return value === null || value === undefined ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  /* Older files may not have every table. Say which ones are missing. */
  function missingTables(db) {
    var present = {};
    query(db, "SELECT name FROM sqlite_master WHERE type = 'table'").forEach(function (row) {
      present[row.name] = true;
    });
    return ["materials", "recipes", "recipe_items"].filter(function (name) { return !present[name]; });
  }

  /* bytes: a Uint8Array of the whole .db file. */
  function importDatabase(bytes) {
    return loadSql().then(function (SQL) {
      var db;
      try {
        db = new SQL.Database(bytes);
      } catch (err) {
        throw new Error("That file is not a SQLite database.");
      }
      try {
        var missing = missingTables(db);
        if (missing.length) {
          throw new Error("This database has no " + missing.join(", ") + " table. It may be from another program.");
        }

        var materials = query(
          db,
          "SELECT name, aliases, category, oxide_analysis, loi FROM materials ORDER BY name"
        ).map(function (row) {
          return {
            name: row.name,
            aliases: json(row.aliases, []),
            category: row.category || "other",
            oxide_analysis: json(row.oxide_analysis, {}),
            loi: row.loi === null || row.loi === undefined ? null : Number(row.loi)
          };
        });

        var names = {};
        query(db, "SELECT id, name FROM materials").forEach(function (row) { names[row.id] = row.name; });

        var itemsByRecipe = {};
        query(db, "SELECT recipe_id, material_id, amount, is_addition FROM recipe_items").forEach(function (row) {
          var list = itemsByRecipe[row.recipe_id] || (itemsByRecipe[row.recipe_id] = []);
          list.push({
            name: names[row.material_id] || "",
            amount: Number(row.amount) || 0,
            isAddition: Boolean(row.is_addition)
          });
        });

        var recipes = query(
          db,
          "SELECT id, name, target_cone, notes, tags, batch_weight, " +
            "batch_weight_unit, amount_unit FROM recipes ORDER BY name"
        ).map(function (row) {
          return {
            id: "desktop-" + row.id,
            name: row.name,
            cone: row.target_cone || "",
            notes: row.notes || "",
            tags: row.tags || "",
            batchWeight: Number(row.batch_weight) || 0,
            batchWeightUnit: row.batch_weight_unit || "g",
            amountUnit: row.amount_unit || "percent",
            items: itemsByRecipe[row.id] || []
          };
        });

        return { materials: materials, recipes: recipes };
      } finally {
        db.close();
      }
    });
  }

  global.GlazeDb = { importDatabase: importDatabase, loadSql: loadSql };
})(window);
