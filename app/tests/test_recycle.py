import unittest
import test_flow as prior
from core.storage.store import Workspace

class Recycle(unittest.TestCase):
    def test_project_versions_and_restore(self):
        w=Workspace(':memory:')
        self.addCleanup(w.db.close)
        self.addCleanup(w.pool.shutdown)
        w.create(dict(token='a',batch='test',rows=[prior.ROW]))
        d=w.all()[0]
        req=dict(prior.ref(d),op='trash',confirm=True)
        for overrides in [dict(confirm=False),dict(project='missing'),dict(version=-1)]:
            with self.assertRaises(ValueError):
                w.manage({**req,**overrides})
        w.manage(req)
        self.assertFalse(w.all())
        with self.assertRaises(ValueError):
            w.get(req)
        with self.assertRaises(ValueError):
            w.manage(dict(req,op='untrash'))
        w.manage(dict(req,op='untrash',version=d['version']+1))
        self.assertEqual(w.all()[0]['version'],d['version']+2)
        self.assertFalse(w.state()['trash'])
        self.assertEqual(w.history(req)[1]['event'],'trash')
        for job in ('queued','running','unknown'):
            d=w.all()[0]
            d['job']=job
            with w.transaction():
                w.save(d,'fixture')
            with self.assertRaises(ValueError):
                w.manage(dict(prior.ref(d),op='trash',confirm=True))
