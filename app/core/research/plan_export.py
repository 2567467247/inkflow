"""Portable XLSX writer for the offline desktop app. Text is never interpreted as a formula."""
import io
import re
import zipfile
from xml.sax.saxutils import escape
from .handoff import choices, links

NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PKG = 'http://schemas.openxmlformats.org/package/2006/relationships'
MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
META = dict(title='Title',description='Description',keywords='Keywords',url='建议 URL',h1='H1')


def sections(t):
    pages = {p['id']:p for p in t['pages']}
    seo = any(i['kind']=='seo' for i in t['items'])
    summary = [['页面','目标 URL','页面类型','优化优先级','理由','周一','指定日','状态','点击','曝光','CTR','平均排名','GSC 区间']+
               (list(META.values()) if seo else [])+['内链建议']]
    week = [['排期周','页面','目标 URL','指定日','状态']]
    for p in sorted(pages.values(),key=lambda p:(p.get('week') or '未排期',p.get('priority','P3'))):
        words, prompts = choices(t,p)
        url = p.get('url','')
        g = t.get('gsc',{}).get(url,{})
        status = '已排期' if p.get('scheduled') else '草案' if p.get('week') else '未排期'
        dates = [p.get('week',''),p.get('day',''),status]
        meta = [p.get('meta',{}).get(k,'') for k in META] if words else ['']*5
        anchors = '\n'.join(a+' → '+u for a,u in links(t,p))
        summary.append([p['label'],url,p['type'],p.get('priority',''),p.get('reason','')]+dates+
                       [g.get(k,'') for k in ('clicks','impressions','ctr','rank')]+[t.get('period','')]+(meta if seo else [])+[anchors])
        if not p.get('week'):
            continue
        week.append([dates[0],p['label'],url,*dates[1:]])
        if words:
            week.extend([list(META.values()),meta,['关键词','优先级','搜索量','KD','排名','搜索意图','现网 URL','用途']])
            week.extend([[i['text'],'P0' if i.get('main') else i.get('priority',''),
                         *[i.get(k,'') for k in ('volume','kd','rank','intent','current','placement')]] for i in words])
        if prompts:
            week.append(['提示词','优先级','主题','分层','主题量','可见度','品牌提及','竞对提及'])
            week.extend([[i.get(k,'') for k in ('text','priority','topic','tier','topicVolume','visibility','mention','rivals')] for i in prompts])
        if anchors:
            week.append(['内链建议',anchors])
        week.append([])
    yield '页面规划总览',summary
    for kind,title in [('seo','SEO Mapping'),('geo','GEO Mapping')]:
        if kind=='seo' and not seo:
            continue
        columns = dict(priority='优先级',intent='意图',topic='主题',cluster='分组',tier='分层',placement='用途')
        columns.update(dict(seeds='来源词根',volume='搜索量',kd='KD',rank='排名',current='现网 URL') if kind=='seo' else
                       dict(topicVolume='主题量',visibility='可见度',mention='品牌提及',rivals='竞对提及'))
        rows = [['关键词' if kind=='seo' else '提示词','目标页面','目标 URL','选用',*columns.values(),'原目标','来源','其他信息']]
        for i in t['items']:
            if i['kind']!=kind:
                continue
            p=pages.get(i.get('page'),{})
            rows.append([i['text'],p.get('label','待分配'),p.get('url',''),'主词' if i.get('main') else '是' if i.get('selected') else '否',
                        *[' / '.join(i.get('seeds',[])) if k=='seeds' else i.get(k,'') for k in columns],i.get('original',''),' / '.join(i.get('origins',[])) or i.get('origin',''),
                        '\n'.join(k+' = '+v for k,v in i.get('extra',{}).items())])
        yield title,rows
    yield '排期清单',week


def worksheet(rows):
    width = max(map(len,rows))
    cols = ''.join(f'<col min="{i}" max="{i}" width="{44 if i<=3 else 28}" customWidth="1"/>' for i in range(1,width+1))
    body = []
    for n,row in enumerate(rows,1):
        cells = []
        heading = n==1 or row and row[0] in ('Title','关键词','提示词') and len(row)>1 and row[1] in ('Description','优先级')
        for j,v in enumerate(row):
            text = escape(re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]','','' if v is None else str(v))[:32767])
            cells.append(f'<c r="{chr(65+j)}{n}" s="{int(bool(heading))}" t="inlineStr"><is><t xml:space="preserve">{text}</t></is></c>')
        height = min(240, 26+16*max((len(str(v))//30 for v in row),default=0))
        body.append(f'<row r="{n}" ht="{height}" customHeight="1">'+''.join(cells)+'</row>')
    return f'<worksheet xmlns="{NS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols>{cols}</cols><sheetData>'+''.join(body)+'</sheetData></worksheet>'


def workbook(t):
    out = io.BytesIO()
    sheets, rels, types = [], [], []
    def relation(i,kind,path):
        return f'<Relationship Id="rId{i}" Type="{REL}/{kind}" Target="{path}"/>'
    with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED) as z:
        for n,(name,rows) in enumerate(sections(t),1):
            path=f'worksheets/sheet{n}.xml'
            sheets.append(f'<sheet name="{name}" sheetId="{n}" r:id="rId{n}"/>')
            rels.append(relation(n,'worksheet',path))
            types.append(f'<Override PartName="/xl/{path}" ContentType="{MIME}worksheet+xml"/>')
            z.writestr('xl/'+path,worksheet(rows))
        rels.append(relation(n+1,'styles','styles.xml'))
        z.writestr('xl/styles.xml',f'<styleSheet xmlns="{NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF35302B"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>')
        z.writestr('xl/workbook.xml',f'<workbook xmlns="{NS}" xmlns:r="{REL}"><sheets>' + ''.join(sheets)+'</sheets></workbook>')
        z.writestr('_rels/.rels',f'<Relationships xmlns="{PKG}">'+relation(1,'officeDocument','xl/workbook.xml')+'</Relationships>')
        z.writestr('xl/_rels/workbook.xml.rels',f'<Relationships xmlns="{PKG}">'+''.join(rels)+'</Relationships>')
        z.writestr('[Content_Types].xml',f'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="{MIME}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="{MIME}styles+xml"/>'+''.join(types)+'</Types>')
    return out.getvalue()
