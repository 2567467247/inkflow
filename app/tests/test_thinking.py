"""Exercise generation settings through project writes and outbound payloads."""
import json
import unittest
from unittest.mock import patch
import test_flow as prior
from core.ai.models import FLASH_ALIAS, FLASH_IDS, Gateway, generation_options
from core.ai.replies import InvalidReply,parse_reply
from core.storage.store import Workspace


class Thinking(unittest.TestCase):
    call=prior.Flow.call
    docs=prior.Flow.docs
    tearDown=prior.Flow.tearDown

    def setUp(self):
        prior.Flow.setUp(self)
        self.connect_flash()

    def connect_flash(self):
        with patch.object(Gateway,'request',return_value={'data':[{'id':FLASH_ALIAS}]}):
            self.call('connect',{'provider':'tokenhub','key':'fixture'})

    def save(self,level='high',revision=0,status=200,unlimited=True):
        return self.call('manage',dict(op='generation',thinking=level,revision=revision,unlimited=unlimited,
                                       receiver='tokenhub.tencentmaas.com'),status)

    def test_fresh_project_unlimited_by_default(self):
        self.assertIsNone(self.save(unlimited=False)['output'])
        self.assertIsNone(self.w.route({'project':'default','routes':{},'sources':[],'skill':'','report':''},
                                       {'revision':1,'model':FLASH_ALIAS})['output'])

    def test_modes_and_omitted_output(self):
        for model in FLASH_IDS:
            for level in ('low','high','max'):
                expected={'thinking':{'type':'enabled'},'reasoning_effort':level}
                self.assertEqual(generation_options(model,'tokenhub',level,None),expected)
            self.assertEqual(generation_options(model,'tokenhub','disabled',None),{'thinking':{'type':'disabled'}})
            self.assertEqual(generation_options(model,'tokenhub','default',None),{})
            self.assertEqual(generation_options(model,'openai','high',None),{'reasoning_effort':'high'})
        self.assertEqual(generation_options('another','tokenhub','max',65536),{'max_tokens':65536,'reasoning_effort':'max'})
        with self.assertRaisesRegex(InvalidReply,'服务商'):
            parse_reply({'choices':[{'message':{},'finish_reason':'length'}]},dict(limit=None))

    def test_unlimited_and_probe_then_write(self):
        prior.setup_brand(self)
        saved=self.save('max')
        self.assertIsNone(saved['output'])
        self.assertTrue(all(v is None for v in saved['limits'].values()))
        self.call('import',dict(token='a',batch='a',rows=[prior.ROW]))
        def respond(g,path,body):
            result=prior.fake(g,path,body)
            result['usage']=dict(prompt_tokens=37,completion_tokens=60,completion_tokens_details=dict(reasoning_tokens=45))
            return result
        with patch.object(Gateway,'request',autospec=True,side_effect=respond) as send:
            self.call('test',dict(epoch=self.w.epoch,model=FLASH_ALIAS,consent=True))
            probe=send.call_args.args[2]
            self.assertEqual(probe['max_tokens'],512)
            self.assertEqual(probe['thinking']['type'],'disabled')
            result=self.call('action',dict(items=[prior.ref(self.docs()[0])],op='plan',model=FLASH_ALIAS,
                                            epoch=self.w.epoch,consent=True,revision=1))
            self.assertTrue(result['results'][0]['ok'])
            self.assertEqual(self.docs()[0]['stage'],'brief')
            used=send.call_args.args[2]
            self.assertNotIn('max_tokens',used)
            self.assertEqual(used['reasoning_effort'],'max')
            self.assertEqual(used['thinking']['type'],'enabled')
            self.assertEqual(self.w.bills()[0]['reasoningTokens'],45)
        self.save('disabled',revision=1)
        self.assertEqual(self.docs()[0]['run']['thinking'],'max')

    def test_revision_restart_and_limits(self):
        self.save('bogus',status=400)
        self.save('low')
        self.save('max',status=409)
        config=dict(op='settings',revision=1,preset='精品',limits={'day':'12'},output='')
        self.call('manage',config,400)
        paid=self.call('manage',{**config,'output':65536})
        self.assertEqual(paid['output'],65536)
        self.assertEqual(paid['thinking'],'low')
        self.save('disabled',revision=2,unlimited=False)
        self.w.pool.shutdown()
        self.w.db.close()
        self.s.workspace=self.w=Workspace(self.path)
        now=self.w.record('settings','default')
        self.assertEqual(now['limits']['day'],12000000)
        self.assertEqual(now['thinking'],'disabled')
        new=self.save('high',revision=3)
        self.assertIsNone(new['output'])
        self.assertIsNone(new['limits']['day'])
        self.assertEqual(new['preset'],'精品')

    def test_priced_usage_no_double_count(self):
        self.call('manage',dict(op='settings',revision=0,preset='均衡',limits={},output=None,priced=FLASH_ALIAS,
                                 price={'in':1,'out':1,'cache':1,'fee':0}))
        self.save('high',revision=1)
        with patch.object(Gateway,'request',return_value={'choices':[{'message':{'content':'{"ok":true}'}}],
              'usage':{'prompt_tokens':10,'completion_tokens':20,'completion_tokens_details':{'reasoning_tokens':16}}}):
            self.call('test',dict(epoch=self.w.epoch,model=FLASH_ALIAS,consent=True))
            d={'id':'x','project':'default','batch':'trial','routes':{},'sources':[],'skill':'','report':'','skill':'','report':''}
            with self.w.transaction():
                d['run']=self.w.route(d,dict(revision=2,model=FLASH_ALIAS))
                reserved=self.w.reserve(d,FLASH_ALIAS,'plan','sample')
                self.assertIsNone(reserved['reserved'])
            self.assertEqual(self.w.bills()[1]['cost'],30000)


    def test_profiles_and_provider_options(self):
        def options(model,level):
            return generation_options(model,'tokenhub',level,None)
        self.assertEqual(options('kimi-k2.6','disabled'),{'thinking':{'type':'disabled'}})
        self.assertEqual(options('kimi-k2.6','enabled'),{'thinking':{'type':'enabled'}})
        self.assertEqual(options('glm-5.4','max'),{'reasoning_effort':'max'})
        self.assertEqual(options('kimi-k3','low'),{'reasoning_effort':'low'})
        self.assertEqual(options('qwen3.5-plus','disabled'),{'enable_thinking':False})
        self.assertEqual(options('glm-5.2','medium')['reasoning_effort'],'medium')
        self.assertEqual(generation_options('custom','preset','disabled',None),{'reasoning_effort':'none'})
        self.assertEqual(generation_options('custom','preset','default',None),{})
        self.assertEqual(generation_options('custom','preset','high',512,True),{'max_tokens':512})
        for model,level in [('kimi-k3','disabled'),('kimi-k2.6','high'),('hy4','low'),('glm-5.4','medium')]:
            with self.assertRaises(ValueError):
                options(model,level)

    def test_model_scoping_and_fallback(self):
        from core.ai.models import Rejected
        self.w.gateway.models.extend(['glm-5.4','kimi-k2.6','hy3'])
        self.w.gateway.valid.update(self.w.gateway.models)
        def write(m,v,r,status=200):
            return self.call('manage',dict(op='generation',model=m,thinking=v,revision=r,
                receiver=self.w.gateway.host,epoch=self.w.epoch),status)
        self.save('max')
        write('missing','high',1,400)
        write('glm-5.4','disabled',1,400)
        write('glm-5.4','low',1)
        write('kimi-k2.6','disabled',2)
        write('glm-5.4','high',1,409)
        conf=self.call('manage',dict(op='settings',revision=3,preset='均衡',limits={},output=None,
            routes={'outline':'glm-5.4','write':'hy3'},backup='kimi-k2.6'))
        self.assertEqual(conf['thinkingByModel'],{'glm-5.4':'low','kimi-k2.6':'disabled'})
        prior.setup_brand(self)
        self.call('import',dict(token='b',batch='b',rows=[prior.ROW]))
        d=self.docs()[0]
        run=self.w.route(d,dict(revision=4,model=FLASH_ALIAS))
        self.assertEqual([run['steps'][k]['thinking'] for k in ('plan','outline','write')],['max','low','default'])
        d['run']=run
        write('glm-5.4','high',4)
        write('kimi-k2.6','enabled',5)
        with patch.object(Gateway,'request',side_effect=[Rejected(429),{'choices':[{'message':{'content':'{"ok":true}'}}]}]) as mock:
            self.w.call_model(d,self.w.gateway,'outline','sample')
        first,last=[v.args[1] for v in mock.call_args_list]
        self.assertEqual(first['reasoning_effort'],'low')
        self.assertNotIn('thinking',first)
        self.assertEqual(last['thinking'],{'type':'disabled'})
        self.assertNotIn('reasoning_effort',last)
        self.assertEqual(last['model'],'kimi-k2.6')

    def test_openai_model_preference_isolated(self):
        with patch.object(Gateway,'request',return_value={'data':[{'id':'writer'}]}):
            self.call('connect',dict(provider='openai',key='fixture'))
        self.call('manage',dict(op='generation',revision=0,model='writer',thinking='medium',
                               receiver=self.w.gateway.host))
        self.connect_flash()
        switched=self.call('manage',dict(op='provider',revision=1,receiver=self.w.gateway.host))
        self.assertFalse(switched['thinkingByModel'])
        with patch.object(Gateway,'request',return_value={'data':[{'id':'writer'}]}):
            self.call('connect',dict(provider='openai',key='fixture'))
        restored=self.call('manage',dict(op='provider',revision=2,receiver=self.w.gateway.host))
        self.assertEqual(restored['thinkingByModel'],{'writer':'medium'})


    def test_offline_catalog_has_no_generation_access(self):
        self.w.pool.shutdown()
        self.w.db.close()
        self.s.workspace=self.w=Workspace(self.path)
        state=self.w.state()
        self.assertIn(FLASH_ALIAS,state['thinkingProfiles'])
        self.assertFalse(state['models'])
        self.assertFalse(state['valid'])
        self.assertEqual(self.w.gateway.key,'')
        self.call('manage',dict(op='generation',model=FLASH_ALIAS,thinking='low',revision=0,
                                  receiver=self.w.gateway.host))
        self.call('test',dict(epoch=self.w.epoch,model=FLASH_ALIAS,consent=True),400)
        self.call('connect',dict(key='',provider='tokenhub'))
        self.assertFalse(self.w.state()['thinkingProfiles'])

