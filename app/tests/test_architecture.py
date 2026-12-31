"""Repository structure contracts: docs layout, core layering and browser modules.

These tests describe the target layout. They are written before the move so a
missing folder, a leaked dependency or a broken document link fails loudly.
"""
import ast
import re
import unittest
from pathlib import Path
from urllib.parse import unquote

APP = Path(__file__).resolve().parents[1]
ROOT = APP.parent
CORE = APP / 'core'
WEB = APP / 'web'
DOCS = ROOT / 'docs'

# ---------------------------------------------------------------------------
# core/ 分层契约
# ---------------------------------------------------------------------------

EXPECTED_CORE_MODULES = {
    'base', 'schema', 'sheets',
    'ai.models', 'ai.replies', 'ai.thinking',
    'content.reader', 'content.rewrite', 'content.word_export', 'content.page_copy', 'content.publication',
    'brand.brands', 'brand.brand_report',
    'research.web', 'research.planning', 'research.tasks', 'research.keyword_table', 'research.handoff', 'research.planner', 'research.roots', 'research.site_scope', 'research.plan_export',
    'storage.store', 'storage.catalog', 'storage.billing', 'storage.archive',
}

# 每个包（或顶层工具模块）只允许依赖这些包；同包内部依赖另由禁止边约束。
ALLOWED_PACKAGE_DEPS = {
    'base': set(),
    'schema': set(),
    'sheets': set(),
    'ai': {'ai', 'schema'},
    'research': {'research', 'sheets'},
    'brand': {'brand', 'base'},
    'content': {'ai', 'research', 'schema', 'base', 'sheets'},
    'storage': {'storage', 'content', 'ai', 'brand', 'research', 'base', 'schema', 'sheets'},
}

# 历史遗留的反向耦合：计费/品牌报告/配图/模型网关不得再依赖存储或内容渲染。
FORBIDDEN_MODULE_EDGES = {
    ('storage.billing', 'storage.catalog'),
    ('storage.billing', 'storage.store'),
    ('brand.brand_report', 'storage.catalog'),
    ('content.publication', 'storage.catalog'),
    ('ai.models', 'content.reader'),
}


def core_modules():
    found = set()
    for path in sorted(CORE.rglob('*.py')):
        if path.name == '__init__.py' or '__pycache__' in path.parts:
            continue
        found.add(path.relative_to(CORE).with_suffix('').as_posix().replace('/', '.'))
    return found


def imports_of(module):
    path = CORE / (module.replace('.', '/') + '.py')
    tree = ast.parse(path.read_text(encoding='utf-8'))
    package = module.split('.')[:-1]
    targets = set()
    for node in ast.walk(tree):
        if not isinstance(node, ast.ImportFrom) or not node.level:
            continue
        keep = len(package) - (node.level - 1)
        if keep < 0:
            continue
        base = package[:keep]
        parts = [*base, *([node.module] if node.module else [])]
        if parts:
            targets.add('.'.join(parts))
    return targets


class CoreLayering(unittest.TestCase):
    def test_core_package_layout(self):
        self.assertEqual(core_modules(), EXPECTED_CORE_MODULES)

    def test_core_dependencies_follow_layers(self):
        violations = []
        for module in sorted(core_modules()):
            package = module.split('.')[0]
            allowed = ALLOWED_PACKAGE_DEPS.get(package)
            for target in sorted(imports_of(module)):
                target_package = target.split('.')[0]
                if allowed is None or target_package not in allowed or (module, target) in FORBIDDEN_MODULE_EDGES:
                    violations.append(f'{module} -> {target}')
        self.assertEqual(violations, [])

    def test_core_dependency_graph_is_acyclic(self):
        graph = {module: {t for t in imports_of(module) if t != module} for module in core_modules()}
        visiting, done, cycles = set(), set(), []

        def walk(node, trail):
            if node in done:
                return
            if node in visiting:
                cycles.append(' -> '.join([*trail, node]))
                return
            visiting.add(node)
            for nxt in sorted(graph.get(node, ())):
                walk(nxt, [*trail, node])
            visiting.remove(node)
            done.add(node)

        for module in sorted(graph):
            walk(module, [])
        self.assertEqual(cycles, [])


# ---------------------------------------------------------------------------
# app/web/ 目录与模块清单
# ---------------------------------------------------------------------------

WEB_MODULE_SYMBOLS = {
    'js/app/boot.js': 'inkBoot',
    'js/app/ui-kit.js': 'validate',
    'js/app/state.js': 'refresh',
    'js/app/navigation.js': 'askAction',
    'js/app/shell.js': 'navigate',
    'js/app/library.js': 'library',
    'js/app/article.js': 'openDoc',
    'js/app/request.js': 'request',
    'js/app/commands.js': 'command',
    'js/app/start.js': 'startWorkbench',
    'js/app/resume.js': 'resume',
    'js/features/shell.js': 'featureView',
    'js/features/settings.js': 'settingsDialog',
    'js/features/home.js': 'homeTools',
    'js/features/projects.js': 'projectsView',
    'js/features/sources.js': 'sourcesView',
    'js/features/reports.js': 'reportsView',
    'js/features/claims.js': 'claimsView',
    'js/features/billing.js': 'billingView',
    'js/features/thinking.js': 'thinkingDialog',
    'js/features/models.js': 'changeConnection',
    'js/features/routing.js': 'routingView',
    'js/features/skills.js': 'skillsView',
    'js/features/creation.js': 'moreCreation',
    'js/features/commands.js': 'featureCommand',
    'js/features/article-fields.js': 'articleChecks',
    'js/features/keyword-tags.js': 'updateTags',
    'js/features/storage.js': 'localArchive',
    'js/writing/article-ui.js': 'blogDesk',
    'js/writing/article-blocks.js': 'moduleEditor',
    'js/writing/rich-copy.js': 'richCopy',
    'js/writing/rich-actions.js': 'richActions',
    'js/writing/publication.js': 'publication',
    'js/pages/page-rules.js': 'pageRules',
    'js/pages/page-desk.js': 'collectionDesk',
    'js/pages/page-workflow.js': 'pageWorkflow',
    'js/pages/page-tags.js': 'pageTags',
    'js/pages/page-export.js': 'pageExport',
    'js/pages/weekly.js': 'weeklyGuide',
    'js/pages/schedule.js': 'schedule',
    'js/brand/brands.js': 'brandsView',
    'js/brand/brand-report.js': 'brandReport',
    'js/planning/views.js': 'planningView',
    'js/planning/planning.js': 'planning',
}

WEB_STYLESHEETS = {'style.css', 'features.css', 'production.css', 'brand-report.css', 'planning.css'}


class WebLayout(unittest.TestCase):
    def test_web_files_live_in_role_folders(self):
        self.assertTrue((WEB / 'index.html').is_file())
        self.assertTrue((WEB / 'assets' / 'street.png').is_file())
        self.assertEqual({p.name for p in (WEB / 'css').glob('*.css')}, WEB_STYLESHEETS)
        self.assertEqual([p.name for p in (WEB / 'css').glob('*.js')] + [p.name for p in (WEB / 'js').glob('*.*')], [])
        self.assertFalse(any(WEB.glob('*.js')) or any(WEB.glob('*.css')), 'front-end assets must not stay in web root')

    def test_web_modules_match_expected_inventory(self):
        discovered = {
            p.relative_to(WEB).as_posix()
            for p in (WEB / 'js').rglob('*.js')
            if '__pycache__' not in p.parts
        }
        self.assertEqual(discovered, set(WEB_MODULE_SYMBOLS))

    def test_each_module_declares_its_public_symbol(self):
        missing = []
        for rel, symbol in WEB_MODULE_SYMBOLS.items():
            source = (WEB / rel).read_text(encoding='utf-8')
            pattern = r'^(?:async\s+)?(?:function|const|let|var|class)\s+' + re.escape(symbol) + r'\b'
            if not re.search(pattern, source, re.M):
                missing.append(f'{rel}: {symbol}')
        self.assertEqual(missing, [])


# ---------------------------------------------------------------------------
# docs/ 分类与链接完整性
# ---------------------------------------------------------------------------

DOCS_FILES = {
    '先读我.md',
    'product/产品需求文档.md', 'product/产品需求文档.html',
    'product/美术与交互规范.md', 'product/美术与交互规范.html',
    'product/关键词规划产品需求文档.md', 'product/写作工作流.html', 'product/更改历史.md',
    'acceptance/1.10复盘与验收.md', 'acceptance/集合页验收.md',
    'acceptance/界面验收1.1/index.html', 'acceptance/界面验收1.2/index.html',
    'acceptance/英文Blog验收/逐项验收.html',
    'tasks/任务清单.md', 'tasks/任务清单.html',
    'prototype/index.html', 'prototype/SEO写作工作台_v0.6_完整评审包.zip',
    'assets/previews/01-工作台.png', 'assets/previews/1.11-planning.png',
    'assets/banners/collections.svg', 'assets/banners/writing.svg',
}
DOCS_ROOT_ENTRIES = {'先读我.md', 'product', 'acceptance', 'tasks', 'prototype', 'assets'}
ISSUE_FILES = (
    '01-local.md', '02-import.md', '03-key.md', '04-brief.md', '05-approval.md', '06-compose.md',
    '07-queue.md', '08-delivery.md', '09-assets.md', '10-sources.md', '11-research.md', '12-evidence.md',
    '13-budget.md', '14-routing.md', '15-skills.md', '16-modes.md',
)


def doc_files():
    found = [ROOT / 'README.md', ROOT / 'GLOSSARY.md']
    for path in sorted(DOCS.rglob('*')):
        if path.is_file() and path.suffix in ('.md', '.html'):
            found.append(path)
    return found


def links_in(path):
    text = path.read_text(encoding='utf-8')
    links = {m.group(1) for m in re.finditer(r'(?:href|src)=["\']([^"\']+)["\']', text)}
    if path.suffix == '.md':
        links |= {m.group(1) for m in re.finditer(r'\]\(([^)\s]+)\)', text)}
    return links


class DocsLayout(unittest.TestCase):
    def test_docs_are_split_into_categories(self):
        entries = {p.name for p in DOCS.iterdir()}
        self.assertEqual(entries, DOCS_ROOT_ENTRIES)
        missing = []
        for rel in sorted(DOCS_FILES):
            if not (DOCS / rel).is_file():
                missing.append(rel)
        self.assertEqual(missing, [])
        missing_issues = [name for name in ISSUE_FILES if not (DOCS / 'tasks' / 'issues' / name).is_file()]
        self.assertEqual(missing_issues, [])
        self.assertEqual(len(list((DOCS / 'tasks' / 'issues').glob('*.md'))), len(ISSUE_FILES))

    def test_docs_relative_links_and_anchors_resolve(self):
        broken = []
        for path in doc_files():
            for link in sorted(links_in(path)):
                if link.startswith(('http://', 'https://', 'mailto:', 'data:', 'javascript:', '#')):
                    continue
                target, _, fragment = link.partition('#')
                if '.scratch' in target:
                    broken.append(f'{path.relative_to(ROOT)} -> {link} (scratch)')
                    continue
                resolved = (path.parent / unquote(target)).resolve() if target else path.resolve()
                if target and not resolved.exists():
                    broken.append(f'{path.relative_to(ROOT)} -> {link}')
                    continue
                if fragment and resolved.suffix == '.html' and resolved.is_file():
                    html = resolved.read_text(encoding='utf-8')
                    name = re.escape(unquote(fragment))
                    if not re.search(r'(?:id|name)=["\']' + name + r'["\']', html):
                        broken.append(f'{path.relative_to(ROOT)} -> {link} (anchor)')
        self.assertEqual(broken, [])


if __name__ == '__main__':
    unittest.main()
