"""Local keyword inventory and transactional weekly handoff to page production."""
import base64
from datetime import date, timedelta
from pathlib import Path
import re
from urllib.parse import urlsplit
from uuid import uuid4
from .sheets import parse_xlsx

FOLDER = Path.home() / 'SynologyDrive/workbuddy-workplace/FMS GEO 项目/99-历史归档/geo优化总文档/02-表格-xlsx'
NAMES = ('FMS SEO-keywords-mapping-Updated20261022.xlsx',
         'FMS GEO-prompt-mapping-Updated20261022.xlsx', 'FMS核心关键词和提示词优化每周清单.xlsx')


def address(raw, site=''):
    if re.search(r'[\s\\\x00-\x1f]', raw):
        return ''
    try:
        if raw.startswith('/') and not raw.startswith('//'):
            base = urlsplit(site)
            raw = base.scheme + '://' + base.netloc + raw
        u = urlsplit(raw)
        if u.scheme == 'https' and u.hostname and u.username is None and u.port != 0:
            return 'https://' + u.netloc.lower() + u.path.rstrip('/')
    except ValueError:
        pass
    return ''


def read_books(books, site):
    pages, samples, skipped, names = {}, {}, [], []
    seen = set()
    for name, data in books:
        names.append(name)
        try:
            tabs = parse_xlsx(data, planning=True)
        except ValueError:
            raise
        except Exception:
            raise ValueError('无法读取工作簿，请检查是否为有效的 .xlsx 文件') from None
        found = False
        for tab in tabs:
            sheet = tab['name']
            match = re.fullmatch(r'(?:week\s*|第?\s*)(\d+)\s*周?', sheet.strip(), re.I)
            period = int(match[1]) if match else 0
            cols = {}
            for n, row in enumerate(tab['rows'], 1):
                cells = [' '.join(v.split()) for v in row]
                if sum(bool(v) for v in cells) < 2:
                    continue
                keys = {v.lower().replace(' ', ''): i for i, v in enumerate(cells)}
                if keys.keys() & {'targeturl','targeturls','目标网址','目标url'} and keys.keys() & {'keyword','关键词','prompt','提示词'}:
                    cols, found = keys, True
                    continue
                if not cols:
                    continue

                def get(*fields):
                    return next((cells[cols[k]] for k in fields if k in cols and cols[k] < len(cells) and cells[cols[k]]), '')

                url = address(get('targeturl','targeturls','目标网址','目标url'), site)
                origin = f'{sheet} #{n}'
                if not url or not get('keyword','关键词','prompt','提示词'):
                    skipped.append(origin)
                    continue
                group = pages.setdefault(url, dict(url=url, label='', words=[], prompts=[]))
                label = get('targetpages','targetpage','目标页面')
                group['label'] = label or group['label'] or get('hub').replace('-', ' ').title() or url.split('/')[-1]
                dest = group
                if period:
                    dest = samples.setdefault((period,url), dict(period=period,url=url,label=group['label'],words=[],prompts=[]))
                for kind, text in [('words',get('keyword','关键词')), ('prompts',get('prompt','提示词'))]:
                    if not text:
                        continue
                    key = period, url, kind, text.casefold()
                    if key in seen:
                        skipped.append(origin)
                        continue
                    seen.add(key)
                    common = dict(text=text, origin=origin, volume=get('volume','searchvolume','topicvolume','搜索量'),
                                  priority=get('优先级','shippriority','priority'), placement=get('placement','surface'),
                                  cluster=get('cluster','主题/cluster+hub'), topic=get('topic','关键词/topic'),
                                  intent=get('intent','funnel'), tier=get('seotier','geotier','分层'),
                                  source=get('source'), pack=get('pack'))
                    if kind == 'words':
                        current = get('currenturl','现网url')
                        common.update(kd=get('kd'), rank=get('organicposition','organic排名'), current=current,
                                      mismatch=bool(current and address(current,site) != url))
                    else:
                        m = get('fmsmentions','fms出现','品牌出现','品牌提及')
                        common.update(mention=('未出现' if m == '0' else '提到' if m.isdecimal() else m),
                                      rivals=get('competitormentions','竞对出现'), visibility=get('visibility','topicvisibility'),
                                      llm=get('llm'), pd=get('pd'))
                    dest[kind].append({k:v for k,v in common.items() if v})
        if not found:
            raise ValueError(name + ' 缺少 Target URL 和 Keyword 或 Prompt 表头')
    if not pages:
        raise ValueError('未找到有效目标页。相对路径需填写完整的 HTTPS 站点')
    return dict(pages=list(pages.values()), samples=sorted(samples.values(), key=lambda s:s['period']),
                names=names, skipped=len(skipped), examples=skipped[:5])


def inventory(x):
    if x.get('local') is True:
        if not all((FOLDER / name).is_file() for name in NAMES):
            raise ValueError('未找到完整的 FMS 三表，请手动选择文件')
        return read_books(((name,(FOLDER / name).read_bytes()) for name in NAMES), 'https://www.fmshobby.com')
    files = x['files']
    if not 1 <= len(files) <= 3:
        raise ValueError('请选择 1 至 3 份工作簿')
    return read_books(((f['name'],base64.b64decode(f['data'],validate=True)) for f in files), x.get('site',''))


def clean_pages(rows):
    result, seen = [], set()
    for item in rows:
        url = address(item['url'])
        if not url or url in seen:
            raise ValueError('请检查目标网址，确保地址使用 HTTPS 且没有重复')
        seen.add(url)
        page = dict(url=url,label=item['label'].strip(),source=item['source'].strip())
        for kind in ('words','prompts'):
            values, unique = [], set()
            for row in item[kind]:
                text = ' '.join(row['text'].split())
                if not text or text.casefold() in unique:
                    raise ValueError('请移除空白或重复的关键词、提示词')
                unique.add(text.casefold())
                values.append(dict(text=text,ref=row.get('ref','').strip()))
            page[kind] = values
        if not page['words']:
            raise ValueError('每页至少需要一个 P0 主词')
        result.append(page)
    return result


def publish(w, project, monday, rows):
    if not rows:
        raise ValueError('请先保存本周草案')
    week = monday.isoformat()
    occupied = {(urlsplit(p['url']).hostname, urlsplit(p['url']).path.rstrip('/'))
                for p in w.records('sitePages') if p['project']==project and not p.get('daily') and p['week']==week}
    for row in rows:
        u = urlsplit(row['url'])
        key = (u.hostname, u.path.rstrip('/'))
        if key in occupied:
            raise ValueError('本周已有页面 ' + u.path + '，请从草案移除该页后重试。本次未写入排期')
        occupied.add(key)
        words = [dict(text=v['text'],priority='P1' if i else 'P0') for i,v in enumerate(row['words'])]
        prompts = [dict(text=v['text'],priority='') for v in row['prompts']]
        refs = [row['source']] + [' · '.join(filter(None,(v['text'],v['ref']))) for v in row['words']+row['prompts']]
        kind = '详情页' if '/products/' in u.path else '内容页' if '/pages/' in u.path else '集合页'
        page_id = str(uuid4())
        w.put('sitePages',dict(project=project,week=week,url=row['url'],label=row['label'],daily=False,
                               term=words[0]['text'],secondary=', '.join(v['text'] for v in words[1:]),
                               prompt='\n'.join(v['text'] for v in prompts),tags=dict(words=words,prompts=prompts),
                               references='\n'.join(refs),pageType=kind,priority='P0',history=[],checks=[],old={},
                               gsc='未提交',reviewDate=date.today().isoformat(),version=1,onDisk=True),page_id)
        w.put('plans',dict(project=project,kind='Pages',target=page_id,start=week,
                           end=(monday+timedelta(days=6)).isoformat(),version=1),project+':Pages:'+page_id)


def action(w,x):
    op, project = x['op'], x['project']
    with w.lock:
        if not w.record('projects', project):
            raise ValueError('项目不存在')
        if op == 'load':
            return dict(library=w.record('keywordLibrary',project),board=w.record('keywordBoard',project))
    if op not in ('import','save','confirm'):
        raise ValueError('未知规划操作')
    data = inventory(x) if op=='import' else None
    with w.transaction():
        kind = 'keywordLibrary' if data else 'keywordBoard'
        prior = w.record(kind,project)
        version = prior.get('version',0)
        if x['version'] != version:
            raise ValueError('规划版本冲突，请重新打开关键词规划')
        if not data:
            monday = date.fromisoformat(x['week'])
            if monday.weekday() or monday.year > 9998:
                raise ValueError('请选择有效的周一日期')
            week = monday.isoformat()
            weeks = prior.get('weeks',{})
            if op == 'confirm':
                publish(w,project,monday,weeks.pop(week,[]))
            else:
                rows = clean_pages(x['rows'])
                if rows:
                    weeks[week] = rows
                else:
                    weeks.pop(week,None)
            data = dict(weeks=weeks)
        return w.put(kind,dict(data,version=version+1,project=project),project)
