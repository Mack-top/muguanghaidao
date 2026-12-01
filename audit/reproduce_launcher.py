"""Local launcher regression: python audit/reproduce_launcher.py."""
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
from pathlib import Path
import sys
import threading
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "web"))
import start
import serve


class LauncherTests(unittest.TestCase):
    def test_checkout(self):
        start.check_files()
        with patch.object(Path, "is_file", return_value=False):
            with self.assertRaisesRegex(RuntimeError, "Incomplete checkout"):
                start.check_files()

    @contextlib.contextmanager
    def service(self, handler):
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield server.server_port
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_reuse_verified_service(self):
        with self.service(serve.Handler) as port:
            with patch.object(serve, "PORT", port), patch.object(start, "open_board") as browser:
                self.assertEqual(start.main(), 0)
                browser.assert_called_once()
            opener = start.urllib.request.build_opener(start.urllib.request.ProxyHandler({}))
            req = start.urllib.request.Request("http://127.0.0.1:%d/__local_health" % port, method="HEAD")
            with opener.open(req) as response:
                self.assertEqual(response.read(), b"")
                self.assertEqual(response.headers["Cache-Control"], "no-store")

    def test_wrong_service_never_opens_browser(self):
        class WrongHandler(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_error(404)
            def log_message(self, *args):
                pass
        with self.service(WrongHandler) as port:
            with patch.object(serve, "PORT", port), patch.object(start, "open_board") as browser:
                with self.assertRaisesRegex(RuntimeError, "Port may be occupied"):
                    start.main()
                browser.assert_not_called()

    def test_new_server_ready_before_browser_and_shutdown(self):
        # Port zero selects an unused port; capture it for the real readiness GET.
        original = serve.ThreadingHTTPServer
        def bind(*args):
            server = original(*args)
            serve.PORT = server.server_port
            return server
        original_ready = start.is_ready
        def ready(_):
            return original_ready("http://127.0.0.1:%d" % serve.PORT)
        with patch.object(serve, "PORT", 0), patch.object(serve, "ThreadingHTTPServer", side_effect=bind), \
                patch.object(start, "is_ready", side_effect=ready) as probe, \
                patch.object(start, "open_board", side_effect=KeyboardInterrupt) as browser:
            self.assertEqual(start.main(), 0)
            probe.assert_called_once()
            browser.assert_called_once()


if __name__ == "__main__":
    unittest.main()
