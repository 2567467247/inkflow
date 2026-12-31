"""Commit a selected week with its drafts and calendar records in the same transaction."""
from datetime import date, timedelta
from uuid import uuid4
from .planning import address


def choices(t, p):
    rows = [i for i in t['items'] if i.get('page')==p['id'] and i.get('selected')]
    words = sorted((i for i in rows if i['kind']=='seo'), key=lambda i:not i.get('main'))
    prompts = sorted((i for i in rows if i['kind']=='geo'), key=lambda i:i.get('priority','P3'))
    return words,prompts


def links(t,p):
    urls = {a['id']:a.get('url') for a in t['pages']}
    return [(i['text'], urls[i['page']]) for i in t['items']
            if p['id'] in i.get('links',[]) and urls.get(i.get('page'))]


def schedule(w,t,week):
    start = date.fromisoformat(week)
    pages = [p for p in t['pages'] if p.get('week')==week and not p.get('scheduled')]
    if start.weekday() or not pages:
        raise ValueError('请选择有待排期页面的周一')
    project = t['project']
    occupied = {address(p['url']) for p in w.records('sitePages')
                if p['project']==project and not p.get('daily') and p['week']==week}
    occupied.update(d.get('targetUrl') for d in w.all() if d['project']==project and d.get('planningWeek')==week)
    for p in pages:
        url = address(p.get('url',''))
        if p.get('url') and not url:
            raise ValueError('目标网址应为完整 HTTPS 地址')
        if url and url in occupied:
            raise ValueError('本周已有相同网址，未写入本批排期')
        occupied.add(url)
        words, prompts = choices(t,p)
        if not words and not prompts:
            raise ValueError(p['label']+' 未选用任何词条')
        if words and not words[0].get('main'):
            raise ValueError('请为 '+p['label']+' 选择主词')
        day = p.get('day')
        end = (start+timedelta(days=6)).isoformat()
        if day and not start<=date.fromisoformat(day)<=start+timedelta(days=6):
            raise ValueError('具体日期应在所选周内')
        context = [t['name'],p['label'],url]
        context += [' · '.join(str(i.get(k,'')) for k in ('text','priority','tier','topic','origin') if i.get(k)) for i in words+prompts]
        context += ['内链 '+a+' → '+u for a,u in links(t,p)]
        if words:
            context += [k+' · '+v for k,v in p.get('meta',{}).items() if v]
        main = words[0]['text'] if words else ''
        details = dict(term=main, secondary=', '.join(i['text'] for i in words[1:]),
                       prompt='\n'.join(i['text'] for i in prompts), geoTopic='' if words else prompts[0]['text'],
                       references='\n'.join(context), planningId=t['id'], planningWeek=week,
                       targetUrl=url, brandId=t.get('brand',''), suggestions=p.get('meta',{}) if words else {})
        if p['type']=='Blog':
            kind = 'Blog'
            target = w.planned_article(project, t.get('language') or '英语', details)
        else:
            kind, target = 'Pages', uuid4().hex
            tag = lambda i: dict(text=i['text'],priority='P0' if i.get('main') else i.get('priority','P1'))
            w.put('sitePages',dict(details,project=project,week=week,url=url,label=p['label'],daily=False,
                tags=dict(words=list(map(tag,words)),prompts=list(map(tag,prompts))),
                pageType=p['type'],explicitType=True,priority=p.get('priority','P1'),history=[],checks=[],old={},
                gsc='未提交',reviewDate=date.today().isoformat(),version=1,onDisk=True),target)
        w.put('plans',dict(project=project,kind=kind,target=target,start=day or week,end=day or end,version=1),
              ':'.join((project,kind,target)))
        p['scheduled'] = dict(target=target,kind=kind,week=week,day=day or '')
