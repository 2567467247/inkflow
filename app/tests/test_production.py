import unittest
import test_flow
from core.storage.store import Workspace
from core.ai.models import apply_result, prompt
from core.content.reader import render
from core.content.page_copy import generate_page

class Production(unittest.TestCase):
    def test_atomic_full(self):
        d=dict(test_flow.ROW,mode='精细控制',parts=['saved','',''],locks=[True,False,False],title='test',brief={},outline=['A','B','C'],headings={'0':'A'},stage='writing')
        self.assertIn('一次完成',prompt(d,'write'))
        result=dict(sections=[dict(number=2,text='two',heading='B',bullets=['x']),dict(number=3,text='three',heading='C',faq=[['Q','A']],links=[['x','javascript:bad']])],review='合并核验')
        with self.assertRaises(ValueError):apply_result(d,'write',result)
        self.assertEqual(d['parts'],['saved','',''])
        result['sections'][1].pop('links')
        self.assertFalse(apply_result(d,'write',result))
        self.assertEqual(d['parts'],['saved','two','three'])
        self.assertEqual(d['stage'],'review')
        for token in ['<ul><li>x</li>', 'FAQPage','BlogPosting']:
            self.assertIn(token,render(d))

    def test_page_consent(self):
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        brand=w.manage(dict(op='source',brandProfile=True,website='https://trail.example',confirm=True,name='Trail',text='Brand context',use='手动指定',permission='允许已授权模型'))
        x=dict(id='fixture',project='default',brandId=brand['id'],epoch=w.epoch,model='writer',brief={'pageType':'详情页'})
        w.gateway.valid.add('writer')
        w.gateway.generate=lambda m,t:dict(title='Example',meta='Sample',descriptionMode='保留原文')
        with self.assertRaises(ValueError):generate_page(w,x)
        self.assertEqual(generate_page(w,dict(x,consent=True))['descriptionMode'],'保留原文')
        self.assertEqual(len(w.bills()),1)
        w.manage(dict(op='permission',source=brand['id'],permission='仅限本地'))
        with self.assertRaises(ValueError):generate_page(w,dict(x,consent=True))

    def test_file_extract(self):
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        x=dict(id='fixture',project='default',epoch=w.epoch,model='writer',extract='提示词',text='How do I pick a model?')
        w.gateway.valid.add('writer')
        with self.assertRaises(ValueError):generate_page(w,x)
        w.gateway.generate=lambda m,t:dict(items=[dict(text=x['text'],priority='P1')])
        self.assertEqual(generate_page(w,dict(x,consent=True))['items'][0]['priority'],'P1')
        w.gateway.generate=lambda m,t:dict(items='invalid')
        with self.assertRaises(ValueError):generate_page(w,dict(x,consent=True))

    def test_plans(self):
        from core.storage.archive import page_records
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        article=w.create(dict(token='schedule',batch='Demo',rows=[test_flow.ROW]))['ids'][0]
        x=dict(op='plan',project='default',id=article,kind='Blog',version=0,start='2026-12-29',end='2027-01-02')
        with self.assertRaises(ValueError):page_records(w,dict(x,end='2026-12-01'))
        with self.assertRaises(ValueError):page_records(w,dict(x,kind='Pages'))
        saved=page_records(w,x)
        self.assertEqual(saved['version'],1)
        with self.assertRaises(ValueError):page_records(w,x)
        self.assertEqual(page_records(w,dict(x,op='plans')),[saved])

    def test_daily_pages(self):
        from core.storage.archive import page_records
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        page=dict(id='reuse',project='default',week='2026-12-28',url='https://trail.example/collections/trucks',version=1)
        request=dict(id='reuse',project='default',version=0)
        page_records(w,dict(request,op='save',page=page))
        plan=dict(request,op='plan',kind='Pages',start='2026-12-28',end='2026-12-29')
        page_records(w,plan)
        daily=page_records(w,dict(request,op='save',version=1,page=dict(page,version=2,daily=True)))
        self.assertEqual(daily['week'],'')
        self.assertEqual(page_records(w,dict(request,op='plans')),[])
        with self.assertRaises(ValueError):
            page_records(w,plan)
        page_records(w,dict(request,op='save',id='second',page=dict(page,id='second',daily=True)))
        self.assertEqual(len(page_records(w,dict(request,op='list'))),2)

    def test_fact_check_needs_consent_and_valid_response(self):
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        b=w.manage(dict(op='source',brandProfile=True,website='https://test.example',confirm=True,name='Demo',text='Catalogue',use='手动指定',permission='允许已授权模型'))
        req=dict(id='test',project='default',brandId=b['id'],epoch=w.epoch,model='m',brief={'pageType':'集合页','draft':{'intro':'Version 1'},'facts':'Version 2'},verify=True)
        w.gateway.valid.add('m')
        sent=[]
        answer=dict(changes=[dict(field='intro',value='Version 2',evidence='Version 2')],unresolved=[])
        w.gateway.generate=lambda m,t:sent.append(t) or answer
        with self.assertRaises(ValueError):
            generate_page(w,req)
        self.assertFalse(sent)
        req.update(consent=True)
        self.assertEqual(generate_page(w,req),answer)
        self.assertIn('事实核查',sent[0])
        self.assertIn('Version 2',sent[0])
        w.gateway.generate=lambda m,t:dict(changes='malformed')
        with self.assertRaises(ValueError):
            generate_page(w,req)
        self.assertEqual(req['brief']['draft']['intro'],'Version 1')
