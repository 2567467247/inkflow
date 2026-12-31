"""Single registry of static files served from app/web.

The order of SCRIPTS and STYLES mirrors app/web/index.html: classic scripts
share one global scope, so load order is part of the interface (for example
page-rules.js must execute before the modules that destructure pageRules at
load time). Tests in app/tests/test_web_assets.py keep this registry and
index.html in sync.
"""
from pathlib import Path

WEB = Path(__file__).resolve().parent / 'web'

MIME = {
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.png': 'image/png',
}

SCRIPTS = [
    # 启动画面（无 defer，最先执行）
    '/js/app/boot.js',
    # 品牌
    '/js/brand/brands.js',
    # 扩展工作区（原 features.js 拆分，保持原先的执行顺序）
    '/js/features/shell.js',
    '/js/features/routing.js',
    '/js/features/settings.js',
    '/js/features/home.js',
    '/js/features/projects.js',
    '/js/features/sources.js',
    '/js/features/reports.js',
    '/js/features/claims.js',
    '/js/features/billing.js',
    '/js/features/thinking.js',
    '/js/features/models.js',
    '/js/features/skills.js',
    '/js/features/creation.js',
    '/js/features/commands.js',
    '/js/features/article-fields.js',
    '/js/features/keyword-tags.js',
    # 文章与富文本
    '/js/writing/article-blocks.js',
    '/js/writing/article-ui.js',
    # 页面生产：page-rules 必须先于依赖其顶层解构的模块
    '/js/pages/page-rules.js',
    '/js/pages/weekly.js',
    '/js/writing/rich-copy.js',
    '/js/writing/rich-actions.js',
    '/js/pages/page-export.js',
    '/js/pages/page-workflow.js',
    '/js/pages/page-tags.js',
    '/js/pages/schedule.js',
    '/js/pages/page-desk.js',
    # 品牌定位报告
    '/js/brand/brand-report.js',
    # 其余外壳模块与本地存储
    '/js/app/navigation.js',
    '/js/features/storage.js',
    '/js/writing/publication.js',
    '/js/app/resume.js',
    # 关键词规划
    '/js/planning/views.js',
    '/js/planning/planning.js',
    # 应用外壳主体（原 app.js 拆分，保持在加载顺序末尾）
    '/js/app/ui-kit.js',
    '/js/app/state.js',
    '/js/app/shell.js',
    '/js/app/library.js',
    '/js/app/article.js',
    '/js/app/request.js',
    '/js/app/commands.js',
    '/js/app/start.js',
]

STYLES = [
    '/css/style.css',
    '/css/features.css',
    '/css/production.css',
    '/css/brand-report.css',
    '/css/planning.css',
]

IMAGES = [
    '/assets/street.png',
]


def _entry(url, file=None):
    relative = file or url.lstrip('/')
    return url, (relative, MIME[Path(relative).suffix])


STATIC = dict([
    _entry('/', 'index.html'),
    *(_entry(url) for url in SCRIPTS + STYLES + IMAGES),
])
