"""Run the specified .cjs suites with an empty, ephemeral local library each."""
import os
from pathlib import Path
import subprocess
import sys
from threading import Thread
from tempfile import TemporaryDirectory

APP=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(APP),str(APP/'tests')]
from server import serve
from brand_fixture import fetch

SUITES={p.stem for p in (APP/'tests').glob('*.cjs') if 'chromium.launch' in p.read_text(encoding='utf8')}


def check(name):
    if name not in SUITES:
        raise ValueError('Unknown test suite')
    with TemporaryDirectory() as folder:
        server=serve(Path(folder)/'test.sqlite3',0)
        server.pointer=None
        server.brand_fetch=fetch
        if name=='rich-edit':
            import json
            import time
            def fixture(model,body):
                time.sleep(.25)
                values=json.loads(body.splitlines()[-1])['items']
                return {'items':[v.upper() for v in values]}
            server.workspace.gateway.valid.add('fixture')
            server.workspace.gateway.generate=fixture
        worker=Thread(target=server.serve_forever,daemon=True)
        worker.start()
        try:
            env=dict(os.environ,INKFLOW_HOME=folder,INKFLOW_TEST_PORT=str(server.server_port))
            for suite in (['manuscript',name] if name in ('continuity','library') else [name]):
                test=APP/'tests'/(suite+'.cjs')
                print(test.name,flush=True)
                result=subprocess.run(['node',str(test)],cwd=APP,env=env)
                if result.returncode:
                    return result.returncode
            return 0
        finally:
            server.shutdown()
            worker.join()
            server.server_close()
            server.workspace.pool.shutdown()
            server.workspace.db.close()


if __name__=='__main__':
    sys.exit(max(check(name) for name in (sys.argv[1:] or sorted(SUITES))))
