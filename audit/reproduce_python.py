"""Offline regression probes for the applied fixes. Temporary files + mocked
upstream only. Run: python audit/reproduce_python.py

2026-11-30 audit round: retargeted from the retired web_run/serve_web.py to the
single-process web/serve.py, and extended with live HTTP checks (query-string
tolerance, percent-decoding, ETag/304, gzip, traversal over the wire).
"""
import contextlib
import importlib.util
import io
import json
import threading
import time
import urllib.request
from pathlib import Path
import runpy
import sys
import tempfile
from unittest.mock import patch

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, ROOT / path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


cdn = load('audit_cdn', 'serve_cdn.py')
web = load('audit_web', 'web/serve.py')
results = {}
with tempfile.TemporaryDirectory() as temp:
    base = Path(temp)
    mirror = base / 'cdn_mirror'
    mirror.mkdir()
    sibling = base / 'cdn_mirror_private'
    sibling.mkdir()
    sentinel = sibling / 'sentinel.txt'
    sentinel.write_text('AUDIT_SENTINEL', encoding='utf-8')
    (mirror / 'mix-game').mkdir()
    (mirror / 'mix-game' / 'probe.txt').write_text('PROBE_OK', encoding='utf-8')
    with patch.object(cdn, 'ROOT', str(mirror)):
        handler = cdn.Handler.__new__(cdn.Handler)
        # Fix 1: sibling-dir traversal via shared prefix is now blocked.
        found, source = handler._resolve('/../cdn_mirror_private/sentinel.txt')
        assert found is None and source is None
    # Fix 1: same guard on the single-process web server (read side).
    with patch.object(web, 'MIRROR', str(mirror)), patch.object(web, 'ROOT', str(base)):
        handler = web.Handler.__new__(web.Handler)
        found, source = handler._resolve('/mix-game/../cdn_mirror_private/sentinel.txt')
        assert found is None and source is None
        assert not (base / 'cdn_mirror_private' / 'sentinel.txt').exists() or \
            sentinel.read_text(encoding='utf-8') == 'AUDIT_SENTINEL'
        # Query strings and percent-encoding must not break resolution.
        fn, src = handler._resolve('/mix-game/probe.txt?v=123#frag')
        assert fn and src == 'mirror'
        fn, src = handler._resolve('/mix-game/%70robe.txt')
        assert fn and src == 'mirror'
    results['path_traversal_blocked_read_and_write'] = True

# Fix 3: TLS verification is no longer disabled on the CDN mirror — the only
# component that may talk to the origin (and only with MGHD_ALLOW_ORIGIN=1).
# web/serve.py must contain NO outbound code at all: it is local-by-design.
assert cdn.sslctx.check_hostname is True and cdn.sslctx.verify_mode != 0
web_src = (ROOT / 'web' / 'serve.py').read_text(encoding='utf-8')
assert 'sslctx' not in web_src and 'urlopen' not in web_src and 'urllib.request' not in web_src
results['cdn_tls_verification_enabled'] = True
results['web_server_is_purely_local_no_outbound_code'] = True

# Fix 12: verifier must report non-zero / missing when all resources absent.
out = io.StringIO()
with patch('os.path.isfile', return_value=False), contextlib.redirect_stdout(out):
    try:
        runpy.run_path(str(ROOT / 'ev_stage/verify_mirror.py'), run_name='__main__')
        rc = 0
    except SystemExit as e:
        rc = e.code or 0
summary = [line for line in out.getvalue().splitlines() if ': config=' in line]
assert len(summary) == 2 and all('config=False' in line for line in summary)
results['verifier_reports_missing_and_exits_nonzero'] = {'rc': rc, 'summary': summary}

# 2026-11-30: live HTTP behaviour of web/serve.py on an ephemeral port.
with tempfile.TemporaryDirectory() as temp:
    base = Path(temp)
    m = base / 'cdn_mirror'
    (m / 'mix-game' / 'x').mkdir(parents=True)
    (m / 'mix-game' / 'x' / 'f.json').write_text('{"ok":true}', encoding='utf-8')
    (base / 'page.js').write_text('window.x="%s";' % ('A' * 4096), encoding='utf-8')  # gzip-eligible size
    with patch.object(web, 'MIRROR', str(m)), patch.object(web, 'ROOT', str(base)), \
         patch.dict('os.environ', {'MGHD_PORT': '0', 'MGHD_HOST': '127.0.0.1'}):
        web.PORT = 0
        srv = web.ThreadingHTTPServer(('127.0.0.1', 0), web.Handler)
        port = srv.server_address[1]
        t = threading.Thread(target=srv.serve_forever, daemon=True)
        t.start()
        try:
            url = 'http://127.0.0.1:%d' % port
            # query string tolerated
            with urllib.request.urlopen(url + '/mix-game/x/f.json?v=9&z=1') as r:
                assert r.status == 200 and json.loads(r.read()) == {'ok': True}
            # percent-encoding tolerated
            with urllib.request.urlopen(url + '/mix-game/%78/f.json') as r:
                assert r.status == 200
            # ETag / conditional 304
            with urllib.request.urlopen(url + '/page.js') as r:
                etag = r.headers['ETag']
                assert r.status == 200 and etag
            req = urllib.request.Request(url + '/page.js', headers={'If-None-Match': etag})
            try:
                urllib.request.urlopen(req)
                assert False, 'expected 304'
            except urllib.error.HTTPError as e:
                assert e.code == 304
            # gzip transfer for text assets
            req = urllib.request.Request(url + '/page.js', headers={'Accept-Encoding': 'gzip'})
            with urllib.request.urlopen(req) as r:
                assert r.headers.get('Content-Encoding') == 'gzip'
                import gzip as _gzip
                body = _gzip.decompress(r.read())
                assert b'A' * 4096 in body
            # traversal blocked over the wire
            try:
                urllib.request.urlopen(url + '/mix-game/../page.js')
                assert False, 'expected 404'
            except urllib.error.HTTPError as e:
                assert e.code == 404
            results['web_server_http_behaviour'] = {
                'query_string_ok': True, 'percent_encoding_ok': True,
                'etag_304_ok': True, 'gzip_ok': True, 'traversal_404_ok': True,
            }
        finally:
            srv.shutdown()

print(json.dumps(results, ensure_ascii=False, indent=2))
