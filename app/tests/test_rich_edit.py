import io
import unittest
import zipfile
from xml.etree import ElementTree as ET
import test_flow
from core.ai.models import apply_result
from core.content.reader import render
from core.storage.catalog import defaults, section_text
from core.storage.store import Workspace, new_article, edit
from core.content.rewrite import rewrite
from core.content.word_export import word_document, W


class RichEditing(unittest.TestCase):
    def setUp(self):
        self.d=defaults(new_article(dict(test_flow.ROW,language='英语'),'test'))
        self.d.update(stage='writing',parts=['',''],locks=[False,False],outline=['A','B'],
                      title='Buying guide',run={'refs':[]},brief=test_flow.BRIEF)

    def generate(self):
        apply_result(self.d,'write',{'review':'ok','sections':[
            {'number':1,'heading':'How to choose?','text':'Compare wheel sizes before ordering.'},
            {'number':2,'heading':'Fit','text':'Use the size guide and read the parts guide.'}]})

    def test_links_have_destinations_and_faq_at_end(self):
        self.generate()
        doc=render(self.d)
        self.assertGreaterEqual(doc.count('<a href='),2)
        for b in self.d['blocks'].values():
            for _,target in b.get('links',[]):
                self.assertIn('id="'+target[1:]+'"',doc)
        self.assertTrue(self.d['blocks']['1']['faq'])
        self.assertIn('FAQPage',doc)

    def test_sourced_phrases_and_unicode_offsets(self):
        self.d['notes']='https://example.org/size-guide\nhttps://example.org/parts-guide'
        self.generate()
        self.assertIn('the <a href="https://example.org/size-guide">size guide</a>',render(self.d))
        edit(self.d,dict(parts=['🚵 Bike Bike','Fitting'],locks=[False,False],blocks=[
            {'links':[['Bike','https://example.org/second']],'linkStarts':[7]},{}]))
        self.assertIn('🚵 Bike <a href="https://example.org/second">Bike</a>',render(self.d))
        self.assertIn('🚵 Bike Bike',section_text(self.d,0))

    def test_revisit_preserves_body(self):
        self.generate()
        self.d['locks'][1]=True
        before=self.d['parts'][:]
        with self.assertRaises(ValueError):
            edit(self.d,{'revisit':True,'outline':['one']})
        edit(self.d,{'revisit':True,'outline':['new','same']})
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        w.transition(self.d,'confirm',{})
        self.assertEqual(before,self.d['parts'])
        self.assertEqual(self.d['locks'],[False,True])

    def test_retry_checks_consent(self):
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        self.d.update(job='unknown',op='write')
        with self.assertRaisesRegex(ValueError,'受理状态'):
            w.transition(self.d,'write',{})
        with self.assertRaisesRegex(ValueError,'外发'):
            w.transition(self.d,'write',{'retryUnknown':True})

    def test_rewrite_preserves_source_permissions_and_count(self):
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        brand=w.manage(dict(op='source',name='Brand',website='https://example.org',text='Test',
                            brandProfile=True,confirm=True,permission='每次确认',use='手动指定'))['id']
        x=dict(kind='page',id='a',project='default',epoch=w.epoch,brandId=brand,materials=[brand],
               model='fixture',items=['one'],field='intro',context={},surroundings='one')
        w.gateway.valid.add('fixture')
        w.gateway.generate=lambda m,b:{'items':['new','extra']}
        with self.assertRaisesRegex(ValueError,'确认'):
            rewrite(w,x)
        with self.assertRaisesRegex(ValueError,'不完整'):
            rewrite(w,dict(x,consent=True))
        w.manage(dict(op='permission',source=brand,permission='仅限本地'))
        with self.assertRaisesRegex(ValueError,'权限'):
            rewrite(w,dict(x,consent=True))
        self.assertEqual(len(w.bills()),1)

    def test_word_data(self):
        fragment='<h1>Trail &amp; Road</h1><table><thead><tr><th>Model</th></tr></thead><tbody><tr><td><a href="https://example.org/p?a=1&amp;c=2"><b>测试</b></a></td></tr></tbody></table>'
        with zipfile.ZipFile(io.BytesIO(word_document(fragment))) as doc:
            self.assertIsNone(doc.testzip())
            for path in doc.namelist():
                ET.fromstring(doc.read(path))
            xml=ET.fromstring(doc.read('word/document.xml'))
            self.assertIsNotNone(xml.find('.//w:tbl//w:hyperlink//w:b',{'w':W}))
            self.assertIn('测试',''.join(xml.itertext()))
            self.assertEqual(ET.fromstring(doc.read('word/_rels/document.xml.rels'))[0].get('Target'),'https://example.org/p?a=1&c=2')
