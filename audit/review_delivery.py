"""Read-only defect reproducers at baseline 011244f, NOT release gates.
Run: python audit/review_delivery.py
Uses loopback HTTP, mocks, and temporary directories; no vendor networking.
Assertions describe the observed DEFECTS and must be inverted after fixes.
"""
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import io
import json
from pathlib import Path
import runpy
import sys
import tempfile
import threading
import urllib.request
from unittest.mock import patch

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'web'))
import serve
import start

spec = importlib.util.spec_from_file_location('http_verify', ROOT / 'ev_stage/verify_http_serve.py')
verify = importlib.util.module_from_spec(spec)
spec.loader.exec_module(verify)


@contextlib.contextmanager
def server(handler):
    srv = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    worker = threading.Thread(target=srv.serve_forever, daemon=True)
    worker.start()
    try:
        yield 'http://127.0.0.1:%d' % srv.server_port
    finally:
        srv.shutdown()
        srv.server_close()
        worker.join()


class WrongContent(BaseHTTPRequestHandler):
    def do_GET(self):
        body = b'<html>gateway error, not a game asset</html>'
        self.send_response(200)
        self.send_header('Content-Type', 'text/html')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *args):
        pass


result = {'mode': 'known-defect reproduction, not a release gate'}
with server(WrongContent) as base:
    output = io.StringIO()
    with patch.object(sys, 'argv', ['verify', '--url', base]), contextlib.redirect_stdout(output):
        rc = verify.main()
    assert rc == 0
    result['wrong_html_for_all_asset_urls_accepted'] = {'exit': rc, 'summary': output.getvalue().splitlines()[-2:]}

# Six empty sentinels pass the launcher despite missing settings/WASM/bundles.
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    for name in ['web/index.html', 'web/acceptance.html', 'web/wx-polyfill.js',
                 'web/game.js', 'web/subpackages/script/game.js', 'cdn_mirror/_manifest.json']:
        file = root / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.touch()
    with patch.object(start, '__file__', str(root / 'web/start.py')):
        start.check_files()
    result['launcher_accepts_six_empty_files_without_boot_assets'] = True

# Health endpoint claims ready even when there are NO web/mirror files.
with tempfile.TemporaryDirectory() as temp, patch.object(serve, 'ROOT', temp), \
        patch.object(serve, 'MIRROR', temp), patch.object(serve, 'FALLBACK', temp):
    with server(serve.Handler) as base:
        assert start.is_ready(base)
        try:
            urllib.request.build_opener(urllib.request.ProxyHandler({})).open(base + '/game.js')
            raise AssertionError('Expected missing game.js')
        except urllib.error.HTTPError as error:
            assert error.code == 404
        result['health_true_with_empty_resource_roots'] = True

with server(serve.Handler) as base:
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(base + '/serve.py') as response:
        assert b'class Handler' in response.read()
        result['server_python_source_publicly_served'] = response.status
    request = urllib.request.Request(base + '/wx-polyfill.js', headers={'Accept-Encoding': 'gzip;q=0'})
    with opener.open(request) as response:
        assert response.headers.get('Content-Encoding') == 'gzip'
        result['gzip_sent_despite_q_zero'] = True
    request = urllib.request.Request(base + '/wx-polyfill.js', headers={'Accept-Encoding': 'identity'})
    with opener.open(request) as response:
        assert response.headers.get('Vary') is None
        result['identity_variant_missing_vary'] = True

# Model missing native payloads without touching any source or asset file.
import os.path
real_isfile = os.path.isfile

def missing_native(path):
    if '/remote/resources/native/' in str(path).replace('\\', '/'):
        return False
    return real_isfile(path)

output = io.StringIO()
with patch('os.path.isfile', side_effect=missing_native), contextlib.redirect_stdout(output):
    runpy.run_path(str(ROOT / 'ev_stage/verify_mirror.py'), run_name='__main__')
assert 'zero_hit=1272' in output.getvalue()
assert 'VERIFY OK' in output.getvalue()
result['mirror_verifier_ignores_all_native_missing'] = {
    'simulated_native_zero_hit': 1272, 'result': output.getvalue().splitlines()[-1]
}
print(json.dumps(result, ensure_ascii=False, indent=2))
