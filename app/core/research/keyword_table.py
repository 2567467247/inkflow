"""Read user-labelled columns while retaining evidence not understood by Inkflow."""
import base64
import csv
from ..sheets import parse_xlsx
import io
import re
from uuid import uuid4
from .planning import address

ALIASES = {
    'seo':'keyword|keywords|关键词|关键字|搜索词|query|查询|热门查询|term|词根',
    'geo':'prompt|prompts|提示词|问题|question|提问|用户问题',
    'volume':'搜索量|月搜索量|volume|searchvolume|月均搜索量|平均每月搜索次数',
    'kd':'kd|keyworddifficulty|关键词难度|难度',
    'intent':'intent|searchintent|搜索意图|意图|funnel',
    'url':'toppages|pages|url|targeturl|targeturls|目标网址|目标url|目标链接|网页|热门网页|page|页面地址',
    'current':'currenturl|现网url|当前网址|排名网址',
    'label':'targetpage|targetpages|目标页面|页面名称|标题',
    'priority':'priority|shippriority|优先级',
    'rank':'organic排名|organicposition|排名|position|平均排名|averageposition',
    'topic':'topic|主题|关键词topic','cluster':'cluster|主题clusterhub|hub',
    'tier':'分层|tier|geotier|seotier','placement':'placement|surface|布局位置|页面用途',
    'topicVolume':'topicvolume|主题量','visibility':'topicvisibility|visibility|可见度|主题可见度',
    'mention':'品牌出现|品牌提及|brandmentions','rivals':'竞对出现|竞对提及|competitormentions',
    'clicks':'clicks|点击次数|点击量|点击','impressions':'impressions|展示次数|曝光量|曝光|展示',
    'ctr':'ctr|点击率|平均点击率','date':'date|日期'
}
LOOKUP = {v:k for k,names in ALIASES.items() for v in names.split('|')}


def detect(name):
    token = re.sub(r'[\W_]+','', name.casefold())
    return LOOKUP.get(token, 'mention' if token.endswith(('出现','mentions')) else '')


def tables(source):
    if 'data' in source:
        raw = base64.b64decode(source['data'],validate=True)
        if raw.startswith(b'PK'):
            try:
                names = [source['sheet']] if source.get('sheet') else parse_xlsx(raw,names_only=True)
                return [parse_xlsx(raw,planning=True,sheet=n)[0] for n in names[:60]]
            except ValueError:
                raise
            except Exception:
                raise ValueError('无法读取工作簿，请检查 XLSX 文件') from None
        try:
            source['text'] = raw.decode('utf-8-sig')
        except UnicodeError:
            source['text'] = raw.decode('gb18030')
    text = source['text'].strip('\ufeff\r\n')
    delim = '\t' if '\t' in text else ';' if ';' in text.split('\n')[0] and ',' not in text.split('\n')[0] else ','
    return [dict(name=source.get('name','粘贴'), rows=list(csv.reader(io.StringIO(text),delimiter=delim)))]


def identify(headers):
    fields=[detect(h) for h in headers]
    names=[re.sub(r'[\W_]+','',h.casefold()) for h in headers]
    if 'seedkeyword' in names and 'seo' in fields:
        fields=['cluster' if n=='page' else 'seed' if n=='seedkeyword' else f for n,f in zip(names,fields)]
    return fields


def columns(source):
    result = []
    for tab in tables(source):
        sample = [(i,r) for i,r in enumerate(tab['rows'][:30]) if any(r)]
        if not sample:
            continue
        i, headers = next(((n,r) for n,r in sample if any(detect(h) in ('seo','geo','url') for h in r)),sample[0])
        result.append(dict(sheet=tab['name'],start=i,headers=headers,fields=identify(headers),
                           sample=next((r for n,r in sample if n>i),[])))
    return result


def gsc(task, x):
    result, queries = {}, []
    for source in x['sources']:
        for row in rows(source):
            url = address(row.get('url',''), task.get('site',''))
            if url:
                result[url] = row
            elif row.get('seo'):
                queries.append(row)
    if not result and not queries:
        raise ValueError('请选择 GSC 网页或查询工作表')
    task.update(stale='plan',gsc=result,queries=queries,period=x.get('period',''))


def rows(source):
    for tab in tables(source):
        headers = []
        for n, row in enumerate(tab['rows'],1):
            if n<=int(source.get('start',0)) or not any(row):
                continue
            if not headers or (any(detect(v) in ('seo','geo') for v in row) and any(detect(v)=='url' for v in row)):
                repeated = bool(headers)
                headers = [h.strip() for h in row]
                fields = [({} if repeated else source.get('columns',{})).get(str(i),field) for i,field in enumerate(identify(headers))]
                if not set(fields) & {'seo','geo','url'}:
                    raise ValueError('请指定关键词、提示词或网页列')
                continue
            values, extra = {}, {}
            for h,field,v in zip(headers,fields,row):
                if v.strip():
                    if field in ALIASES or field=='seed':
                        values[field] = v.strip()
                    else:
                        extra[h] = v.strip()
            yield dict(values, extra=extra, origin=(source.get('name','')+' · ' if source.get('sheet') else '')+tab['name']+' #'+str(n))


def ensure_page(pages, url, label=''):
    if url not in pages:
        kind = 'Blog' if '/blogs/' in url or '/blog/' in url else '详情页' if '/products/' in url else '集合页' if '/collections/' in url else '内容页'
        pages[url] = dict(id=uuid4().hex, url=url, type=kind,
                          label=label or url.rsplit('/',1)[-1].replace('-',' '))
    return pages[url]


def ingest(task, sources):
    pages = {p['url']:p for p in task['pages'] if p.get('url')}
    labels = {p["label"].casefold():p for p in task["pages"]}
    index = {(i['kind'],i['text'].casefold()):i for i in task['items']}
    count = 0
    for source in sources:
        for row in rows(source):
            texts = [(k,row.pop(k,'')) for k in ('seo','geo')]
            for kind,text in texts:
                if not text:
                    continue
                text = ' '.join(text.split())
                k = kind,text.casefold()
                if k not in index:
                    index[k] = dict(id=uuid4().hex,kind=kind,text=text)
                    task['items'].append(index[k])
                item = index[k]
                for field,plural in [('origin','origins'),('seed','seeds')]:
                    if row.get(field) and row[field] not in item.setdefault(plural,[]):
                        item[plural].append(row[field])
                row['extra']={**item.get('extra',{}),**row['extra']}
                item.update({k:v for k,v in row.items() if not item.get('manual') or k not in ('priority','placement','intent')})
                if item.get('priority') not in ('P0','P1','P2','P3'):
                    if item.get('priority'):
                        item['extra']['原优先级']=item['priority']
                    item['priority']='P1' if item.get('volume') else 'P2'
                url = address(row.get('url',''), task.get('site',''))
                label = row.get('label','')
                if task['mode']=='site' and ((url and url not in pages) or (not url and label and label.casefold() not in labels)):
                    item.setdefault('original',url or label)
                    item['conflict']=url or label
                elif url or (label and label!='待分配' and not row.get('url')):
                    if url:
                        target = ensure_page(pages,url,label)
                        labels.setdefault(target['label'].casefold(),target)
                    else:
                        if label.casefold() not in labels:
                            target=dict(id=uuid4().hex,label=label,url='',type='内容页')
                            labels[label.casefold()]=target
                            task['pages'].append(target)
                        target=labels[label.casefold()]
                    item.setdefault('original',url or label)
                    if not item.get('page') and not item.get('manual'):
                        item['page'] = target['id']
                    elif item['page'] != target['id']:
                        item['conflict'] = url or label
                        item['links'] = list(dict.fromkeys(item.get('links',[])+[target['id']]))
                count += 1
    if not count:
        raise ValueError('未识别到有效数据，请检查列对应关系')
    known = {p['id'] for p in task['pages']}
    task['pages'].extend(p for p in pages.values() if p['id'] not in known)
    task.update(step=max(task['step'],3),stale='mapping')
