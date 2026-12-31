"""Regression cases from the public FMS comparison. No API credentials or remote calls."""
import unittest
import test_flow  # sets the application import path
from core.ai.models import apply_result, prompt
from core.content.reader import render
from core.storage.catalog import quality, defaults
from core.storage.store import new_article, edit


class EnglishBlog(unittest.TestCase):
    def setUp(self):
        self.doc = defaults(new_article(dict(test_flow.ROW, keyword='RC crawler', language='英语'), 'sample'))
        self.url = 'https://example.org/model/brushless?version=1&color=black'
        self.doc.update(parts=[''], outline=['中文内部要求'], title='RC crawler', locks=[False],
                        brandRequired=True, run={'refs':[{'text':'Details\n'+self.url+'\n'}]})

    def write(self,**section):
        apply_result(self.doc,'write',dict(sections=[dict(number=1,**section)],review='检查'))

    def test_model_urls_must_be_complete(self):
        for url in [self.url[:-1], self.url.split('?')[0], 'https://example.org', self.url+'1']:
            with self.subTest(url=url), self.assertRaisesRegex(ValueError,'链接'):
                self.write(heading='Fit',text='See below.',links=[['Details',url]])
            self.assertEqual(self.doc['parts'], [''])

    def test_modules_excluded_and_reader_clean(self):
        self.write(heading='Fit',text='Both trucks measure 126 mm.',
                     table=[['Width','A','B'],['Body','126 mm','126 mm']],links=[['Model details',self.url]])
        self.assertEqual(quality(self.doc)['units'],5)
        html=render(self.doc)
        self.assertEqual(html.count('<h1>'),1)
        self.assertNotIn('中文内部要求',html)
        self.assertIn('&amp;color=black',html)
        self.assertIn('<th scope="col">Width</th>',html)

    def test_rich_prose_reader_and_locks(self):
        self.write(heading='Fit',text='See model details <script>',links=[['model details',self.url]])
        styles=[[['See ',0],['model',1],[' details',6],[' <script>',0]]]
        edit(self.doc,dict(parts=self.doc['parts'],locks=[True],styles=styles))
        html=render(self.doc)
        self.assertIn('><strong>model</strong><u><em> details</em></u></a> &lt;script&gt;',html)
        self.assertEqual(html.count('href="https://example.org/model/'),1)
        for changes in [dict(styles=[[]]),dict(blocks=[{}]),dict(styles=[[['fake',1]]])]:
            with self.assertRaises(ValueError):
                edit(self.doc,dict(parts=self.doc['parts'],locks=[False],**changes))

    def test_brief_to_body_boundaries(self):
        instruction=prompt(self.doc,'write')
        self.assertIn('两个数值相等',instruction)
        self.assertIn('40–90',instruction)
        self.doc['parts']=['A completed paragraph.']
        review=prompt(self.doc,'write')
        self.assertIn('统读',review)
        self.assertIn('核算差值',review)
        self.assertNotIn('按本节预算',review)

