"""Local page records and verified copy-on-switch SQLite migration."""
import os
from datetime import date
from pathlib import Path
import sqlite3
from urllib.parse import urlsplit
import uuid

def location(default, pointer):
    if os.getenv('INKFLOW_HOME'):
        return Path(os.environ['INKFLOW_HOME'])
    if not pointer.exists():
        return default
    root=Path(pointer.read_text(encoding='utf-8').strip())
    if not root.is_absolute() or not (root/'workbench.sqlite3').is_file():
        raise ValueError('找不到已配置的资料库，请检查存档磁盘或 '+str(pointer))
    return root

def info(server):
    w=server.workspace
    with w.lock:
        path=w.db.execute('pragma database_list').fetchone()[2]
        return dict(path=path or '临时测试库',size=Path(path).stat().st_size if path else 0,
                    movable=bool(path and getattr(server,'pointer',None)),
                    pages=len(w.records('sitePages')),images=w.db.execute('select count(*) from pictures').fetchone()[0])

def migrate(server,x):
    w=server.workspace
    with w.lock:
        if not info(server)['movable'] or x.get('confirm') is not True or x.get('epoch')!=w.epoch:
            raise ValueError('请核对存档设置。环境变量指定的资料库不允许在此切换')
        if any(d['job'] in ('queued','running') for d in w.all()) or any(b['status']=='pending' for b in w.bills()):
            raise ValueError('请等待任务完成后迁移')
        folder=Path(x['folder'].strip())
        if not folder.is_absolute() or str(folder).startswith(('\\\\','//')) or folder==folder.parent:
            raise ValueError('请填写本机存档文件夹的绝对路径')
        dest=folder/'workbench.sqlite3'
        try:
            folder.mkdir(parents=True,exist_ok=True)
            with dest.open('xb'):
                pass
        except FileExistsError:
            raise ValueError('目标已有资料库，请选择新文件夹。不会覆盖已有数据') from None
        except OSError:
            raise ValueError('无法创建资料库，请检查路径与写入权限') from None
        replica=None
        temp=server.pointer.with_suffix('.'+uuid.uuid4().hex+'.tmp')
        try:
            replica=sqlite3.connect(dest,check_same_thread=False)
            w.db.backup(replica)
            if replica.execute('PRAGMA integrity_check').fetchall()!=[('ok',)]:
                raise ValueError('复制校验失败，原库未变')
            temp.write_text(str(folder.resolve()),encoding='utf-8')
            os.replace(temp,server.pointer)
        except Exception:
            if replica:
                replica.close()
            temp.unlink(missing_ok=True)
            dest.unlink(missing_ok=True)
            raise ValueError('迁移未完成，正在继续使用原库') from None
        prior=w.db
        w.db=replica
        prior.close()
        return info(server)

def page_records(w,x):
    project=x['project']
    with w.transaction():
        if not w.record('projects',project):
            raise ValueError('项目不存在')
        pages=[p for p in w.records('sitePages') if p['project']==project]
        if x['op']=='plans':
            return [r for r in w.records('plans') if r['project']==project]
        if x['op']=='plan':
            kind,key=x['kind'],x['id']
            records={'Blog':w.all(),'Pages':[p for p in pages if not p.get('daily')]}.get(kind,[])
            if not any(r['id']==key and r['project']==project for r in records):
                raise ValueError('当前项目没有此任务，请刷新排期')
            start,end=date.fromisoformat(x['start']),date.fromisoformat(x['end'])
            if end<start:
                raise ValueError('结束日期不能早于开始日期')
            plan_id=':'.join((project,kind,key))
            version=w.record('plans',plan_id).get('version',0)
            if version!=x['version']:
                raise ValueError('排期已变化，请重新打开内容排期')
            return w.put('plans',dict(project=project,kind=kind,target=key,start=start.isoformat(),
                                      end=end.isoformat(),version=version+1),plan_id)
        if x['op']=='list':
            return sorted(pages,key=lambda p:p['updated'],reverse=True)
        key=x['id']
        prior=w.record('sitePages',key)
        if prior.get('project',project)!=project or prior.get('version',0)!=x['version']:
            raise ValueError('页面版本冲突，请导出手稿后重新载入')
        if x['op']=='delete' and prior and x.get('confirm') is True:
            w.db.execute("DELETE FROM records WHERE kind='sitePages' AND id=?",(key,))
            w.put('pageDeleted',{'project':project},key)
            return {}
        data=x['page']
        parsed=urlsplit(data['url'])
        if data['id']!=key or data['project']!=project or parsed.scheme!='https' or not parsed.hostname or parsed.username:
            raise ValueError('请核对页面资料')
        if x['op']=='legacy' and (prior or w.record('pageDeleted',key)):
            return {}
        if x['op']!='legacy' and data['version']!=x['version']+1:
            raise ValueError('页面版本冲突')
        def canonical(p):
            u=urlsplit(p['url'])
            return u.hostname,u.path.rstrip('/'),p['week']
        if data.get('daily'):
            data['week']=''
            w.db.execute("DELETE FROM records WHERE kind='plans' AND id=?",(':'.join((project,'Pages',key)),))
        elif any(not p.get('daily') and p['id']!=key and canonical(p)==canonical(data) for p in pages):
            raise ValueError('本周已录入此 URL，请从排期打开')
        return w.put('sitePages',data,key)
