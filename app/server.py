"""Run with Python 3.11+ on the author's computer."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import argparse
import http.client
import io
import csv
import json
import os
import webbrowser
from core.research import extract, collection_source, public_get
from core.brands import preview
from core.brand_report import report_action
from core.store import Workspace, Unknown
from core.sheets import parse_xlsx
import base64
import hashlib
from core.reader import READER_STYLE
from core import archive, publication, planning
from core.rewrite import rewrite
from core.word_export import word_document
from core.page_copy import generate_page, local_weekly

STYLE_HASH=base64.b64encode(hashlib.sha256(READER_STYLE.encode()).digest()).decode()

DEFAULT_PORT=8766
BUILD='1.11.0'
WEB=Path(__file__).resolve().parent/'web'
STATIC={'/brands.js':('brands.js','text/javascript; charset=utf-8'),'/navigation.js':('navigation.js','text/javascript; charset=utf-8'),'/features.js':('features.js','text/javascript; charset=utf-8'),'/features.css':('features.css','text/css'),'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript; charset=utf-8'),
        '/style.css':('style.css','text/css'),'/street.png':('street.png','image/png')}


for name in ('resume','publication','storage','boot','article-blocks','article-ui','page-rules','weekly','rich-copy','rich-actions','page-export','page-workflow','page-tags','page-desk','schedule'):
    STATIC[f'/{name}.js']=(name+'.js','text/javascript; charset=utf-8')
STATIC['/production.css']=('production.css','text/css; charset=utf-8')
STATIC['/planning.js']=('planning.js','text/javascript; charset=utf-8')
STATIC['/planning.css']=('planning.css','text/css; charset=utf-8')
STATIC['/brand-report.js']=('brand-report.js','text/javascript; charset=utf-8')
STATIC['/brand-report.css']=('brand-report.css','text/css; charset=utf-8')


class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def reply(self,body,status=200,kind='application/json'):
        if not isinstance(body,bytes):
            body=json.dumps(body,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'sha256-"+STYLE_HASH+"'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        try:
            self.end_headers()
            self.wfile.write(body)
        except ConnectionError:
            # A cancelled browser navigation has no recipient for an error reply.
            self.close_connection=True

    def allowed(self):
        host='127.0.0.1:'+str(self.server.server_port)
        return self.headers.get('Host')==host and self.headers.get('Origin','http://'+host)=='http://'+host

    def do_GET(self):
        if self.headers.get('Content-Length','0')!='0':
            return self.reply({'error':'GET 不接受请求体'},400)
        if not self.allowed():
            return self.reply({},403)
        path=urlsplit(self.path).path
        if path=='/api/version':
            return self.reply(dict(app='Inkflow',build=BUILD,port=self.server.server_port,
                                   defaultPort=DEFAULT_PORT,library=self.server.library))
        if path=='/api/state':
            return self.reply(self.server.workspace.state())
        if path.startswith('/api/picture/'):
            w=self.server.workspace
            with w.lock:
                data=w.db.execute('select mime,bytes from pictures where id=?',(path.split('/')[-1],)).fetchone()
            if data:
                return self.reply(data[1],kind=data[0])
            return self.reply({},404)
        if path in STATIC:
            file,kind=STATIC[path]
            return self.reply((WEB/file).read_bytes(),kind=kind)
        self.reply({},404)

    def migrate(self,x):
        result=archive.migrate(self.server,x)
        self.server.library=library_id(result['path'])
        return result

    def do_POST(self):
        if not self.allowed() or self.headers.get('X-Inkflow')!='local':
            return self.reply({},403)
        w=self.server.workspace
        routes={'/api/word':lambda x:word_document(x['html']),'/api/rewrite':lambda x:rewrite(w,x),'/api/brand-report':lambda x:report_action(w,x,self.server.brand_fetch),
                '/api/archive':lambda x:archive.info(self.server),'/api/pages':lambda x:archive.page_records(w,x),
                '/api/planning':lambda x:planning.action(w,x),
                '/api/migrate':self.migrate,'/api/address':lambda x:publication.address(w,x),
                '/api/illustrate':lambda x:publication.illustrate(w,x),'/api/page-copy':lambda x:generate_page(w,x),'/api/local-weekly':local_weekly,'/api/brand-preview':lambda x:preview(x,self.server.brand_fetch),'/api/collection-source':collection_source,'/api/reader':w.reader,'/api/manage':w.manage,'/api/history':w.history,'/api/import':w.create,'/api/edit':w.update,'/api/action':w.action,
                '/api/connect':w.connect,'/api/test':w.test,'/api/export':w.export}
        try:
            size=int(self.headers.get('Content-Length','0'))
            if not 0<size<=(32_000_000 if self.path=='/api/pages' else 8_000_000):
                raise ValueError('输入为空或超过 8 MB')
            raw=self.rfile.read(size)
            if self.path=='/api/extract':
                from urllib.parse import unquote
                name=unquote(self.headers.get('X-Name',''))
                try:
                    return self.reply({'text':extract(name,raw)})
                except ValueError:
                    raise
                except Exception:
                    raise ValueError('无法解析此文件，可能已损坏、加密或尚未同步') from None
            if self.path in ('/api/sheet','/api/weekly'):
                weekly=self.path=='/api/weekly'
                if raw.startswith(b'PK'):
                    if weekly:
                        return self.reply({'tabs':parse_xlsx(raw,weekly=True)})
                    rows=parse_xlsx(raw)
                else:
                    try:
                        text=raw.decode('utf-8-sig')
                    except UnicodeError:
                        text=raw.decode('gb18030')
                    rows=list(csv.reader(io.StringIO(text),delimiter='\t' if '\t' in text else ','))
                if len(rows)>1001:
                    raise ValueError('最多 1000 条数据和一行表头')
                if weekly:
                    return self.reply({'tabs':[{'name':'导入清单','rows':rows}]})
                return self.reply({'rows':rows})
            if self.path not in routes:
                return self.reply({},404)
            value=routes[self.path](json.loads(raw))
            if self.path=='/api/word':
                return self.reply(value,kind='application/vnd.openxmlformats-officedocument.wordprocessingml.document')
            return self.reply(value,kind='application/zip' if isinstance(value,bytes) else 'application/json')
        except (TypeError,AttributeError,KeyError,UnicodeError,json.JSONDecodeError):
            self.reply({'error':'数据格式不正确，请检查输入'},400)
        except (ValueError,Unknown) as e:
            self.reply({'error':str(e)},409 if '版本冲突' in str(e) else 400)
        except Exception:
            self.reply({'error':'操作失败，请检查文件或本机数据目录'},500)


def library_id(path):
    # Compare local launch targets without exposing filesystem paths to the browser.
    return hashlib.sha256(os.path.normcase(os.path.abspath(path)).encode()).hexdigest()[:24]


def reuse(port,path):
    client=http.client.HTTPConnection('127.0.0.1',port,timeout=2)
    try:
        client.request('GET','/api/version')
        response=client.getresponse()
        info=json.loads(response.read(2048)) if response.status==200 else {}
        return (isinstance(info,dict) and info.get('app')=='Inkflow' and
                info.get('build')==BUILD and info.get('library')==library_id(path))
    except (OSError,http.client.HTTPException,ValueError):
        return False
    finally:
        client.close()


class LocalServer(ThreadingHTTPServer):
    # Windows address reuse can otherwise allow two listeners on one port.
    allow_reuse_address=os.name!='nt'


def serve(path,port):
    http=LocalServer(('127.0.0.1',port),Handler)
    http.library=library_id(path)
    http.workspace=Workspace(path)
    http.brand_fetch=public_get
    return http


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--port',type=int,default=DEFAULT_PORT)
    p.add_argument('--open',action='store_true')
    args=p.parse_args()
    existing=Path(__file__).resolve().parent/'verification'
    fallback=existing if (existing/'workbench.sqlite3').is_file() else Path(os.getenv('LOCALAPPDATA') or Path.home())/'Inkflow'
    pointer=Path(__file__).resolve().parent/'archive-location.txt'
    root=archive.location(fallback,pointer)
    root.mkdir(exist_ok=True,parents=True)
    path=root/'workbench.sqlite3'
    if args.open and args.port and reuse(args.port,path):
        webbrowser.open(f'http://127.0.0.1:{args.port}/')
        raise SystemExit(0)
    try:
        server=serve(path,args.port)
        server.pointer=None if os.getenv('INKFLOW_HOME') else pointer
    except OSError as exc:
        if exc.errno not in (98,48,10048) and getattr(exc,'winerror',None)!=10048:
            raise
        raise SystemExit(f'端口 {args.port} 已被占用。请核对工作台版本和资料库，保存进度并退出旧服务后重试。') from None
    address=f'http://127.0.0.1:{server.server_port}/'
    print('Inkflow',address,flush=True)
    if args.open:
        webbrowser.open(address)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        server.workspace.pool.shutdown()
        server.workspace.db.close()


