"""Versioned articles and serializable batch operations."""
from .catalog import Catalog, defaults, quality, audit, section_text
from .billing import Billing
from ..base import CHECKS, now
from ..schema import extras, string, validate_styles
from ..content.reader import render
from ..content.publication import image_models, picture, occupied, normalized
import io
import json
import re
import sqlite3
import threading
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from datetime import datetime
from ..ai.thinking import profile
from ..ai.models import PROBE_LIMIT, FLASH_ALIAS, FLASH_IDS, THINKING_LEVELS, FIELDS, Gateway, Unknown, apply_result, prompt, provider_info, TOKENHUB_ENV
import os

GENERATE = {'plan':'draft','outline':'approved','write':'writing'}
BUSY = ('queued','running')


def required(v):
    if not isinstance(v,str) or not v.strip():
        raise ValueError('请补齐必填信息')
    return v.strip()


def new_article(row,batch):
    d={k:required(row.get(k)) for k in ('keyword','kind','language','length')}
    size=re.fullmatch(r'([1-9]\d{0,5})(?:\s*[-–~至]\s*([1-9]\d{0,5}))?', d['length'])
    if not size or int(size[1])>int(size[2] or size[1]):
        raise ValueError('篇幅请填写正整数或升序区间')
    d.update(id=uuid.uuid4().hex,version=0,batch=batch,line=row.get('line'),
             secondary=str(row.get('secondary','')),questions=str(row.get('questions','')),notes=str(row.get('notes','')),stage='draft',job='',error='',op='',title='',
             titles=[],brief={k:'' for k in FIELDS},outline=[],parts=[],locks=[],review='')
    return d


def edit(d,x):
    if d['job'] in BUSY or d['job']=='unknown':
        raise ValueError('请等待当前步骤或先核对受理状态')
    if 'title' in x or 'brief' in x:
        title=required(x['title'])
        brief={k:required(x['brief'][k]) for k in FIELDS}
        if d['stage'] in ('draft','brief') or title!=d['title'] or brief!=d['brief']:
            if d['parts'] and d['stage']!='brief' and not x.get('revisit'):
                raise ValueError('已有正文，请另建修订，避免覆盖')
            if not d['parts']:
                d['outline']=[]
            # A title conflict or restore may return a full draft to the approval step.
            d.update(title=title,brief=brief,stage='brief',review='')
    elif 'outline' in x and (d['stage'] in ('approved','outline') or x.get('revisit') and d['outline']):
        if not isinstance(x['outline'],list) or not 1<=len(x['outline'])<=12:
            raise ValueError('请输入 1–12 个章节')
        outline=[required(s) for s in x['outline']]
        if d['parts'] and len(outline)!=len(d['parts']):
            raise ValueError('已有正文，请保留章节数量，避免章节与锁定内容错位')
        if outline!=d['outline'] or d['stage']=='approved':
            d.update(outline=outline,stage='outline',checks={},review='')
    elif 'parts' in x and d['stage'] in ('writing','review','accepted'):
        if len(x['parts'])!=len(d['outline']) or len(x['locks'])!=len(d['outline']):
            raise ValueError('章节数已变化')
        for old,new,locked,flag in zip(d['parts'],x['parts'],d['locks'],x['locks'],strict=True):
            if not isinstance(new,str) or type(flag)!=bool or (locked and new!=old) or (flag and not new.strip()):
                raise ValueError('锁定段不可覆盖，空段不可锁定。请先单独保存解锁')
        for field in ('styles','blocks'):
            if field in x and (not isinstance(x[field],list) or len(x[field])!=len(d['parts'])):
                raise ValueError('章节模块数量有误')
        for i,part in enumerate(x['parts']):
            k=str(i)
            prior=d.get('styles',{}).get(k,[])
            styles=validate_styles(part,x['styles'][i]) if 'styles' in x else (prior if part==d['parts'][i] else [])
            blocks=d.get('blocks',{}).get(k,{})
            updated=extras(x['blocks'][i]) if 'blocks' in x else blocks
            if styles!=prior or updated!=blocks:
                if d['locks'][i]:
                    raise ValueError('请先解锁本节')
                d.setdefault('styles',{})[k]=styles
                d.setdefault('blocks',{})[k]=updated
                d.update(stage='writing',review='',checks={})
                if updated!=blocks:
                    refresh_section_claims(d,i)
        if x['parts']!=d['parts']:
            d.update(parts=x['parts'],stage='writing',review='')
        if 'headings' in x:
            if len(x['headings'])!=len(d['parts']):
                raise ValueError('请刷新后核对小标题')
            for i,label in enumerate(x['headings']):
                k=str(i)
                prior=d.get('headings',{}).get(k,'')
                if label!=prior:
                    if d['locks'][i]:
                        raise ValueError('请先解锁本节')
                    d.setdefault('headings',{})[k]=string(label)
                    d.update(stage='writing',checks={},review='')
        d['locks']=x['locks']
    elif 'notes' in x and (d['stage']=='draft' or x.get('revisit')):
        if d['stage']!='draft':
            d.update(stage='brief' if d['parts'] else 'draft',approval='',checks={},review='')
            for name in ('approved','approvalTime','approvalVersion','run'):
                d.pop(name,None)
        d['notes']=str(x['notes'])
        if d.get('geoTopic') and 'questions' in x:
            d['geoTopic']=required(x['questions']).splitlines()[0]
        for k in ('secondary','questions','keyword','language'):
            if k in x:
                d[k]=required(x[k]) if k in ('keyword','language') else str(x[k])
    else:
        raise ValueError('当前阶段不允许此修改')
    d.update(job='',error='')


def refresh_section_claims(d,i):
    current=section_text(d,i)
    kept=[]
    for c in d['claims']:
        if c['place']==str(i+1):
            if c['claim'] not in current:
                continue
            if c['status']=='已核实':
                c['status']='待核实'
        kept.append(c)
    d['claims']=kept


class Workspace(Catalog,Billing):
    def reader(self,x):
        with self.lock:
            d=self.get(x)
            return {'html':render(d,picture(self,d))}

    def check_brand(self,d):
        brands=[s for s in (self.source(k,d['project']) for k in d['sources']) if s.get('brandProfile')]
        if len(brands)!=1:
            raise ValueError('请为本篇选择一份品牌资料')
        if brands[0]['id'] not in {v['id'] for v in self.external(d)} or not brands[0]['text'].strip():
            raise ValueError('品牌资料未授权，请在品牌信息中调整使用权限')
        d['brandRequired']=True

    def __init__(self,path):
        self.lock=threading.RLock()
        self.db=sqlite3.connect(path,check_same_thread=False)
        self.pool=ThreadPoolExecutor(max_workers=8)
        self.gateway=Gateway('')
        self.epoch=uuid.uuid4().hex
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS pictures(id TEXT PRIMARY KEY, mime TEXT, bytes BLOB);
        CREATE TABLE IF NOT EXISTS current(id TEXT PRIMARY KEY, body TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS history(id TEXT, v INTEGER, event TEXT, body TEXT, PRIMARY KEY(id,v));
        CREATE TABLE IF NOT EXISTS trash(id TEXT PRIMARY KEY, body TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS imports(token TEXT PRIMARY KEY, ids TEXT);
        """)
        self.setup()
        # Last catalog is for editing preferences only. It cannot authorize a request.
        self.offline_models=[]
        cached=self.record('catalog','last')
        if cached and any(p['id']==cached['provider'] and p['host']==cached['host'] for p in provider_info()):
            self.gateway=Gateway('',cached['provider'])
            self.offline_models=cached['models']
        with self.transaction():
            for b in self.bills():
                if b['status']=='pending':
                    b['status']='unknown'
                    self.bill(b)
            for d in self.all():
                if d['job'] in BUSY:
                    d.update(job='unknown' if d['job']=='running' else 'paused',error='上次运行中断')
                    self.save(d,'restart')

    @contextmanager
    def transaction(self):
        with self.lock, self.db:
            self.db.execute('BEGIN IMMEDIATE')
            yield

    def all(self):
        return [defaults(json.loads(x[0])) for x in self.db.execute('SELECT body FROM current ORDER BY rowid DESC')]

    def get(self,ref):
        row=self.db.execute('SELECT body FROM current WHERE id=?',(ref['id'],)).fetchone()
        if not row:
            raise ValueError('文章不存在')
        d=defaults(json.loads(row[0]))
        if ref['version']!=d['version']:
            raise ValueError('版本冲突，请保留修改并刷新后重审')
        return d

    def save(self,d,event):
        d['version']+=1
        d['updated']=datetime.now().isoformat(timespec='seconds')
        blob=json.dumps(d,ensure_ascii=False)
        self.db.execute('INSERT INTO current VALUES(?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body',(d['id'],blob))
        self.db.execute('INSERT INTO history VALUES(?,?,?,?)',(d['id'],d['version'],event,blob))

    def trash_items(self):
        for row in self.db.execute('SELECT body FROM trash ORDER BY rowid DESC'):
            d=json.loads(row[0])
            yield {k:d[k] for k in ('id','project','version','title','keyword','updated')}

    def move_article(self,x,project):
        restore=x['op']=='untrash'
        if x.get('confirm') is not True:
            raise ValueError('请先确认操作')
        if restore:
            row=self.db.execute('SELECT body FROM trash WHERE id=?',(x['id'],)).fetchone()
            if not row:
                raise ValueError('此稿件已移出回收站')
            d=json.loads(row[0])
            if d['version']!=x['version'] or self.db.execute('SELECT 1 FROM current WHERE id=?',(d['id'],)).fetchone():
                raise ValueError('版本冲突，请刷新')
        else:
            d=self.get(x)
        if d['project']!=project or d['job'] in (*BUSY,'unknown'):
            raise ValueError('请核对项目，等待任务结束或确认受理状态')
        self.save(d,x['op'])
        if restore:
            self.db.execute('DELETE FROM trash WHERE id=?',(d['id'],))
        else:
            self.db.execute('INSERT INTO trash SELECT * FROM current WHERE id=?',(d['id'],))
            self.db.execute('DELETE FROM current WHERE id=?',(d['id'],))
        return {'id':d['id']}

    def state(self):
        with self.lock:
            g=self.gateway
            return dict(trash=list(self.trash_items()),collectionReads=True,unlimitedWriting=True,workflowVersion=10,imageModels=image_models(g),articles=[dict(d,quality=quality(d)) for d in self.all()],**self.extra_state(),host=g.host,provider=g.provider,
                        providers=provider_info(),probeLimit=PROBE_LIMIT,thinkingLevels=THINKING_LEVELS,
                        thinkingProfiles={m:profile(m,g.provider).public() for m in (g.models or self.offline_models)},
                        legacyThinkingModels=FLASH_IDS if g.provider in ('tokenhub','tokenhub-sg') else (),
                        preferredModel=FLASH_ALIAS if g.provider in ('tokenhub','tokenhub-sg') and FLASH_ALIAS in (g.models or self.offline_models) else '',
                        tokenhubAvailable=bool(os.getenv(TOKENHUB_ENV,'').strip()),epoch=self.epoch,models=g.models,valid=sorted(g.valid),fields=FIELDS)

    def connect(self,x):
        key=x.get('key','').strip()
        provider=x.get('provider')
        if x.get('useEnvironment'):
            if provider!='tokenhub' or key:
                raise ValueError('环境密钥仅供腾讯云 TokenHub 广州接入点使用')
            key=os.getenv(TOKENHUB_ENV,'').strip()
            if not key:
                raise ValueError('当前服务进程未读取到腾讯云环境密钥')
        g=Gateway(key,provider)
        if key:
            with self.lock:
                if any(d['job'] in BUSY for d in self.all()):
                    raise ValueError('请先暂停队列')
            if 'receiver' in x and x['receiver']!=g.host:
                raise ValueError('接收方已变更，请重新核对')
            g.discover()
        with self.lock:
            if any(d['job'] in BUSY for d in self.all()):
                raise ValueError('请先暂停队列')
            with self.db:
                self.put('catalog',dict(provider=g.provider,host=g.host,models=g.models),'last')
            self.offline_models=[]
            self.gateway=g
            self.epoch=uuid.uuid4().hex
        return {'models':g.models}

    def test(self,x):
        with self.lock:
            g=self.gateway
            if x['model'] not in g.models or self.epoch!=x['epoch'] or x.get('consent') is not True:
                raise ValueError('请重新确认连接')
            project=x.get('project','default')
            if not self.record('projects',project):
                raise ValueError('项目不存在')
            config=self.record('settings',project)
            if config.get('provider',g.host)!=g.host:
                raise ValueError('请先核对接收方与价表')
            run=dict(steps={'test':{'model':x['model']}},backup='',prices=config.get('prices',{}),
                     output=min(PROBE_LIMIT,config.get('output') or PROBE_LIMIT),refs=[],epoch=self.epoch,host=g.host)
        if self.call_model(dict(run=run,id='test',project=project,batch='连接测试'),g,'test','仅返回 {"ok":true}').get('ok') is not True:
            raise ValueError('结构化响应未通过')
        with self.lock:
            if g is not self.gateway:
                raise ValueError('测试期间连接已切换，结果未应用')
            g.valid.add(x['model'])
        return {'ok':True,'diagnostic':g.local.diagnostic}

    def planned_article(self, project, language, details):
        """Called inside the planning transaction. No generation or publication."""
        d=new_article(dict(keyword=details['term'] or details['geoTopic'],kind='博客',language=language,
            length='1800–2200',secondary=details['secondary'],questions=details['prompt'],
            notes=details['references']), '关键词规划')
        d.update(details, keyword=details['term'])
        self.bind(d,dict(project=project,sources=[details['brandId']] if details['brandId'] else []))
        self.save(d,'create')
        return d['id']

    def create(self,x):
        token=required(x.get('token'))
        if not isinstance(x['rows'],list) or not 1<=len(x['rows'])<=1000:
            raise ValueError('每批支持 1–1000 行')
        with self.transaction():
            old=self.db.execute('SELECT ids FROM imports WHERE token=?',(token,)).fetchone()
            if old:
                return {'ids':json.loads(old[0])}
            ids=[]
            for row in x['rows']:
                d=new_article(row,required(x['batch']))
                self.bind(d,{**x,**row})
                self.save(d,'create')
                ids.append(d['id'])
            self.db.execute('INSERT INTO imports VALUES(?,?)',(token,json.dumps(ids)))
            return {'ids':ids}

    def update(self,x):
        with self.transaction():
            d=self.get(x)
            before=json.dumps(d,sort_keys=True)
            if 'section' in x:
                i=int(x['section'])
                if d['stage'] not in ('writing','review','accepted') or d['job'] in (*BUSY,'unknown') or not 0<=i<len(d['parts']) or d['locks'][i]:
                    raise ValueError('请先解锁并检查章节状态')
                blocks=extras(x)
                original=d.get('blocks',{}).get(str(i),{})
                if original.get('linkStarts') and original.get('links')==blocks.get('links'):
                    blocks['linkStarts']=original['linkStarts']
                if d.get('blocks',{}).get(str(i),{})!=blocks:
                    d.setdefault('blocks',{})[str(i)]=blocks
                    d.update(stage='writing',review='',checks={})
                    refresh_section_claims(d,i)
                    self.save(d,'edit')
                return d
            previous=(d['title'],d['brief'],d['parts'])
            prev_headings=d.get('headings',{}).copy()
            if (d['stage']=='draft' or x.get('revisit') and 'notes' in x) and 'brandId' in x:
                chosen=x['brandId']
                current=[k for k in d['sources'] if self.source(k,d['project']).get('brandProfile')]
                if chosen and not self.source(chosen,d['project']).get('brandProfile'):
                    raise ValueError('品牌资料无效')
                if current!=([chosen] if chosen else []):
                    d['sources']=[k for k in d['sources'] if k not in current]+([chosen] if chosen else [])
                    d.pop('run',None)
                    d['checks']={}
            edit(d,x)
            if 'headline' in x and 'parts' in x and d['stage'] in ('writing','review','accepted'):
                headline=required(x['headline'])
                if headline!=d['title']:
                    d.update(title=headline,stage='brief',review='')
            if previous[:2]!=(d['title'],d['brief']):
                if not d['parts']:
                    d['meta']={}
                    d['headings']={}
                    d['blocks']={}
                d['approval']=''
                d.pop('approvalTime',None)
                d.pop('approvalVersion',None)
                d.pop('approved',None)
                d['claims']=[c for c in d['claims'] if c['place']!='标题' or c['claim'] in d['title']]
                for c in d['claims']:
                    if c['place']!='标题' and c['status']=='已核实':
                        c['status']='待核实'
                d['checks']={}
            if previous[2]!=d['parts']:
                d['checks']={}
            for i,part in enumerate(d['parts']):
                if previous[2][i]!=part or prev_headings.get(str(i))!=d.get('headings',{}).get(str(i)):
                    refresh_section_claims(d,i)
            if before!=json.dumps(d,sort_keys=True):
                self.save(d,'edit')
            return d

    def action(self,x):
        op=x['op']
        results=[]
        queued=[]
        with self.lock:
            for ref in x['items']:
                try:
                    with self.transaction():
                        d=self.get(ref)
                        self.transition(d,op,x)
                        self.save(d,op)
                    if op in GENERATE:
                        queued.append(d)
                    results.append(dict(id=d['id'],ok=True))
                except ValueError as e:
                    results.append(dict(id=ref['id'],error=str(e)))
            for project in {d['project'] for d in queued}:
                self.dispatch(project)
        return {'results':results}

    def dispatch(self,project):
        with self.lock:
            docs=[d for d in self.all() if d['project']==project]
            slots=self.record('settings',project).get('concurrency',2)-sum(d['job']=='running' for d in docs)
            ready=sorted((d for d in docs if d['job']=='queued'),key=lambda d:(-d['priority'],d['updated']))
            for d in ready[:max(0,slots)]:
                with self.transaction():
                    d['job']='running'
                    self.save(d,'sent')
                self.pool.submit(self.run,d,self.gateway)

    def transition(self,d,op,x):
        if op in ('pause','cancel') and d['job'] in BUSY:
            d.update(job='unknown' if d['job']=='running' else ('paused' if op=='pause' else 'cancelled'),
                     error='已停止后续步骤，已发送的请求仍可能计费')
            return
        if op=='checked' and d['job']=='unknown':
            d.update(job='paused',error='已人工核对，如需重试请重新授权')
            return
        if d['job']=='unknown' and x.get('retryUnknown') is True and op in GENERATE and d['op']==op and GENERATE[op]==d['stage']:
            d['job']='paused'
        if d['job'] in (*BUSY,'unknown'):
            raise ValueError('任务正在运行或受理状态待核对')
        if any(c['status']=='冲突' and (c['place']=='标题' or op not in ('approve','bypass')) for c in d['claims']):
            raise ValueError('证据冲突，请先修订并重核')
        if op=='accept' and d.get('brandRequired'):
            self.check_brand(d)
            if any(d['checks'].get(k) not in ('通过','不适用') for k in CHECKS):
                raise ValueError('请完成质检清单再验收')
        if op=='accept' and audit(d):
            raise ValueError('存在未完成的核验或质量问题，禁止验收')
        if x.get('confirmStage') and op in ('outline','write'):
            required_stage,confirmation=('brief','approve') if op=='outline' else ('outline','confirm')
            if d['stage']!=required_stage or (op=='outline' and d['parts']):
                raise ValueError('确认阶段已变化，请刷新后重试')
            self.transition(d,confirmation,x)
        if op in GENERATE and d['stage']==GENERATE[op]:
            if x.get('consent') is not True or x.get('epoch')!=self.epoch or x.get('model') not in self.gateway.valid:
                raise ValueError('请先验证模型，并确认本次外发')
            self.check_brand(d)
            route=self.route(d,x)
            expected=[r['id'] for r in route['refs']]
            if any(r.get('permission')=='每次确认' for r in route['refs']) and len(x['items'])>1:
                raise ValueError('含逐次确认资料，请单篇授权')
            if expected!=x.get('materials',{}).get(d['id'],[]):
                raise ValueError('外发清单与当前资料不符，请重新确认')
            if any(r.get('permission')=='每次确认' for r in route['refs']) and not x.get('once'):
                raise ValueError('存在逐次确认资料，请逐次授权')
            if route['steps'][op]['model'] not in self.gateway.valid:
                raise ValueError('当前阶段模型尚未验证')
            d.update(job='queued',op=op,model=route['steps'][op]['model'],receiver=self.gateway.host,error='',run=route)
        elif op in ('approve','bypass') and d['stage']=='brief' and d['title'] and all(d['brief'].values()):
            if op=='bypass' and x.get('bypass') is not True:
                raise ValueError('需要明确授权本次跳过')
            d.update(stage='approved',approval='User bypassed' if op=='bypass' else 'Approved',
                     approvalTime=now(),approvalVersion=d['version'])
            if op=='approve':
                d['approved']=d['version']
            if d['parts']:
                d['stage']='writing'
        elif op=='confirm' and d['stage']=='outline':
            d.update(stage='writing',parts=d['parts'] or ['']*len(d['outline']),locks=d['locks'] or [False]*len(d['outline']))
        elif op=='review' and d['stage']=='writing' and all(s.strip() for s in d['parts']):
            d.update(stage='review')
        elif op=='accept' and d['stage']=='review':
            d.update(stage='accepted')
        else:
            raise ValueError('当前阶段不可执行，请检查已选标题、审批状态和正文完整性')
        if op not in GENERATE:
            d.update(job='',error='')

    def run(self,d,g):
        ref={'id':d['id'],'version':d['version']}
        try:
            op=d['op']
            step='review' if op=='write' and all(s.strip() for s in d['parts']) else op
            response=self.call_model(d,g,step,prompt(d,op))
            again=apply_result(d,op,response)
            if op=='outline' and (d['mode']=='高效生产' or (d['mode']=='自定义' and 'outline' not in d['stops'])):
                d.update(stage='writing',op='write',parts=['']*len(d['outline']),locks=[False]*len(d['outline']))
                again=True
            stop=again and any(r.get('permission')=='每次确认' for r in d['run']['refs'])
            d.update(job='paused' if stop else ('queued' if again else ''),error='请复核本步，再授权下一步' if stop else '')
        except Unknown as e:
            d.update(job='unknown',error=str(e))
        except (ValueError,KeyError,TypeError) as e:
            d.update(job='failed',error=str(e) if isinstance(e,ValueError) else '模型返回字段不完整')
        except Exception:
            d.update(job='unknown',error='调用中断，请人工核对')
        try:
            with self.transaction():
                self.get(ref)
                self.save(d,'result')
        except ValueError:
            pass
        self.dispatch(d['project'])

    def export(self,x):
        out=io.BytesIO()
        seen=set()
        with self.transaction(), zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as archive:
            for ref in x['items']:
                d=self.get(ref)
                if d['stage']!='accepted' or audit(d):
                    raise ValueError('仅可导出已验收稿件，请重新选择')
                if d['id'] in seen:
                    continue
                seen.add(d['id'])
                if d.get('url') and normalized(d['url']) in occupied(self,d):
                    raise ValueError('网址与本地资产重叠，请重新查重')
                archive.writestr(f"{d['id'][:12]}-v{d['version']}.html",render(d,picture(self,d)))
        if not seen:
            raise ValueError('请选择终稿')
        return out.getvalue()

