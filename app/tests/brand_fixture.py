import sys,base64
from pathlib import Path
import os
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from server import serve
def fetch(url):
    if url=='https://north.example':
        return b'<head><meta name="description" content="Trail maps for walkers"><meta property="og:site_name" content="North"><link rel="icon" href="/mark.png"></head>'
    if url=='https://north.example/mark.png':
        return base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=")
    raise TimeoutError()
if __name__=='__main__':
    port=int(os.environ['INKFLOW_TEST_PORT'])
    if port in (8765,8766):
        raise ValueError('Use an isolated test port')
    s=serve(':memory:',port)
    s.brand_fetch=fetch
    s.serve_forever()
