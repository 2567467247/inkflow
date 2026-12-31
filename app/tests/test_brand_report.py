"""Exercise the report API against recorded pages and an in-memory model."""
import json
import threading
import unittest
import test_flow
from server import serve
from core.brand.brand_report import KEYS


class Reports(unittest.TestCase):
    call=test_flow.Flow.call

    def setUp(self):
        self.s=serve(':memory:',0)
        self.w=self.s.workspace
        self.addCleanup(self.w.db.close)
        self.addCleanup(self.w.pool.shutdown)
        self.addCleanup(self.s.server_close)
        self.addCleanup(self.s.shutdown)
        threading.Thread(target=self.s.serve_forever,kwargs={'poll_interval':.02},daemon=True).start()
        self.urls=[]
        def fetch(url):
            self.urls.append(url)
            if url=='https://north.example':
                return (b'<title>North | Studio</title><p>Paper maps for walkers</p><script>secret</script>'
                        b'<a href="https://other.example/about">x</a><a href="/login/faq">login</a>'
                        b'<a href="/about#top">About</a><a href="/products">Products</a>'
                        b'<a href="/support">Returns</a><a href="/faq">FAQ</a>'
                        b'<a href="/shipping">Shipping</a><a href="/products/2">More</a>')
            if url.endswith('/about'):
                return b'<p>Founded in 1995</p>'
            if url.endswith('/support'):
                return b'<p>Warranty for 1 year</p>'
            raise TimeoutError()
        self.s.brand_fetch=fetch
        self.new=dict(op='generate',project='default',website='north.example',name='North',language='en',
                      limit=50,confirm=True,permission='每次确认',productIntro='Paper maps',targetMarket='Walkers')

    def act(self,data,status=200):
        return self.call('brand-report',data,status)

    def base(self,s,rev=0,**kwargs):
        return dict(project='default',base=s['id'],baseRevision=s['revision'],draftRevision=rev,**kwargs)

    def test_website_only_and_bounded_sources(self):
        self.act(dict(self.new,confirm=False),400)
        self.assertFalse(self.urls)
        s=self.act(dict(self.new,name='',productIntro='',targetMarket=''))
        self.assertEqual(s['name'],'north.example')
        r=s['report']
        self.assertEqual(list(r['sections']),KEYS)
        self.assertEqual(len(self.urls),6)
        self.assertTrue(all(u.startswith('https://north.example') and 'login' not in u for u in self.urls))
        self.assertEqual([p['status'] for p in r['pages']].count('failed'),3)
        self.assertIn('1995 [https://north.example/about]',r['sections']['proofPoints']['plain'])
        self.assertNotIn('1995',s['text'])
        self.assertIn('待品牌方确认',r['sections']['goals']['plain'])

    def test_revisions_protected_edits_and_reuse(self):
        s=self.act(self.new)
        dirty='<p onclick="x()">Manual <b>note</b><a href="javascript:bad">link</a><img src=x></p>'
        req=self.base(s,op='edit',changes={'brandVoice':{'html':dirty}},input='Warranty')
        draft=self.act(req)
        self.act(req,409)
        voice=draft['report']['sections']['brandVoice']
        self.assertEqual(voice['html'],'<p>Manual <b>note</b><a>link</a></p>')
        self.act(self.base(s,1,op='optimize',keys=['brandVoice']),400)
        optimized=self.act(self.base(s,1,op='optimize',keys=['proofPoints']))
        r=optimized['report']
        for k in KEYS:
            if k!='proofPoints':
                self.assertEqual(draft['report']['sections'][k],r['sections'][k])
        self.assertEqual(r['rounds'][0]['supplementIds'],[r['supplements'][0]['id']])
        self.act(self.base(s,1,op='confirm',confirm=True,author='Alice'),409)
        live=self.act(self.base(optimized,op='confirm',confirm=True,author='Alice',banned='unsafe'))
        project=self.call('manage',dict(op='project',brand='Second',site='test',name='test'))
        newer=self.act(self.base(live,op='edit',input='Unpublished',changes={'productOverview':{'html':'new text'}}))
        self.assertEqual(newer['report']['status'],'draft')
        doc=dict(project=project['id'],sources=[live['id']],skill='',report='')
        context=self.w.external(doc)[0]['text']
        self.assertIn('Manual note',context)
        self.assertNotIn('new text',context)
        self.assertEqual(self.w.source(live['id'],'default')['report']['confirmedBy'],'Alice')
        self.act(self.base(live,1,op='confirm',confirm=True,author='Alice'),400)
        self.assertEqual(len(self.call('state')['sources']),3)

    def test_model_consent_and_failed_optimization(self):
        self.w.gateway.valid.add('fixture')
        calls=[]
        def answer(model,body):
            calls.append(body)
            data=json.loads(body[body.index('{"schema":'):])
            return {k:{f:'Sample [Supplemental material]. [待确认]' for f in fields} for k,fields in data['schema'].items()}
        self.w.gateway.generate=answer
        req=dict(self.new,model='fixture',epoch=self.w.epoch)
        self.act(req,400)
        for permission in ('仅限本地','已撤销'):
            self.act(dict(req,consent=True,permission=permission),400)
        self.assertFalse(calls)
        s=self.act(dict(req,consent=True))
        self.assertEqual(len(calls),1)
        self.assertNotIn('secret',calls[0])
        self.assertIn('Sample',s['report']['sections']['brandVoice']['plain'])
        self.assertIn('brandVoice',s['report']['pending'])
        self.assertNotRegex(s['report']['sections']['brandVoice']['html'],r'Supplemental|\[待确认\]')
        self.act(self.base(s,op='edit',input='A different tone'))
        before=self.call('state')
        self.w.gateway.generate=lambda model,body:{'brandVoice':{}}
        self.act(self.base(s,1,op='optimize',model='fixture',epoch=self.w.epoch,keys=['brandVoice'],consent=True),400)
        after=self.call('state')
        for k in ('sources','brandEdits'):
            self.assertEqual(before[k],after[k])

    def test_model_reply_normalization_and_clear_error(self):
        self.w.gateway.valid.add('fixture')
        def variant(model,body):
            data=json.loads(body[body.index('{"schema":'):])
            out={k:{f:'Sample [识别确认]' for f in fields} for k,fields in data['schema'].items()}
            out['personas']['Persona|Core Interests|Primary Challenges|Brand Promised Value']=[
                ['Home barista','Espresso','Stale beans','Freshness'],['Gift buyer','Design','Price','Gift ready']]
            out['customerLanguage']['Words to Use']=[]
            out['brandVoice']={'Tone ':'Clear [识别确认]','Communication Style':None,'Brand Personality Attributes':'Warm [识别确认]'}
            return {'report':{'Product Overview' if k=='productOverview' else k:v for k,v in out.items()}}
        self.w.gateway.generate=variant
        req=dict(self.new,model='fixture',epoch=self.w.epoch)
        s=self.act(dict(req,consent=True))
        r=s['report']['sections']
        self.assertEqual(list(r),KEYS)
        self.assertIn('Home barista',r['personas']['plain'])
        self.assertIn('Stale beans',r['personas']['html'])
        self.assertIn('待确认',r['customerLanguage']['plain'])
        self.assertIn('Communication Style\n待确认',r['brandVoice']['plain'])
        self.assertIn('<table>',r['personas']['html'])
        self.w.gateway.generate=lambda model,body:{k:v for k,v in list(variant(model,body)['report'].items())[1:]}
        failed=self.act(dict(req,op='generate',regenerate=True,base=s['id'],baseRevision=s['revision'],draftRevision=0,consent=True,confirm=True),400)
        self.assertIn('产品概览',failed['error'])
        self.assertEqual(self.call('state')['sources'][0]['version'],1)

    def test_revocation_across_old_sources(self):
        s=self.act(self.new)
        self.act(self.base(s,op='confirm',confirm=True,author='Alice',permission='已撤销'))
        self.assertEqual({v['permission'] for v in self.call('state')['sources']},{'已撤销'})
        other=self.call('state')['sources'][0]
        self.act(self.base(other,op='edit',input='New'))
        self.w.gateway.valid.add('fixture')
        self.act(self.base(other,1,op='optimize',model='fixture',epoch=self.w.epoch,keys=['goals'],consent=True),400)
        self.assertFalse(self.w.bills())

    def test_page_blocks_restricted_import_after_brand_change(self):
        other=self.act(dict(self.new,name='Other',permission='仅限本地'))
        active=self.act(self.new)
        self.w.gateway.valid.add('fixture')
        self.call('page-copy',dict(id='page',project='default',brandId=active['id'],model='fixture',
                  consent=True,epoch=self.w.epoch,brandReferences=[other['id']],brief={'pageType':'内容页'}),400)
        self.assertFalse(self.w.bills())

