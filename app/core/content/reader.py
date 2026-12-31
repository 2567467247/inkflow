"""Shared, escaped HTML renderer for the author preview and ZIP."""
from html import escape
import re
from ..schema import extras, string, validate_styles


def prose_html(text,runs,links,escape_text,positions=None):
    # Split at paragraph, formatting and anchor boundaries, retaining one link per phrase.
    spans=[]
    rest=list(links)
    for index,(label,url) in sorted(enumerate(links),key=lambda r:-len(r[1][0])):
        start=positions[index] if positions else -1
        if start<0 or not text.startswith(label,start):
            start=text.find(label)
        end=start+len(label)
        if start<0 or '\n' in label or any(a<end and b>start for a,b,_ in spans):
            continue
        spans.append((start,end,url))
        rest.remove([label,url])
    offsets={a:(b,url) for a,b,url in spans}
    stops={b for _,b,_ in spans}
    result=[]
    pos=0
    for chunk,mask in validate_styles(text,runs) or [[text,0]]:
        tags=[tag for bit,tag in [(1,'strong'),(2,'em'),(4,'u')] if mask&bit]
        for piece in re.split(r'(\n)',chunk):
            end=pos+len(piece)
            while pos<end:
                if pos in offsets:
                    result.append('<a href="'+escape(offsets[pos][1])+'">')
                nxt=min((v for v in (*offsets,*stops) if pos<v<end),default=end)
                content=escape_text(text[pos:nxt])
                if content!='\n':
                    for tag in tags:
                        content=f'<{tag}>{content}</{tag}>'
                result.append(content)
                pos=nxt
                if pos in stops:
                    result.append('</a>')
    html=''.join('<p>'+p.replace('\n','<br>')+'</p>' for p in ''.join(result).split('\n\n') if p.strip())
    return html,rest


def heading(d,i):
    return d.get('headings',{}).get(str(i)) or d['outline'][i]

READER_STYLE="""body{max-width:760px;margin:auto;padding:5%;font:17px/1.7 system-ui;color:#28231e;overflow-wrap:anywhere}
h1,h2,h3{line-height:1.3} h2{margin-top:2em;scroll-margin-top:1em}
img{max-width:100%;height:auto}a{color:#994120}nav,details{background:#f7f5f0;padding:1em;margin:1em 0}
nav a{display:block}summary{cursor:pointer;font-weight:600}div{overflow:auto}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #d4cfc8;padding:.6em;text-align:left}th{background:#f7f5f0}"""
def render(d,image=''):
    parts=d['parts']
    lang=d['language'].lower()
    cn='中' in lang or lang.startswith('zh')
    code='zh' if cn else {'英语':'en','英文':'en','日语':'ja','德语':'de','法语':'fr','西班牙语':'es','意大利语':'it','葡萄牙语':'pt','韩语':'ko','english':'en'}.get(lang,lang if re.fullmatch('[a-z]{2}',lang) else 'und')
    def h(s):
        return escape(re.sub(r'\[C\d+\]','',s))
    meta=d.get('meta',{})
    title=h(d['title'])
    out=['<!doctype html><html lang="'+code+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+h(meta.get('title') or d['title'])+'</title><meta name="description" content="'+h(meta.get('summary') or '')+'"><style>'+READER_STYLE+'</style></head><body><article id="article-start"><h1>'+title+'</h1>']
    if d.get('url'):
        out[0]=out[0].replace('</head>','<link rel="canonical" href="'+escape(d['url'])+'"></head>')
    if image:
        out.append('<figure><img src="'+image+'" alt="'+escape(d['picture']['alt'])+'"></figure>')
    if len(parts)>=3 or sum(len(x.split()) for x in parts)>=1000 or (cn and sum(map(len,parts))>=1000):
        out.append('<nav><strong>'+('目录' if cn else 'Contents' if code=='en' else '§')+'</strong>')
        for i in range(len(parts)):
            out.append(f'<a href="#section-{i+1}">{i+1}. {h(heading(d,i))}</a>')
        out.append('</nav>')
    for i,part in enumerate(parts):
        out.append(f'<section id="part-{i+1}"><h2 id="section-{i+1}">'+h(heading(d,i))+'</h2>')
        blocks=extras(d.get('blocks',{}).get(str(i),{}))
        prose,rest=prose_html(part,d.get('styles',{}).get(str(i),[]),blocks.get('links',[]),h,blocks.get('linkStarts'))
        out.append(prose)
        if blocks.get('bullets'):
            out.append('<ul>'+''.join('<li>'+h(item)+'</li>' for item in blocks['bullets'])+'</ul>')
        table=blocks.get('table')
        if table:
            out.append('<div><table><thead><tr>'+''.join('<th scope="col">'+h(x)+'</th>' for x in table[0])+'</tr></thead><tbody>')
            for row in table[1:]:
                out.append('<tr>'+''.join('<td>'+h(x)+'</td>' for x in row)+'</tr>')
            out.append('</tbody></table></div>')
        for label,url in rest:
            out.append('<p><a href="'+escape(url)+'">'+h(label)+'</a></p>')
        if blocks.get('faq') and 'faq' not in heading(d,i).lower():
            out.append('<h3>'+('常见问题' if cn else 'FAQs')+'</h3>')
        for q,a in blocks.get('faq',[]):
            out.append('<details><summary>'+h(q)+'</summary><p>'+h(a)+'</p></details>')
        out.append('</section>')
    import json
    schema={'@context':'https://schema.org','@type':'BlogPosting','headline':d['title'],'inLanguage':code}
    if d.get('url'):
        schema['url']=d['url']
    if meta.get('summary'):
        schema['description']=meta['summary']
    faq=[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}}
         for i in range(len(parts)) for q,a in d.get('blocks',{}).get(str(i),{}).get('faq',[])]
    if faq:
        schema['hasPart']={'@type':'FAQPage','mainEntity':faq}
    structured=json.dumps(schema,ensure_ascii=False).replace('<',r'\u003c')
    return ''.join(out)+'</article><script type="application/ld+json">'+structured+'</script></body></html>'
