/*
 * The one screen: a recipe, its chemistry, the recipes saved on this phone,
 * and a way to bring the desktop database across.
 *
 * Nothing leaves the phone. Recipes, the open draft and an imported material
 * library live in localStorage. The starting library is the desktop app's 89
 * seeded materials (data/materials.js); a desktop database replaces it.
 */
(function () {
  "use strict";

  var DRAFT_KEY = "phone-glaze-draft-v1";

  var recipes = window.GlazeRecipes;
  var firings = window.GlazeFirings;
  var photos = window.GlazePhotos;
  var library = window.GlazeLibrary;
  var store = window.localStorage;
  var materials = [];
  var byName = {};
  var state = {
    id: null, name: "", cone: "", unit: "percent",
    notes: "", tags: "", batchWeight: 0, batchWeightUnit: "g", items: []
  };
  var pendingPhoto = null;
  var firingPhotoToken = 0;
  var firingListToken = 0;
  var firingSaving = false;

  function $(id) { return document.getElementById(id); }

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (err) { return fallback; }
  }

  function saveDraft() {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(state)); } catch (err) { /* full or private mode */ }
  }

  /* ---------- the material library ---------- */

  function setMaterials(list) {
    materials = list || [];
    byName = window.GlazeMatch.index(materials);
    var list = $("material-names");
    list.textContent = "";
    window.GlazeMatch.names(materials).forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      list.appendChild(option);
    });
  }

  function resolveMaterial(name) {
    return window.GlazeMatch.find(byName, name);
  }

  function setStatus(text, isError) {
    var box = $("db-status");
    box.hidden = !text;
    box.textContent = text || "";
    box.style.color = isError ? "#a02222" : "var(--brand)";
    box.style.background = isError ? "#fbeaea" : "var(--brand-soft)";
  }

  function renderLibraryState() {
    var inUse = library.current(store);
    var where = inUse.source === "database" ? "from your database" : "built-in";
    $("library-state").textContent =
      "Materials in use: " + inUse.list.length + " (" + where + ").";
    $("restore-materials").hidden = inUse.source !== "database";
  }

  /* Back to the built-in materials. The imported list is only a copy. */
  function restoreBuiltIn() {
    var restored = library.clear(store);
    setMaterials(restored.list);
    renderLibraryState();
    renderNumbers();
    setStatus("Back to the built-in materials (" + restored.list.length + ").");
  }

  /* ---------- the numbers ---------- */

  function computeItems() {
    var items = [];
    var missing = [];
    state.items.forEach(function (item) {
      var material = window.GlazeMatch.find(byName, item.name);
      if (!material) {
        if (String(item.name || "").trim()) missing.push(String(item.name).trim());
        return;
      }
      items.push({ material: material, amount: Number(item.amount) || 0 });
    });
    return { items: items, missing: missing };
  }

  function renderNumbers() {
    var looked = computeItems();
    var summary = window.Glaze.summarize(looked.items);
    var total = recipes.baseTotal(state);

    $("si-al").textContent = summary.siAl === null ? "–" : summary.siAl.toFixed(2);
    $("coe").textContent = summary.siAl === null ? "–" : summary.coe.x10_7.toFixed(1);
    $("total").textContent = recipes.baseText(state);
    $("total-label").textContent = state.unit === "grams" ? "Batch total" : "Base total";

    var warnings = summary.warnings.slice();
    // An empty recipe is not a problem: say nothing until there is something.
    if (!looked.items.some(function (item) { return item.amount > 0; })) warnings = [];
    if (looked.missing.length) {
      warnings.push("Not in the library, so left out: " + looked.missing.join(", ") + ".");
    }
    /* The two checks the export makes, said while the recipe is typed, so a
       repeat or a short total is fixed before the recipe is saved. */
    warnings = warnings.concat(window.GlazeExport.problems([state], resolveMaterial));
    renderFixes();
    var box = $("warnings");
    box.hidden = warnings.length === 0;
    box.textContent = warnings.join(" ");

    renderOxides(summary.firedOxideWtPct);
  }

  function renderOxides(percentages) {
    var body = $("oxides").querySelector("tbody");
    body.textContent = "";
    var oxides = Object.keys(percentages).sort(function (a, b) {
      return percentages[b] - percentages[a];
    });
    if (!oxides.length) {
      var empty = document.createElement("tr");
      var cell = document.createElement("td");
      cell.colSpan = 2;
      cell.textContent = "No oxide data yet.";
      empty.appendChild(cell);
      body.appendChild(empty);
      return;
    }
    oxides.forEach(function (oxide) {
      var row = document.createElement("tr");
      var name = document.createElement("td");
      name.textContent = oxide;
      var value = document.createElement("td");
      value.textContent = percentages[oxide].toFixed(2);
      row.appendChild(name);
      row.appendChild(value);
      body.appendChild(row);
    });
  }

  /* ---------- the material rows ---------- */

  function renderRows() {
    var rows = $("rows");
    rows.textContent = "";
    state.items.forEach(function (item, index) {
      var row = document.createElement("div");
      row.className = "row";

      var name = document.createElement("input");
      name.type = "text";
      name.setAttribute("list", "material-names");
      name.placeholder = item.isAddition ? "Addition" : "Material";
      name.value = item.name || "";
      name.addEventListener("input", function () {
        state.items[index].name = name.value;
        saveDraft();
        renderNumbers();
      });

      var amount = document.createElement("input");
      amount.type = "number";
      amount.inputMode = "decimal";
      amount.min = "0";
      amount.step = "0.1";
      /* The row's unit is the recipe's unit: a gram row is not a percent. */
      amount.placeholder = state.unit === "grams" ? "g" : "%";
      amount.setAttribute("aria-label", state.unit === "grams" ? "Grams" : "Percent");
      amount.value = item.amount ? item.amount : "";
      amount.addEventListener("input", function () {
        state.items[index].amount = Number(amount.value) || 0;
        saveDraft();
        renderNumbers();
      });

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove " + (item.name || "row"));
      remove.addEventListener("click", function () {
        state.items.splice(index, 1);
        saveDraft();
        renderRows();
        renderNumbers();
      });

      row.appendChild(name);
      row.appendChild(amount);
      row.appendChild(remove);
      rows.appendChild(row);
    });
  }

  /* One button for each material listed twice, so the two amounts can be
     added into one row without deleting a row and retyping its amount. */
  function renderFixes() {
    var box = $("fixes");
    box.textContent = "";
    window.GlazeExport.repeats(state, resolveMaterial).forEach(function (name) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "ghost";
      button.textContent = "Add the amounts into one row";
      button.setAttribute("aria-label",
        "Add the amounts for " + name + " into one row");
      button.addEventListener("click", function () { mergeRow(name); });
      box.appendChild(button);
    });
    box.hidden = !box.children.length;
  }

  function mergeRow(name) {
    var items = recipes.mergeItems(state.items, name, resolveMaterial);
    if (!items) return;
    state.items = items;
    saveDraft();
    renderRows();
    renderNumbers();
  }

  function addItem(name) {
    state.items.push({ name: name || "", amount: 0, isAddition: false });
    saveDraft();
    renderRows();
    renderNumbers();
  }

  /* ---------- the saved recipes ---------- */

  function renderRecipeList() {
    var list = $("recipe-list");
    list.textContent = "";
    var saved = recipes.all(store);
    if (!saved.length) {
      var empty = document.createElement("li");
      empty.textContent = "No saved recipes yet.";
      empty.style.color = "var(--muted)";
      list.appendChild(empty);
      return;
    }
    saved
      .slice()
      .sort(function (a, b) { return (b.savedAt || 0) - (a.savedAt || 0); })
      .forEach(function (recipe) {
        var row = document.createElement("li");
        var text = document.createElement("div");
        text.className = "recipe-text";
        var button = document.createElement("button");
        button.type = "button";
        button.textContent = recipe.name || "Untitled";
        button.addEventListener("click", function () { openRecipe(recipe.id); });
        var meta = document.createElement("span");
        meta.style.color = "var(--muted)";
        meta.style.fontSize = "14px";
        /* A gram recipe says so here too, not only on the number. */
        meta.textContent = [recipe.cone, recipe.unit === "grams" ? "grams" : ""]
          .filter(Boolean).join(" · ");
        text.appendChild(button);
        text.appendChild(meta);
        /* The tags, batch size and first note line, so the list says what
           each recipe is about without opening it. */
        var summary = recipes.summaryText(recipe);
        if (summary) {
          var details = document.createElement("span");
          details.className = "recipe-details";
          details.textContent = summary;
          text.appendChild(details);
        }
        row.appendChild(text);
        list.appendChild(row);
      });
  }

  function openRecipe(id) {
    var recipe = recipes.find(store, id);
    if (!recipe) return;
    state = {
      id: recipe.id,
      name: recipe.name || "",
      cone: recipe.cone || "",
      unit: recipe.unit || "percent",
      notes: recipe.notes || "",
      tags: recipe.tags || "",
      batchWeight: Number(recipe.batchWeight) || 0,
      batchWeightUnit: recipe.batchWeightUnit || "g",
      items: (recipe.items || []).map(function (item) {
        return { name: item.name, amount: item.amount, isAddition: Boolean(item.isAddition) };
      })
    };
    $("name").value = state.name;
    $("cone").value = state.cone;
    $("notes").value = state.notes;
    $("tags").value = state.tags;
    clearWeighTicks();
    resetFiringForm();
    syncBatchFields();
    $("delete").hidden = false;
    saveDraft();
    renderRows();
    renderNumbers();
    renderFirings();
  }

  function newRecipe() {
    state = {
      id: null, name: "", cone: "", unit: "percent",
      notes: "", tags: "", batchWeight: 0, batchWeightUnit: "g", items: []
    };
    $("name").value = "";
    $("cone").value = "";
    $("notes").value = "";
    $("tags").value = "";
    clearWeighTicks();
    resetFiringForm();
    syncBatchFields();
    $("delete").hidden = true;
    saveDraft();
    renderRows();
    renderNumbers();
    renderFirings();
  }

  function saveRecipe() {
    var kept = recipes.save(store, {
      id: state.id,
      name: state.name,
      cone: state.cone,
      unit: state.unit,
      notes: state.notes,
      tags: state.tags,
      batchWeight: state.batchWeight,
      batchWeightUnit: state.batchWeightUnit,
      items: state.items
    });
    state.id = kept.id;
    /* Show the tags as they are stored, not with the spaces that were typed. */
    state.tags = kept.tags;
    $("tags").value = state.tags;
    $("delete").hidden = false;
    renderRecipeList();
    renderFirings();
    protectStorage();
    var button = $("save");
    button.textContent = "Saved";
    window.setTimeout(function () { button.textContent = "Save recipe"; }, 1200);
  }

  function deleteRecipe() {
    if (!state.id) return;
    var records = firings.forRecipe(store, state.id);
    if (records.length) {
      var photoCount = records.filter(function (record) { return Boolean(record.photoId); }).length;
      var question = "Delete this saved recipe with " + records.length +
        " firing result" + (records.length === 1 ? "" : "s") +
        (photoCount ? " and " + photoCount + " photo" + (photoCount === 1 ? "" : "s") : "") +
        "? This cannot be undone.";
      if (!window.confirm(question)) return;
    }
    var removedFirings = firings.removeRecipe(store, state.id);
    removedFirings.forEach(function (record) {
      if (record.photoId) photos.remove(record.photoId).catch(function () { /* gone already */ });
    });
    recipes.remove(store, state.id);
    newRecipe();
    renderRecipeList();
  }

  /* ---------- firing results kept on this phone ---------- */

  function todayText() {
    var now = new Date();
    function pad(value) { return value < 10 ? "0" + value : String(value); }
    return now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
  }

  function setFiringStatus(text, isError) {
    var box = $("firing-status");
    box.hidden = !text;
    box.textContent = text || "";
    box.classList.toggle("good", !isError);
  }

  function resetFiringForm() {
    firingPhotoToken += 1;
    pendingPhoto = null;
    firingSaving = false;
    $("firing-date").value = todayText();
    $("firing-cone").value = "";
    $("firing-atmosphere").value = "";
    $("firing-surface").value = "";
    $("firing-defects").value = "";
    $("firing-notes").value = "";
    $("firing-photo").value = "";
    var preview = $("firing-photo-preview");
    preview.hidden = true;
    preview.removeAttribute("src");
    $("firing-save").disabled = false;
    var status = $("firing-status");
    status.hidden = true;
    status.textContent = "";
  }

  /* Shrink and turn the chosen photo into a JPEG data URL before it is kept.
     A camera photo is much larger than it needs to be on this screen. */
  function shrinkPhoto(file) {
    return new Promise(function (resolve, reject) {
      if (!file) { reject(new Error("Choose a photo first.")); return; }
      if (file.type && file.type.indexOf("image/") !== 0) {
        reject(new Error("Choose a photo file."));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("That photo could not be read.")); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error("That photo could not be read.")); };
        img.onload = function () {
          try {
            var width = img.naturalWidth || img.width;
            var height = img.naturalHeight || img.height;
            if (!width || !height) throw new Error("empty photo");
            var max = 1600;
            var scale = Math.min(1, max / Math.max(width, height));
            var canvas = document.createElement("canvas");
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            var ctx = canvas.getContext("2d");
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            var dataUrl = canvas.toDataURL("image/jpeg", 0.8);
            var name = String(file.name || "").replace(/\.[^.]+$/, "") || "firing-photo";
            resolve({ name: name + ".jpg", dataUrl: dataUrl });
          } catch (err) {
            reject(new Error("That photo could not be read."));
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function firingCard(record, token) {
    var card = document.createElement("div");
    card.className = "firing-item";

    var head = document.createElement("div");
    head.className = "firing-head";
    var date = document.createElement("strong");
    date.textContent = record.date || "No date";
    head.appendChild(date);
    var meta = document.createElement("span");
    meta.className = "firing-meta";
    meta.textContent = [record.cone, record.atmosphere, record.surface]
      .filter(Boolean).join(" \u00b7 ");
    if (meta.textContent) head.appendChild(meta);
    card.appendChild(head);

    var defects = firings.splitDefects(record.defects);
    if (defects.length) {
      var defectLine = document.createElement("p");
      defectLine.className = "firing-defects";
      defectLine.textContent = "Defects: " + defects.join(", ");
      card.appendChild(defectLine);
    }
    if (record.notes) {
      var note = document.createElement("p");
      note.className = "firing-notes";
      note.textContent = record.notes;
      card.appendChild(note);
    }
    if (record.photoId) {
      var img = document.createElement("img");
      img.className = "firing-photo";
      img.hidden = true;
      img.alt = "Firing photo" + (record.date ? " from " + record.date : "");
      img.title = "Tap to open or close the photo";
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      function togglePhoto() { img.classList.toggle("open"); }
      img.addEventListener("click", togglePhoto);
      img.addEventListener("keydown", function (event) {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        togglePhoto();
      });
      card.appendChild(img);
      photos.get(record.photoId).then(function (dataUrl) {
        if (token !== firingListToken || !dataUrl) return;
        img.src = dataUrl;
        img.hidden = false;
      }).catch(function () { /* the firing still reads without its photo */ });
    }

    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "ghost";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", "Remove firing result" + (record.date ? " from " + record.date : ""));
    remove.addEventListener("click", function () { removeFiring(record.id); });
    card.appendChild(remove);
    return card;
  }

  function renderFirings() {
    var token = ++firingListToken;
    var list = $("firing-list");
    list.textContent = "";
    $("firing-needs-save").hidden = Boolean(state.id);
    $("firing-form").hidden = !state.id;
    if (!state.id) return;

    var records = firings.forRecipe(store, state.id).slice().sort(function (a, b) {
      var left = a.date || "";
      var right = b.date || "";
      if (left !== right) {
        if (!left) return 1;
        if (!right) return -1;
        return left < right ? 1 : -1;
      }
      return (Number(b.savedAt) || 0) - (Number(a.savedAt) || 0);
    });
    if (!records.length) {
      var empty = document.createElement("p");
      empty.className = "hint firing-empty";
      empty.textContent = "No firing results yet.";
      list.appendChild(empty);
      return;
    }
    records.forEach(function (record) { list.appendChild(firingCard(record, token)); });
  }

  function removeFiring(id) {
    var record = null;
    firings.forRecipe(store, state.id).forEach(function (entry) {
      if (entry.id === id) record = entry;
    });
    if (!record) return;
    var question = "Delete the firing result" +
      (record.date ? " from " + record.date : "") +
      (record.photoId ? " and its photo" : "") + "? This cannot be undone.";
    if (!window.confirm(question)) return;
    firings.remove(store, id);
    if (record.photoId) photos.remove(record.photoId).catch(function () { /* gone already */ });
    renderFirings();
  }

  function saveFiring() {
    if (firingSaving) return;
    if (!state.id) {
      setFiringStatus("Save the recipe first, then add a firing result.", true);
      return;
    }
    var date = $("firing-date").value.trim();
    var cone = $("firing-cone").value.trim();
    var atmosphere = $("firing-atmosphere").value.trim();
    var surface = $("firing-surface").value.trim();
    var defects = firings.splitDefects($("firing-defects").value);
    var notes = $("firing-notes").value.trim();
    var photo = pendingPhoto;
    if (!cone && !atmosphere && !surface && !defects.length && !notes && !photo) {
      setFiringStatus("Add a result, a note, or a photo first.", true);
      return;
    }
    var recipeId = state.id;
    var id = firings.newId();
    var photoId = photo ? id + "-photo" : "";
    var button = $("firing-save");
    firingSaving = true;
    button.disabled = true;
    setFiringStatus("Saving the firing \u2026", false);
    var stored = photo ? photos.put(photoId, photo.dataUrl) : Promise.resolve();
    stored.then(function () {
      try {
        firings.add(store, {
          id: id, recipeId: recipeId, date: date, cone: cone,
          atmosphere: atmosphere, surface: surface, defects: defects,
          notes: notes, photoId: photoId,
          photoName: photo ? photo.name : ""
        });
        try { recipes.touch(store, recipeId); } catch (err) { /* the firing is already kept */ }
      } catch (err) {
        if (photoId) photos.remove(photoId).catch(function () { /* nothing kept */ });
        throw err;
      }
    }).then(function () {
      firingSaving = false;
      button.disabled = false;
      resetFiringForm();
      renderFirings();
      renderRecipeList();
      setFiringStatus("Firing saved on this phone.", false);
    }, function () {
      firingSaving = false;
      button.disabled = false;
      if (photoId) photos.remove(photoId).catch(function () { /* nothing kept */ });
      setFiringStatus("Could not save the firing or photo on this phone.", true);
    });
  }

  /* Load the photos kept for the export. A photo that cannot be read is left
     out; the firing result still travels. */
  function collectFirings(saved) {
    var waiting = {};
    var jobs = [];
    saved.forEach(function (recipe) {
      var records = firings.forRecipe(store, recipe.id);
      if (!records.length) return;
      var photoById = {};
      waiting[recipe.id] = { records: records, photos: photoById };
      records.forEach(function (record) {
        if (!record.photoId) return;
        jobs.push(photos.get(record.photoId).then(function (dataUrl) {
          var photo = firings.photoFromDataUrl(dataUrl, record.photoName);
          if (photo) photoById[record.photoId] = photo;
        }).catch(function () { /* a missing photo does not stop the export */ }));
      });
    });
    return Promise.all(jobs).then(function () {
      var out = {};
      Object.keys(waiting).forEach(function (id) {
        out[id] = firings.exportList(waiting[id].records, waiting[id].photos);
      });
      return out;
    });
  }

  /* ---------- sending the recipes to the computer ---------- */

  function setExportStatus(text, isError) {
    var box = $("export-status");
    box.hidden = !text;
    box.textContent = text || "";
    box.classList.toggle("good", !isError);
  }

  /* One small file of the saved recipes. The desktop program reads it back. */
  function exportRecipes() {
    var saved = recipes.all(store);
    if (!saved.length) {
      setExportStatus("There are no saved recipes yet. Save one first.", true);
      return;
    }
    /* The desktop settles a repeat and a short total before it writes a
       recipe. Say so here, while the recipe is still easy to change. */
    var question = window.GlazeExport.question(saved, resolveMaterial);
    if (question && !window.confirm(question)) {
      setExportStatus("Export stopped. " + window.GlazeExport.problems(saved, resolveMaterial).join(" "), true);
      return;
    }
    var now = new Date();
    var name = window.GlazeExport.filename(now);
    setExportStatus("Preparing " + name + "\u2026", false);
    collectFirings(saved).then(function (firingData) {
      var text = window.GlazeExport.build(saved, library.current(store).source, now, firingData);
      var link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
      link.download = name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(function () { URL.revokeObjectURL(link.href); }, 5000);
      var firingCount = 0;
      Object.keys(firingData).forEach(function (key) { firingCount += firingData[key].length; });
      setExportStatus("Sent " + saved.length + " recipe" + (saved.length === 1 ? "" : "s") +
        (firingCount ? " with " + firingCount + " firing result" + (firingCount === 1 ? "" : "s") : "") +
        " as " + name + ". On an iPhone the file is in Files, in Downloads.");
    }).catch(function () {
      setExportStatus("Could not prepare the export. Try again.", true);
    });
  }

  /* The open recipe as plain text, for a message or a note app. */
  function copyRecipeText() {
    var text = recipes.asText(state);
    function done() { setExportStatus("Copied the recipe as text.", false); }
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var copied = false;
      try { copied = document.execCommand("copy"); } catch (err) { copied = false; }
      document.body.removeChild(area);
      if (copied) done();
      else setExportStatus("Could not copy. Select the text and copy it by hand.", true);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else {
      fallback();
    }
  }

  /* Ask the browser not to clear the saved recipes. */
  function protectStorage() {
    var line = $("storage-note");
    var kept = "This phone keeps the recipes. Export them now and then as a backup.";
    var unsure = "The phone may clear these recipes when space is low. Export them now and then to keep a copy.";
    function say(text) { line.textContent = text; }
    if (!navigator.storage || !navigator.storage.persist) { say(unsure); return; }
    navigator.storage.persisted()
      .then(function (already) {
        if (already) { say(kept); return null; }
        return navigator.storage.persist();
      })
      .then(function (allowed) {
        if (allowed === true) say(kept);
        else if (allowed === false) say(unsure);
      })
      .catch(function () { say(unsure); });
  }

  /* ---------- recipes and materials from the desktop ---------- */

  function setRecipeStatus(text, isError) {
    var box = $("recipe-status");
    box.hidden = !text;
    box.textContent = text || "";
    box.style.color = isError ? "#a02222" : "var(--brand)";
    box.style.background = isError ? "#fbeaea" : "var(--brand-soft)";
  }

  function importIncoming(incoming, sourceName) {
    var planned = window.GlazeDesktopImport.plan(recipes.all(store), incoming);
    var replaceChanged = false;
    if (planned.changed.length) {
      var count = planned.changed.length;
      replaceChanged = window.confirm(
        count + (count === 1 ? " saved recipe on this phone differs" : " saved recipes on this phone differ") +
        " from " + sourceName + ". Replace " + (count === 1 ? "it" : "them") +
        " with the file's copy?\n\nPress Cancel to keep the phone copies and still add new recipes."
      );
    }
    var result = window.GlazeDesktopImport.apply(store, planned, replaceChanged);
    renderRecipeList();
    protectStorage();
    return result;
  }

  function importSummary(result, sourceName) {
    var parts = [];
    if (result.added) parts.push(result.added + " recipe" + (result.added === 1 ? "" : "s") + " added");
    if (result.replaced) parts.push(result.replaced + " updated");
    if (result.same) parts.push(result.same + " already here");
    if (result.kept) parts.push(result.kept + " phone cop" + (result.kept === 1 ? "y" : "ies") + " kept");
    if (!parts.length) return "No saved recipes in " + sourceName + ".";
    return parts.join(", ") + ".";
  }

  function importRecipeFile(file) {
    setRecipeStatus("Reading " + file.name + " \u2026");
    file.text()
      .then(function (text) {
        var incoming = window.GlazeDesktopImport.parse(text);
        if (!incoming.length) {
          setRecipeStatus("That file has no recipes.", true);
          return;
        }
        var result = importIncoming(incoming, file.name);
        setRecipeStatus("Read " + file.name + ". " + importSummary(result, file.name));
      })
      .catch(function (err) {
        setRecipeStatus(err && err.message ? err.message : "That file could not be read.", true);
      });
  }

  function importFile(file) {
    if (!window.confirm(
      "Replace your material library with the one in " + file.name +
      "? Your saved recipes stay, unless you confirm replacing a copy that differs. You can go back to the built-in materials afterwards."
    )) {
      $("db-file").value = "";
      setStatus("Import cancelled. Nothing changed.");
      return;
    }
    setStatus("Reading " + file.name + " …");
    file.arrayBuffer()
      .then(function (buffer) {
        return window.GlazeDb.importDatabase(new Uint8Array(buffer));
      })
      .then(function (data) {
        setMaterials(data.materials);
        try {
          library.save(store, data.materials);
        } catch (err) { /* a big library may not fit; the screen still works */ }
        var incoming = window.GlazeDesktopImport.fromDatabase(data.recipes);
        var recipeResult = importIncoming(incoming, file.name);
        renderLibraryState();
        renderNumbers();
        setStatus("Imported " + data.materials.length + " materials from " +
          file.name + ". " + importSummary(recipeResult, file.name));
      })
      .catch(function (err) {
        setStatus(err && err.message ? err.message : "That file could not be read.", true);
      });
  }

  /* ---------- weigh mode ---------- */

  var weighTicks = {};

  function syncBatchFields() {
    $("batch-weight").value = state.batchWeight || "";
    $("batch-weight-unit").value = state.batchWeightUnit || "g";
    $("weigh-weight").value = state.batchWeight || "";
    $("weigh-unit").value = state.batchWeightUnit || "g";
  }

  function clearWeighTicks() {
    weighTicks = {};
  }

  function renderWeighProgress(plan) {
    var progress = $("weigh-progress");
    var done = 0;
    var weighed = 0;
    plan.rows.forEach(function (row) {
      if (weighTicks[row.index]) {
        done += 1;
        weighed += row.grams;
      }
    });
    var complete = plan.rows.length > 0 && done === plan.rows.length;
    progress.textContent = complete
      ? "All " + plan.rows.length + " weighed \u00b7 " + recipes.formatGrams(plan.totalGrams)
      : done + " of " + plan.rows.length + " weighed \u00b7 " +
        recipes.formatGrams(weighed) + " of " + recipes.formatGrams(plan.totalGrams);
    progress.classList.toggle("done", complete);
    $("weigh-reset").disabled = done === 0;
  }

  function weighRowElement(row, ready, gramsBasis, plan) {
    var label = document.createElement("label");
    var ticked = Boolean(weighTicks[row.index]);
    label.className = "weigh-row" + (ticked ? " ticked" : "");

    var box = document.createElement("input");
    box.type = "checkbox";
    box.className = "weigh-check";
    box.checked = ticked;
    box.disabled = !ready;
    box.addEventListener("change", function () {
      weighTicks[row.index] = box.checked;
      label.classList.toggle("ticked", box.checked);
      renderWeighProgress(plan);
    });

    var text = document.createElement("span");
    text.className = "weigh-name";
    var name = document.createElement("strong");
    name.textContent = row.name;
    text.appendChild(name);
    if (!gramsBasis) {
      var share = document.createElement("span");
      share.className = "weigh-share";
      share.textContent = (row.isAddition ? "+" : "") + row.amount + "%";
      text.appendChild(share);
    }

    var grams = document.createElement("strong");
    grams.className = "weigh-grams";
    grams.textContent = ready ? recipes.formatGrams(row.grams) : "\u2013";

    label.appendChild(box);
    label.appendChild(text);
    label.appendChild(grams);
    return label;
  }

  function renderWeigh() {
    if ($("weigh-screen").hidden) return;
    var gramsBasis = state.unit === "grams";
    var plan = recipes.weighRows(state, recipes.batchGrams(state.batchWeight, state.batchWeightUnit));
    var note = $("weigh-note");
    var progress = $("weigh-progress");
    var rowsBox = $("weigh-rows");
    var empty = plan.rows.length === 0;

    $("weigh-title").textContent = String(state.name || "").trim() || "Untitled recipe";
    $("weigh-target-fields").hidden = gramsBasis;
    $("weigh-empty").hidden = !empty;
    note.hidden = empty;
    progress.hidden = empty || !plan.ready;
    rowsBox.textContent = "";
    $("weigh-reset").disabled = empty || !plan.ready;

    if (empty) return;

    if (gramsBasis) {
      note.textContent = "This recipe is in grams. The amounts do not scale.";
    } else if (!plan.ready) {
      note.textContent = "Enter a target batch weight to see grams.";
    } else {
      note.textContent = "Base target: " + recipes.formatGrams(plan.targetGrams) +
        (plan.additionGrams > 0
          ? ". Additions add " + recipes.formatGrams(plan.additionGrams) + " on top."
          : ".");
    }

    var base = plan.rows.filter(function (row) { return !row.isAddition; });
    var additions = plan.rows.filter(function (row) { return row.isAddition; });
    base.forEach(function (row) {
      rowsBox.appendChild(weighRowElement(row, plan.ready, gramsBasis, plan));
    });
    if (base.length && additions.length) {
      var divider = document.createElement("p");
      divider.className = "weigh-divider";
      divider.textContent = "Additions (on top of the base)";
      rowsBox.appendChild(divider);
    }
    additions.forEach(function (row) {
      rowsBox.appendChild(weighRowElement(row, plan.ready, gramsBasis, plan));
    });
    if (plan.ready) renderWeighProgress(plan);
  }

  function openWeighMode() {
    if (state.unit === "percent" && !(Number(state.batchWeight) > 0)) {
      state.batchWeight = 1000;
      state.batchWeightUnit = "g";
      saveDraft();
    }
    clearWeighTicks();
    syncBatchFields();
    $("weigh-screen").hidden = false;
    document.body.classList.add("weighing");
    renderWeigh();
    $("weigh-screen").focus();
  }

  function closeWeighMode() {
    $("weigh-screen").hidden = true;
    document.body.classList.remove("weighing");
    $("weigh-open").focus();
  }

  /* ---------- start ---------- */

  /* ---------- a newer version on the server ---------- */

  var hadController = false;

  function showUpdateNote() {
    $("update-note").hidden = false;
  }

  /* Ask the worker to compare the files it keeps with the server, and to
     download the newer ones. It answers when that work is done. */
  function askForUpdate() {
    if (!navigator.onLine) return;
    var worker = navigator.serviceWorker.controller;
    if (!worker) return;
    var channel = new MessageChannel();
    var settled = false;
    function settle(updated) {
      if (settled) return;
      settled = true;
      if (updated) showUpdateNote();
    }
    channel.port1.onmessage = function (event) {
      settle(Boolean(event.data && event.data.updated));
    };
    worker.postMessage({ type: "CHECK_VERSION" }, [channel.port2]);
    window.setTimeout(function () { settle(false); }, 20000);
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "127.0.0.1" && location.hostname !== "localhost") return;

    hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener("controllerchange", function () {
      /* A newer worker took over, and it keeps the newer files. The first
         worker on a first visit is not a new version. */
      if (hadController) showUpdateNote();
      hadController = true;
    });

    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
      .then(function (registration) {
        /* Ask the server for a newer worker each time the app opens. */
        registration.update().catch(function () { /* no signal */ });
        askForUpdate();
      })
      .catch(function () { /* the offline copy is a bonus */ });

    /* The app may stay open for days: look again when it comes back. */
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") askForUpdate();
    });
    window.addEventListener("online", askForUpdate);

    $("update-reload").addEventListener("click", function () { location.reload(); });
  }

  function showInstallHint() {
    var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
    $("install-hint").hidden = Boolean(standalone);
  }

  function start() {
    setMaterials(library.current(store).list);

    var draft = readJson(DRAFT_KEY, null);
    if (draft && Array.isArray(draft.items)) state = draft;
    state.unit = state.unit === "grams" ? "grams" : "percent";
    $("name").value = state.name || "";
    $("cone").value = state.cone || "";
    $("notes").value = state.notes || "";
    $("tags").value = state.tags || "";
    clearWeighTicks();
    syncBatchFields();
    $("delete").hidden = !state.id;

    $("name").addEventListener("input", function () {
      state.name = $("name").value;
      saveDraft();
    });
    $("cone").addEventListener("input", function () {
      state.cone = $("cone").value;
      saveDraft();
    });
    $("notes").addEventListener("input", function () {
      state.notes = $("notes").value;
      saveDraft();
    });
    $("tags").addEventListener("input", function () {
      state.tags = $("tags").value;
      saveDraft();
    });
    $("batch-weight").addEventListener("input", function () {
      state.batchWeight = Number($("batch-weight").value) || 0;
      clearWeighTicks();
      $("weigh-weight").value = $("batch-weight").value;
      saveDraft();
      if (!$("weigh-screen").hidden) renderWeigh();
    });
    $("batch-weight-unit").addEventListener("change", function () {
      state.batchWeightUnit = $("batch-weight-unit").value;
      clearWeighTicks();
      $("weigh-unit").value = state.batchWeightUnit;
      saveDraft();
      if (!$("weigh-screen").hidden) renderWeigh();
    });
    $("add").addEventListener("click", function () {
      addItem($("search").value.trim());
      $("search").value = "";
      $("search").focus();
    });
    $("search").addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;
      event.preventDefault();
      addItem($("search").value.trim());
      $("search").value = "";
    });
    $("new-recipe").addEventListener("click", newRecipe);
    $("export-recipes").addEventListener("click", exportRecipes);
    $("copy-recipe").addEventListener("click", copyRecipeText);
    $("save").addEventListener("click", saveRecipe);
    $("delete").addEventListener("click", deleteRecipe);
    $("restore-materials").addEventListener("click", restoreBuiltIn);
    $("db-file").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (file) importFile(file);
      event.target.value = "";
    });
    $("recipe-file").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (file) importRecipeFile(file);
      event.target.value = "";
    });
    $("weigh-open").addEventListener("click", openWeighMode);
    $("weigh-close").addEventListener("click", closeWeighMode);
    $("weigh-reset").addEventListener("click", function () {
      clearWeighTicks();
      renderWeigh();
    });
    $("weigh-weight").addEventListener("input", function () {
      state.batchWeight = Number($("weigh-weight").value) || 0;
      $("batch-weight").value = state.batchWeight || "";
      clearWeighTicks();
      saveDraft();
      renderWeigh();
    });
    $("weigh-unit").addEventListener("change", function () {
      state.batchWeightUnit = $("weigh-unit").value;
      $("batch-weight-unit").value = state.batchWeightUnit;
      clearWeighTicks();
      saveDraft();
      renderWeigh();
    });
    $("firing-photo").addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      var token = ++firingPhotoToken;
      pendingPhoto = null;
      var preview = $("firing-photo-preview");
      preview.hidden = true;
      preview.removeAttribute("src");
      setFiringStatus("Preparing the photo \u2026", false);
      shrinkPhoto(file).then(function (photo) {
        if (token !== firingPhotoToken) return;
        pendingPhoto = photo;
        preview.src = photo.dataUrl;
        preview.hidden = false;
        setFiringStatus("Photo ready. Press Save firing to keep it.", false);
      }, function (err) {
        if (token !== firingPhotoToken) return;
        setFiringStatus(err && err.message ? err.message : "That photo could not be read.", true);
      });
    });
    $("firing-save").addEventListener("click", saveFiring);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !$("weigh-screen").hidden) closeWeighMode();
    });

    if (!state.items.length) state.items.push({ name: "", amount: 0, isAddition: false });
    resetFiringForm();
    renderRows();
    renderNumbers();
    renderRecipeList();
    renderFirings();
    renderLibraryState();
    showInstallHint();
    protectStorage();
    registerServiceWorker();
  }

  document.addEventListener("DOMContentLoaded", start);
})();
