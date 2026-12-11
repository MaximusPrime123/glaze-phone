"""
Build tests/fixtures/desktop.db: a small desktop database, for the import test.

It is a real database made by the desktop app's own code -- the schema, the 87
seeded materials and one recipe with four materials and one colorant -- so the
test proves the importer against the file the desktop app really writes.

Run from either project:

    python tools/make_fixture.py
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PHONE_ROOT = HERE.parent
DEFAULT_DESKTOP = PHONE_ROOT.parent / "glaze_analyzer"
TARGET = PHONE_ROOT / "tests" / "fixtures" / "desktop.db"

BASE = [("Custer Feldspar", 35), ("Silica", 25), ("Whiting", 20), ("EPK Kaolin", 20)]


def main(argv: list[str]) -> int:
    desktop = Path(argv[1]).resolve() if len(argv) > 1 else DEFAULT_DESKTOP
    if not (desktop / "core" / "models.py").is_file():
        print(f"No core/models.py in {desktop}")
        return 1

    sys.path.insert(0, str(desktop))
    from core.database import init_db  # noqa: E402
    from core.models import Recipe, add_recipe, add_recipe_item, get_material_by_name  # noqa: E402
    from core.seed import seed_materials  # noqa: E402

    TARGET.parent.mkdir(parents=True, exist_ok=True)
    if TARGET.exists():
        TARGET.unlink()

    conn = init_db(TARGET)
    inserted, _ = seed_materials(conn)
    recipe_id = add_recipe(conn, Recipe(
        id=None,
        name="Cone 6 Clear",
        target_cone="cone 6",
        notes="Fired well at cone 6.",
        tags="clear, glossy",
        batch_weight=2000.0,
        batch_weight_unit="g",
    ))
    for name, amount in BASE:
        material = get_material_by_name(conn, name)
        add_recipe_item(conn, recipe_id, material.id, amount, "percent", False)
    colorant = get_material_by_name(conn, "Cobalt Oxide")
    add_recipe_item(conn, recipe_id, colorant.id, 1, "percent", True)
    conn.commit()
    conn.close()

    print(f"Wrote {TARGET} ({inserted} materials, 1 recipe)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
