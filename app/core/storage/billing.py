"""Per-attempt reservations in millionths of a yuan, inside SQLite transactions."""
from decimal import Decimal, ROUND_CEILING, InvalidOperation
from ..base import uid, now, STEPS, PRESETS
from ..ai.models import Rejected
from ..ai.thinking import FLASH_IDS, profile, selection
from ..ai.replies import InvalidReply


def money(value):
    if value is None or value=='':
        return None
    try:
        v=Decimal(str(value))
        if not v.is_finite() or v<0 or v>10**9:
            raise ValueError('金额必须是有效非负数')
        return int((v*1000000).to_integral_value(rounding=ROUND_CEILING))
    except InvalidOperation:
        raise ValueError('金额格式不正确') from None


def charge(price,inputs,outputs,cached=0):
    return (price['in']*(inputs-cached)+price['out']*outputs+price['cache']*cached+999)//1000+price['fee']


class Billing:
    def bills(self):
        import json
        return [json.loads(r[0]) for r in self.db.execute('SELECT data FROM ledger ORDER BY rowid DESC')]

    def bill(self,b):
        import json
        self.db.execute('INSERT INTO ledger VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
                        (b['id'],json.dumps(b,ensure_ascii=False)))

    def configure(self,x,p):
        if x['op']=='settle':
            b=next((t for t in self.bills() if t['id']==x['request'] and t['project']==p),None)
            amount=money(x['amount'])
            if not b or amount is None or b['status']=='pending':
                raise ValueError('请核对请求及金额，执行中的请求暂不可结算')
            b.update(cost=amount,status='paid',settled=now())
            self.bill(b)
            return b
        config=self.record('settings',p)
        if config.get('revision',0)!=x.get('revision',0):
            raise ValueError('配置版本冲突，请刷新后重新设置')
        if x['op']=='generation':
            # This operation never overwrites price books, routing or concurrency.
            host=config.get('provider',self.gateway.host)
            if host!=x.get('receiver') or ((self.gateway.models or self.offline_models) and host!=self.gateway.host):
                raise ValueError('接收方变化，请刷新后重新核对')
            if x.get('epoch',self.epoch)!=self.epoch:
                raise ValueError('连接已更换，请刷新模型列表')
            provider=self.gateway.provider
            model=x.get('model')
            if 'model' not in x and host in ('tokenhub.tencentmaas.com','tokenhub-intl.tencentmaas.com'):
                # Older clients send only the Flash control, including offline edits.
                model,provider=FLASH_IDS[0],'tokenhub'
            elif not isinstance(model,str) or model not in (self.gateway.models or self.offline_models):
                raise ValueError('请先连接服务商并选择目录中的模型')
            level=x.get('thinking')
            profile(model,provider).validate(level)
            if not config:
                config=dict(provider=host,prices={},limits={},concurrency=2,output=None,
                            routes={},presets={},preset='均衡',backup='')
            if x.get('unlimited') is True:
                config.update(output=None,limits={k:None for k in ('single','article','batch','project','day','month')})
            if 'model' in x:
                config.setdefault('thinkingByModel',{})[model]=level
            else:
                config['thinking']=level
            config['revision']=config.get('revision',0)+1
            return self.put('settings',config,p)
        if x.get('preset') not in PRESETS:
            raise ValueError('请指定组合')
        if config.get('provider',self.gateway.host)!=self.gateway.host:
            raise ValueError('服务已改变，不能复用原项目的价格与模型，请建立新项目')
        prices=config.get('prices',{})
        if x.get('priced'):
            if x['priced'] not in self.gateway.models:
                raise ValueError('定价对象不在当前模型目录中')
            price={k:money(x['price'].get(k)) for k in ['in','out','cache','fee']}
            if any(v is None for v in price.values()):
                raise ValueError('请明确填写输入、输出、缓存及按次费用，免费填 0')
            prices[x['priced']]=price
        limits={k:money(x['limits'].get(k)) for k in ['single','article','batch','project','day','month']}
        # Clients predating the output field implicitly budgeted for 4096.
        legacy=4096 if any(v is not None for v in limits.values()) else None
        raw=x.get('output',config.get('output') or legacy)
        if raw is None or raw=='':
            output=None
            if any(v is not None for v in limits.values()):
                raise ValueError('设置费用上限时请同时填写单次输出上限，以便预留费用')
        else:
            if not str(raw).isdecimal() or not 64<=int(raw)<=2147483647:
                raise ValueError('输出上限请填写至少 64 的整数，留空则由服务商决定')
            output=int(raw)
        presets=config.get('presets',{})
        presets[x['preset']]=x.get('roles',{})
        return self.put('settings',dict(revision=config.get('revision',0)+1,prices=prices,limits=limits,
            concurrency=max(1,min(8,int(x.get('concurrency',2)))),output=output,thinking=config.get('thinking','default'),
            thinkingByModel=config.get('thinkingByModel',{}),
            routes=x.get('routes',{}),presets=presets,preset=x['preset'],backup=x.get('backup',''),
            provider=self.gateway.host),p)

    def route(self,d,x):
        config=self.record('settings',d['project'])
        if x.get('revision',0)!=config.get('revision',0):
            raise ValueError('模型或额度已变化，请刷新后重新确认')
        if config.get('provider',self.gateway.host)!=self.gateway.host:
            raise ValueError('请重新核对接收方及价表')
        result={}
        for step in STEPS:
            levels=[('单次',x.get('override','')),('文章',d['routes'].get(step)),
                    ('项目',config.get('routes',{}).get(step)),
                    ('组合',config.get('presets',{}).get(config.get('preset'),{}).get(step)),
                    ('当前',x.get('model'))]
            source,model=next(((k,m) for k,m in levels if m),('未配置',''))
            result[step]=dict(model=model,source=source,thinking=selection(config,model,self.gateway.provider))
        backup=config.get('backup','')
        if x.get('vision') and backup:
            raise ValueError('当前备用仅验证文本能力，图像任务不可切换')
        if x.get('vision'):
            raise ValueError('图像识别能力未验证，请人工核实后使用文本')
        if backup and backup not in self.gateway.valid:
            raise ValueError('备用模型未验证，请重新验证或关闭')
        return dict(steps=result,backup=backup,prices=config.get('prices',{}),output=config.get('output'),
                    thinking=result.get(x.get('op','plan'),result['plan'])['thinking'],
                    backupThinking=selection(config,backup,self.gateway.provider),
                    host=self.gateway.host,refs=self.external(d),epoch=self.epoch)

    def reserve(self,d,model,step,body):
        p=d['project']
        run=d['run']
        if run['epoch']!=self.epoch or run['host']!=self.gateway.host:
            raise ValueError('接收方已变更')
        config=self.record('settings',p)
        if step!='test' and self.external(d)!=run['refs']:
            raise ValueError('资料授权已变更，已停止后续外发')
        if model not in self.gateway.valid and step!='test':
            raise ValueError('模型未通过文本验证')
        price=run['prices'].get(model)
        if config.get('prices',{}).get(model)!=price:
            raise ValueError('价表已变更，请重新确认费用')
        upper=None
        if price and run['output'] is not None:
            bound=dict(price)
            bound['in']=max(bound['in'],bound['cache'])
            upper=charge(bound,len(body.encode())+512,run['output'])
        dt=now()
        ledger=self.bills()
        match={'single':lambda b:False,'article':lambda b:b['article']==d['id'],
               'batch':lambda b:b['batch']==d['batch'],'project':lambda b:True,
               'day':lambda b:b['date'][:10]==dt[:10],'month':lambda b:b['date'][:7]==dt[:7]}
        for scope,limit in config.get('limits',{}).items():
            if limit is None:
                continue
            costs=[b['cost'] for b in ledger if b['project']==p and match[scope](b)]
            if upper is None or None in costs:
                raise ValueError('费用无法核算，请补价或先核对历史账目')
            if sum(costs)+upper>limit:
                raise ValueError('预算不足，未发送 · '+scope)
        b=dict(id=uid(),article=d['id'],batch=d['batch'],project=p,model=model,host=run['host'],
               step=step,date=dt,price=price,reserved=upper,cost=upper,status='pending',
               sources=[r['id'] for r in run['refs']],version=d.get('version'))
        self.bill(b)
        return b

    def call_model(self,d,g,step,body,*,page=False):
        run=d['run']
        primary=run['steps'][step]['model']
        for model in dict.fromkeys([primary,run['backup']]):
            if not model:
                continue
            with self.transaction():
                if step!='test' and not page:
                    self.get(d)
                b=self.reserve(d,model,step,body)
            g.local.usage=None
            g.local.probe=step=='test'
            g.local.diagnostic={}
            invalid=None
            g.local.limit=run['output']
            # A rate-limit fallback must use its own setting, never the primary's.
            g.local.thinking=(run['steps'][step].get('thinking',selection(run,model,g.provider))
                              if model==primary else run.get('backupThinking',selection(run,model,g.provider)))
            try:
                obj=g.generate(model,body)
            except InvalidReply as exc:
                # A malformed answer can still carry billable usage.
                invalid=exc
            except Rejected as exc:
                with self.transaction():
                    b.update(status='rejected',cost=0,reason=str(exc))
                    self.bill(b)
                if model==primary and run['backup'] and run['backup']!=primary and exc.code==429:
                    if any(r.get('permission')=='每次确认' for r in run['refs']):
                        raise ValueError('主模型限流，资料要求每次确认，请单独授权备用模型') from None
                    continue
                raise
            except Exception:
                with self.transaction():
                    b.update(status='unknown')
                    self.bill(b)
                raise
            with self.transaction():
                b['diagnostic']=g.local.diagnostic
                usage=g.local.usage or {}
                b.update(status='unknown')
                try:
                    inp=usage['prompt_tokens']
                    out=usage['completion_tokens']
                    cache=(usage.get('prompt_tokens_details') or {}).get('cached_tokens',0)
                    if all(type(v)==int and v>=0 for v in [inp,out,cache]) and cache<=inp:
                        b.update(input=inp,output=out,cache=cache)
                        details=usage.get('completion_tokens_details')
                        reasoning=details.get('reasoning_tokens') if isinstance(details,dict) else None
                        if type(reasoning)==int and 0<=reasoning<=out:
                            b['reasoningTokens']=reasoning
                        if b['price']:
                            b.update(status='estimated',cost=charge(b['price'],inp,out,cache))
                except (TypeError,AttributeError,KeyError):
                    pass
                self.bill(b)
            if invalid:
                raise invalid
            return obj
        raise ValueError('当前阶段缺少已验证模型')

