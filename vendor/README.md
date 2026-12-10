# vendor

`sql-wasm.js` and `sql-wasm.wasm` are **sql.js 1.10.3**: SQLite compiled to run
in a browser. Project: <https://github.com/sql-js/sql.js>

Licence: MIT.

They are kept in this folder, not loaded from a web address, so the app works
with no signal and nothing is fetched from another site.

To update: download both files from the same sql.js release, replace them, and
run `python tools/run_tests.py`. The database checks use them, so a broken pair
shows up at once.
