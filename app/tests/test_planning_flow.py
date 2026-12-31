import base64
import http.client
import io
import json
import threading
import unittest
import zipfile
from xml.etree import ElementTree as ET

from server import serve


class PlanningFlow(unittest.TestCase):
    def setUp(self):
        server = serve(':memory:', 0)
        self.port = server.server_port
        self.addCleanup(server.workspace.db.close)
        self.addCleanup(server.workspace.pool.shutdown)
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, args=(0.01,), daemon=True).start()

    def post(self, op, route='planning', status=200, **data):
        c = http.client.HTTPConnection('127.0.0.1', self.port)
        self.addCleanup(c.close)
        c.request('POST', '/api/'+route, json.dumps(dict({'project':'default'}, **data, op=op)),
                  {'X-Inkflow':'local'})
        res = c.getresponse()
        raw = res.read()
        self.assertEqual(res.status, status, raw[:300])
        return json.loads(raw) if res.getheader('Content-Type')=='application/json' else raw

    def test_old_board_is_adopted_once_and_copy_is_independent(self):
        row = dict(url='https://example.org/toys', label='Toys', words=[{'text':'train'}],
                   prompts=[], source='manual')
        self.post('save', version=0, week='2027-01-04', rows=[row])
        history, = self.post('tasks')
        original = self.post('open', id=history['id'])
        self.assertEqual(original['pages'][0]['week'], '2027-01-04')
        duplicate = self.post('copy', id=history['id'])
        self.assertNotEqual(duplicate['id'], history['id'])
        self.assertFalse(duplicate['pages'][0].get('week'))
        self.assertEqual(len(self.post('tasks')), 2)
        self.assertEqual(self.post('plans', 'pages'), [])
        self.assertEqual(self.post('load')['board']['weeks']['2027-01-04'][0]['words'][0]['text'], 'train')

    def test_header_import_without_urls_and_project_scoped_draft(self):
        t = self.post('new', mode='table', name='冬季')
        task = self.post('ingest', id=t['id'], version=1, sources=[
            dict(name='私表', text='短语\t月需求\tKD%\tIntent\t颜色\ntrain\t1200\t0\tI\t蓝', columns={'0':'seo','1':'volume'}),
            dict(name='问题', text='提示词\nWhich train?')])
        self.assertEqual(len(task['items']),2)
        word, question = task['items']
        self.assertEqual((word['text'],word['volume'],word['kd'],word['extra']['颜色']), ('train','1200','0','蓝'))
        self.assertEqual((question['kind'], question['text']), ('geo','Which train?'))
        self.assertFalse(word.get('page'))
        self.post('ingest',id=t['id'],version=1,sources=[],status=409)
        self.assertEqual(self.post('open',id=t['id'])['items'],task['items'])

    def test_single_owner_and_link_suggestions_survive_reimport(self):
        t=self.post('new',mode='table',name='映射')
        src=dict(name='test.csv',text='Keyword,Target URL,Volume\nRc Car,https://example.org/a,30\nRC  car,https://example.org/b,50')
        t=self.post('ingest',id=t['id'],version=1,sources=[src])
        a,b=t['pages']
        item,=t['items']
        self.assertEqual(item['page'],a['id'])
        self.assertIn(b['id'],item['links'])
        item.update(page=b['id'],manual=True)
        t=self.post('update',id=t['id'],version=2,task=t)
        t=self.post('ingest',id=t['id'],version=3,sources=[dict(src,text=src['text'].splitlines()[0]+'\nRc Car,https://example.org/a,80')])
        item,=t['items']
        self.assertEqual((item['page'],item['links'],item['original']),(b['id'],[a['id']],a['url']))
        self.assertTrue(item['conflict'])
        t['items'].append(dict(item,id='duplicate',page=a['id']))
        self.post('update',id=t['id'],version=4,task=t,status=400)

    def test_page_allows_twenty_secondary_or_prompts_plus_one_main(self):
        t=self.post('new',mode='table',name='上限')
        t['pages']=[dict(id='a',url='',type='Blog',label='New')]
        t['items']=[dict(id=str(i),kind='seo' if i<9 else 'geo',text='t'+str(i),page='a',main=i==0,selected=True) for i in range(21)]
        t=self.post('update',id=t['id'],version=1,task=t)
        t['items'].append(dict(id='new',kind='geo',text='new',page='a',selected=True))
        self.assertIn('20',self.post('update',id=t['id'],version=2,task=t,status=400)['error'])
        t['items'][-1]['selected']=False
        self.assertEqual(len(self.post('update',id=t['id'],version=2,task=t)['items']),22)

    def test_excel_column_preview_and_gsc_without_date_cutoff(self):
        book=io.BytesIO()
        with zipfile.ZipFile(book,'w') as z:
            z.writestr('xl/workbook.xml','<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheet r:id="s" name="海外"/></workbook>')
            z.writestr('xl/_rels/workbook.xml.rels','<r><rel Id="s" Target="tab.xml"/></r>')
            z.writestr('xl/tab.xml','<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>短语</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>snow</t></is></c></row></sheetData></worksheet>')
        file=dict(name='arbitrary.xlsx',data=base64.b64encode(book.getvalue()).decode())
        preview,=self.post('columns',source=file)
        self.assertEqual(preview['headers'],['短语'])
        t=self.post('new',mode='table',name='雪')
        t=self.post('ingest',id=t['id'],version=1,sources=[dict(file,sheet='海外',columns={'0':'seo'})])
        self.assertEqual(t['items'][0]['text'],'snow')
        t=self.post('gsc',id=t['id'],version=2,period='2019-01 至 2021-08',
            sources=[dict(text='Top pages,Clicks,Impressions,CTR,Position\nhttps://example.org/a,0,35,0%,13.1')])
        self.assertEqual(t['gsc']['https://example.org/a']['clicks'],'0')
        self.assertEqual(t['period'],'2019-01 至 2021-08')

    def test_confirm_week_creates_geo_blog_and_page_once(self):
        t=self.post('new',mode='table',name='GEO')
        t['pages']=[dict(id='a',url='',label='How to',type='Blog',week='2027-01-04',day='2027-01-06'),
                    dict(id='b',url='https://example.org/b',type='集合页',label='FAQs',week='2027-01-04')]
        t['items']=[dict(id=i,page=i,kind='geo',text='Why '+i+'?',tier='问题词',selected=True) for i in ('a','b')]
        t=self.post('update',id=t['id'],version=1,task=t)
        self.assertEqual(self.post('plans','pages'),[])
        self.post('schedule',id=t['id'],version=2,week='2027-01-04')
        article,=self.post_state()['articles']
        page,=self.post('list','pages')
        self.assertEqual((article['keyword'],article['questions'],article['geoTopic']),('','Why a?','Why a?'))
        self.assertEqual((page['tags']['words'],page['prompt'],page['geoTopic']),([],'Why b?','Why b?'))
        self.assertIn('问题词',page['references'])
        self.assertEqual({p['kind']:p['start'] for p in self.post('plans','pages')},{'Blog':'2027-01-06','Pages':'2027-01-04'})
        self.post('schedule',id=t['id'],version=3,week='2027-01-04',status=400)
        self.assertEqual(len(self.post('plans','pages')),2)

    def post_state(self):
        c=http.client.HTTPConnection('127.0.0.1',self.port)
        self.addCleanup(c.close)
        c.request('GET','/api/state')
        return json.loads(c.getresponse().read())

    def test_workbook_with_weekly_sections_and_independent_url_suggestion(self):
        t=self.post('new',mode='table',name='店铺')
        t['pages']=[dict(id='a',type='详情页',label='A',url='https://example.org/old',week='2027-01-04',
                         meta=dict(title='New title',description='Summary',keywords='toy',url='/new',h1='New heading'))]
        t['items']=[dict(id='w',kind='seo',text='toy',page='a',main=True,selected=True),
                    dict(id='g',kind='geo',text='=1+1',page='a',selected=True,tier='探索集')]
        self.post('update',id=t['id'],version=1,task=t)
        book=self.post('excel',id=t['id'],version=2)
        with zipfile.ZipFile(io.BytesIO(book)) as z:
            self.assertEqual([s.get('name') for s in ET.fromstring(z.read('xl/workbook.xml')).findall('.//{*}sheet')],
                             ['页面规划总览','SEO Mapping','GEO Mapping','排期清单'])
            sheet=ET.fromstring(z.read('xl/worksheets/sheet4.xml'))
            values=[c.text for c in sheet.findall('.//{*}t')]
            for expected in ['2027-01-04','New title','Summary','toy','/new','https://example.org/old','New heading','=1+1','探索集']:
                self.assertIn(expected,values)
            self.assertFalse(sheet.findall('.//{*}f'))

    def test_analysis_offline_keeps_unmatched_and_supports_manual_scope(self):
        t=self.post('new',mode='table',name='例')
        t['pages']=[dict(id='a',type='集合页',url='https://example.org/toys',label='Toy trucks'),
                    dict(id='b',type='详情页',url='https://example.org/fly',label='Blue plane')]
        self.post('update',id=t['id'],version=1,task=t)
        self.post('ingest',id=t['id'],version=2,sources=[dict(text='关键词,搜索量,KD\nblue plane,100,3\nBooks,50,5')])
        self.post('analyze',id=t['id'],version=3,stage='mapping',model='not-verified',status=400)
        t=self.post('analyze',id=t['id'],version=3,stage='mapping',local=True)
        self.assertEqual(t['items'][0]['page'],'b')
        self.assertTrue(t['items'][1].get('page'))
        self.assertFalse(t['pages'][-1].get('url'))
        t=self.post('analyze',id=t['id'],version=4,stage='plan',local=True)
        self.assertTrue(t['items'][0]['main'])
        self.assertTrue(all(p.get('reason') for p in t['pages']))
        self.assertFalse(t['pages'][0].get('meta'))

    def test_site_scope_needs_brand_and_rejects_foreign_urls(self):
        t=self.post('new',mode='site',name='新站')
        self.assertIn('品牌',self.post('discover',id=t['id'],version=1,status=400)['error'])
        self.assertIn('品牌',self.post('read',id=t['id'],version=1,status=400)['error'])
        self.post('import',local=True,version=0,status=400)
        self.assertEqual(self.post('load')['library'],{})

    def test_local_plan_provides_an_editable_starting_point_only_for_seo(self):
        t=self.post('new',mode='table',name='站点')
        t=self.post('ingest',id=t['id'],version=1,sources=[dict(text='关键词,目标网址\nblue plane,https://example.org/planes')])
        t=self.post('analyze',id=t['id'],version=2,stage='plan',local=True)
        p=t['pages'][0]
        self.assertEqual(p['meta']['keywords'],'blue plane')
        self.assertEqual(p['meta']['url'],'https://example.org/planes')
        self.assertTrue(p['meta']['h1'])
        p.update(manualMeta=True)
        p['meta']['title']='Hand edited'
        self.post('update',id=t['id'],version=3,task=t)
        t=self.post('analyze',id=t['id'],version=4,stage='plan',local=True)
        self.assertEqual(t['pages'][0]['meta']['title'],'Hand edited')

    def test_old_task_retains_both_weeks_when_same_page_repeats(self):
        row=dict(url='https://example.org/plane',label='Plane',source='Manual',words=[dict(text='plane')],prompts=[])
        self.post('save', version=0, week='2027-01-04', rows=[row])
        self.post('save', version=1, week='2027-01-11', rows=[dict(row,words=[dict(text='jets')])])
        tasks=self.post('tasks')
        drafts=[self.post('open',id=t['id']) for t in tasks]
        self.assertEqual({p['week'] for t in drafts for p in t['pages']},{'2027-01-04','2027-01-11'})
        self.assertEqual(len(self.post('tasks')),2)

    def test_existing_targets_have_priorities_before_review_and_reimport_keeps_manual_values(self):
        t=self.post('new',mode='table',name='Shop')
        data=dict(text='Keyword,Target URL,Priority,Placement,Volume\ntrain,https://example.org/train,P1,H1,500')
        t=self.post('ingest',id=t['id'],version=1,sources=[data])
        t['items'][0].update(priority='P2',placement='FAQ',manual=True)
        t=self.post('update',id=t['id'],version=2,task=t)
        t=self.post('ingest',id=t['id'],version=3,sources=[data])
        i=t['items'][0]
        self.assertEqual((i['priority'],i['placement']),('P2','FAQ'))
        t=self.post('ingest',id=t['id'],version=4,sources=[dict(text='Keyword,Target URL\nFreight,https://example.org/freight')])
        self.assertIn(t['items'][1]['priority'],['P0','P1','P2','P3'])

    def test_unmapped_keywords_cluster_under_one_suggested_page_and_respect_edits(self):
        t=self.post('new',mode='table',name='Search')
        t=self.post('ingest',id=t['id'],version=1,sources=[dict(text='关键词,搜索量\nred toy plane,100\nblue toy plane,80\nred truck,90')])
        t=self.post('analyze',id=t['id'],version=2,stage='mapping',local=True)
        a,b,c=t['items']
        self.assertEqual(a['page'],b['page'])
        self.assertNotEqual(a['page'],c['page'])

    def test_scope_is_bound_to_brand_before_fetch(self):
        brand=self.post('source','manage',name='Indoor',website='https://example.org',text='Toy shop',
                        permission='仅限本地',use='手动指定',brandProfile=True,confirm=True)
        t=self.post('new',name='Site',mode='site')
        t.update(brand=brand['id'],pages=[dict(id='a',url='https://other.invalid/toys',type='集合页',label='Toys')])
        self.post('update',id=t['id'],version=1,task=t)
        self.assertIn('官网',self.post('read',id=t['id'],version=2,status=400)['error'])
        self.post('analyze',id=t['id'],version=2,stage='roots',local=True,status=400)

    def test_geo_only_export_omits_all_seo_suggestions_and_reopens(self):
        t=self.post('new',mode='table',name='纯问题')
        self.post('ingest',id=t['id'],version=1,sources=[dict(text='问题\nHow does this work?')])
        self.post('analyze',id=t['id'],version=2,stage='mapping',local=True)
        t=self.post('analyze',id=t['id'],version=3,stage='plan',local=True)
        t['pages'][0]['week']='2027-01-04'
        self.post('update',id=t['id'],version=4,task=t)
        book=self.post('excel',id=t['id'],version=5)
        file=dict(name='reopen.xlsx',data=base64.b64encode(book).decode())
        tabs=self.post('columns',source=file)
        self.assertEqual([tab['sheet'] for tab in tabs],['页面规划总览','GEO Mapping','排期清单'])
        self.assertNotIn('H1',tabs[0]['headers'])
        self.assertEqual(tabs[1]['sample'][0],'How does this work?')
        imported=self.post('new',mode='table',name='Reopened')
        result=self.post('ingest',id=imported['id'],version=1,sources=[dict(file,sheet='GEO Mapping')])
        self.assertEqual(result['pages'][0]['label'],'How does this work?')

    def test_import_into_site_scope_does_not_add_unselected_page(self):
        t=self.post('new',mode='site',name='范围')
        t['pages']=[dict(id='chosen',url='https://example.org/toys',type='集合页',label='Toys')]
        self.post('update',id=t['id'],version=1,task=t)
        result=self.post('ingest',id=t['id'],version=2,sources=[dict(text='关键词,目标网址\nToys,https://example.org/old')])
        self.assertEqual(len(result['pages']),1)
        self.assertEqual(result['items'][0]['original'],'https://example.org/old')
        self.assertTrue(result['items'][0]['conflict'])
        self.assertFalse(result['items'][0].get('page'))

    def test_step_reruns_keep_later_views_and_mark_stale_data(self):
        t=self.post('new',mode='table',name='New')
        rows=[dict(text='关键词,搜索量\nseed,900')]
        self.post('ingest',id=t['id'],version=1,sources=rows)
        self.post('analyze',id=t['id'],version=2,stage='mapping',local=True)
        self.post('analyze',id=t['id'],version=3,stage='plan',local=True)
        t=self.post('ingest',id=t['id'],version=4,sources=rows)
        self.assertEqual(t['step'],4)
        self.assertEqual(t['stale'],'mapping')
        t=self.post('analyze',id=t['id'],version=5,stage='mapping',local=True)
        self.assertEqual((t['step'],t['stale']),(4,'plan'))

    def test_semrush_multi_upload_preserves_seeds_and_groups(self):
        t=self.post('new',name='Oils',mode='table')
        header='Database,Keyword,Seed keyword,Page,Topic,Page type,Volume,Keyword Difficulty,Intent\n'
        sources=[dict(name=n,text=header+'us,spray bottle,'+n+',Oil tools,Oils,Sub page,80,22,Commercial') for n in ('oil mister','oil sprayer')]
        t=self.post('ingest',id=t['id'],version=1,sources=sources)
        i,=t['items']
        self.assertEqual(i['cluster'],'Oil tools')
        self.assertEqual(i['seeds'],['oil mister','oil sprayer'])
        self.assertFalse(i.get('url'))
        self.assertEqual(len(i['origins']),2)

    def test_market_uses_only_preferred_variant_and_clears_stale_selection(self):
        urls=['/products/cup','/fr-fr/products/cup','/en-fr/products/cup','/es-es/products/cup','/en-us/products/cup','/en-fr/products/cup?ref=x','/en-us/products/pan','/products/other']
        for lang,market,expected in [('英语','FR',['/en-fr/products/cup']),('法语','FR',['/fr-fr/products/cup']),('英语','US',['/en-us/products/cup','/en-us/products/pan','/products/other'])]:
            links=self.post('scope',language=lang,market=market,urls=['https://example.org'+u for u in urls])
            self.assertEqual([p['url'] for p in links],['https://example.org'+u for u in expected])

    def test_root_pool_product_synonyms_dedup_and_batches(self):
        brand=self.post('source','manage',name='Kitchen',website='https://example.org',text='Tools',permission='仅限本地',use='手动指定',brandProfile=True,confirm=True)
        t=self.post('new',mode='site',name='厨房')
        t.update(brand=brand['id'],language='英语',market='US',pages=[
          dict(id=str(n),url='https://example.org/products/'+str(n),label=k) for n,k in enumerate(
          ['Best Sellers','Oil Sprayer','Glass oil sprayer for cooking','How to clean an oil sprayer?','Coffee Grinder','Bread Box','Oil Sprayer'])])
        self.post('update',id=t['id'],version=1,task=t)
        t=self.post('analyze',id=t['id'],version=2,stage='roots',local=True)
        roots=t['roots'].lower().splitlines()
        self.assertIn('oil mister',roots)
        self.assertIn('oil sprayer',roots)
        self.assertNotIn('best sellers',roots)
        self.assertNotIn('glass oil sprayer for cooking',roots)
        self.assertFalse(any('?' in r for r in roots))
        self.assertEqual(roots.count('oil sprayer'),1)
        self.assertGreater(len(t['rootGroups']),1)

    def test_market_change_hides_old_scope_without_reassigning_items(self):
        t=self.post('new',mode='site',name='Locale')
        t.update(language='英语',market='US',pages=[dict(id='a',url='https://example.org/en-us/products/cup',label='cup',type='详情页')])
        t=self.post('update',id=t['id'],version=1,task=t)
        t['market']='FR'
        t=self.post('update',id=t['id'],version=2,task=t)
        self.assertEqual(t['pages'],[])
        self.assertEqual(t['step'],0)
