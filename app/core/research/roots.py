"""Compact product seeds, grouped by concept rather than keyword variations."""
import re
import unicodedata

# Offline equivalents. The model and user can supply additional groups in any language.
FAMILIES = {
    '英语':['oil sprayer|oil mister|oil spray bottle','coffee grinder|coffee mill',
          'bread box|bread bin','espresso cup|demitasse','spray bottle|atomizer bottle'],
    '法语':['pulvérisateur d’huile|vaporisateur d’huile','moulin à café|broyeur à café'],
    '德语':['ölsprüher|ölsprühflasche','kaffeemühle|kaffeebohnenmühle'],
    '西班牙语':['pulverizador de aceite|rociador de aceite','molinillo de café|molino de café'],
    '简体中文':['喷油瓶|喷油壶|喷雾油壶','咖啡磨豆机|咖啡研磨机'],
    '繁體中文':['噴油瓶|噴油壺','咖啡磨豆機|咖啡研磨機'],
    '日语':['オイルスプレー|オイルミスト','コーヒーミル|コーヒーグラインダー'],
    '葡萄牙语':['borrifador de óleo|pulverizador de óleo'],
    '意大利语':['spruzzatore per olio|nebulizzatore per olio'],
    '韩语':['오일 스프레이|오일 분무기']
}
GENERIC=re.compile(r'^(?:best[\s-]*sellers?|top sellers?|all(?: products)?|sale|shop(?: all)?|new(?: arrivals)?|featured(?: products)?|catalog|products?|collections?|home|blogs?|accessories|gifts?|deals?|about us|contact us|faq|reviews?|news|pages?|meilleures ventes|bestseller|más vendidos|热卖|热销|畅销(?:品|产品)?|新品|全部商品|ベストセラー)$',re.I)
QUESTION=re.compile(r'[?？]|^(?:how|what|when|where|why|which|can|does|do|is|are|should|comment|pourquoi|quel|quelle|cómo|qué|wie|warum|was|come|como|quale)\b|如何|怎么|什么|なぜ|使い方|방법',re.I)


def clean(value):
    s=' '.join(unicodedata.normalize('NFKC',str(value)).replace("'",'’').split()).strip(' ·,:;-')
    if not s or QUESTION.search(s) or GENERIC.fullmatch(s) or '://' in s:
        return ''
    s=re.sub(r'^(?:best[\s-]*sellers?|best|new arrivals|shop all|top \d+)\s*[:|–-]?\s+','',s,flags=re.I)
    return s if s and not GENERIC.fullmatch(s) and len(s)<=48 and len(s.split())<=5 and any(c.isalpha() for c in s) else ''


def organize(t,groups,expand=True):
    families=[f.split('|') for f in FAMILIES.get(t.get('language') or '英语',[])]
    seen=set()
    pool={}
    raw=0
    for group in groups:
        if not isinstance(group,dict) or not isinstance(group.get('terms'),list):
            continue
        topic=clean(group.get('topic',''))
        for term in group['terms']:
            raw+=1
            if not isinstance(term,str) or QUESTION.search(term):
                continue
            folded=term.casefold().replace("'",'’')
            family=next((f for f in families if any(k in folded for k in f)),None) if expand else None
            for value in family or [term]:
                word=clean(value)
                if not word or word.casefold() in seen:
                    continue
                label=family[0] if family else topic or word
                pool.setdefault(label.casefold(),dict(topic=label,terms=[]))['terms'].append(word)
                seen.add(word.casefold())
    if not seen:
        raise ValueError('没有可用的产品或品牌词根，请补充品类名称')
    t.update(rootGroups=list(pool.values()),rawRoots=raw,roots='\n'.join(w for g in pool.values() for w in g['terms']),batch=0)


def local(pages,brand):
    for p in pages:
        if p.get('type') in ('Blog','内容页'):
            continue
        term=p.get('h1') or p.get('title') or p['label'].replace('-',' ')
        term=re.split(r'\s[|–—-]\s',term)[0]
        if QUESTION.search(term):
            continue
        term=re.sub(r'\b'+re.escape(brand)+r'\b','',term,flags=re.I).strip() if brand else term
        term=re.split(r'\s+(?:for|with|in|by)\s+',term,flags=re.I)[0]
        yield dict(topic=term,terms=[term])
    if brand:
        yield dict(topic=brand,terms=[brand])
