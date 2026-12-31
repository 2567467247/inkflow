"""Official site and editable, versioned brand identity."""
import base64
from html.parser import HTMLParser
from http.client import HTTPException
import ipaddress
import json
import re
from urllib.parse import urlsplit, urljoin
from concurrent.futures import ThreadPoolExecutor


def website(value):
    raw = str(value or '').strip()
    if not raw or len(raw)>2048 or any(c.isspace() or ord(c)<32 for c in raw) or '\\' in raw:
        raise ValueError('请填写品牌官网网址')
    u = urlsplit(raw if '://' in raw else 'https://'+raw)
    host = (u.hostname or '').rstrip('.').encode('idna').decode()
    if (u.scheme not in ('http','https') or u.port not in (None,443)
            or u.username is not None or '.' not in host or len(host)>253
            or not all(re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?',s) for s in host.split('.'))
            or host.endswith(('.local','.internal','.localhost','.lan'))):
        raise ValueError('请输入有效的公开品牌域名')
    try:
        ipaddress.ip_address(host)
    except ValueError:
        if not host.split('.')[-1].isdigit():
            return 'https://'+host
    raise ValueError('请使用官网域名，不支持 IP 地址')


def local_icon(raw):
    if len(raw)>98304:
        return ''
    for signature, kind in [(b'\x89PNG\r\n\x1a\n','png'),(b'\xff\xd8\xff','jpeg'),(b'\0\0\1\0','x-icon'),(b'GIF8','gif')]:
        if raw.startswith(signature):
            return 'data:image/'+kind+';base64,'+base64.b64encode(raw).decode()
    return ''


def identity(x):
    logo=x.get('logo') or ''
    if logo:
        if not isinstance(logo,str) or len(logo)>132000 or logo!=local_icon(base64.b64decode(logo.partition(',')[2],validate=True)):
            raise ValueError('官网标志无效，请重新识别')
    market=str(x.get('targetMarket',x.get('positioning','')) or '').strip()
    intro=str(x.get('productIntro') or '').strip()[:600]
    return dict(website=website(x.get('website')), positioning=market,targetMarket=market,productIntro=intro,logo=logo)


class SiteInfo(HTMLParser):
    def __init__(self):
        super().__init__()
        self.metadata={}
        self.icons=[]
        self.title=''
        self.in_title=False
        self.in_schema=False
        self.organization={}
        self.links=[]
        self.lines=[]
        self.skip=0

    def schema(self, data):
        try:
            root=json.loads(data)
        except (ValueError,RecursionError):
            return
        entries=root.get('@graph',[root]) if isinstance(root,dict) else root
        if not isinstance(entries,list):
            return
        for entry in entries:
            if not isinstance(entry,dict):
                continue
            kinds=entry.get('@type')
            if not isinstance(kinds,list):
                kinds=[kinds]
            if not any(k in ('Organization','Brand','OnlineStore','Store') for k in kinds):
                continue
            for key in ('name','description','logo'):
                value=entry.get(key)
                if key=='logo' and isinstance(value,dict):
                    value=value.get('url') or value.get('contentUrl')
                if isinstance(value,str) and value.strip():
                    self.organization.setdefault(key,value.strip())

    def handle_starttag(self,tag,attrs):
        a={k:v or '' for k,v in attrs}
        if tag in ('script','style','noscript','template'):
            self.skip+=1
        if tag=='a' and not self.skip and a.get('href'):
            self.links.append(a['href'])
        if tag=='title':
            self.in_title=True
        elif tag=='script':
            self.in_schema=a.get('type','').lower().split(';')[0].strip()=='application/ld+json'
        elif tag=='meta':
            self.metadata[(a.get('property') or a.get('name','')).lower()]=a.get('content','').strip()
        elif tag=='link' and set(a.get('rel','').lower().split()) & {'icon','apple-touch-icon'}:
            self.icons.append(a.get('href'))
        elif tag=='img' and 'logo' in (a.get('class','')+a.get('alt','')+a.get('src','')).lower():
            self.icons.insert(0,a.get('src'))

    def handle_endtag(self,tag):
        if tag in ('script','style','noscript','template'):
            self.skip=max(0,self.skip-1)
        if tag=='script':
            self.in_schema=False
        if tag=='title':
            self.in_title=False

    def handle_data(self,data):
        if self.in_schema:
            self.schema(data)
        elif self.in_title:
            self.title+=data
        elif not self.skip and data.strip() and len(self.lines)<3000:
            self.lines.append(' '.join(data.split())[:800])

    def description(self):
        return self.metadata.get('description') or self.metadata.get('og:description') or self.organization.get('description','')


def related(site,info,limit):
    groups=[[],[],[],[],[]]
    patterns=['about|our-story|our-brand','collection|product|categor|service','support|polic|warranty','faq|help','shipping|returns|contact']
    seen=set()
    for path in info.links:
        try:
            u=urlsplit(urljoin(site+'/',path))
            if u.scheme!='https' or u.netloc!=urlsplit(site).netloc or u.query or '\\' in path:
                continue
            if re.search(r'/(?:account|login|cart|checkout|admin)(/|$)',u.path,re.I):
                continue
            url=site+u.path
            if url in seen:
                continue
            seen.add(url)
            for group,pattern in zip(groups,patterns):
                if re.search(pattern,u.path,re.I):
                    group.append(url)
                    break
        except ValueError:
            continue
    return ([g[0] for g in groups if g]+[v for g in groups for v in g[1:]])[:limit]


def read_site(site,fetch,limit):
    def read(url):
        try:
            info=SiteInfo()
            info.feed(fetch(url).decode('utf-8','replace'))
            info.close()
            return info
        except (OSError,ValueError,HTTPException,KeyError):
            return None
    home=read(site)
    results={site:home}
    links=related(site,home,limit-1) if home else []
    if links:
        with ThreadPoolExecutor(max_workers=3) as pool:
            results.update(zip(links,pool.map(read,links)))
    return results


def preview(x,fetch):
    site=website(x.get('website'))
    pages=read_site(site,fetch,min(3,max(1,int(x.get('limit',3)))))
    info=pages[site]
    if not info:
        return dict(website=site,name='',positioning='',targetMarket='',productIntro='',logo='',notice='官网暂时无法读取，请手动填写或导入资料。')
    meta=info.metadata
    org=info.organization
    if org.get('logo'):
        info.icons.insert(0,org['logo'])
    name=meta.get('og:site_name') or meta.get('application-name') or org.get('name') or re.split(r'\s+[|—–-]\s+',info.title.strip())[0]
    description=info.description()
    lines=[s for page in pages.values() if page for s in [page.description(),*page.lines] if len(s)>7]
    market=next((s for s in lines if re.search(r'\b(?:for|customers?|audience|enthusiasts?|beginners?|dealers?|worldwide|USA|Europe|North America)\b|面向|用户|市场|爱好者|适合|北美|欧洲',s,re.I)),'')
    intro=description or next((s for s in lines if re.search(r'\b(?:make|manufacture|design|provide|offer|build|sell|products?|services?)\b|生产|产品|制造|服务|提供|销售|开发',s,re.I)),market)
    logo=''
    for path in list(dict.fromkeys(info.icons))[:2]+['/favicon.ico']:
        if not path or path.startswith('data:'):
            continue
        try:
            address=urljoin(site+'/',path)
            if urlsplit(address).scheme!='https':
                continue
            website(address)  # Also validate each image host before fetching.
            logo=local_icon(fetch(address))
            if logo:
                break
        except (OSError,ValueError,HTTPException,KeyError):
            continue
    return dict(website=site,name=name[:120],positioning=description[:600],targetMarket=market[:600],productIntro=intro[:600],logo=logo,
                notice='' if logo else '未获取到标志，将显示品牌首字。')
