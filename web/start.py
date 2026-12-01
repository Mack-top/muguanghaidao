"""Checked local launcher; stdlib only. Run: python web/start.py."""
import json
from pathlib import Path
import sys
import threading
import urllib.request
import webbrowser

import serve


def check_files():
    root = Path(__file__).resolve().parents[1]
    required = ["web/index.html", "web/acceptance.html", "web/wx-polyfill.js",
                "web/game.js", "web/subpackages/script/game.js",
                "cdn_mirror/_manifest.json"]
    missing = [name for name in required if not (root / name).is_file()]
    if missing:
        raise RuntimeError("Incomplete checkout. Missing: " + ", ".join(missing))


def is_ready(base):
    # Never use system HTTP proxies to probe the loopback service.
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(base + "/__local_health", timeout=3) as response:
            data = json.loads(response.read(4096))
        return data.get("service") == "muguanghaidao-web" and data.get("version") == 1
    except (OSError, ValueError):
        return False


def open_board(base):
    url = base + "/acceptance.html"
    print("Ready. Game: " + base + "/", flush=True)
    print("Acceptance board: " + url, flush=True)
    print("Keep the server console open. Ctrl+C stops the service.", flush=True)
    try:
        if not webbrowser.open(url):
            print("Browser did not open; copy the URL above.", flush=True)
    except webbrowser.Error as exc:
        print("Open the URL manually: " + str(exc), flush=True)


def main():
    check_files()
    base = "http://127.0.0.1:%d" % serve.PORT
    try:
        server = serve.ThreadingHTTPServer((serve.HOST, serve.PORT), serve.Handler)
    except OSError as exc:
        if is_ready(base):
            print("Reusing the running Web acceptance server.", flush=True)
            open_board(base)
            return 0
        raise RuntimeError("Cannot start Web server on %s:%d: %s\n"
                           "Port may be occupied (including serve_cdn.py), or binding denied. "
                           "Stop the conflicting service and retry."
                           % (serve.HOST, serve.PORT, exc)) from exc
    worker = threading.Thread(target=server.serve_forever, daemon=True)
    worker.start()
    try:
        if not is_ready(base):
            raise RuntimeError("Server bound the port but HTTP readiness failed. "
                               "Check MGHD_HOST (must accept loopback) and local firewall.")
        open_board(base)
        while worker.is_alive():
            worker.join(1)
    except KeyboardInterrupt:
        print("\nStopped.", flush=True)
    finally:
        server.shutdown()
        server.server_close()
        worker.join(timeout=5)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("\nSTART FAILED: " + str(exc), file=sys.stderr, flush=True)
        sys.exit(1)
