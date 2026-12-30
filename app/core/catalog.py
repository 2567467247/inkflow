"""Project-scoped immutable resources, approvals and local quality gates."""
import json
import re
import uuid
import difflib
import os
from datetime import datetime
from urllib.parse import urlsplit

from .research import research
from .brands import identity

DEFAULT={'id':'default','brand':'默认品牌','site':'默认站点','name':'日常创作'}
MODES=['标准创作','精细控制','高效生产','自定义']
CHECKS=['关键事实','链接有效','图片与替代文字','SEO 结构','CORE-EEAT']
USES=['默认使用','智能检索','手动指定','排除使用','仅供核验']
PERMS=['仅限本地','每次确认','允许已授权模型','已撤销']
STEPS=['plan','outline','write','review']
PRESETS=['经济','均衡','精品','自定义']


def now():
    return datetime.now().isoformat(timespec='seconds')


def text(x):
    if not isinstance(x,str) or not x.strip():
        raise ValueError('请补齐必填项')
    return x.strip()


def uid():
    return uuid.uuid4().hex


def defaults(d):
    for k,v in dict(project='default',mode='标准创作',sources=[],claims=[],checks={},priority=0,
                    skill='',report='',routes={},approval='',stops=[],meta={},original='').items():
        d.setdefault(k,v)
    return d


def section_text(d,index):
    key=str(index)
    cells=[cell for field,rows in d.get('blocks',{}).get(key,{}).items() if field!='linkStarts' for row in rows for cell in (row if isinstance(row,list) else [row])]
    return '\n'.join([d.get('headings',{}).get(key,''),d['parts'][index],*cells])


def audit(d):
    issues=[]
    for c in d['claims']:
        if c['status']!='已核实':
            issues.append(c['place']+' · '+c['status']+' · '+c['claim'])
    body='\n'.join(d['parts'])+' '+json.dumps([d.get('blocks',{}),d.get('headings',{}),d.get('title',''),d.get('meta',{}).get('summary',''),d.get('meta',{}).get('title','')],ensure_ascii=False)
    if re.search(r'\[(?:需要补链接|待核查|待验证|来源待补)\]',body):
        issues.append('请处理正文中的待补说明')
    if re.search(r'\[待核实\]|javascript:|https?://(?:\s|$)',body,re.I):
        issues.append('存在待核标签、脚本或无效链接')
    if re.search(r'(安全|最大负载|电压|充电|最高温度|承重).{0,15}\d',body):
        for i in range(len(d['parts'])):
            part=section_text(d,i)
            for m in re.finditer(r'(安全|最大负载|电压|充电|最高温度|承重).{0,15}?\d+(?:\.\d+)?',part):
                if not any(c['place']==str(i+1) and m[0] in c['claim'] and c['status']=='已核实' for c in d['claims']):
                    issues.append(f'第 {i+1} 节存在缺少已核实依据的安全参数')
    if d.get('brandRequired') and d.get('parts'):
        for i,part in enumerate(d['parts']):
            if part.strip() and not d.get('headings',{}).get(str(i)):
                issues.append(f'请补充第 {i+1} 节的文章小标题')
    issues.extend(k+'未通过' for k,v in d['checks'].items() if v=='失败')
    return list(dict.fromkeys(issues))


def quality(d):
    issues=audit(d)
    prose=' '.join(d['parts'])
    chinese='中' in d['language'] or d['language'].lower().startswith('zh')
    units=len(re.sub(r'\s+','',prose)) if chinese else len(prose.split())
    complete=all(d['checks'].get(k) in ('通过','不适用') for k in CHECKS)
    return dict(issues=issues,ready=complete and not issues and d['stage']=='accepted',
                count=len(''.join(d['parts'])),units=units,keywords=prose.casefold().count(d['keyword'].casefold()),
                links=re.findall(r'https?://[^\s<>]+','\n'.join(d['parts']))+[u for b in d.get('blocks',{}).values() for _,u in b.get('links',[])])


class Catalog:
    def setup(self):
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS records(kind TEXT, id TEXT, data TEXT NOT NULL, PRIMARY KEY(kind,id));
        CREATE TABLE IF NOT EXISTS ledger(id TEXT PRIMARY KEY,data TEXT NOT NULL);
        """)
        if not self.record('projects','default'):
            with self.transaction():
                self.put('projects',DEFAULT,'default')

    def record(self,kind,key):
        row=self.db.execute('SELECT data FROM records WHERE kind=? AND id=?',(kind,key)).fetchone()
        return json.loads(row[0]) if row else {}

    def records(self,kind):
        return [json.loads(row[0]) for row in self.db.execute('SELECT data FROM records WHERE kind=? ORDER BY rowid DESC',(kind,))]

    def put(self,kind,data,key=None):
        data=dict(data,id=key or uid(),updated=now())
        self.db.execute('INSERT INTO records VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data',
                        (kind,data['id'],json.dumps(data,ensure_ascii=False)))
        return data

    def extra_state(self):
        data={k:self.records(k) for k in ('projects','assets','sources','reports','skills','feedback','settings','backups','brandEdits')}
        data.update(bills=self.bills(),search=os.getenv('INKFLOW_SEARCH',''),searchCost=os.getenv('INKFLOW_SEARCH_COST','0'),
                    modes=MODES,checklist=CHECKS,uses=USES,permissions=PERMS,presets=PRESETS)
        return data

    def source(self,key,project):
        src=self.record('sources',key)
        if not src or (src['project']!=project and not src.get('brandProfile')):
            raise ValueError('资料不属于当前项目')
        return src

    def bind(self,d,x):
        p=x.get('project','default')
        project=self.record('projects',p)
        mode=x.get('mode',MODES[0])
        if not project or mode not in MODES:
            raise ValueError('项目或模式无效')
        defaults(d)
        d.update(project=p,mode=mode,skill=project.get('skill',''),stops=x.get('stops',[]))
        d['original']=str(x.get('original',''))
        if x.get('copy'):
            original=self.get(x['copy'])
            if original['project']!=p:
                raise ValueError('不能跨项目复制任务')
            d.update(copiedFrom=original['id'],structure=original['outline'])
        latest={}
        for s in self.records('sources'):
            if s['project']==p:
                latest.setdefault(s['name'],s)
        excluded=x.get('exclude',[])
        keys=[s['id'] for s in latest.values() if s['use']=='默认使用']+x.get('sources',[])
        for key in dict.fromkeys(keys):
            src=self.source(key,p)
            if src['use']!='排除使用' and key not in excluded:
                d['sources'].append(key)
        d['reportRef']=str(x.get('reportRef',''))
        d['report']=x.get('report','')
        if d['report'] and self.record('reports',d['report']).get('project')!=p:
            raise ValueError('报告范围不符')

    def external(self,d):
        materials=[]
        for key in d['sources']:
            src=self.source(key,d['project'])
            if src['use'] not in ('仅供核验','排除使用') and src['permission'] in PERMS[1:3]:
                materials.append(dict(id=key,name=src['name'],text=src['text'],version=src['version'],
                                      brandProfile=bool(src.get('brandProfile')),permission=src['permission'],revision=src.get('revision',1)))
        if d['skill']:
            rule=self.record('skills',d['skill'])
            if rule:
                materials.append(dict(id=d['skill'],name='写作规则',text=rule['text']))
        if d['report']:
            report=self.record('reports',d['report'])
            if report.get('external'):
                materials.append(dict(id=d['report'],name='研究报告',text=report['text'],pages=report['pages'],date=report['date']))
        return materials

    def history(self,x):
        with self.lock:
            rows=self.db.execute('SELECT v,event,body FROM history WHERE id=? ORDER BY v DESC',(x['id'],))
            return [{'version':v,'event':e,'doc':defaults(json.loads(body))} for v,e,body in rows]

    def manage(self,x):
        op=x['op']
        p=x.get('project','default')
        with self.lock:
            project=self.record('projects',p)
            if not project:
                raise ValueError('项目不存在')
        if op=='research':
            report=research(x)
            with self.transaction():
                return self.put('reports',dict(report,project=p,external=x.get('external') is True))
        with self.transaction():
            project=self.record('projects',p)
            if op=='project':
                keys={k:text(x[k]) for k in ('brand','site','name')}
                if any(all(r[k]==v for k,v in keys.items()) for r in self.records('projects')):
                    raise ValueError('项目路径已存在')
                return self.put('projects',keys)
            if op in ('trash','untrash'):
                return self.move_article(x,p)
            if op=='backup':
                docs=[dict(id=d['id'],version=d['version'],title=d['title'] or d['keyword']) for d in self.all() if d['project']==p]
                if not docs:
                    raise ValueError('本项目没有稿件')
                return self.put('backups',dict(project=p,docs=docs))
            if op=='recover':
                backup=self.record('backups',x['backup'])
                if backup.get('project')!=p or x.get('confirm') is not True:
                    raise ValueError('请确认恢复范围')
                ids=[]
                for r in backup['docs']:
                    snapshot=self.db.execute('SELECT body FROM history WHERE id=? AND v=?',(r['id'],r['version'])).fetchone()
                    if not snapshot:
                        raise ValueError('版本不完整，未恢复任何稿件')
                    old=defaults(json.loads(snapshot[0]))
                    for k in ['run','approved','approvalTime','approvalVersion','receiver','model']:
                        old.pop(k,None)
                    old.pop('url',None)
                    old.pop('urlChecked',None)
                    old.update(id=uid(),version=0,approval='',checks={},stage='brief' if old['title'] else 'draft',
                               job='',error='',op='',batch='恢复副本 · '+backup['updated'],sources=[],report='',
                               claims=[],skill='',routes={},recoveredFrom=r)
                    self.save(old,'recover')
                    ids.append(old['id'])
                return {'ids':ids}
            if op=='asset':
                for a in x['rows']:
                    url=text(a['url']).split('#')[0].rstrip('/')
                    if urlsplit(url).scheme not in ('https','http') or not urlsplit(url).netloc:
                        raise ValueError('页面地址格式不正确')
                    self.put('assets',dict(project=p,url=url,title=text(a['title']),keyword=text(a['keyword']),kind=text(a['kind'])))
                return {'count':len(x['rows'])}
            if op=='source':
                name=text(x['name'])
                brand=bool(x.get('brandProfile'))
                rows=[s for s in self.records('sources') if s['name']==name and (s['project']==p or (brand and s.get('brandProfile')))]
                versions=sorted([s for s in rows if bool(s.get('brandProfile'))==brand],key=lambda s:(s.get('version',1),s.get('updated','')),reverse=True)
                if x.get('base','')!=(versions[0]['id'] if versions else ''):
                    raise ValueError('版本冲突，请重新预览资料')
                if x['use'] not in USES or x['permission'] not in PERMS or x.get('confirm') is not True:
                    raise ValueError('请确认资料版本及权限')
                if any(bool(s.get('brandProfile'))!=brand for s in rows):
                    raise ValueError('品牌和参考资料请使用不同名称')
                profile=identity(x) if x.get('brandProfile') else {}
                if x.get('brandProfile'):
                    if versions and versions[0].get('report'):
                        raise ValueError('请前往品牌信息更新定位报告')
                    if x['use']!='手动指定':
                        raise ValueError('请为每篇文章单独选择品牌')
                    if x['permission'] in ('仅限本地','已撤销'):
                        for old in versions:
                            old.update(permission=x['permission'],revision=old.get('revision',1)+1)
                            self.put('sources',old,old['id'])
                content=x.get('text')
                if brand and not str(content or '').strip():
                    content='\n'.join(filter(None,[name,profile['website'],profile['targetMarket'],profile['productIntro']]))
                return self.put('sources',dict(**profile,project=p,name=name,version=(versions[0].get('version',1)+1 if versions else 1),text=text(content),
                                               use=x['use'],permission=x['permission'],brandProfile=brand,revision=1))
            if op=='permission':
                src=self.source(x['source'],p)
                if x['permission'] not in PERMS:
                    raise ValueError('权限无效')
                for s in self.records('sources'):
                    if s['name']==src['name'] and (s['project']==p or (src.get('brandProfile') and s.get('brandProfile'))):
                        s.update(permission=x['permission'],revision=s.get('revision',1)+1)
                        self.put('sources',s,s['id'])
                return {'ok':True}
            if op=='feedback':
                return self.put('feedback',dict(project=p,problem=text(x['problem']),rule=text(x['rule']),
                                                case=text(x['case']),expected=text(x['expected'])))
            if op=='skill':
                body=text(x['text'])
                previous=self.record('skills',project.get('skill',''))
                if x.get('base','')!=project.get('skill',''):
                    raise ValueError('版本冲突，请重新比较规则')
                delta='\n'.join(difflib.unified_diff(previous.get('text','').splitlines(),body.splitlines(),lineterm=''))
                if not delta:
                    raise ValueError('规则与模板没有变化')
                feedback=self.record('feedback',x.get('feedback',''))
                if feedback and feedback['project']!=p:
                    raise ValueError('反馈范围不符')
                if x.get('feedback') and not feedback:
                    raise ValueError('找不到反馈样例')
                passed=not feedback or (feedback['rule'] in body and feedback['expected'] in x.get('output','') and x.get('verified') is True)
                return self.put('skills',dict(project=p,name=text(x['name']),text=body,passed=passed,
                    output=x.get('output',''),feedback=x.get('feedback',''),base=project.get('skill',''),delta=delta,approved=False))
            if op=='activate':
                skill=self.record('skills',x['skill'])
                if x.get('base','')!=project.get('skill',''):
                    raise ValueError('版本冲突，请重新选择')
                if x.get('approve') is not True:
                    raise ValueError('需要人工批准')
                if skill:
                    if skill['project']!=p or not skill['passed'] or (not skill['approved'] and skill['base']!=x.get('base','')):
                        raise ValueError('版本范围不符、基线过期或回归未通过')
                    self.put('skills',dict(skill,approved=True),skill['id'])
                elif x['skill']:
                    raise ValueError('版本不存在')
                return self.put('projects',dict(project,skill=x['skill']),p)
            if op=='provider':
                config=self.record('settings',p)
                if x['receiver']!=self.gateway.host or config.get('revision')!=x['revision'] or not self.gateway.models:
                    raise ValueError('请先识别模型并刷新后核对接收方')
                if config['provider']==self.gateway.host:
                    raise ValueError('当前服务已生效')
                fields=('prices','presets','routes','backup','preset','thinking','thinkingByModel')
                self.put('providerSettings',{k:config[k] for k in fields if k in config},p+'/'+config['provider'])
                defaults_for_host=dict(prices={},presets={},routes={},backup='',preset='均衡',thinking='default',thinkingByModel={})
                prior=self.record('providerSettings',p+'/'+self.gateway.host)
                config.update({k:prior.get(k,v) for k,v in defaults_for_host.items()})
                config.update(provider=self.gateway.host,revision=config['revision']+1)
                return self.put('settings',config,p)
            if op in ('settings','settle','generation'):
                return self.configure(x,p)
            d=self.get(x)
            if d['project']!=p or d['job'] in ('running','queued','unknown'):
                raise ValueError('请先核对项目及任务状态')
            before=json.dumps(d,sort_keys=True)
            if op=='bind':
                keys=list(dict.fromkeys(x['sources']))
                if any(self.source(k,p)['use']=='排除使用' for k in keys):
                    raise ValueError('排除资料不可选用')
                if any(k not in keys for c in d['claims'] for k in c['sources']):
                    raise ValueError('已有证据依赖旧版，请先更新对应说法')
                old_brand=[k for k in d['sources'] if self.source(k,p).get('brandProfile')]
                new_brand=[k for k in keys if self.source(k,p).get('brandProfile')]
                if len(new_brand)>1:
                    raise ValueError('每篇只能选择一份品牌资料')
                if keys==d['sources'] and x.get('report','')==d['report']:
                    return d
                if old_brand!=new_brand and d['stage']!='draft':
                    if d['parts'] and old_brand:
                        raise ValueError('已有正文，换品牌请复制任务')
                    d.update(stage='brief',approval='')
                    for key in ('approved','approvalTime','approvalVersion'):
                        d.pop(key,None)
                d['sources']=keys
                d.pop('run',None)
                d['report']=x.get('report','')
                if d['report'] and self.record('reports',d['report']).get('project')!=p:
                    raise ValueError('报告范围不符')
                d['checks']={}
                if d['stage']=='accepted':
                    d['stage']='review'
            elif op=='claim':
                keys=list(dict.fromkeys(x['sources']))
                place=x['place']
                if place!='标题' and place not in [str(i+1) for i in range(len(d['parts']))]:
                    raise ValueError('原文位置不存在')
                part=d['title'] if place=='标题' else section_text(d,int(place)-1)
                if text(x['claim']) not in part:
                    raise ValueError('请使用当前原文中的准确片段')
                if x['status'] not in ('待核实','部分核实','已核实','冲突'):
                    raise ValueError('核验状态不正确')
                if x['status']=='已核实' and not keys:
                    raise ValueError('核实必须有来源')
                quotes={}
                for k in keys:
                    src=self.source(k,p)
                    if k not in d['sources'] or src['use']=='排除使用':
                        raise ValueError('请先绑定有效资料')
                    quote=text(x['quotes'][k])
                    if quote not in src['text']:
                        raise ValueError('摘录必须来自所选资料原文')
                    quotes[k]=quote
                cid=x.get('cid') or uid()
                d['claims']=[c for c in d['claims'] if c['id']!=cid]+[dict(id=cid,place=place,claim=text(x['claim']),
                    status=x['status'],risk=x['risk'],sources=keys,quotes=quotes)]
                d['checks']={}
                if d['stage']=='accepted':
                    d['stage']='review'
                if place=='标题' and x['status']=='冲突':
                    d.update(stage='brief',approval='')
                    d.pop('approved',None)
                    d.pop('approvalTime',None)
                    d.pop('approvalVersion',None)
            elif op=='quality':
                checks=x['checks']
                if any(checks.get(k) not in ['未测','通过','失败','不适用'] for k in CHECKS):
                    raise ValueError('请逐项标记检查结果')
                if checks==d['checks'] and x.get('meta',{})==d['meta']:
                    return d
                d.update(checks=checks,meta=x.get('meta',{}))
                if d['stage']=='accepted':
                    d['stage']='review'
            elif op=='options':
                if x['mode'] not in MODES:
                    raise ValueError('无效模式')
                if not isinstance(x['routes'],dict) or any(m and m not in self.gateway.valid for m in x['routes'].values()):
                    raise ValueError('请先验证分配的模型')
                d.update(mode=x['mode'],stops=x['stops'],priority=int(x['priority']),routes=x['routes'])
            elif op=='restore':
                row=self.db.execute('SELECT body FROM history WHERE id=? AND v=?',(d['id'],int(x['from']))).fetchone()
                if not row:
                    raise ValueError('无对应历史版本')
                old=defaults(json.loads(row[0]))
                old.update(version=d['version'],stage='brief' if old['title'] else 'draft',job='',error='',approval='',checks={})
                old.pop('approved',None)
                old.pop('run',None)
                old.pop('approvalTime',None)
                old.pop('approvalVersion',None)
                for c in old['claims']:
                    c['status']='待核实'
                d=old
            else:
                raise ValueError('未知操作')
            if before!=json.dumps(d,sort_keys=True):
                self.save(d,op)
            return d


