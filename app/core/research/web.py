"""Bounded public HTTPS reads and non-executing local document extraction."""
import csv
import io
import json
import os
import re
import socket
import ssl
import zipfile
import ipaddress
import http.client
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, urlencode, quote, urlunsplit
from xml.etree import ElementTree
from ..sheets import parse_xlsx


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip=0
        self.lines=[]
        self.tag=''

    def handle_starttag(self,tag,attrs):
        if tag in ('script','style','noscript','template'):
            self.skip+=1
        self.tag=tag

    def handle_endtag(self,tag):
        if tag in ('script','style','noscript','template'):
            self.skip=max(0,self.skip-1)
        self.tag=''

    def handle_data(self,data):
        if not self.skip and data.strip():
            label=self.tag if self.tag in ('h1','h2','h3','title') else '段'
            if len(self.lines)<2000:
                self.lines.append(f'{label} {len(self.lines)+1}  {data.strip()}')


def extract(name,raw):
    ext=Path(name).suffix.lower()
    if ext in ('.jpg','.png','.jpeg','.webp'):
        raise ValueError('图片尚无可信文字。请人工核对并录入图中位置、型号与原值')
    if ext in ('.ppt','.xls','.doc'):
        raise ValueError('旧版二进制文件，请另存为对应的 Open XML 格式后导入')
    if ext=='.pdf':
        try:
            from pypdf import PdfReader
        except ImportError:
            raise ValueError('本机未安装可选组件 pypdf，请提供可检索文字及页码') from None
        lines=[]
        for i,p in enumerate(PdfReader(io.BytesIO(raw)).pages,1):
            t=p.extract_text().strip()
            if not t:
                raise ValueError(f'第 {i} 页为扫描件或无可读文字，需人工核实')
            lines.append(f'第 {i} 页  {t}')
    elif ext in ('.docx','.pptx'):
        lines=[]
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            if sum(i.file_size for i in z.infolist())>25000000:
                raise ValueError('压缩内容过大')
            names=['word/document.xml'] if ext=='.docx' else sorted(
                (n for n in z.namelist() if re.fullmatch(r'ppt/slides/slide\d+\.xml',n)),
                key=lambda n:int(re.search(r'\d+',n)[0]))
            for n in names:
                data=z.read(n)
                if b'<!' in data or b'\0' in data:
                    raise ValueError('不支持的 XML 内容')
                for i,p in enumerate(ElementTree.fromstring(data).findall('.//{*}p'),1):
                    text=''.join(t.text or '' for t in p.findall('.//{*}t')).strip()
                    if text:
                        lines.append(f'{n} · 段 {i}  {text}')
    elif ext in ('.csv','.xlsx'):
        rows=parse_xlsx(raw) if ext=='.xlsx' else csv.reader(io.StringIO(raw.decode('utf-8-sig')))
        lines=[f'首表 · 行 {i}  '+json.dumps(row,ensure_ascii=False) for i,row in enumerate(rows,1) if any(row)]
    else:
        if ext not in ('.html','.htm','.md','.txt','.json'):
            raise ValueError('文件类型不支持')
        text=raw.decode('utf-8-sig')
        if ext in ('.html','.htm'):
            page=Page()
            page.feed(text)
            lines=page.lines
        elif ext=='.json':
            lines=[]
            def flatten(key,v):
                if isinstance(v,(dict,list)):
                    for name,value in (v.items() if isinstance(v,dict) else enumerate(v)):
                        flatten(f'{key}[{json.dumps(name,ensure_ascii=False)}]',value)
                else:
                    lines.append(key+'  '+json.dumps(v,ensure_ascii=False))
            flatten('$',json.loads(text))
        else:
            lines=[f'L{i}  {v}' for i,v in enumerate(text.splitlines(),1) if v.strip()]
    result='\n'.join(lines)
    if not result or len(result)>250000:
        raise ValueError('未读到正文或超过 25 万字符，请拆分或人工核对')
    return result


def public_get(url, *, agent='Inkflow/1.0', status_only=False):
    u=urlsplit(url)
    if u.scheme!='https' or not u.hostname or u.username is not None or u.port not in (None,443):
        raise ValueError('仅允许公开 HTTPS 标准端口')
    host=u.hostname.encode('idna').decode()
    addresses=socket.getaddrinfo(host,443,type=socket.SOCK_STREAM)
    fake_network=ipaddress.ip_network('198.18.0.0/15')
    for entry in addresses:
        addr=ipaddress.ip_address(entry[4][0])
        # 本机 TUN 代理（Mihomo / Clash Meta fake-IP）会把域名解析到 198.18.0.0/15（RFC 2544 基准网段）。
        # 连接该保留段会经本地隧道回连目标公网主机；其余非公网地址（内网、回环、多播等）仍禁止访问。
        fake=addr.version==4 and addr in fake_network
        if (not addr.is_global and not fake) or addr.is_multicast or getattr(addr,'ipv4_mapped',None):
            raise ValueError('禁止访问非公网地址')
    conn=http.client.HTTPSConnection(host,timeout=7)
    try:
        with socket.create_connection((addresses[0][4][0],443),timeout=7) as sock:
            conn.sock=ssl.create_default_context().wrap_socket(sock,server_hostname=host)
            path=urlunsplit(('','',u.path or '/',u.query,''))
            conn.request('GET',quote(path,safe='/:?&=%+;,@'),headers={'User-Agent':agent})
            response=conn.getresponse()
            if status_only=='code':
                return response.status
            if response.status!=200:
                raise ValueError(f'HTTP {response.status}，未跟随跳转')
            if status_only:
                return b""
            raw=response.read(3000001)
            if len(raw)>3000000:
                raise ValueError('页面过大（超过 3 MB）')
            return raw
    finally:
        conn.close()


def collection_source(request):
    """Read only when requested. Reuse public_get's pinned, public, no-redirect connection."""
    agents={
        'desktop':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/132.0.0.0 Safari/537.36',
        'mobile':'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/132.0.0.0 Mobile Safari/537.36',
        'status':'Inkflow/1.0'
    }
    device=request.get('device')
    address=request.get('url')
    if device not in agents or not isinstance(address,str) or len(address)>4096:
        raise ValueError('请提供有效页面地址和设备')
    try:
        data=public_get(address,agent=agents[device],status_only=device=='status')
        return dict(status=200,html=data.decode('utf-8-sig'))
    except UnicodeError:
        raise ValueError('页面并非 UTF-8，请直接粘贴源代码') from None
    except socket.gaierror:
        raise ValueError('无法解析域名，请检查网址和网络连接') from None
    except TimeoutError:
        raise ValueError('连接或读取超时，请稍后重试或粘贴源码') from None
    except ssl.SSLError:
        raise ValueError('HTTPS 证书或连接验证失败，请检查网址或粘贴源码') from None
    except (OSError,http.client.HTTPException) as e:
        raise ValueError(f'公开页面读取失败（{type(e).__name__}），请核对地址或粘贴源码') from None


MODES=['本地','指定来源','标准研究','深度研究','导入报告','混合研究']


def research(x):
    mode=x['mode']
    if mode not in MODES:
        raise ValueError('研究模式无效')
    if not x.get('query','').strip():
        raise ValueError('请填写查询词')
    online=mode not in ['本地','导入报告']
    if online and x.get('consent') is not True:
        raise ValueError('联网需要单独授权')
    date=datetime.now().isoformat(timespec='seconds')
    if mode=='导入报告':
        date=x.get('date','').strip()
        if not date or not x.get('text','').strip():
            raise ValueError('请提供原报告日期及内容')
    result=dict(mode=mode,query=x['query'],date=date,market=x.get('market',''),language=x.get('language',''),
                errors=[],pages=[],text=x.get('text','') if not online or mode=='混合研究' else '',
                observed='未观测',calls=0,spent=0)
    if not online:
        if not result['text'].strip():
            raise ValueError('请提供本地研究材料')
        return result
    limit=max(0,min(20,int(x.get('limit',5))))
    budget=int(x.get('budget',0))
    if budget<0:
        raise ValueError('研究预算不可为负')
    service=os.environ.get('INKFLOW_SEARCH','')
    cost=int(os.getenv('INKFLOW_SEARCH_COST','0'))
    allow,deny=([k.strip().lower().strip('.') for k in re.split('[,，\\s]+',x.get(key,'')) if k.strip('.')] for key in ['allow','deny'])
    def permitted(url):
        host=(urlsplit(url).hostname or '').lower().rstrip('.')
        match=lambda group:any(host==domain or host.endswith('.'+domain) for domain in group)
        return not match(deny) and (not allow or match(allow))
    urls=list(x.get('urls',[])) if mode in ('指定来源','混合研究') else []
    if mode=='指定来源' and not urls:
        raise ValueError('请指定来源网址')
    if mode!='指定来源' and limit:
        for term in ([x['query'],x['query']+' FAQ',x['query']+' comparison'] if mode=='深度研究' else [x['query']]):
            if len(urls)>=limit:
                break
            if not service:
                result['errors'].append('未配置搜索服务，实时搜索未执行')
                break
            if cost<0 or result['spent']+cost>budget:
                result['errors'].append('搜索预算不足，停止检索')
                break
            result['spent']+=cost
            result['calls']+=1
            try:
                query=urlencode(dict(q=term+' '+result['market'],language=result['language'],format='json'))
                response=json.loads(public_get(service+'?'+query))
                urls.extend(row['url'] for row in response['results'][:max(1,limit//3) if mode=='深度研究' else limit*3])
            except Exception:
                result['errors'].append('搜索服务未返回可用的结果')
                break
    attempted=0
    for url in dict.fromkeys(urls):
        if attempted>=limit:
            break
        try:
            if not permitted(url):
                result['errors'].append('域名限制 · '+url)
                continue
            attempted+=1
            page=Page()
            page.feed(public_get(url).decode('utf-8','replace'))
            if not page.lines:
                raise ValueError('未读取到正文')
            title=next((v.split('  ',1)[-1] for v in page.lines if v.startswith(('title ','h1 '))),url)
            kind=next((label for pattern,label in [(r'faq|常见问题','问答'),(r'指南|教程|how to|guide','指南'),
                     (r'对比|comparison| vs ','对比'),(r'product|规格|参数|产品','产品')] if re.search(pattern,title,re.I)),'未分类')
            result['pages'].append({'url':url,'title':title,'type':kind,'characters':sum(len(v.split('  ',1)[-1]) for v in page.lines),
                                    'mentions':sum(v.casefold().count(x['query'].casefold()) for v in page.lines),'excerpt':'\n'.join(page.lines)[:4000],
                                    'questions':[v for v in page.lines if '?' in v or '？' in v][:12],
                                    'headings':[v for v in page.lines if v.startswith(('h1 ','h2 ','h3 ','title '))][:25]})
        except Exception as e:
            result['errors'].append(url+' · '+(str(e) if isinstance(e,ValueError) else '无法读取'))
    if not result['pages']:
        result['errors'].append('缺少实时页面，搜索结论待核')
    questions={}
    for page in result['pages']:
        for question in page['questions']:
            questions.setdefault(question.split('  ',1)[-1][:300],set()).add(page['url'])
    result['questions']=[{'question':k,'urls':sorted(v)} for k,v in questions.items()]
    result['gaps']=[r['question'] for r in result['questions'] if len(r['urls'])<len(result['pages'])]
    result['range']=dict(allow=allow,deny=deny,limit=limit,budget=budget)
    return result

