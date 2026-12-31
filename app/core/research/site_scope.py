"""Public, brand-scoped website discovery and local text extraction."""
import re
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from .planning import address
from .web import public_get
from .keyword_table import ensure_page


class Content(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts, self.info, self.skip, self.tag = [], {}, 0, ''

    def handle_starttag(self, tag, attrs):
        if tag in ('script','style','nav','footer','noscript','svg'):
            self.skip+=1
        if tag in ('title','h1'):
            self.tag=tag
        if tag=='meta' and dict(attrs).get('name')=='description':
            self.info['description']=(dict(attrs).get('content') or '')[:350]

    def handle_endtag(self, tag):
        if tag in ('script','style','nav','footer','noscript','svg'):
            self.skip=max(0,self.skip-1)
        if tag==self.tag:
            self.tag=''

    def handle_data(self, data):
        text=' '.join(data.split())
        if text and not self.skip:
            if self.tag:
                self.info[self.tag]=(self.info.get(self.tag,'')+' '+text).strip()[:240]
            else:
                self.parts.append(text)


def run(w,t,op):
    with w.lock:
        brand=w.record('sources',t.get('brand',''))
    if not brand.get('brandProfile') or not brand.get('website'):
        raise ValueError('请选择已填写官网的品牌')
    u=urlsplit(brand['website'])
    base='https://'+u.netloc
    def same(url):
        return address(url) and urlsplit(url).hostname.removeprefix('www.')==u.hostname.removeprefix('www.')
    if op=='discover':
        pending=[base+'/sitemap.xml']
        seen, pages = set(), {}
        errors = 0
        while pending and len(seen)<80 and len(pages)<20000:
            url=pending.pop(0)
            if url in seen or not same(url):
                continue
            seen.add(url)
            try:
                raw=public_get(url)
                if b'<!DOCTYPE' in raw or b'<!ENTITY' in raw or b'\x00' in raw:
                    raise ValueError('无效的 Sitemap')
                xml=ET.fromstring(raw)
                for loc_parent in xml:
                    loc=loc_parent.find('{*}loc')
                    if loc is None:
                        continue
                    link=(loc.text or '').strip()
                    if same(link):
                        if xml.tag.endswith('sitemapindex'):
                            if locale_score(link,t,True)[0]:
                                pending.append(link)
                        else:
                            if locale_score(link,t)[0]:
                                pages[address(link)]=None
                    for alternate in loc_parent.findall('{*}link'):
                        href=alternate.get('href','')
                        hint=alternate.get('hreflang','').lower().replace('_','-')
                        language=LANG.get(t.get('language'),'en')
                        locale=language+'-'+t.get('market','US').lower()
                        if hint and hint not in (language,locale,'x-default'):
                            continue
                        if same(href) and locale_score(href,t)[0]:
                            pages[address(href)]=None
                    if len(pages)>=20000:
                        break
            except (OSError,ValueError,ET.ParseError):
                errors+=1
        if not pages:
            raise ValueError('该语言和市场未找到页面，请核对市场或直接粘贴页面网址')
        t.update(catalog=localized(pages,t),site=base,partial=bool(pending or errors or len(pages)>=20000))
        return
    if not t['pages'] or any(not same(p.get('url','')) for p in t['pages']):
        raise ValueError('请选择品牌官网下的页面')
    if op=='validate':
        return
    def read(p):
        try:
            parser=Content()
            parser.feed(public_get(p['url']).decode('utf8','replace'))
            parts=list(dict.fromkeys(parser.parts))
            longest=sorted(parts,key=len,reverse=True)[:4]
            excerpt=' '.join(dict.fromkeys(parts[:3]+[s[:120] for s in longest]+parts[-2:]))[:640]
            p.update(parser.info,excerpt=excerpt,read='已读取' if parts else '内容不完整')
        except Exception:
            p.update(read='读取失败',excerpt='')
    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(read,t['pages']))
    t['step']=max(1,t['step'])

LANG = dict(zip('英语 简体中文 繁體中文 日语 德语 法语 西班牙语 葡萄牙语 意大利语 韩语'.split(),
                'en zh zh ja de fr es pt it ko'.split()))


def locale_score(url, task, index=False):
    """Prefer an exact localized route. Bare URLs represent the store's default locale."""
    language = LANG.get(task.get('language'),'en')
    market = task.get('market','US').lower()
    path = urlsplit(url).path.strip('/')
    first,_,suffix = path.partition('/')
    code = first.casefold()
    match = re.fullmatch(r'([a-z]{2})(?:[-_](?:hans-|hant-)?([a-z]{2}))?',code)
    if match:
        lang, country = match.groups()
        if lang!=language or country and country!=market:
            return 0,suffix
        return (3 if country else 2),suffix
    if index:
        return 1,path
    return int(not market or (market=='us' and language=='en')),path


def localized(urls,task):
    best={}
    for url in urls:
        url=address(url)
        if not url:
            continue
        score,path=locale_score(url,task)
        if score and (path not in best or score>best[path][0]):
            best[path]=(score,url)
    pages={}
    for _,url in best.values():
        ensure_page(pages,url)
    return list(pages.values())
