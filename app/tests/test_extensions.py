import os
import threading
import json
import io
import zipfile
import unittest
from unittest.mock import patch
import test_flow as prior
from test_flow import ROW, BRIEF, fake, ref
from core.ai.models import Gateway, Rejected, Unknown
from core.research.web import extract


class Extensions(unittest.TestCase):
    setUp=prior.Flow.setUp
    tearDown=prior.Flow.tearDown
    call=prior.Flow.call
    docs=prior.Flow.docs
    connect=prior.Flow.connect
    create=prior.Flow.create

    def manage(self,op,http_status=200,**kw):
        return self.call('manage',dict(op=op,**kw),http_status)

    def action(self,op,*docs,**extra):
        payload={'op':op,'items':list(map(ref,docs or self.docs())),'model':'writer','epoch':self.w.epoch,'consent':True}
        return self.call('action',{**payload,**extra})['results']

    def one(self):
        return self.docs()[0]

    def source(self,**kw):
        params=dict(name='参考手册',text='本节仅适用于型号甲。',use='默认使用',permission='仅限本地',confirm=True)
        return self.manage('source',**{**params,**kw})

    def brief(self,title='适用所有型号'):
        return self.call('edit',{**ref(self.one()),'title':title,'brief':BRIEF})

    def setup_draft(self,mode='标准创作',stops=None):
        self.call('import',dict(token='one',rows=[ROW],batch='a',mode=mode,stops=stops or []))
        self.brief()
        self.action('approve')

    def settings(self,**kw):
        cfg=dict(limits={},roles={},preset='均衡',revision=self.w.record('settings','default').get('revision',0))
        return self.manage('settings',**{**cfg,**kw})

    def test_collection_source(self):
        request={'url':'https://example.org/collections/a','device':'mobile'}
        self.assertTrue(self.call('state')['collectionReads'])
        with patch('core.research.web.public_get',return_value=b'<h1>Cars</h1>') as get:
            self.assertEqual(self.call('collection-source',request)['html'],'<h1>Cars</h1>')
            self.assertIn('Mobile',get.call_args.kwargs['agent'])
            self.call('collection-source',dict(request,device='desktop'))
            self.assertNotIn('Mobile',get.call_args.kwargs['agent'])
            self.call('collection-source',dict(request,device='status'))
            self.assertTrue(get.call_args.kwargs['status_only'])
            get.side_effect=ValueError('HTTP 301')
            self.call('collection-source',request,400)
        self.call('collection-source',dict(request,device='phone'),400)
        for address in ['http://example.org','https://127.0.0.1/','https://localhost:1234/']:
            self.call('collection-source',dict(request,url=address),400)

    def test_project_versions_and_exclusions(self):
        p=self.manage('project',brand='X',site='Y',name='Z')['id']
        self.source(project=p)
        a=self.source()
        self.source(name='禁用',use='排除使用')
        self.create(1)
        self.assertEqual(self.one()['sources'],[a['id']])
        self.manage('bind',400,**ref(self.one()),sources=[self.w.records('sources')[-1]['id']])
        b=self.source(base=a['id'],text='修订版')
        self.assertEqual(self.one()['sources'],[a['id']])
        self.call('import',dict(token='two',batch='b',rows=[ROW]))
        self.assertEqual(self.one()['sources'],[b['id']])
        self.assertIn('型号甲',self.w.record('sources',a['id'])['text'])
        self.call('import',dict(token='three',batch='b',rows=[ROW],project=p))
        self.assertNotIn(b['id'],self.one()['sources'])

    def test_extract(self):
        self.assertIn('L2',extract('a.md',b'\nhi'))
        self.assertIn('false',extract('a.json',b'{"price":false}'))
        self.assertNotIn('alert',extract('a.html',b'<script>alert()</script><p>ok</p>'))
        self.assertIn('0',extract('a.csv',b'name,value\nproduct,0'))
        for ext in ('jpg','webp','png','pdf','ppt'):
            with self.assertRaises(Exception):
                extract('a.'+ext,b'')
        for ext,path in [('docx','word/document.xml'),('pptx','ppt/slides/slide1.xml')]:
            f=io.BytesIO()
            with zipfile.ZipFile(f,'w') as z:
                z.writestr(path,'<d><p><t>ok</t></p></d>')
            self.assertIn('ok',extract('a.'+ext,f.getvalue()))

    def test_every_request_revocation(self):
        prior.setup_brand(self)
        self.connect()
        a=self.source(permission='每次确认')
        self.setup_draft('高效生产')
        d=self.one()
        m={d['id']:[a['id']]}
        self.assertIn('error',self.action('outline',materials=m)[0])
        self.action('outline',materials=m,once=True)
        self.assertEqual(self.one()['job'],'paused')
        self.manage('permission',source=a['id'],permission='已撤销')
        self.assertIn('error',self.action('write',materials=m,once=True)[0])

    def test_revoke_during_generation(self):
        prior.setup_brand(self)
        self.connect()
        a=self.source(permission='允许已授权模型')
        self.setup_draft('高效生产')
        d=self.one()
        sent=threading.Event()
        release=threading.Event()
        calls=[]
        def delayed(g,path,body):
            calls.append(body)
            sent.set()
            release.wait(2)
            return fake(g,path,body)
        with patch.object(Gateway,'request',delayed):
            self.action('outline',materials={d['id']:[a['id']]})
            self.assertTrue(sent.wait(1))
            self.manage('permission',source=a['id'],permission='已撤销')
            release.set()
            self.assertIn('授权',self.one()['error'])
            self.assertEqual(len(calls),1)

    def test_research_boundaries(self):
        base=dict(query='abc',budget=2,limit=1,consent=True,deny='bad.test',allow='ok.test',urls=['https://bad.test','https://ok.test/a','https://ok.test/b'])
        def read(url):
            if 'search.test' in url:
                return b'{"results":[{"url":"https://ok.test/a"}]}'
            return b'<h1>hello</h1>'
        with patch.dict(os.environ,INKFLOW_SEARCH='https://search.test/',INKFLOW_SEARCH_COST='3'),patch('core.research.web.public_get',side_effect=read) as remote:
            self.manage('research',400,mode='指定来源',**{**base,'consent':False})
            for mode in ('导入报告','本地'):
                r=self.manage('research',mode=mode,text='old',date='2025-02',**base)
                self.assertEqual(r['observed'],'未观测')
                if mode=='导入报告':self.assertEqual(r['date'],'2025-02')
            for mode in ('标准研究','深度研究'):
                self.assertTrue(self.manage('research',mode=mode,**base)['errors'])
            remote.assert_not_called()
            for mode in ('指定来源','混合研究'):
                r=self.manage('research',mode=mode,**base)
                self.assertEqual(len(r['pages']),1)
                self.assertEqual(remote.call_args.args[0],'https://ok.test/a')
            self.assertEqual(self.manage('research',mode='深度研究',**{**base,'budget':6,'limit':5})['calls'],2)

    def test_claim_title_gate_and_evidence(self):
        a=self.source()
        b=self.source(name='附录',use='仅供核验')
        self.setup_draft()
        keys=[a['id'],b['id']]
        self.manage('bind',**ref(self.one()),sources=keys)
        d=self.one()
        self.assertFalse(self.w.external(d))
        self.manage('claim',**ref(d),claim=d['title'],place='标题',risk='高',sources=keys,quotes={k:'仅适用' for k in keys},**{'status':'冲突'})
        self.assertEqual(self.one()['stage'],'brief')
        self.assertEqual(len(self.one()['claims'][0]['quotes']),2)
        self.assertIn('error',self.action('approve')[0])
        self.brief('适用型号甲')
        self.assertTrue(self.action('approve')[0]['ok'])

    def test_hard_stop(self):
        self.setup_draft()
        self.call('edit',{**ref(self.one()),'outline':['安全']})
        self.action('confirm')
        self.call('edit',{**ref(self.one()),'parts':['安全电压 88V'],'locks':[False]})
        self.action('review')
        self.assertTrue(self.one()['quality']['issues'])
        self.assertIn('error',self.action('accept')[0])

    def test_budget_concurrency_unknown_and_settle(self):
        prior.setup_brand(self)
        self.connect()
        self.create()
        self.settings(limits={'batch':'3'},priced='writer',price={'in':0,'cache':0,'out':0,'fee':'2'})
        with patch.object(Gateway,'request',side_effect=Unknown('超时')) as remote:
            self.action('plan',revision=1)
            docs=self.docs()
            self.assertEqual(remote.call_count,1)
        self.assertCountEqual([d['job'] for d in docs],['failed','unknown'])
        b=self.w.bills()[0]
        self.assertEqual(b['cost'],2000000)
        self.manage('settle',request=b['id'],amount='0.80')
        self.manage('settle',request=b['id'],amount='0.80')
        self.assertEqual(sum(r['cost'] for r in self.w.bills() if r['batch']=='测试'),800000)

    def test_fallback_override_cache(self):
        prior.setup_brand(self)
        self.connect()
        self.create(1)
        self.call('test',{'epoch':self.w.epoch,'model':'first','consent':True})
        self.settings(roles={'plan':'writer'},routes={'plan':'first'},backup='first',
                      priced='first',price={'in':1,'cache':.1,'out':2,'fee':0})
        def limited(g,path,body):
            if body['model']=='writer':
                raise Rejected(429)
            return {**fake(g,path,body),'usage':{'prompt_tokens':1000,'completion_tokens':20,'prompt_tokens_details':{'cached_tokens':100}}}
        with patch.object(Gateway,'request',limited):
            self.action('plan',revision=1,override='writer')
            self.assertEqual(self.one()['stage'],'brief')
        self.assertEqual(self.one()['run']['steps']['plan']['source'],'单次')
        self.assertEqual(self.w.bills()[0]['cost'],950000)
        self.settings(routes={'plan':'writer'})
        self.assertEqual(self.one()['run']['steps']['plan']['source'],'单次')

    def test_skill_snapshots(self):
        a=self.manage('skill',name='v1',text='甲')
        self.manage('activate',approve=True,skill=a['id'])
        self.create(1)
        f=self.manage('feedback',problem='缺单位',rule='乙',case='参数',expected='米')
        b=self.manage('skill',name='v1',text='甲乙',feedback=f['id'],base=a['id'])
        self.manage('activate',400,approve=True,skill=b['id'],base=a['id'])
        c=self.manage('skill',name='v1',text='甲乙',feedback=f['id'],output='3米',verified=True,base=a['id'])
        self.manage('activate',approve=True,skill=c['id'],base=a['id'])
        self.assertEqual(self.one()['skill'],a['id'])
        self.manage('activate',approve=True,skill=a['id'],base=c['id'])
        self.assertEqual(self.w.record('projects','default')['skill'],a['id'])

    def test_bypass_and_history(self):
        self.create(1)
        old=self.brief()
        self.assertIn('error',self.action('bypass')[0])
        self.action('bypass',bypass=True)
        self.assertEqual(self.one()['approval'],'User bypassed')
        accepted=self.one()['version']
        self.brief('修改标题')
        self.assertFalse(self.one()['approval'])
        self.manage('restore',409,**ref(old),**{'from':accepted})
        self.manage('restore',**ref(self.one()),**{'from':accepted})
        self.assertFalse(self.one()['approval'])
        self.assertEqual(self.one()['stage'],'brief')

    def test_modes(self):
        prior.setup_brand(self)
        self.connect()
        for mode,stage in [('标准创作','outline'),('高效生产','review'),('精细控制','outline'),('自定义','review')]:
            self.call('import',dict(token=mode,rows=[ROW],mode=mode,batch='一批',stops=['part']))
            self.brief()
            self.action('approve',self.one())
            self.action('outline',self.one())
            self.assertEqual(self.one()['stage'],stage)
            if stage=='outline':
                self.action('confirm',self.one())
                self.action('write',self.one())
            self.assertEqual(self.one()['stage'],'review')
            self.assertEqual(self.one()['review'],'整文核验')
            self.assertTrue(all(self.one()['parts']))
            self.assertEqual(sum(b['article']==self.one()['id'] and b['step']=='write' for b in self.w.bills()),1)


    def test_backup_and_copy_never_inherit_approval(self):
        self.setup_draft()
        original=self.one()
        snapshot=self.manage('backup')
        self.manage('recover',confirm=True,backup=snapshot['id'])
        recovered=self.one()
        self.assertNotEqual(original['id'],recovered['id'])
        self.assertEqual(recovered['stage'],'brief')
        self.assertFalse(recovered['approval'] or recovered['sources'] or recovered.get('run'))
        self.call('import',dict(token='copy',batch='copy',rows=[ROW],copy=ref(original)))
        self.assertEqual(self.one()['stage'],'draft')
        self.assertFalse(self.one()['approval'])
        self.assertEqual(self.docs()[-1]['approval'],'Approved')

    def test_priority_and_reservation(self):
        prior.setup_brand(self)
        self.connect()
        self.create(3)
        self.settings(concurrency=1)
        high=self.docs()[-1]
        self.manage('options',**ref(high),mode='标准创作',stops=[],priority=5,routes={})
        self.action('plan',revision=1)
        self.assertTrue(all(d['stage']=='brief' for d in self.docs()))
        self.assertEqual(self.w.bills()[-2]['article'],high['id'])

    def test_image_requirement_and_unauthorized_fallback(self):
        self.connect()
        self.create(1)
        self.settings(backup='first')
        with patch.object(Gateway,'request') as remote:
            self.assertIn('error',self.action('plan',revision=1)[0])
            self.assertIn('error',self.action('plan',revision=1,vision=True)[0])
            remote.assert_not_called()


    def test_conflict_reapproval_preserves_locks(self):
        self.setup_draft()
        self.call('edit',{**ref(self.one()),'outline':['已有章节']})
        self.action('confirm')
        self.call('edit',{**ref(self.one()),'parts':['锁定的手写段落'],'locks':[True]})
        self.manage('claim',**ref(self.one()),claim=self.one()['title'],place='标题',risk='高风险',
                    sources=[],quotes={},**{'status':'冲突'})
        self.brief('改正适用范围')
        self.assertTrue(self.action('approve')[0]['ok'])
        d=self.one()
        self.assertEqual((d['stage'],d['outline'],d['parts'],d['locks']),('writing',['已有章节'],['锁定的手写段落'],[True]))

    def test_per_request_and_over_budget_fallback(self):
        prior.setup_brand(self)
        self.connect()
        self.call('test',{'model':'first','epoch':self.w.epoch,'consent':True})
        self.settings(backup='first',priced='first',price={'in':0,'out':0,'cache':0,'fee':4})
        self.settings(backup='first',priced='writer',price={'in':0,'out':0,'cache':0,'fee':1},limits={'single':2})
        self.create(1)
        with patch.object(Gateway,'request',side_effect=Rejected(429)) as remote:
            self.action('plan',revision=2)
            self.assertIn('预算不足',self.one()['error'])
            self.assertEqual(remote.call_count,1)
            src=self.source(permission='每次确认')
            self.manage('bind',**ref(self.one()),sources=[src['id']])
            self.action('plan',once=True,revision=2,materials={self.one()['id']:[src['id']]})
            self.assertIn('每次确认',self.one()['error'])
            self.assertEqual(remote.call_count,2)

    def test_research_report_reuse(self):
        with patch('core.research.web.public_get',side_effect=[b'<h1>Guide</h1><p>What is an RC?</p>',b'<h1>FAQ</h1>']) as read:
            r=self.manage('research',mode='指定来源',query='rc',consent=True,urls=['https://a.test','https://b.test'])
            self.assertEqual(r['gaps'],['What is an RC?'])
            self.assertEqual(r['pages'][0]['mentions'],1)
            self.call('import',dict(token='reuse',batch='a',rows=[ROW,ROW],report=r['id']))
            self.assertTrue(all(d['report']==r['id'] and not self.w.external(d) for d in self.docs()))
            self.assertEqual(read.call_count,2)

    def test_batch_bypass_scope(self):
        self.create(2)
        for d in self.docs():
            self.call('edit',{**ref(d),'title':'批量标题','brief':BRIEF})
        self.assertTrue(all(r.get('ok') for r in self.action('bypass',bypass=True)))
        self.assertTrue(all(d['approval']=='User bypassed' for d in self.docs()))
        self.call('import',dict(token='next',batch='次批',rows=[ROW]))
        self.assertFalse(self.one()['approval'])


    def test_service_choice_and_secret_scope(self):
        from core.ai.models import TOKENHUB_ENV
        import secrets
        value=secrets.token_hex(16)
        with patch.dict(os.environ,{TOKENHUB_ENV:value}),patch.object(Gateway,'request',autospec=True,side_effect=fake) as remote:
            env=dict(provider='tokenhub',receiver='tokenhub.tencentmaas.com',useEnvironment=True)
            self.call('connect',dict(env,provider='openai'),400)
            self.call('connect',dict(env,provider='tokenhub-sg'),400)
            self.call('connect',dict(env,receiver='api.openai.com'),400)
            self.call('connect',dict(env,provider='invalid',useEnvironment=False),400)
            remote.assert_not_called()
            self.call('connect',env)
            self.assertTrue(all(k.args[0].base=='https://tokenhub.tencentmaas.com/v1' for k in remote.call_args_list))
            state=self.call('state')
            self.assertTrue(state['tokenhubAvailable'])
            self.assertEqual(state['provider'],'tokenhub')
            self.assertTrue(value not in json.dumps(state))
            self.assertTrue(value.encode() not in self.path.read_bytes())
            self.assertTrue(self.w.gateway.key==value)
            self.call('connect',dict(key='',provider='tokenhub'))
            self.assertFalse(self.w.gateway.key)

    def test_reject_does_not_probe_or_replace(self):
        self.connect()
        old=self.w.gateway
        with patch.object(Gateway,'request',side_effect=Rejected(401,'tokenhub.tencentmaas.com')) as remote:
            message=self.call('connect',dict(provider='tokenhub',key='fixture'),400)['error']
            self.assertEqual(remote.call_count,1)
            self.assertTrue('401' in message and '接收方' in message and 'fixture' not in message)
            self.assertIs(self.w.gateway,old)

    def test_switch_and_restore_price_book(self):
        self.call('connect',dict(provider='openai',key='fixture'))
        self.settings(limits={'month':30},priced='writer',price={'in':1,'out':2,'cache':0,'fee':0})
        self.call('connect',dict(provider='tokenhub',key='fixture'))
        self.call('test',{'model':'writer','epoch':self.w.epoch,'consent':True},400)
        next_config=self.manage('provider',receiver=self.w.gateway.host,revision=1)
        self.assertFalse(next_config['prices'])
        self.assertEqual(next_config['limits']['month'],30000000)
        self.call('connect',dict(provider='openai',key='fixture'))
        restored=self.manage('provider',receiver=self.w.gateway.host,revision=2)
        self.assertEqual(restored['prices']['writer']['out'],2000000)

