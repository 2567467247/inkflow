"""Publication URL reservations and opt-in image generation for local articles."""
import base64
import hashlib
import re
import unicodedata
from urllib.parse import urlsplit,unquote
from ..base import uid,now
from ..research.web import public_get

def normalized(address):
    u=urlsplit(address)
    return ((u.hostname or '').lower().removeprefix('www.'),unquote(u.path).casefold().rstrip('/'))

def occupied(w,doc):
    links=[r.get('url','') for kind in ['assets','sitePages'] for r in w.records(kind)]
    links.extend(r.get('url','') for r in w.all() if r['id']!=doc['id'])
    return {normalized(s) for s in links if s}

def propose(d,site=''):
    topic=d['keyword']+' '+d.get('title','')
    handle='rc-airplanes' if re.search(r'plane|aircraft|jet|warbird|飞机',topic,re.I) else 'rc-cars' if re.search(r'crawler|truck|rc car|攀爬',topic,re.I) else 'news'
    slug=unicodedata.normalize('NFKD',d['title'] or d['keyword']).encode('ascii','ignore').decode().lower()
    slug=re.sub('[^a-z0-9]+','-',slug)[:80].strip('-') or 'article-'+d['id'][:10]
    return site.rstrip('/')+'/blogs/'+handle+'/'+slug

def available(candidate,used):
    value=candidate.rstrip('/')
    n=2
    while normalized(value) in used:
        value=candidate.rstrip('/')+'-'+str(n)
        n+=1
    return value

def address(w,x,probe=None):
    with w.lock:
        d=w.get(x)
        if d['job'] in ('queued','running','unknown'):
            raise ValueError('请先核对任务状态')
        site=next((r['website'] for k in d['sources'] if (r:=w.source(k,d['project'])).get('brandProfile') and r.get('website')),'')
        original=x.get('url') or d.get('url') or propose(d,site)
        u=urlsplit(original)
        if not u.path.strip('/') or u.query or u.fragment or re.search(r'[\s<>"\\]',original):
            raise ValueError('请填写不含查询参数和空格的文章路径')
        used=occupied(w,d)
        candidate=available(original,used)
        if not x.get('check'):
            return dict(url=candidate,conflict=original!=candidate,verified=d.get('url')==candidate and original==candidate)
        if not u.hostname or u.scheme!='https' or u.username is not None or u.port not in (443,None) or (site and normalized(site)[0]!=normalized(original)[0]):
            raise ValueError('请指定本站的完整 HTTPS 文章网址')
    for _ in range(6):
        try:
            status=probe(candidate) if probe else public_get(candidate,status_only='code')
        except Exception:
            raise ValueError('未能核对原站，网址仍为候选，不会写入 canonical') from None
        if status in (404,410):
            break
        if status==200 or 300<=status<400:
            used.add(normalized(candidate))
            candidate=available(original,used)
        else:
            raise ValueError('原站返回 HTTP '+str(status)+'，暂时无法确认网址可用')
    else:
        raise ValueError('多个候选已占用，请修改路径后重试')
    with w.transaction():
        d=w.get(x)
        if normalized(candidate) in occupied(w,d):
            raise ValueError('其他稿件刚占用了该网址，请重新检查')
        d.update(url=candidate,urlChecked=now())
        w.save(d,'url')
    return dict(url=candidate,conflict=original!=candidate,verified=True)

def image_models(g):
    return [m for m in g.models if re.search(r'^(?:.*/)?(?:gpt-image[\w.-]*|chatgpt-image[\w.-]*|dall-e-[23])$',m,re.I)]

def illustrate(w,x):
    with w.transaction():
        d=w.get(x)
        if d['stage'] not in ('writing','review','accepted') or d['job'] in ('queued','running','unknown'):
            raise ValueError('请在正文或核验阶段添加配图')
        if 'editAlt' in x:
            alt=x['editAlt'].strip()
            if not d.get('picture') or not 0<len(alt)<=300:
                raise ValueError('请核对当前封面与替代文字')
            d['picture']['alt']=alt
            d.update(checks={},stage='review' if d['stage']=='accepted' else d['stage'])
            w.save(d,'picture-alt')
            return d['picture']
        if x.get('remove') is True:
            d.pop('picture',None)
            d.update(checks={},stage='review' if d['stage']=='accepted' else d['stage'])
            w.save(d,'remove-picture')
            return {}
        g=w.gateway
        name=x['model']
        alt=x['alt'].strip()
        prompt=x['prompt'].strip()
        if not alt or not prompt or len(alt)>300 or len(prompt)>3000:
            raise ValueError('请填写配图说明和不超过 300 字符的替代文字')
        if not g.key or x.get('consent') is not True or x.get('epoch')!=w.epoch or name not in image_models(g):
            raise ValueError('请检查可用图片模型与授权')
        if any(v is not None for v in w.record('settings',d['project']).get('limits',{}).values()):
            raise ValueError('图片费用不能按文字价表核算，已启用预算保护，未外发')
        bill=dict(id=uid(),article=d['id'],batch=d['batch'],project=d['project'],model=name,host=g.host,
                  step='image',date=now(),price=None,reserved=None,cost=None,status='pending',sources=[],version=d['version'])
        w.bill(bill)
    try:
        body=dict(model=name,prompt=prompt,n=1,size='1024x1024')
        if name.startswith('dall-e-'):
            body['response_format']='b64_json'
        response=g.request('/images/generations',body)
        raw=base64.b64decode(response['data'][0]['b64_json'],validate=True)
        mime='image/png' if raw.startswith(b'\x89PNG\r\n\x1a\n') else 'image/jpeg' if raw.startswith(b'\xff\xd8\xff') else 'image/webp' if raw.startswith(b'RIFF') and raw[8:12]==b'WEBP' else ''
        if not mime or len(raw)>8_000_000:
            raise ValueError('未收到可用图片，请核对服务与账单')
    except (KeyError,IndexError,TypeError):
        raise ValueError('仅支持返回 base64 图片的生成模型，未自动重试，请核对费用') from None
    finally:
        with w.transaction():
            bill.update(status='unknown')
            w.bill(bill)
    with w.transaction():
        d=w.get(x)
        key=hashlib.sha256(raw).hexdigest()
        w.db.execute('insert or ignore into pictures values (?,?,?)',(key,mime,raw))
        d.update(picture={'key':key,'alt':alt},checks={},stage='review' if d['stage']=='accepted' else d['stage'])
        w.save(d,'picture')
        return d['picture']

def picture(w,doc):
    if not doc.get('picture'):
        return ''
    row=w.db.execute('select mime,bytes from pictures where id=?',(doc['picture']['key'],)).fetchone()
    if not row:
        raise ValueError('找不到图片，请重新生成或移除后再导出')
    return 'data:'+row[0]+';base64,'+base64.b64encode(row[1]).decode()
