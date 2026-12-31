"""TokenHub probe regression tests. No external connections."""
import json
from unittest import TestCase
from unittest.mock import patch
import test_flow as prior
from core.ai.models import Gateway, FLASH_ALIAS, FLASH_IDS
from core.ai.replies import InvalidReply, parse_reply


def completion(content,reason='stop',**kw):
    return {'model':FLASH_IDS[1], 'usage':{'prompt_tokens':12,'completion_tokens':64},
            'choices':[{'finish_reason':reason,'message':dict(content=content,**kw)}]}


class FlashTest(TestCase):
    setUp=prior.Flow.setUp
    tearDown=prior.Flow.tearDown
    call=prior.Flow.call

    def prepare(self):
        with patch.object(Gateway,'request',return_value={'data':[{'id':m} for m in ('another',*FLASH_IDS)]}):
            self.call('connect',dict(provider='tokenhub',key='fixture'))
        self.assertEqual(self.call('state')['preferredModel'],FLASH_ALIAS)
        return dict(model=FLASH_ALIAS,epoch=self.w.epoch,consent=True)

    def test_alias(self):
        params=self.prepare()
        with patch.object(Gateway,'request',return_value=completion(' ```json\n{"ok":true}\n``` ')) as send:
            result=self.call('test',params)
            self.assertEqual(send.call_count,1)
            path,body=send.call_args.args
            self.assertEqual(path,'/chat/completions')
            self.assertEqual(body['model'],FLASH_ALIAS)
            self.assertEqual(body['max_tokens'],512)
            self.assertEqual(body['thinking'],{'type':'disabled'})
            self.assertEqual(body['response_format'],{'type':'json_object'})
            self.assertEqual(result['diagnostic']['reportedModel'],FLASH_IDS[1])
            self.assertEqual(self.call('state')['valid'],[FLASH_ALIAS])

    def test_usage_on_truncated_answer(self):
        params=self.prepare()
        self.call('manage',dict(op='settings',preset='均衡',limits={},output=64,priced=FLASH_ALIAS,
            price={'in':1,'out':1,'fee':0,'cache':0}))
        with patch.object(Gateway,'request',return_value=completion('',reason='length',reasoning_content='private-text')) as send:
            result=self.call('test',params,400)
            self.assertIn('64 Token',result['error'])
            self.assertEqual(send.call_count,1)
        state=self.call('state')
        self.assertNotIn('private-text',json.dumps([state,result]))
        self.assertFalse(state['valid'])
        self.assertEqual(state['bills'][0]['diagnostic']['result'],'length')
        self.assertEqual(state['bills'][0]['cost'],76000)
        self.assertEqual(state['bills'][0]['output'],64)

    def test_reject_invalid_variants(self):
        for response,code in [(completion(None,reasoning_content='{"ok":true}'),'reasoning_only'),
               (completion('{"ok":false}'),'probe_mismatch'),(completion('说明 {"ok":true}'),'syntax'),
               (completion('{"ok":true}',reason='content_filter'),'refused'),(completion('[]'),'shape'),
               (completion(''),'empty'),(completion('{"ok":true}',reason='length'),'length'),
               ({'choices':[]},'choices'),(completion('<think>{"ok":true}</think>'),'reasoning_only')]:
            with self.subTest(code=code):
                diag=dict(limit=512,probe=True)
                with self.assertRaises(InvalidReply):
                    parse_reply(response,diag)
                self.assertEqual(diag['result'],code)

    def test_compatible_text(self):
        for content in ['\ufeff{"ok":true}',[{'type':'text','text':'{"ok":true}'}],
                        '<think>internal</think>\n{"ok":true}']:
            self.assertTrue(parse_reply(completion(content),dict(limit=512,probe=True))['ok'])

    def test_does_not_change_ordinary_generation(self):
        for provider,probe in [('openai',True),('tokenhub',False)]:
            g=Gateway('fixture',provider)
            g.local.probe=probe
            with patch.object(Gateway,'request',return_value=completion('{"ok":true}')) as send:
                g.generate(FLASH_ALIAS,'sample')
                body=send.call_args.args[1]
                self.assertNotIn('thinking',body)
                self.assertNotIn('response_format',body)

