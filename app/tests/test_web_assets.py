"""Static web assets: one manifest shared by index.html and the local server."""
import http.client
import json
import re
import sys
import tempfile
import threading
import unittest
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP))
import web_manifest
from server import serve


def index_references():
    html = (APP / 'web' / 'index.html').read_text(encoding='utf-8')
    scripts = re.findall(r'<script src="([^"]+)"', html)
    styles = re.findall(r'<link rel="stylesheet" href="([^"]+)"', html)
    return scripts, styles


class Manifest(unittest.TestCase):
    def test_index_html_loads_exactly_the_manifest_scripts_and_styles(self):
        scripts, styles = index_references()
        self.assertEqual(scripts, web_manifest.SCRIPTS)
        self.assertEqual(styles, web_manifest.STYLES)

    def test_manifest_covers_every_web_file_once(self):
        files = sorted(
            path.relative_to(APP / 'web').as_posix()
            for path in (APP / 'web').rglob('*')
            if path.is_file() and '__pycache__' not in path.parts
        )
        registered = sorted(entry[0] for entry in web_manifest.STATIC.values())
        self.assertEqual(registered, files)
        self.assertEqual(web_manifest.STATIC['/'], ('index.html', 'text/html; charset=utf-8'))

    def test_no_url_or_file_is_registered_twice(self):
        self.assertEqual(len(web_manifest.SCRIPTS), len(set(web_manifest.SCRIPTS)))
        self.assertEqual(len(web_manifest.STATIC), len({entry[0] for entry in web_manifest.STATIC.values()}))


class StaticServing(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.server = serve(Path(cls.temp.name) / 'static.sqlite3', 0)
        cls.worker = threading.Thread(target=cls.server.serve_forever, kwargs={'poll_interval': 0.03}, daemon=True)
        cls.worker.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.worker.join()
        cls.server.workspace.pool.shutdown()
        cls.server.workspace.db.close()
        cls.temp.cleanup()

    def get(self, path):
        client = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=3)
        try:
            client.request('GET', path)
            response = client.getresponse()
            return response.status, dict(response.getheaders()), response.read()
        finally:
            client.close()

    def test_every_static_url_serves_manifest_bytes_and_type(self):
        for url, (relative, kind) in web_manifest.STATIC.items():
            status, headers, body = self.get(url)
            self.assertEqual(status, 200, url)
            self.assertEqual(body, (APP / 'web' / relative).read_bytes(), url)
            self.assertEqual(headers.get('Content-Type'), kind, url)
            self.assertEqual(headers.get('Cache-Control'), 'no-store', url)
            self.assertEqual(headers.get('X-Content-Type-Options'), 'nosniff', url)

    def test_unknown_and_traversal_paths_are_rejected(self):
        for path in ('/js/missing.js', '/css/../server.py', '/%2e%2e/server.py', '/js/../web_manifest.py'):
            self.assertEqual(self.get(path)[0], 404, path)

    def test_version_endpoint_still_reports_the_workbench(self):
        status, headers, body = self.get('/api/version')
        info = json.loads(body)
        self.assertEqual(status, 200)
        self.assertEqual(info['app'], 'Inkflow')
        self.assertEqual(info['build'], '1.12.0')


if __name__ == '__main__':
    unittest.main()
