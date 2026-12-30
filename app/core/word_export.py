"""Export the local, escaped page fragment as a macro-free Word document."""
from io import BytesIO
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED
import re

W='http://schemas.openxmlformats.org/wordprocessingml/2006/main'
R='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
REL='http://schemas.openxmlformats.org/package/2006/relationships'
ET.register_namespace('w',W)
ET.register_namespace('r',R)


def child(parent,tag,**attrs):
    return ET.SubElement(parent,'{'+W+'}'+tag,{'{'+W+'}'+k:str(v) for k,v in attrs.items()})


def word_document(html):
    if not isinstance(html,str) or '<!' in html or '<?' in html:
        raise ValueError('无效的页面内容')
    try:
        root=ET.fromstring('<main>'+re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]','',html).replace('<br>','<br/>')+'</main>')
    except ET.ParseError:
        raise ValueError('页面格式错误，无法导出 Word') from None
    document=ET.Element('{'+W+'}document')
    body=child(document,'body')
    rels=ET.Element('Relationships',xmlns=REL)

    def inline(parent,node,size,styles=frozenset()):
        def run(text):
            if not text:
                return
            r=child(parent,'r')
            fmt=child(r,'rPr')
            child(fmt,'rFonts',ascii='Calibri',eastAsia='Microsoft YaHei')
            if styles.intersection(('b','strong')):
                child(fmt,'b')
            if styles.intersection(('i','em')):
                child(fmt,'i')
            if 's' in styles:
                child(fmt,'strike')
            child(fmt,'color',val='B83209' if 'a' in styles else '28231E')
            child(fmt,'sz',val=size)
            if styles.intersection(('u','a')):
                child(fmt,'u',val='single')
            child(r,'t').set('{http://www.w3.org/XML/1998/namespace}space','preserve')
            r[-1].text=text
        run(node.text)
        for el in node:
            if el.tag=='br':
                child(child(parent,'r'),'br')
            else:
                target=parent
                href=el.get('href','')
                if el.tag=='a' and urlsplit(href).scheme=='https' and urlsplit(href).hostname:
                    rid='rId'+str(len(rels)+1)
                    ET.SubElement(rels,'Relationship',Id=rid,Type=R+'/hyperlink',Target=href,TargetMode='External')
                    target=child(parent,'hyperlink')
                    target.set('{'+R+'}id',rid)
                inline(target,el,size,styles|{el.tag})
            run(el.tail)

    for el in root:
        if el.tag=='table':
            table=child(body,'tbl')
            props=child(table,'tblPr')
            child(props,'tblW',w=5000,type='pct')
            borders=child(props,'tblBorders')
            for edge in ('top','left','bottom','right','insideH','insideV'):
                child(borders,edge,val='single',sz=5,color='DAD4CD')
            grid=child(table,'tblGrid')
            rows=el.findall('.//tr')
            width=9000//max([len(row) for row in rows]+[1])
            for _ in range(len(rows[0]) if rows else 0):
                child(grid,'gridCol',w=width)
            for row in rows:
                tr=child(table,'tr')
                for col in row:
                    cell=child(tr,'tc')
                    cp=child(cell,'tcPr')
                    child(cp,'tcW',w=width,type='dxa')
                    if col.tag=='th':
                        child(cp,'shd',fill='F5F1EB')
                    inline(child(cell,'p'),col,19,{'b'} if col.tag=='th' else set())
        elif el.tag=='ul':
            for item in el.findall('li'):
                item.text='•  '+(item.text or '')
                inline(child(body,'p'),item,22)
        else:
            p=child(body,'p')
            size={'h1':40,'h2':30,'h3':25}.get(el.tag,22)
            props=child(p,'pPr')
            if size>22:
                child(props,'keepNext')
            child(props,'spacing',before=180 if size>22 else 0,after=120)
            inline(p,el,size,{'b'} if size>22 else set())
    child(child(body,'sectPr'),'pgMar',top=1100,bottom=1100,left=1100,right=1100,header=600,footer=600,gutter=0)
    result=BytesIO()
    with ZipFile(result,'w',ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr('_rels/.rels',f'<Relationships xmlns="{REL}"><Relationship Id="rId1" Type="{R}/officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr('word/document.xml',ET.tostring(document,encoding='utf-8',xml_declaration=True))
        z.writestr('word/_rels/document.xml.rels',ET.tostring(rels,encoding='utf-8',xml_declaration=True))
    return result.getvalue()
