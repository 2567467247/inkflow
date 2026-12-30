import unittest
import tempfile
import threading
from pathlib import Path
import test_flow
from server import serve


class BrandHTTP(unittest.TestCase):
    call = test_flow.Flow.call

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.s = serve(Path(tmp.name)/'brand.db', 0)
        self.addCleanup(self.s.workspace.db.close)
        self.addCleanup(self.s.workspace.pool.shutdown)
        self.addCleanup(self.s.server_close)
        self.addCleanup(self.s.shutdown)
        threading.Thread(target=self.s.serve_forever, kwargs={'poll_interval':.02}, daemon=True).start()

    def test_brand_requires_public_website_and_persists_positioning(self):
        profile = dict(op='source', brandProfile=True, name='North', text='For hikers', confirm=True,
                       use='手动指定', permission='仅限本地')
        for url in ['', 'https://localhost', 'https://127.0.0.1', 'https://user@example.com']:
            self.call('manage',dict(profile, website=url),400)
        self.call('manage',dict(profile, website='north.example', positioning='Trail maps'))
        saved = self.call('state')['sources'][0]
        self.assertEqual((saved['website'], saved['positioning']),('https://north.example','Trail maps'))

    def test_site_recognition_only_suggests_metadata_and_local_logo(self):
        import base64
        image = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
        pages = {'https://north.example': b'<head><title>SHOP</title><meta name="description" content="Trail maps"><meta property="og:site_name" content="North"><link rel="icon" href="/mark.png"></head>',
                 'https://north.example/mark.png': base64.b64decode(image)}
        self.s.brand_fetch = pages.__getitem__
        profile = self.call('brand-preview',{'website':'north.example/store?token=test'})
        self.assertEqual(profile['name'],'North')
        self.assertEqual(profile['positioning'],'Trail maps')
        self.assertEqual(profile['logo'],'data:image/png;base64,'+image)
        self.assertFalse(self.call('state')['sources'])
        self.call('manage',dict(profile,op='source',brandProfile=True,confirm=True,text='Maps',use='手动指定',permission='仅限本地'))
        self.assertEqual(self.call('state')['sources'][0]['logo'],profile['logo'])

    def test_unavailable_logo_and_site_leave_manual_entry_available(self):
        def site(url):
            if url=='https://north.example':
                return b'<title>North</title><link rel="icon" href="/unavailable.png">'
            raise TimeoutError()
        self.s.brand_fetch=site
        result=self.call('brand-preview',{'website':'https://north.example'})
        self.assertEqual((result['name'],result['logo']),('North',''))
        missing=self.call('brand-preview',{'website':'offline.example'})
        self.assertIn('手动',missing['notice'])
        self.call('brand-preview',{'website':'https://127.0.0.1'},400)

    def test_structured_brand_recognized_when_no_social_tags(self):
        def site(url):
            if url=='https://maps.example':
                return b"""<title>Find maps</title><script type="application/ld+json">{"@graph":[
                {"@type":"Organization","name":"Paper Maps","description":"For walkers",
                 "logo":{"url":"/images/brand.png"}}]}</script>"""
            if url=='https://maps.example/images/brand.png':
                return b'\x89PNG\r\n\x1a\nfixture'
            raise TimeoutError()
        self.s.brand_fetch=site
        profile=self.call('brand-preview',dict(website='maps.example'))
        self.assertEqual(profile['name'],'Paper Maps')
        self.assertEqual(profile['positioning'],'For walkers')
        self.assertTrue(profile['logo'].startswith('data:image/png;base64,'))

    def test_running_workbench_can_be_identified_without_opening_documents(self):
        info=self.call('version')
        self.assertEqual(info['app'],'Inkflow')
        self.assertEqual(info['defaultPort'],8766)
        self.assertEqual(info['port'],self.s.server_port)
        self.assertTrue(info['build'])
        self.assertNotIn('articles',info)
