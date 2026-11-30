# -*- coding: utf-8 -*-
"""Single, self-contained server for the standalone Web acceptance build.

Serves the `web/` directory (polyfill + game + acceptance台) on
http://127.0.0.1:9234/, and proxies /mix-game/... to the local CDN mirror
(cdn_mirror/mix-game/) so the game can load its bundles/resources without any
external server. This replaces the old split serve_cdn.py (9234) + serve_web.py
(9235) with one process on the port the game's EnvConf already points to
(http://127.0.0.1:9234/mix-game/).

Run:  python web/serve.py
"""
import os
import ssl
import sys
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = HERE                                  # web/ (index.html, wx-polyfill.js, game.js, ...)
MIRROR = os.path.join(os.path.dirname(HERE), "cdn_mirror")  # repo/cdn_mirror  (URL "/mix-game/..." maps here)
PORT = 9234

MIME = {
    ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
    ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
    ".webp": "image/webp", ".astc": "application/octet-stream", ".bin": "application/octet-stream",
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".ttf": "font/ttf",
    ".ccon": "application/octet-stream", ".atlas": "text/plain", ".wasm": "application/wasm",
    ".txt": "text/plain", ".map": "application/json", ".css": "text/css",
}
# Keep default TLS verification (no CERT_NONE) — the mirror is local anyway.
sslctx = ssl.create_default_context()


def _safe_join(root, path):
    """Join `path` under `root` and require the result to stay inside `root`
    (realpath + prefix check), preventing path traversal via '..' or siblings
    that merely share a string prefix."""
    root = os.path.realpath(root)
    fn = os.path.realpath(os.path.join(root, path.replace("/", os.sep)))
    if fn != root and not fn.startswith(root + os.sep):
        return None
    return fn


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stdout.write("[web] %s\n" % (fmt % args))

    def _resolve(self, path):
        # CDN mirror resources.
        if path.startswith("/mix-game/"):
            fn = _safe_join(MIRROR, path.lstrip("/"))
            if fn and os.path.isfile(fn):
                return fn, "mirror"
            return None, None
        # Web build files.
        fn = _safe_join(ROOT, path.lstrip("/") or "index.html")
        if fn and os.path.isfile(fn):
            return fn, "web"
        return None, None

    def _send(self, fn, src):
        ext = os.path.splitext(fn)[1].lower()
        ctype = MIME.get(ext, "application/octet-stream")
        with open(fn, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        fn, src = self._resolve(self.path)
        if not fn:
            self.send_error(404, "not found: " + self.path)
            return
        self._send(fn, src)

    def do_HEAD(self):
        fn, src = self._resolve(self.path)
        if not fn:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Length", str(os.path.getsize(fn)))
        self.send_header("Content-Type", MIME.get(os.path.splitext(fn)[1].lower(), "application/octet-stream"))
        self.end_headers()


if __name__ == "__main__":
    os.makedirs(ROOT, exist_ok=True)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("Standalone Web build: http://127.0.0.1:%d/" % PORT)
    print("  index (game)      -> http://127.0.0.1:%d/" % PORT)
    print("  acceptance台       -> http://127.0.0.1:%d/acceptance.html" % PORT)
    print("  mirror resources   -> /mix-game/ (-> %s)" % MIRROR)
    print("Ctrl+C to stop.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")
