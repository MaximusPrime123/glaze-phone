"""
Run the browser tests and print their result.

The tests need a web address rather than a file: the SQLite library fetches its
.wasm file, and browsers refuse that from file://. This script serves the
project folder on 127.0.0.1, opens tests/index.html in headless Edge, reads the
lines the page wrote, prints them and sets the exit code.

    python tools/run_tests.py
"""

from __future__ import annotations

import functools
import http.server
import re
import socketserver
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGE = "tests/index.html"
EDGE_PATHS = [
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    Path("/usr/bin/microsoft-edge"),
    Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
]
LINE_RE = re.compile(r'<div class="(pass|fail|head|result)">([^<]*)</div>')
RESULT_RE = re.compile(r"RESULT (\d+) passed, (\d+) failed")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):  # no server chatter in the test output
        pass


def find_edge() -> Path | None:
    return next((path for path in EDGE_PATHS if path.is_file()), None)


def main() -> int:
    edge = find_edge()
    if edge is None:
        print("Edge was not found. Set EDGE_PATHS in this script to its path.")
        return 1

    handler = functools.partial(Quiet, directory=str(ROOT))
    with socketserver.TCPServer(("127.0.0.1", 0), handler) as server:
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f"http://127.0.0.1:{port}/{PAGE}"
        result = subprocess.run(
            [
                str(edge),
                "--headless=new",
                "--disable-gpu",
                "--virtual-time-budget=10000",
                "--dump-dom",
                url,
            ],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=180,
        )
        server.shutdown()

    dom = result.stdout or ""
    if not dom:
        print("The browser printed no page. Its output was:")
        print(result.stderr[-800:])
        return 1

    for kind, text in LINE_RE.findall(dom):
        print(text)

    match = RESULT_RE.search(dom)
    if not match:
        print("No RESULT line: the page did not finish its checks.")
        return 1
    return 0 if int(match.group(2)) == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
