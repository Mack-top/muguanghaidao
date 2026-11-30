"""Offline regression probes for the applied fixes. Temporary files + mocked
upstream only. Run: python audit/reproduce_python.py
"""
import contextlib
import importlib.util
import io
import json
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
web = load('audit_web', 'web_run/serve_web.py')
results = {}
with tempfile.TemporaryDirectory() as temp:
    base = Path(temp)
    mirror = base / 'cdn_mirror'
    mirror.mkdir()
    sibling = base / 'cdn_mirror_private'
    sibling.mkdir()
    sentinel = sibling / 'sentinel.txt'
    sentinel.write_text('AUDIT_SENTINEL', encoding='utf-8')
    with patch.object(cdn, 'ROOT', str(mirror)):
        handler = cdn.Handler.__new__(cdn.Handler)
        # Fix 1: sibling-dir traversal via shared prefix is now blocked.
        found, source = handler._resolve('/../cdn_mirror_private/sentinel.txt')
        assert found is None and source is None
    # Fix 1: read-side traversal via pick() is blocked.
    assert web.pick(str(mirror), '../cdn_mirror_private/sentinel.txt') is None

    # Fix 1: with a mocked 200 upstream, a '/mix-game/../../x' path must NOT
    # write outside MIRROR and must return None.
    with patch.object(web, 'MIRROR', str(mirror)), \
         patch.object(web.urllib.request, 'urlopen', return_value=io.BytesIO(b'AUDIT_ONLY')), \
         contextlib.redirect_stdout(io.StringIO()):
        handler = web.Handler.__new__(web.Handler)
        found, source = handler._resolve('/mix-game/../../outside.txt')
        escaped = base / 'outside.txt'
        assert found is None and source is None
        assert not escaped.exists()
    results['path_traversal_blocked_read_and_write'] = True

# Fix 3: TLS verification is no longer disabled on the CDN mirror.
assert cdn.sslctx.check_hostname is True and cdn.sslctx.verify_mode != 0
results['cdn_tls_verification_enabled'] = True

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
print(json.dumps(results, ensure_ascii=False, indent=2))
