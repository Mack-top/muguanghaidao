# -*- coding: utf-8 -*-
# Local lazy-mirror for the original CDN (incubator-static.easygame2021.com).
# Serves cdn_mirror/ on http://127.0.0.1:9234/ with the SAME path structure.
# Any file not yet mirrored is fetched from the origin on demand and cached.
#
# Usage:  python serve_cdn.py        (keep running while playing in DevTools)
import os
import ssl
import sys
import hashlib
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cdn_mirror")
FALLBACK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "local_fallback")  # 本地占位层(明确标注,非原厂资料)
ORIGIN = "https://incubator-static.easygame2021.com/"
# 2026-11-30"原厂资料全本地化"轮：回源原厂默认关闭(离线优先)。
# 需要回源补抓时显式设 MGHD_ALLOW_ORIGIN=1。
ALLOW_ORIGIN = os.environ.get("MGHD_ALLOW_ORIGIN", "0") == "1"
PORT = int(os.environ.get("MGHD_PORT", "9234"))
HOST = os.environ.get("MGHD_HOST", "127.0.0.1")  # 容器/预览环境可设 MGHD_HOST=0.0.0.0

MIME = {
    ".json": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".webp": "image/webp",
    ".astc": "application/octet-stream",
    ".bin": "application/octet-stream",
    ".mp3": "audio/mpeg",
    ".wav": "audio/wav",
    ".m4a": "audio/mp4",
    ".ttf": "font/ttf",
    ".js": "application/javascript",
    ".wasm": "application/wasm",
    ".txt": "text/plain",
    ".atlas": "text/plain",
}

# Keep default TLS verification (hostname + certificate) so a tampered origin
# response cannot poison the on-disk mirror.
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

    def log_message(self, fmt, *args):  # compact log
        sys.stdout.write("[srv] %s\n" % (fmt % args))

    def _resolve(self, path):
        path = urllib.parse.urlsplit(path).path
        path = urllib.parse.unquote(path).lstrip("/")
        fn = _safe_join(ROOT, path)
        if not fn:
            return None, None
        if os.path.isfile(fn):
            return fn, "local"
        # 本地占位层(明确标注的非原厂图)，不联网。
        fb = _safe_join(FALLBACK, path)
        if fb and os.path.isfile(fb):
            return fb, "fallback"
        # 回源原厂：默认关闭(MGHD_ALLOW_ORIGIN=1 显式开启)。
        if ALLOW_ORIGIN:
            url = ORIGIN + path
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=25, context=sslctx) as r:
                    data = r.read()
                os.makedirs(os.path.dirname(fn), exist_ok=True)
                with open(fn, "wb") as f:
                    f.write(data)
                sys.stdout.write("[origin] fetched %s (%d bytes)\n" % (path, len(data)))
                sys.stdout.flush()
                return fn, "origin"
            except Exception as e:
                sys.stdout.write("[miss] %s -> %s\n" % (path, e))
                sys.stdout.flush()
        else:
            sys.stdout.write("[miss-local-only] %s (origin fallback disabled)\n" % path)
            sys.stdout.flush()
        return None, None

    def do_GET(self):
        fn, src = self._resolve(self.path)
        if not fn:
            self.send_error(404)
            return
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
        etag = '"%s"' % hashlib.md5(data).hexdigest()
        inm = self.headers.get("If-None-Match")
        if inm and inm == etag:
            self.send_response(304)
            self.send_header("ETag", etag)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("X-Content-Type-Options", "nosniff")
        if src == "fallback":
            self.send_header("X-Local-Fallback", "1")  # 本地占位图，非原厂资料
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", "public, max-age=300")
        self.end_headers()
        self.wfile.write(data)

    def do_HEAD(self):
        fn, src = self._resolve(self.path)
        if not fn:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Length", str(os.path.getsize(fn)))
        self.send_header("Content-Type", MIME.get(os.path.splitext(fn)[1].lower(), "application/octet-stream"))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()


if __name__ == "__main__":
    os.makedirs(ROOT, exist_ok=True)
    srv = ThreadingHTTPServer((HOST, PORT), Handler)
    print("mirror root: %s" % ROOT)
    print("listening:   http://%s:%d/  (origin fallback: %s)" % (HOST, PORT, ORIGIN))
    print("Ctrl+C to stop. Keep this running while the game runs in DevTools.")
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")
