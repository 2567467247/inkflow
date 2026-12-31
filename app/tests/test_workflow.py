"""Isolated workflow checks. No network calls to providers."""
import unittest
import io
import zipfile
import test_flow as prior
from core.ai.models import prompt, apply_result
from core.content.reader import extras, render
from core.storage.store import Workspace
from core.storage.catalog import audit


class Workflow(unittest.TestCase):
    def setUp(self):
        self.w=Workspace(':memory:')
        self.addCleanup(self.w.db.close)
        self.addCleanup(self.w.pool.shutdown)
        self.w.gateway.valid.add('writer')
        self.w.create(dict(token='one',batch='daily',rows=[dict(prior.ROW,language='英语',
            secondary='laptop bag',questions='How big?')]))
        self.d=self.w.all()[0]

    def profile(self,permission='允许已授权模型'):
        return self.w.manage(dict(op='source',brandProfile=True,website='https://trail.example',confirm=True,name='Trail',text='Brand context',
            use='手动指定',permission=permission))['id']

    def bind(self,brand):
        self.d=self.w.update(dict(prior.ref(self.d),notes=self.d['notes'],brandId=brand))

    def test_brand_gate_and_revocation(self):
        with self.assertRaisesRegex(ValueError,'选择一份'):
            self.w.check_brand(self.d)
        brand=self.profile()
        self.bind(brand)
        self.w.check_brand(self.d)
        self.assertTrue(self.w.external(self.d)[0]['brandProfile'])
        self.w.manage(dict(op='permission',source=brand,permission='已撤销'))
        with self.assertRaisesRegex(ValueError,'未授权'):
            self.w.check_brand(self.d)
        self.assertEqual(self.w.external(self.d),[])

    def test_local_only_profile(self):
        self.bind(self.profile('仅限本地'))
        with self.assertRaisesRegex(ValueError,'未授权'):
            self.w.check_brand(self.d)

    def test_unchanged_save(self):
        self.bind(self.profile())
        v=self.d['version']
        self.bind(self.d['sources'][0])
        self.assertEqual(self.d['version'],v)
        self.assertEqual(len(self.w.history(prior.ref(self.d))),v)

    def test_context_does_not_expose_private_quotes(self):
        self.d['claims']=[dict(place='标题',risk='低',status='待核实',claim='claim',quotes={'a':'DO_NOT_SEND'})]
        p=prompt(self.d,'plan')
        self.assertNotIn('DO_NOT_SEND',p)
        for item in ['简体中文','laptop bag','How big?','英语']:
            self.assertIn(item,p)

    def test_export_structure_and_preview(self):
        d=self.d
        d.update(title='One & Only',brandRequired=True)
        apply_result(d,'outline',dict(outline=['中文备注一','中文备注二','中文备注三'],metaTitle='Choose a bag',summary='A buying guide'))
        d.update(parts=['','',''],locks=[False]*3)
        apply_result(d,'write',dict(sections=[
            dict(number=1,heading='Basics',text='Read <script> [C01]'),
            dict(number=2,heading='Compare',text='Compare sizes',table=[['Type','Size'],['A','S']]),
            dict(number=3,heading='FAQ',text='Answers',faq=[['Size?','Small']],links=[['Size chart','https://example.com/chart']])],review='检查'))
        d['stage']='accepted'
        with self.w.transaction():
            self.w.save(d,'fixture')
        req=prior.ref(d)
        result=self.w.reader(req)['html']
        with zipfile.ZipFile(io.BytesIO(self.w.export({'items':[req]}))) as z:
            self.assertEqual(z.read(z.namelist()[0]).decode(),result)
        for item in ['<table>','<details>','<th scope="col">','&lt;script&gt;','<title>Choose a bag</title>','href="https://example.com/chart"','lang="en"']:
            self.assertIn(item,result)
        for item in ['中文备注','[C01]','<script>','不对外显示']:
            self.assertNotIn(item,result)
        for i in range(1,4):
            self.assertEqual(result.count(f'id="section-{i}"'),1)
            self.assertEqual(result.count(f'href="#section-{i}"'),1)
        self.assertEqual(result.count('<h1>'),1)

    def test_untrusted_links_and_ragged_tables(self):
        for url in ['javascript:alert(1)','data:text/html,test','//example.com','https://a b.com','https://u:p@example.com']:
            with self.assertRaises(ValueError):
                extras(dict(links=[['Click',url]]))
        with self.assertRaises(ValueError):
            extras(dict(table=[['A','B'],['Only one']]))

    def test_locked_blocks_and_recheck(self):
        d=self.d
        d.update(title='Title',stage='review',outline=['one'],parts=['Text'],locks=[True],checks={'关键事实':'通过'})
        with self.w.transaction():
            self.w.save(d,'fixture')
        with self.assertRaises(ValueError):
            self.w.update(dict(prior.ref(d),section=0,faq=[['How?','OK']]))
        d['locks']=[False]
        with self.w.transaction():
            self.w.save(d,'fixture')
        edited=self.w.update(dict(prior.ref(d),section=0,faq=[['How?','[待核实]']]))
        self.assertEqual(edited['checks'],{})
        self.assertEqual(edited['stage'],'writing')
        self.assertTrue(audit(edited))

    def test_short_article_without_modules(self):
        page=render(dict(language='中文',title='示例',parts=['内容'],outline=['简介']))
        for tag in ['<nav>','<table>','<details>']:
            self.assertNotIn(tag,page)
