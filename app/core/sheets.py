"""Read the first worksheet or weekly production tabs as values only. No Excel automation or formulas."""
import io
import re
import zipfile
from xml.etree import ElementTree as ET


def parse_xlsx(data,weekly=False,planning=False, sheet=None, names_only=False):
    allow_cached = sheet is not None
    def xml(name):
        raw=z.read(name)
        if b'\0' in raw or b'<!DOCTYPE' in raw or b'<!ENTITY' in raw:
            raise ValueError('无法解析含文档类型声明的工作表')
        return ET.fromstring(raw)

    def content(node):
        return ''.join(n.text or '' for n in node.findall('.//{*}t'))

    with zipfile.ZipFile(io.BytesIO(data)) as z:
        if sum(x.file_size for x in z.infolist())>24_000_000:
            raise ValueError('工作簿过大，请拆分后导入')
        strings=[content(n) for n in xml('xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in z.namelist() else []
        sheets=xml('xl/workbook.xml').findall('.//{*}sheet')
        if not sheets:
            raise ValueError('工作簿没有工作表')
        if names_only:
            return [s.get('name','') for s in sheets]
        if sheet is not None:
            sheets = [s for s in sheets if s.get('name')==sheet]
            if not sheets:
                raise ValueError('工作表不存在')
        elif weekly or planning:
            named=[sh for sh in sheets if re.fullmatch(r'(?:week\s*\d+|第?\s*\d+\s*周)',sh.get('name','').strip(),re.I)]
            sheets=named or (sheets[:1] if planning else sheets)
            if len(sheets)>60:
                raise ValueError('请仅保留要导入的周表')
        else:
            sheets=sheets[:1]
        tabs=[]
        total=0
        for sheet in sheets:
            rel=next(v for k,v in sheet.attrib.items() if k.endswith('}id'))
            target=next(n.get('Target') for n in xml('xl/_rels/workbook.xml.rels') if n.get('Id')==rel)
            tree=xml(target[1:] if target.startswith('/') else 'xl/'+target)
            rows=[]
            for r in tree.findall('.//{*}sheetData/{*}row'):
                num=int(r.get('r',len(rows)+1))
                if planning and num>12000:
                    raise ValueError('单张规划表最多支持 12000 行')
                if (not planning and num>1001) or num<=len(rows):
                    raise ValueError('源行号异常或超过 1001 行')
                while len(rows)<num:
                    rows.append([])
                cells=rows[-1]
                for c in r.findall('{*}c'):
                    col=0
                    for letter in re.match('[A-Z]+',c.get('r')).group():
                        col=col*26+ord(letter)-64
                    if col>80:
                        raise ValueError('请仅保留所需列（最多 80 列）')
                    if c.find('{*}f') is not None and (not allow_cached or c.find('{*}v') is None):
                        raise ValueError(f'第 {num} 行含公式，请先粘贴为值')
                    v=c.findtext('{*}v','')
                    if c.get('t')=='s':
                        v=strings[int(v)]
                    if c.get('t')=='inlineStr':
                        v=content(c)
                    cells.extend(['']*(col-len(cells)))
                    cells[col-1]=v
            total+=len(rows)
            if total>12000:
                raise ValueError('请拆分周表后导入')
            tabs.append({'name':sheet.get('name',''),'rows':rows})
        return tabs if weekly or planning else tabs[0]['rows']
