"""
Draw the Home Screen icons.

An iPhone uses a 180x180 PNG for the Home Screen. A 512x512 one is kept for
other browsers and for the manifest.

The mark is a bowl of glaze seen from above: a cream rim around a brand-coloured
circle. Drawn by hand, so the project needs no image library.

    python tools/make_icons.py
"""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

BRAND = (31, 59, 52)
CREAM = (245, 243, 238)
SUPERSAMPLE = 4
OUT = Path(__file__).resolve().parent.parent / "icons"


def coverage(x: float, y: float, size: float) -> int:
    """Which colour a point takes: 0 is brand, 1 is cream."""
    cx = cy = size / 2
    r = math.hypot(x - cx, y - cy)
    bowl = size * 0.38
    rim = size * 0.30
    if r <= rim:
        return 0
    if r <= bowl:
        return 1
    return 0


def rows(size: int):
    step = 1.0 / SUPERSAMPLE
    for y in range(size):
        row = bytearray()
        for x in range(size):
            hits = 0
            for sy in range(SUPERSAMPLE):
                for sx in range(SUPERSAMPLE):
                    hits += coverage(x + (sx + 0.5) * step, y + (sy + 0.5) * step, size)
            share = hits / (SUPERSAMPLE * SUPERSAMPLE)
            row.extend(
                round(brand + (cream - brand) * share)
                for brand, cream in zip(BRAND, CREAM)
            )
            row.append(255)
        yield bytes(row)


def write_png(path: Path, size: int) -> None:
    body = b"".join(b"\x00" + row for row in rows(size))

    def chunk(kind: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + kind
            + data
            + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
        )

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    path.write_bytes(
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(body, 9))
        + chunk(b"IEND", b"")
    )


def main() -> None:
    OUT.mkdir(exist_ok=True)
    for size in (180, 512):
        path = OUT / f"icon-{size}.png"
        write_png(path, size)
        print(f"{path.name}: {size}x{size}, {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
