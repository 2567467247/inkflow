"""Section module schema shared by rendering, storage and model prompts."""
import re
from urllib.parse import urlsplit


def string(v):
    if not isinstance(v,str) or not v.strip():
        raise ValueError('请补全文章模块中的空项')
    return v.strip()

def extras(src):
    if not isinstance(src,dict):
        raise ValueError('文章模块格式无效')
    out={}
    bullets=src.get('bullets',[])
    if not isinstance(bullets,list) or len(bullets)>40:
        raise ValueError('无序列表最多 40 条')
    if bullets:
        out['bullets']=[string(item) for item in bullets]
    for k,limit in [('table',40),('faq',6),('links',12)]:
        rows=src.get(k) or []
        if not isinstance(rows,list) or len(rows)>limit:
            raise ValueError('表格、问答或链接格式不完整')
        if not rows:
            continue
        width=len(rows[0]) if isinstance(rows[0],list) else 0
        if (k=='table' and (not 2<=width<=10 or len(rows)<2)) or (k!='table' and width!=2):
            raise ValueError('请检查表头、问题或链接')
        if any(not isinstance(row,list) or len(row)!=width for row in rows):
            raise ValueError('表格列数或问答格式不一致')
        out[k]=[[string(x) for x in row] for row in rows]
    for _,url in out.get('links',[]):
        if re.fullmatch(r'#(?:article-start|part-[1-9]\d?)',url):
            continue
        parsed=urlsplit(url)
        if not url.lower().startswith(('http://','https://')) or parsed.scheme not in ('http','https') or not parsed.hostname or parsed.username or re.search(r'[\s\\<>"]',url):
            raise ValueError('请填写完整的网页链接')
    positions=src.get('linkStarts')
    if positions and len(positions)==len(out.get('links',[])) and all(type(p)==int and p>=-1 for p in positions):
        out['linkStarts']=positions
    return out

def validate_styles(text,runs):
    """Only accept text runs that reconstruct the saved prose. No HTML input."""
    if not isinstance(runs,list) or any(not isinstance(r,list) or len(r)!=2 or
            not isinstance(r[0],str) or type(r[1])!=int or not 0<=r[1]<=7 for r in runs):
        raise ValueError('正文格式无效，请刷新后再试')
    if runs and ''.join(r[0] for r in runs)!=text:
        raise ValueError('正文与格式不一致，请检查修改')
    return runs
