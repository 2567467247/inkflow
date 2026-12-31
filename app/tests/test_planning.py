import unittest
from unittest.mock import patch
from core.research.planning import action, read_books
from core.storage.store import Workspace


class Planning(unittest.TestCase):
    def setUp(self):
        self.w = Workspace(':memory:')
        self.addCleanup(self.w.db.close)
        self.addCleanup(self.w.pool.shutdown)
        self.week = '2027-01-04'
        self.item = dict(url='https://example.org/products/toy/', label='Toy',source='Week 1',
                         words=[dict(text='main'),dict(text='other')],
                         prompts=[dict(text='What size?',ref='Week 1 #3')])

    def call(self, op, version=0, **kwargs):
        return action(self.w,dict(op=op,project='default',week=self.week,version=version,**kwargs))

    def test_confirm_and_stale(self):
        self.call('save',rows=[self.item])
        self.assertFalse(self.w.records('plans'))
        self.assertFalse(self.w.records('sitePages'))
        with self.assertRaisesRegex(ValueError,'冲突'):
            self.call('save',rows=[])
        self.call('confirm',1)
        self.assertEqual(self.call('load')['board']['weeks'],{})
        plan, = self.w.records('plans')
        page, = self.w.records('sitePages')
        self.assertEqual((plan['target'],plan['start'],plan['end']),(page['id'],self.week,'2027-01-10'))
        self.assertEqual((page['pageType'],page['term'],page['secondary']),('详情页','main','other'))
        self.assertEqual(page['tags']['words'][0]['priority'],'P0')
        self.assertIn('Week 1 #3',page['references'])
        with self.assertRaises(ValueError):
            self.call('confirm',1)
        with self.assertRaises(ValueError):
            self.call('confirm',2)
        self.assertEqual(len(self.w.records('sitePages')),1)

    def test_conflict_is_atomic_and_other_week_allowed(self):
        self.call('save',rows=[self.item])
        self.call('confirm',1)
        rows = [dict(self.item,url='https://example.org/other'),dict(self.item,url=self.item['url']+'?tag=1#q')]
        self.call('save',2,rows=rows)
        with self.assertRaisesRegex(ValueError,'本周已有'):
            self.call('confirm',3)
        self.assertEqual(len(self.w.records('sitePages')),1)
        self.assertEqual(len(self.w.records('plans')),1)
        self.assertEqual(len(self.call('load')['board']['weeks'][self.week]),2)
        self.week = '2027-01-11'
        self.call('save',3,rows=rows)
        self.call('confirm',4)
        self.assertEqual(len(self.w.records('plans')),3)
        self.assertIn('2027-01-04',self.call('load')['board']['weeks'])

    def test_validation_and_scope(self):
        for row in (dict(self.item,url='http://example.org'),dict(self.item,words=[]),
                    dict(self.item,url='https://user@site.test'),dict(self.item,words=[dict(text='')])):
            with self.assertRaises(ValueError):
                self.call('save',rows=[row])
        self.call('save',rows=[self.item])
        with self.w.transaction():
            self.w.put('projects',dict(name='Other'),'other')
        self.assertFalse(action(self.w,dict(project='other',op='load'))['board'])
        with self.assertRaises(ValueError):
            action(self.w,dict(project='other',op='confirm',week=self.week,version=0))

    def test_mapping_and_week(self):
        tabs = [dict(name='Overview',rows=[
            ['Target URL','Keyword','Volume','KD','Current URL'],
            ['/planes','glider','500','0','/other'],['/planes/','GLIDER','500','0','/planes'],
            ['Target URL','Prompt','Visibility','FMS mentions','Competitor mentions'],
            ['/planes','Which glider?','0','0','another:1'],['/planes','Which color?','','',''],
            ['javascript:alert(1)','x']]),
            dict(name='Week 2',rows=[['关键词','Target URLs','优先级'],['glider','https://example.org/planes','P0']])]
        with patch('core.research.planning.parse_xlsx',return_value=tabs):
            data=read_books([('example.xlsx',b'')],'https://example.org')
        p,=data['pages']
        self.assertEqual(data['skipped'],2)
        self.assertEqual(p['words'][0]['kd'],'0')
        self.assertTrue(p['words'][0]['mismatch'])
        self.assertEqual(p['prompts'][0]['mention'],'未出现')
        self.assertNotIn('mention',p['prompts'][1])
        self.assertEqual(data['samples'][0]['period'],2)

    def test_bad_workbook(self):
        with self.assertRaisesRegex(ValueError,'工作簿'):
            self.call('import',files=[dict(name='x.xlsx',data='AAAA')])
        self.assertFalse(self.call('load')['library'])
