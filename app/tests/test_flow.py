"""Integration tests run in a temporary local database. No provider requests."""
import io
import json
import http.client
from pathlib import Path
import sys
import tempfile
import threading
import time
import unittest
from unittest.mock import patch
import zipfile

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import serve
from core.ai.models import FIELDS, Gateway, Unknown
from core.storage.store import Workspace

ROW={'keyword':'选购指南','length':'1800–2200','language':'中文','kind':'教程','notes':'不对外显示的备注'}
BRIEF={k:'测试内容' for k in FIELDS}


def fake(self,path,body=None):
    if path=='/models':
        return {'data':[{'id':'first'}],'has_more':True}
    if path=='/models?after=first':
        return {'data':[{'id':'first'},{'id':'writer'}]}
    prompt=body['messages'][1]['content']
    if prompt.startswith('仅返回'):
        obj={'ok':True}
    elif prompt.startswith('提出'):
        obj={'titles':['标题甲','标题乙','标题丙'],'reason':'清晰','brief':BRIEF}
    elif prompt.startswith('沿用'):
        obj={'outline':['选型','结论']}
    elif prompt.startswith('一次完成'):
        obj={'sections':[{'number':n,'heading':'Example','text':'<script>example</script>正文','bullets':['问题','答案']} for n in json.loads(prompt.splitlines()[-1])['missing']],'review':'整文核验'}
    elif prompt.startswith('仅撰写'):
        obj={'heading':'Example','text':'<script>example</script>正文'}
    elif prompt.startswith('全篇'):
        obj={'review':'需人工核实'}
    else:
        raise AssertionError(prompt)
    return {'choices':[{'message':{'content':json.dumps(obj)}}]}


def ref(d):
    return {'id':d['id'],'version':d['version']}


def setup_brand(case):
    case.brand=case.call('manage',dict(op='source',name='测试品牌',text='仅用于本机测试',
        use='手动指定',permission='允许已授权模型',confirm=True,brandProfile=True,website='https://trail.example'))['id']


class Flow(unittest.TestCase):
    def setUp(self):
        temp=tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path=Path(temp.name)/'test.db'
        self.s=serve(self.path,0)
        self.w=self.s.workspace
        threading.Thread(target=self.s.serve_forever,kwargs={'poll_interval':.03},daemon=True).start()
        mock=patch.object(Gateway,'request',fake)
        mock.start()
        self.addCleanup(mock.stop)

    def tearDown(self):
        self.s.shutdown()
        self.s.server_close()
        self.w.pool.shutdown()
        self.w.db.close()

    def call(self,path,data=None,status=200,origin=None):
        if getattr(self,'brand',None) and data:
            if path=='import' or (path=='manage' and data.get('op')=='bind'):
                data=dict(data,sources=[*data.get('sources',[]),self.brand])
            if path=='action' and data['op'] in ('plan','outline','write'):
                data=dict(data,materials={r['id']:[*data.get('materials',{}).get(r['id'],[]),self.brand] for r in data['items']})
        c=http.client.HTTPConnection('127.0.0.1',self.s.server_port,timeout=3)
        headers={'X-Inkflow':'local'}
        if origin:
            headers['Origin']=origin
        c.request('GET' if data is None else 'POST','/api/'+path,
                  data if data is None or isinstance(data,bytes) else json.dumps(data),headers)
        r=c.getresponse()
        b=r.read()
        c.close()
        self.assertEqual(status,r.status,b[:200])
        return b if path=='export' and status==200 else json.loads(b)

    def create(self,n=2):
        return self.call('import',{'token':'batch1','batch':'测试','rows':[ROW]*n})

    def docs(self):
        for _ in range(100):
            docs=self.call('state')['articles']
            if not any(d['job'] in ('queued','running') for d in docs):
                return docs
            time.sleep(.015)
        self.fail('queue timeout')

    def action(self,op,docs=None,ok=True,consent=True):
        if docs is None:
            docs=self.docs()
        results=self.call('action',{'op':op,'items':list(map(ref,docs)),'consent':consent,
                                'epoch':self.w.epoch,'model':'writer'})['results']
        if ok:
            self.assertTrue(all(r.get('ok') for r in results),results)
        return results

    def connect(self):
        result=self.call('connect',{'key':'mock-secret'})
        self.assertEqual(result['models'],['first','writer'])
        self.assertNotIn('mock-secret',json.dumps(self.call('state')))
        self.call('test',{'model':'writer','epoch':self.w.epoch,'consent':True})

    def test_import_conflict_restart_and_origin(self):
        self.assertEqual(self.create(100),self.create(100))
        a=self.docs()
        self.assertEqual(len(a),100)
        change=dict(**ref(a[0]),notes='修改')
        self.call('edit',change,403,'https://example.org')
        self.call('edit',change)
        self.call('edit',change,409)
        self.w.db.close()
        self.s.workspace=self.w=Workspace(self.path)
        self.assertEqual(self.docs()[0]['notes'],'修改')
        self.call('import',{'token':'other','batch':'test','rows':[ROW,dict(ROW,length='200-100')]},400)
        self.assertEqual(len(self.docs()),100)

    def test_confirm_and_generate(self):
        setup_brand(self)
        self.create(1)
        self.connect()
        self.action('plan')
        d,=self.docs()
        self.call('edit',dict(**ref(d),title=d['titles'][0],brief=d['brief']))
        for op,stage in [('outline','brief'),('write','outline')]:
            d,=self.docs()
            self.assertEqual(d['stage'],stage)
            data=dict(op=op,items=[ref(d)],model='writer',epoch=self.w.epoch,confirmStage=True)
            self.assertIn('error',self.call('action',data)['results'][0])
            self.assertEqual(self.docs()[0]['stage'],stage)
            self.assertTrue(self.call('action',dict(data,consent=True))['results'][0]['ok'])
        d,=self.docs()
        self.assertEqual(d['stage'],'review')
        self.assertEqual(len(d['parts']),2)
        self.assertTrue(all(d['parts']))

    def test_generation_from_plan_to_download(self):
        setup_brand(self)
        self.create()
        self.connect()
        self.assertIn('error',self.action('outline',ok=False)[0])
        self.assertIn('error',self.action('plan',ok=False,consent=False)[0])
        self.action('plan')
        for d in self.docs():
            self.call('edit',dict(**ref(d),title=d['titles'][1],brief=d['brief']))
        a=self.docs()
        self.call('edit',dict(**ref(a[0]),title='另选',brief=BRIEF))
        result=self.action('approve',a,False)
        self.assertIn('error',result[0])
        self.assertTrue(result[1]['ok'])
        self.action('approve',self.docs()[:1])
        self.action('outline')
        self.action('confirm')
        for d in self.docs():
            self.call('edit',dict(**ref(d),parts=['已锁内容',''],headings=['手写小标题',''],locks=[True,False]))
        self.action('write')
        for d in self.docs():
            self.assertEqual(d['stage'],'review')
            self.assertEqual(d['parts'][0],'已锁内容')
            self.call('edit',dict(**ref(d),parts=['覆盖','内容'],locks=[False,False]),400)
        self.call('export',{'items':list(map(ref,self.docs()))},400)
        for d in self.docs():
            self.call('manage',dict(**ref(d),op='quality',checks={k:'通过' for k in self.call('state')['checklist']}))
        self.action('accept')
        archive=zipfile.ZipFile(io.BytesIO(self.call('export',{'items':list(map(ref,self.docs()))})))
        self.assertEqual(len(archive.namelist()),2)
        for n in archive.namelist():
            html=archive.read(n).decode()
            self.assertIn('&lt;script&gt;',html)
            self.assertNotIn('不对外显示',html)
        d=self.docs()[0]
        self.call('edit',dict(**ref(d),parts=['已锁内容','修改'],locks=[True,False]))
        self.assertEqual(self.docs()[0]['stage'],'writing')

    def test_cancel_received_late_and_recovery(self):
        setup_brand(self)
        self.create()
        self.connect()
        started=threading.Event()
        finish=threading.Event()
        def delayed(*args):
            started.set()
            finish.wait(2)
            return fake(*args)
        with patch.object(Gateway,'request',delayed):
            self.action('plan')
            self.assertTrue(started.wait(2))
            self.action('cancel',self.call('state')['articles'])
            finish.set()
            self.w.pool.shutdown()
        self.assertFalse(any(d['titles'] for d in self.docs()))
        self.assertIn('unknown',[d['job'] for d in self.docs()])
        self.w.db.close()
        self.s.workspace=self.w=Workspace(self.path)
        self.assertIn('unknown',[d['job'] for d in self.docs()])

    def test_uncertain_is_not_retried(self):
        setup_brand(self)
        self.create(1)
        self.connect()
        with patch.object(Gateway,'request',side_effect=Unknown('待核对')) as mock:
            self.action('plan')
            self.assertEqual(self.docs()[0]['job'],'unknown')
            self.assertIn('error',self.action('plan',ok=False)[0])
            self.assertEqual(mock.call_count,1)

    def test_csv_and_xlsx(self):
        self.assertEqual(self.call('sheet','"指南,教程",,1000'.encode())['rows'][0],['指南,教程','','1000'])
        f=io.BytesIO()
        with zipfile.ZipFile(f,'w') as z:
            z.writestr('xl/workbook.xml','<book xmlns:r="r"><sheet r:id="s"/></book>')
            z.writestr('xl/_rels/workbook.xml.rels','<rels><rel Id="s" Target="worksheets/sheet1.xml"/></rels>')
            z.writestr('xl/worksheets/sheet1.xml','<w><sheetData><row r="2"><c r="A2" t="inlineStr"><is><t>标题</t></is></c><c r="C2"><v>2000</v></c></row></sheetData></w>')
        self.assertEqual(self.call('sheet',f.getvalue())['rows'],[[],['标题','','2000']])

