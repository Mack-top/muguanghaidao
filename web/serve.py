# -*- coding: utf-8 -*-
"""Single, self-contained server for the standalone Web acceptance build.

Serves the `web/` directory (polyfill + game + acceptance台) on
http://127.0.0.1:9234/ (or 0.0.0.0 for container/preview environments), and
maps /mix-game/... onto the local CDN mirror (cdn_mirror/mix-game/) so the
game can load its bundles/resources without any external server. This
replaces the old split serve_cdn.py (9234) + serve_web.py (9235) with one
process on the port the game's EnvConf already points to
(http://127.0.0.1:9234/mix-game/).

Run:  python web/serve.py            # binds 0.0.0.0 by default
      MGHD_HOST=127.0.0.1 python web/serve.py   # local-only
      MGHD_PORT=9235 python web/serve.py        # custom port

Features (2026-11-30 audit round):
  * query-string tolerant resolution (/path?a=b) and percent-decoding
  * path traversal guard (realpath containment) on both roots
  * conditional requests: ETag + Last-Modified -> 304 (saves re-downloading
    the 2.46MB engine and the 174MB mirror on every reload)
  * gzip for text assets (html/js/json/css/txt) when the client allows it
  * no-sniff header; HEAD support; keep-alive (HTTP/1.1)
"""
import gzip
import os
import sys
import hashlib
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = HERE                                                  # web/ (index.html, wx-polyfill.js, game.js, ...)
MIRROR = os.path.join(os.path.dirname(HERE), "cdn_mirror")   # repo/cdn_mirror (URL "/mix-game/..." maps here)
FALLBACK = os.path.join(os.path.dirname(HERE), "local_fallback")  # 本地占位层(明确标注,非原厂资料)
PORT = int(os.environ.get("MGHD_PORT", "9234"))
HOST = os.environ.get("MGHD_HOST", "0.0.0.0")

MIME = {
    ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
    ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
    ".webp": "image/webp", ".astc": "application/octet-stream", ".bin": "application/octet-stream",
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".ttf": "font/ttf",
    ".ccon": "application/octet-stream", ".atlas": "text/plain", ".wasm": "application/wasm",
    ".txt": "text/plain", ".map": "application/json", ".css": "text/css",
    ".svg": "image/svg+xml", ".ico": "image/x-icon",
}
# Text types eligible for gzip transfer encoding.
GZIP_TYPES = {".html", ".js", ".json", ".css", ".txt", ".atlas", ".map", ".svg"}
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

    def _resolve(self, raw_path):
        # Strip query string and fragment, percent-decode the path.
        path = urllib.parse.urlsplit(raw_path).path
        path = urllib.parse.unquote(path)
        # CDN mirror resources.
        if path.startswith("/mix-game/"):
            fn = _safe_join(MIRROR, path.lstrip("/"))
            if fn and os.path.isfile(fn):
                return fn, "mirror"
            # 本地占位层(明确标注的非原厂图)，不联网。
            fb = _safe_join(FALLBACK, path.lstrip("/"))
            if fb and os.path.isfile(fb):
                return fb, "fallback"
            return None, None
        # Web build files.
        fn = _safe_join(ROOT, path.lstrip("/") or "index.html")
        if fn and os.path.isfile(fn):
            return fn, "web"
        return None, None

    def _send(self, fn, src):
        ext = os.path.splitext(fn)[1].lower()
        ctype = MIME.get(ext, "application/octet-stream")
        try:
            with open(fn, "rb") as f:
                data = f.read()
        except OSError as e:
            self.send_error(500, "read failed: %s" % e)
            return
        if ext not in MIME and data[:8] == b"\x89PNG\r\n\x1a\n":
            ctype = "image/png"  # 无扩展名散件（如 share/mr_ship_share）按内容识别
        # Validators for conditional requests.
        etag = '"%s"' % hashlib.md5(data).hexdigest()
        mtime = self.date_time_string(int(os.path.getmtime(fn)))
        inm = self.headers.get("If-None-Match")
        ims = self.headers.get("If-Modified-Since")
        if (inm and inm == etag) or (not inm and ims and ims == mtime):
            self.send_response(304)
            self.send_header("ETag", etag)
            self.end_headers()
            return
        # Optional gzip for text assets.
        accept_enc = self.headers.get("Accept-Encoding", "") or ""
        gzip_ok = ext in GZIP_TYPES and len(data) > 1024 and "gzip" in accept_enc.lower()
        body = data
        if gzip_ok:
            body = gzip.compress(data, 6)
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("X-Content-Type-Options", "nosniff")
        if src == "fallback":
            self.send_header("X-Local-Fallback", "1")  # 本地占位图，非原厂资料
        self.send_header("ETag", etag)
        self.send_header("Last-Modified", mtime)
        self.send_header("Cache-Control", "public, max-age=300")
        if gzip_ok:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        if self.command != "HEAD":
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                self.log_message("client aborted mid-transfer: %s", fn)

    def _health(self):
        if urllib.parse.urlsplit(self.path).path != "/__local_health":
            return False
        body = b'{"service":"muguanghaidao-web","version":1}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)
        return True

    def do_GET(self):
        if self._health():
            return
        fn, src = self._resolve(self.path)
        if not fn:
            self.send_error(404, "not found: " + self.path)
            return
        self._send(fn, src)

    def do_HEAD(self):
        if self._health():
            return
        fn, src = self._resolve(self.path)
        if not fn:
            self.send_error(404)
            return
        self._send(fn, src)


if __name__ == "__main__":
    os.makedirs(ROOT, exist_ok=True)
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print("Standalone Web build: listening on %s:%d" % (HOST, PORT))
    print("  index (game)      -> http://127.0.0.1:%d/" % PORT)
    print("  acceptance台       -> http://127.0.0.1:%d/acceptance.html" % PORT)
    print("  mirror resources   -> /mix-game/ (-> %s)" % MIRROR)
    print("Ctrl+C to stop.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")
