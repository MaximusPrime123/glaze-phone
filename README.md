# Phone Glaze Analyzer

A version of the Ceramic Glaze Analyzer that runs on an iPhone, in Safari, and
works offline. Add it to the Home Screen and it opens like an app.

This is a new project. It is not a copy of the desktop code: the desktop app is
built on Qt, which no iPhone app can run. This app repeats the parts that matter
on a phone and reads the desktop database, so the real recipes and materials
come across.

## What works now

- **Your real library.** Choose `glaze_analyzer.db` from the desktop program's
  `data` folder, and the app reads it: all materials with their oxide analyses,
  and every recipe with its amounts. It asks before your materials are
  replaced, adds the recipes to the saved list, and offers **Use the built-in
  materials again** so the 87 built-in ones are never lost. Choosing the same
  file again updates those recipes instead of making copies.
- The 87 seeded materials, searchable, until a database is chosen.
- A recipe: name, cone, material rows with amounts, and additions.
- The chemistry: as-fired oxide percentages, the unity formula, Si:Al and the
  COE estimate. The numbers match the desktop app.
- Recipes saved in the browser, plus the open draft.
- Offline use, once the page has been loaded a first time.

## Not built yet

- Firing history, tests, kilns, photos, stock, suppliers and the buy list.
- Printing, PDF export and Glazy import and export.
- Writing back to the desktop database. The phone copy is a copy.
- Deleting a recipe on the phone does not delete it on the desktop.
- Tags, notes and the batch weight are read only where the screen shows them.
- Icons. The Home Screen uses a screenshot until a 180 px icon is added.

## Run it on this computer

Any static file server works. From this folder:

```
python -m http.server 8765
```

Then open <http://127.0.0.1:8765/>.

## Put it on the iPhone

An iPhone installs a web app from an **https** address, so the folder must be
hosted first: GitHub Pages, Netlify, Cloudflare Pages and similar serve a static
folder for free. Then, in iPhone Safari:

1. Open the address.
2. Tap the Share button.
3. Tap **Add to Home Screen**.

The service worker keeps the files on the phone, so the app opens with no
signal after the first visit.

## Getting your desktop recipes across

1. On the computer, close the desktop program (so its database is not mid-write).
2. Copy `data\glaze_analyzer.db` to the phone: AirDrop, OneDrive, email to
   yourself, or the Files app.
3. In the phone app, under **Your desktop database**, choose the file.

The file is read in the browser. Nothing is uploaded anywhere.

## Tests

```
python tools/run_tests.py
```

This serves the folder on a free local port and opens `tests/index.html` in
headless Edge, because the SQLite library needs a web address rather than a
file. It prints every check and exits non-zero on a failure.

The database checks use `tests/fixtures/desktop.db`, a real file the desktop app
wrote: 87 materials and one recipe with four materials and one colorant. Rebuild
it with `python tools/make_fixture.py`.

## Files

```
index.html                   the one screen
app.css                      the look, sized for a phone
app.js                       the screen logic
core/chemistry.js            UMF, Si:Al and COE, ported from the desktop core
core/recipes.js              saving and loading recipes (no page, no browser)
core/library.js              which material library is in use, and the way back
core/dbfile.js               reading a desktop .db with sql.js
data/materials.js            the 87 seeded materials, generated
vendor/sql-wasm.js, .wasm    SQLite for the browser (sql.js 1.10.3, MIT licence)
vendor/README.md             where that library comes from
manifest.webmanifest         name, colours, standalone display
sw.js                        the service worker: offline cache
tests/index.html             every check
tests/fixtures/desktop.db    a small desktop database, for the import checks
tools/run_tests.py           runs the checks in headless Edge
tools/export_materials.py    rebuilds data/materials.js from the desktop project
tools/make_fixture.py        rebuilds the fixture database
```

## Regenerating the material library

`data/materials.js` comes from the desktop project's `core/seed_data.py`:

```
python tools/export_materials.py
```

This is only the starting library. A chosen database replaces it on the phone.
