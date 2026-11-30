# -*- coding: utf-8 -*-
"""Static server for the Web research harness.

Serves web_run/ on http://127.0.0.1:9235/ and proxies /mix-game/... to the
local CDN mirror (cdn_mirror/), falling back to the original CDN.
"""
import os
import ssl
import sys
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = HERE
MIRROR = os.path.join(os.path.dirname(HERE), "cdn_mirror")
ORIGIN = "https://incubator-static.easygame2021.com/"
PORT = 9235

MIME = {
    ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
    ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
    ".webp": "image/webp", ".astc": "application/octet-stream", ".bin": "application/octet-stream",
    ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".ttf": "font/ttf",
    ".ccon": "application/octet-stream", ".atlas": "text/plain", ".wasm": "application/wasm",
    ".txt": "text/plain", ".map": "application/json",
}
sslctx = ssl.create_default_context()


def pick(base, path):
    path = path.split("?")[0].lstrip("/")
    base = os.path.realpath(base)
    fn = os.path.realpath(os.path.join(base, path.replace("/", os.sep)))
    if fn != base and not fn.startswith(base + os.sep):
        return None
    return fn if os.path.isfile(fn) else None


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        sys.stdout.write("[web] %s\n" % (fmt % args))

    def _resolve(self, path):
        if path in ("/", ""):
            fn = os.path.join(ROOT, "index.html")
            return (fn, "local") if os.path.isfile(fn) else (None, None)
        # CDN resources -> mirror, then origin
        if path.startswith("/mix-game/"):
            fn = pick(MIRROR, path.lstrip("/"))
            if fn:
                return fn, "mirror"
            url = ORIGIN + path.lstrip("/")
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=20, context=sslctx) as r:
                    data = r.read()
                fn = os.path.realpath(os.path.join(MIRROR, path.lstrip("/").replace("/", os.sep)))
                mirror_root = os.path.realpath(MIRROR)
                if fn != mirror_root and not fn.startswith(mirror_root + os.sep):
                    sys.stdout.write("[block] traversal %s\n" % path)
                    return None, None
                os.makedirs(os.path.dirname(fn), exist_ok=True)
                with open(fn, "wb") as f:
                    f.write(data)
                sys.stdout.write("[origin] %s\n" % path)
                return fn, "origin"
            except Exception as e:
                sys.stdout.write("[miss] %s -> %s\n" % (path, e))
                return None, None
        return pick(ROOT, path), "local"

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
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("Web harness: http://127.0.0.1:%d/" % PORT)
    print("root: %s" % ROOT)
    print("mirror: %s" % MIRROR)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("stopped.")
