"""Project-scoped planning drafts. Old records remain intact."""
from uuid import uuid4
from . import keyword_table, handoff, plan_export, planner, site_scope, roots

KIND = 'planningTasks'


def uid():
    return uuid4().hex


def key(text):
    return ' '.join(text.split()).casefold()


def adopt(w, project):
    identity = 'legacy-' + project
    if w.record(KIND, identity):
        return
    library = w.record('keywordLibrary', project)
    board = w.record('keywordBoard', project)
    if not (library or board):
        return
    pages, items = {}, {}
    def merge(page, week=''):
        url = page['url']
        target = pages.setdefault(url, dict(id=uid(), url=url, label=page['label'],
            type='详情页' if '/products/' in url else 'Blog' if '/blogs/' in url else '集合页'))
        if week:
            target['week'] = week
        for field, kind in [('words','seo'), ('prompts','geo')]:
            for i, entry in enumerate(page[field]):
                k = kind, key(entry['text'])
                item = items.setdefault(k, dict(entry, id=uid(), kind=kind, page=target['id'], original=url))
                if week:
                    item.update(page=target['id'], selected=True, main=kind=='seo' and i==0, manual=True)
                elif item['page'] != target['id']:
                    item.setdefault('alternatives', []).append(url)
    # A previously scheduled URL can occur in multiple weeks with different choices.
    for n,(week,rows) in enumerate(sorted(board.get('weeks', {}).items()) or [('',[])]):
        pages,items = {},{}
        for page in library.get('pages', []):
            merge(page)
        for row in rows:
            merge(row, week)
        for p in pages.values():
            p['edited']=bool(p.get('week'))
        w.put(KIND, dict(project=project,name=('历史规划 · '+week if week else '历史规划'),
                         week=week,version=1,mode='table',step=4,pages=list(pages.values()),
                         items=list(items.values()),samples=library.get('samples', [])),
              identity if n==0 else uid())


def update(task, draft):
    changed=any(k in draft and draft[k]!=task.get(k) for k in ('brand','language','market'))
    if changed and task['mode']=='site' and task.get('pages'):
        new_locale=any(k in draft and draft[k]!=task.get(k,'US' if k=='market' else '英语') for k in ('language','market'))
        if new_locale:
            if task.get('items') or any(p.get('scheduled') for p in task['pages']):
                raise ValueError('当前规划已导入词表，请新建规划以切换市场或语言，原任务保持不变')
            draft.update(pages=[],step=0,roots='',batch=0)
            task.update(rootGroups=[],rawRoots=0)
            for k in ('gsc','queries','period'):
                task.pop(k,None)
    if changed:
        task.pop('catalog',None)
        task.pop('partial',None)
    if draft.get('roots')!=task.get('roots') and draft.get('roots','').strip():
        terms=draft['roots'].splitlines()
        known={w.casefold():g['topic'] for g in task.get('rootGroups',[]) for w in g['terms']}
        roots.organize(task,[dict(topic=known.get(w.casefold(),w),terms=[w]) for w in terms],expand=False)
        draft['roots']=task['roots']
        draft['batch']=0
    for field in ('batch','pages','items','step','name','roots','site','brand','language','market','stale','week'):
        if field in draft:
            task[field] = draft[field]
    ids = {p['id'] for p in task['pages']}
    if len(ids) != len(task['pages']):
        raise ValueError('重复页面')
    seen, mains, counts, item_ids = set(), set(), {}, set()
    for item in task['items']:
        k = item['kind'], key(item['text'])
        if k in seen or not k[1] or k[0] not in ('seo','geo'):
            raise ValueError('词条为空或重复。请改派目标页或添加内链')
        seen.add(k)
        if item['id'] in item_ids:
            raise ValueError('词条标识冲突')
        item_ids.add(item['id'])
        page = item.get('page')
        if item.get('selected'):
            if not page:
                raise ValueError('请先分配页面')
            if item.get('main') and item['kind']=='seo':
                if page in mains:
                    raise ValueError('每页只能选一个主词')
                mains.add(page)
            else:
                counts[page] = counts.get(page,0)+1
                if counts[page]>20:
                    raise ValueError('每页辅助关键词和提示词合计最多 20 条')
        if page and page not in ids:
            raise ValueError('目标页不存在')
        item['links'] = [i for i in dict.fromkeys(item.get('links',[])) if i in ids and i != page]


def action(w, x):
    project, op = x['project'], x['op']
    if op in ('analyze','discover','read'):
        with w.lock:
            draft = w.record(KIND,x['id'])
            if draft.get('project')!=project or draft.get('version')!=x['version']:
                raise ValueError('规划版本冲突，请重新打开任务')
        if op=='analyze':
            planner.analyze(w,draft,x)
        else:
            site_scope.run(w,draft,op)
    with w.transaction():
        if not w.record('projects', project):
            raise ValueError('项目不存在')
        if op == 'scope':
            return site_scope.localized(x['urls'],x)
        if op == 'columns':
            return keyword_table.columns(x['source'])
        if op == 'tasks':
            adopt(w, project)
            return [dict(id=t['id'], name=t['name'], mode=t['mode'], updated=t['updated'],
                         step=t['step'], count=len(t['pages'])) for t in w.records(KIND) if t['project']==project]
        if op == 'new':
            if x['mode'] not in ('table','site') or not x['name'].strip():
                raise ValueError('请选择规划模式并填写任务名')
            return w.put(KIND, dict(name=x['name'].strip(), mode=x['mode'], project=project, version=1,
                                    step=0 if x['mode']=='site' else 2, pages=[], items=[]))
        task = w.record(KIND, x['id'])
        if task.get('project') != project:
            raise ValueError('当前项目没有此规划任务')
        if op == 'open':
            if task.get('catalog') and 'market' not in task:
                task['catalog']=site_scope.localized([p['url'] for p in task['catalog']],task)
            return task
        if op == 'copy':
            task.update(name=task['name']+' · 副本', version=1, history={})
            for page in task['pages']:
                for field in ('week','day','scheduled'):
                    page.pop(field, None)
            return w.put(KIND, task)
        if x['version'] != task['version']:
            raise ValueError('规划版本冲突，请重新打开任务')
        if op == 'excel':
            return plan_export.workbook(task)
        if op in ('analyze','discover','read'):
            task = draft
        elif op == 'update':
            update(task,x['task'])
        elif op == 'schedule':
            handoff.schedule(w, task, x['week'])
        elif op == 'gsc':
            keyword_table.gsc(task,x)
        elif op == 'ingest':
            keyword_table.ingest(task, x['sources'])
        else:
            raise ValueError('未知规划操作')
        task['version'] += 1
        return w.put(KIND, task, task['id'])
