"""Shared identifiers, timestamps and workflow vocabulary (no domain imports)."""
import uuid
from datetime import datetime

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
