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
  replaced, adds new recipes to the saved list, and offers **Use the built-in
  materials again** so the built-in ones are never lost. Choosing the same
  file again leaves unchanged recipes alone. If a saved recipe on the phone
  differs from the file, the app asks before replacing it.
- **Recipes from the desktop app.** Choose the desktop's
  `desktop-recipes-YYYY-MM-DD.json` file under **Recipes from the desktop**.
  New recipes are added, unchanged copies are left alone, and the app asks
  before replacing a saved copy that differs. The file carries no materials;
  use the database above if the phone does not know your materials yet.
- The 89 seeded materials, searchable, until a database is chosen.
- A row can name a material by any of its other names. `Silica 400 mesh`
  counts as `Silica`, and the suggestions offer every name a material
  answers to, as the desktop does.
- A recipe: name, cone, material rows with amounts, and additions.
- The chemistry: as-fired oxide percentages, the unity formula, Si:Al and the
  COE estimate. The numbers match the desktop app.
- Recipes saved in the browser, plus the open draft.
- **Export to the computer.** **Export…** in the Saved recipes card writes every
  phone recipe to one small file, `phone-recipes-YYYY-MM-DD.json`. Each recipe
  in it names its unit, `grams` or `percent`, so a fixed-gram recipe comes back
  to the computer as a gram recipe, not as the same numbers read as
  percentages. It also carries the recipe's **Notes**, **Tags** and **Batch
  weight** (with its unit, `g`, `kg`, `lb` or `oz`), so one edited here is not
  blank when the computer reads the file. It also carries each recipe's firing
  results, with their photos, so the desktop can bring them back. Tags are cleaned the way the desktop
  cleans them (trimmed, lower-case, no repeats, `blue,matte`), so a round trip
  does not change them. Before it writes the file it checks every saved
  recipe: a material written twice (including two names for the same
  material, such as `Silica` and `Silica 400 mesh`, or a different
  capitalisation), or a percent recipe whose base rows do not add up to 100,
  is named, and the export asks before it goes on, so the
  file can be right before it reaches the computer. The same two checks run
  under the material rows while you type, so a recipe can be fixed before it
  is saved. A material listed twice gets an **Add the amounts into one row**
  button, which adds the two amounts and keeps the other rows where they
  are. On an iPhone the file lands in Files, in Downloads.
- **Weigh mode.** Open **Weigh batch** under the material rows to scale a
  percent recipe to a target batch weight. Each material shows its grams, with
  additions on top of the base. Tap a row to tick it off; the progress line
  counts rows and grams. **Reset ticks** starts again. A gram recipe shows its
  amounts as written. Ticks are not saved; closing the view starts fresh.
- **Firing results and photos.** Save a recipe, then use **Firing results** to
  add a firing: date, cone fired, atmosphere, surface result, defects, notes
  and a photo. The photo is shrunk on the phone and kept offline: firing
  records in phone storage and photos in IndexedDB, with a localStorage
  fallback. Firing results show under the recipe with their photo; tap the
  photo to open or close it. **Remove** asks first, then deletes one firing and
  its photo. **Delete** asks first when the recipe has firing results, then
  deletes the recipe, its firing results and their photos. Adding a firing also
  marks the recipe as changed, so the desktop accepts new firing results for a
  recipe whose rows did not change. **Export…** includes each recipe's firing
  results and photos. The desktop import writes each new one as a firing test
  with its photo in the recipe folder; importing the same file again does not
  add it twice.
- The saved list shows each recipe's tags, batch size and the first line of its
  note. **Copy as text** puts the recipe, its tags, batch size and note on the
  clipboard.
- **Storage protection.** The app asks the browser to keep its saved recipes,
  and says so when the browser may clear them.
- Offline use, once the page has been loaded a first time.

## Not built yet

- Kiln loads, test records, stock, suppliers and the buy list. Firing results
  can be added and removed on the phone, but not edited, and a firing removed
  on the phone is not removed on the desktop.
- Printing, PDF export and Glazy import and export.
- Deleting a recipe on the phone does not delete it on the desktop.
- Tags, notes and the batch weight are edited in the top card (or by the
  weigh target), shown in the saved list and copied with the recipe. The
  chemistry does not use them.

## Run it on this computer

Any static file server works. From this folder:

```
python -m http.server 8765
```

Then open <http://127.0.0.1:8765/>.

## Put it on GitHub Pages

The folder is a plain website, and GitHub will serve it free, over https. Pages
serves one repository at a time, so this folder needs its own repository. It
must be public: private repositories need a paid GitHub plan for Pages.

Do these steps once.

**On GitHub**

1. Make a new repository. Name it `glaze-phone`. Set it to **Public**. Do not
   add a README, a licence or a .gitignore: this folder already has its own.
2. Open the repository, then **Settings**, then **Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
4. Set **Branch** to `master`, set the folder to `/ (root)`, and press **Save**.
5. Wait one or two minutes. The page shows the address when the site is live:
   `https://maximusprime123.github.io/glaze-phone/`

If **Save** stays grey after you choose `master` and `/ (root)`, the page has
not seen a change. Two quick tries:

- set the folder to `/docs`, then back to `/ (root)`;
- set the branch to **None**, then back to `master`.

If it is still grey, set the source with the GitHub API instead. This needs a
token with the `repo` scope (classic) or **Pages: Read and write** (fine-grained):

```
curl -X PUT -H "Authorization: Bearer TOKEN" -H "Accept: application/vnd.github+json"   https://api.github.com/repos/MaximusPrime123/glaze-phone/pages   -d '{"source":{"branch":"master","path":"/"}}'
```

A `404` means the site is not made yet: change `PUT` to `POST` and run it
again. The site builds on its own after that.

**On this computer**, in `phone_glaze_analyzer`, send the files up. Use your own
GitHub name if it is not `MaximusPrime123`:

```
git remote add origin https://github.com/MaximusPrime123/glaze-phone.git
git push -u origin master
```

Git asks for your GitHub name and a password. GitHub does not take your normal
password here: make a personal access token on GitHub (Settings, Developer
settings, Personal access tokens, Fine-grained tokens) and use it as the
password.

**On the iPhone**

1. In Safari, open `https://maximusprime123.github.io/glaze-phone/`.
2. Tap the Share button.
3. Tap **Add to Home Screen**.

Pages gives the site https by itself, so you set up no certificate. The service
worker keeps the files on the phone after the first visit, so the app then opens
with no signal.

When you change a file later, push again. Pages updates in about a minute. Each
time the app opens, and each time you bring it back to the screen, it asks the
server whether it has newer files. When it does, the app downloads them and
shows **A newer version is ready.** with a **Reload** button. Tap **Reload** to
use the new version. Until then the app keeps working, with or without signal.

## Getting your desktop recipes across

**Recipes only, as a JSON file.** On the computer, open **File → Import phone
recipes…** and press **Send my recipes to the phone…**. Save
`desktop-recipes-YYYY-MM-DD.json` and send that file to the phone. In the phone
app, under **Recipes from the desktop**, tap the file box and choose the JSON
file. The phone adds recipes that are new and keeps recipes already on the
phone; when a saved copy on the phone differs from the file, it asks before
replacing that copy. The file carries recipe names, rows, cone, notes, tags and
batch size, not material analyses; use the database below if the phone does not
yet know your materials.

**Database and materials.** On the computer, close the desktop program, so the
database is not mid-write. Send `data\glaze_analyzer.db` to the phone by one of
these ways.

**Email.** Right-click `data\glaze_analyzer.db`, choose **Send to**, then
**Mail recipient**, and send it to your own address. On the phone, open the
mail, tap the attachment, tap **Share**, tap **Save to Files**, and choose
**On My iPhone**.
**OneDrive or iCloud Drive.** Copy the file into your OneDrive or iCloud
Drive folder on the computer. On the phone, open that app, tap the file, then
**Share**, then **Save to Files**.

In the phone app, under **Your desktop database**, tap **Choose File**, then
**Browse**, then the folder you saved the file in. Choose `glaze_analyzer.db`.
The app asks before your materials are replaced; your saved recipes stay,
unless you confirm replacing a copy that differs.

The file is about 200 KB, so mail is fine. The picker may open on
**Recents**: tap **Browse** to reach the Files app.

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
it with `python tools/make_fixture.py`. The screen checks load the real page in
a frame and choose `tests/fixtures/desktop-recipes-2026-12-16.json` under
**Recipes from the desktop**, covering the add path and both answers to the
changed-copy question. They also open **Weigh batch** on a percent recipe,
check grams at 1000 g and 2 kg, tick rows, reset the ticks, and close the
view. The firing checks load a saved recipe, add a firing with a photo, check
that both are kept offline, and remove it again.

## Files

```
index.html                   the one screen
app.css                      the look, sized for a phone
app.js                       the screen logic
core/chemistry.js            UMF, Si:Al and COE, ported from the desktop core
core/recipes.js              saving and loading recipes (no page, no browser)
core/firings.js              firing records kept on the phone and their export shape
core/photo_store.js          offline firing photos (IndexedDB with a fallback)
core/library.js              which material library is in use, and the way back
core/export.js               the recipe file for the computer, and its checks
core/match.js                matching material names and aliases
core/desktop_import.js       desktop recipe file and database recipes -> saved list
core/update.js               compares the kept files with the server
core/dbfile.js               reading a desktop .db with sql.js
data/materials.js            the 89 seeded materials, generated
vendor/sql-wasm.js, .wasm    SQLite for the browser (sql.js 1.10.3, MIT licence)
vendor/README.md             where that library comes from
icons/icon-180.png           the Home Screen icon (180x180)
icons/icon-512.png           the large icon, for the manifest
.nojekyll                    tells GitHub Pages to serve the files as they are
manifest.webmanifest         name, colours, standalone display
sw.js                        the service worker: offline cache and update check
tests/index.html             every check
tests/fixtures/desktop.db    a small desktop database, for the import checks
tests/fixtures/desktop-recipes-2026-12-16.json  a desktop recipe file, for the screen checks
tools/run_tests.py           runs the checks in headless Edge
tools/export_materials.py    rebuilds data/materials.js from the desktop project
tools/make_fixture.py        rebuilds the fixture database
tools/make_icons.py          redraws the icons
```

## Regenerating the material library

`data/materials.js` comes from the desktop project's `core/seed_data.py`:

```
python tools/export_materials.py
```

This is only the starting library. A chosen database replaces it on the phone.
