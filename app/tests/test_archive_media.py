from pathlib import Path
import tempfile
from types import SimpleNamespace
import sqlite3
import unittest
from unittest.mock import patch
import test_flow as fixture
from core.storage import archive
from core.content import publication
from core.storage.store import Workspace

class ArchiveTests(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root=Path(temp.name)
        self.w=Workspace(self.root/'workbench.sqlite3')
        self.addCleanup(lambda:self.w.db.close())
        self.addCleanup(self.w.pool.shutdown)
        self.w.create(dict(rows=[fixture.ROW],batch='Test',token='mock'))
        d=self.w.all()[0]
        d.update(title='RC Cars',parts=['Text'],outline=['topic'],stage='review',locks=[False])
        with self.w.transaction():
            self.w.save(d,'test')

    def test_archive(self):
        w=self.w
        server=SimpleNamespace(workspace=w,pointer=self.root/'pointer.txt')
        item=dict(id='page',version=1,project='default',url='https://trail.example/products/test',week='2026-12-28')
        req=dict(op='save',id='page',version=0,project='default',page=item)
        archive.page_records(w,req)
        with self.assertRaisesRegex(ValueError,'冲突'):
            archive.page_records(w,req)
        move=dict(confirm=True,folder=str(self.root/'目标'),epoch=w.epoch)
        with self.assertRaises(ValueError):archive.migrate(server,dict(move,confirm=False))
        archive.migrate(server,move)
        with patch.dict('os.environ',{'INKFLOW_HOME':''}):
            self.assertEqual(archive.location(self.root,server.pointer),self.root/'目标')
        with self.assertRaises(ValueError):archive.migrate(server,move)
        self.assertEqual(len(w.all()),1)
        self.assertEqual(len(w.records('sitePages')),1)
        archive.page_records(w,dict(req,op='delete',version=1,confirm=True))
        self.assertFalse(w.records('sitePages'))
        db=sqlite3.connect(self.root/'workbench.sqlite3')
        self.assertEqual(db.execute("select count(*) from records where kind='sitePages'").fetchone()[0],1)
        db.close()

    def test_live_and_local(self):
        w=self.w
        url='https://trail.example/blogs/rc-cars/rc-cars'
        d=w.all()[0]
        with w.transaction():w.put('assets',{'url':url+'/'})
        req=dict(fixture.ref(d),url=url,check=True)
        with self.assertRaises(ValueError):publication.address(w,req,lambda _:403)
        self.assertNotIn('url',w.all()[0])
        results=iter([301,200,404])
        record=publication.address(w,req,lambda _:next(results))
        self.assertEqual(record['url'],url+'-4')
        self.assertIn('rel="canonical"',w.reader(fixture.ref(w.all()[0]))['html'])

    def test_optional_cover(self):
        w=self.w
        g=w.gateway
        g.key='test'
        g.models=['writer','gpt-image-1']
        self.assertEqual(publication.image_models(g),['gpt-image-1'])
        def generate(path,body):
            self.assertEqual(path,'/images/generations')
            self.assertEqual(body['prompt'],'A white dot')
            self.assertNotIn('alt',body)
            return {'data':[{'b64_json':'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='}]}
        g.request=generate
        req=dict(fixture.ref(w.all()[0]),model='gpt-image-1',alt='',prompt='A white dot',epoch=w.epoch,consent=True)
        with self.assertRaises(ValueError):publication.illustrate(w,req)
        publication.illustrate(w,dict(req,alt='White "dot"'))
        html=w.reader(fixture.ref(w.all()[0]))['html']
        self.assertIn('data:image/png;base64,',html)
        self.assertIn('alt="White &quot;dot&quot;"',html)
        self.assertEqual(w.bills()[0]['step'],'image')
        publication.illustrate(w,dict(fixture.ref(w.all()[0]),remove=True))
        self.assertNotIn('<img ',w.reader(fixture.ref(w.all()[0]))['html'])
