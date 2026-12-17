// Builds the pages of the site that are written as content (site/content/): the home page, Technology (one page an
// article, each in English and Chinese) and the Documentation hub. Every page gets the same shell (navigation, foot,
// language switch). Both languages of a long-form page are in the page; the shell shows one. Run by build-site.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const C = 'site/content';
const REPO = 'https://github.com/TaihouKai/CanonEngine';
const SITE = 'https://taihoukai.github.io/CanonEngine/';
const read = (p) => readFileSync(p, 'utf8');
const both = (en, zh) => `<span data-l="en">${en}</span><span data-l="zh">${zh}</span>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const GH = '<svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>';
const ARROW = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 10h11M10.5 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** One page in the shell. `root`: the way from the page to the site's root ('' or '../' …). `here`: which menu entry is current. */
export function page({ root = '', here = '', path = '', title, description, head = '', body, script = '' }) {
  const nav = [['product', root || './', 'Product', '产品'], ['tech', `${root}technology/`, 'Technology', '技术'], ['docs', `${root}docs/`, 'Documentation', '文档'], ['api', `${root}api/`, 'Kernel API', '内核 API'], ['play', `${root}play/`, 'Play', '试玩']];
  return `<!doctype html>
<html lang="en" data-lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="CanonEngine">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${SITE}${path}">
  <meta property="og:image" content="${SITE}assets/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0a0f1e">
  <link rel="canonical" href="${SITE}${path}">
  <link rel="icon" href="${root}assets/mark.svg" type="image/svg+xml">
  <link rel="preload" href="${root}assets/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
  <script>try{var l=localStorage.getItem('canon-site-lang')||((navigator.language||'').toLowerCase().indexOf('zh')===0?'zh':'en');document.documentElement.dataset.lang=l;document.documentElement.lang=l==='zh'?'zh-CN':'en'}catch(e){}</script>
  <link rel="stylesheet" href="${root}css/site.css">
${head}</head>
<body>
  <a class="sr" href="#main">${both('Skip to the content', '跳到正文')}</a>
  <header class="top"><div class="top-in">
    <a class="brand" href="${root || './'}" aria-label="CanonEngine"><img src="${root}assets/mark.svg" alt="" width="26" height="26"><span class="wordmark"><i>Canon</i><b>Engine</b></span></a>
    <nav aria-label="Site">
      ${nav.map(([k, href, en, zh]) => `<a href="${href}"${k === here ? ' aria-current="page"' : ''}>${both(en, zh)}</a>`).join('\n      ')}
    </nav>
    <div class="top-right">
      <button class="lang" id="lang" type="button" aria-label="Language / 语言"><span data-k="en">EN</span><span data-k="zh">中文</span></button>
      <a class="icon-link" href="${REPO}" target="_blank" rel="noopener" aria-label="GitHub">${GH}</a>
      <button class="menu-btn" type="button" aria-expanded="false">${both('Menu', '菜单')}</button>
    </div>
  </div></header>
  <main id="main">
${body}
  </main>
  <footer class="foot">
    <div class="foot-in">
      <div><a class="brand" href="${root || './'}"><img src="${root}assets/mark.svg" alt="" width="26" height="26"><span class="wordmark"><i>Canon</i><b>Engine</b></span></a>
        <p>${both('A narrative world engine. AI writes the story; CanonEngine keeps the world.', '叙事世界引擎。AI 负责讲故事，CanonEngine 负责记住世界。')}</p></div>
      <div><h4>${both('Use it', '使用')}</h4><ul>
        <li><a href="${root}play/">CanonEngine Play</a></li>
        <li><a href="${REPO}/blob/main/docs/SILLYTAVERN.md">${both('SillyTavern guide', 'SillyTavern 指南')}</a></li>
        <li><a href="${root}api/">${both('Kernel API', '内核 API')}</a></li>
        <li><a href="${root}docs/">${both('Documentation', '文档')}</a></li></ul></div>
      <div><h4>${both('Understand it', '了解')}</h4><ul>
        <li><a href="${root}technology/">${both('Technology', '技术')}</a></li>
        <li><a href="${root}technology/program-and-model/">${both('Program and model', '程序与模型的分工')}</a></li>
        <li><a href="${root}technology/hosts-and-integration/">${both('Which layer to integrate', '该接入哪一层')}</a></li>
        <li><a href="${root}technology/cost-and-reliability/">${both('Cost and limits', '成本与局限')}</a></li></ul></div>
      <div><h4>${both('Project', '项目')}</h4><ul>
        <li><a href="${REPO}">${both('Source on GitHub', 'GitHub 上的源码')}</a></li>
        <li><a href="${REPO}/blob/main/CHANGELOG.md">${both('Changelog', '更新记录')}</a></li>
        <li><a href="${REPO}/tree/main/examples">${both('Example packs', '示例历史包')}</a></li></ul></div>
    </div>
    <div class="foot-legal">${both(`CanonEngine is open source under the <a href="${REPO}/blob/main/LICENSE">MIT License</a>. `, `CanonEngine 以 <a href="${REPO}/blob/main/LICENSE">MIT 许可证</a>开源。`)}${both('The example chronicles are fan-made data built from community wikis and game data under their own terms (CC BY-NC-SA 3.0 where stated); see examples/LICENSE.md. CanonEngine is not affiliated with the works they describe.', '示例编年史是爱好者制作的数据，取自社区维基和游戏数据，各自遵循原有条款（注明处为 CC BY-NC-SA 3.0），见 examples/LICENSE.md。CanonEngine 与它们描述的作品没有关联。')}</div>
  </footer>
  ${script || `<script type="module">import { startShell } from '${root}js/shell.js'; startShell();</script>`}
</body>
</html>
`;
}
const out = (p, html) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, html); };
const lang2 = (base) => `<div data-l="en" lang="en">${read(`${base}.en.html`)}</div><div data-l="zh" lang="zh-CN">${read(`${base}.zh.html`)}</div>`;

// ---- home ----
out('site/index.html', page({
  here: 'product', path: '',
  title: 'CanonEngine — a narrative world engine',
  description: 'AI writes the story. CanonEngine keeps the world: what happened, what is true, who knows what and what is still to come, kept by a program and checked on every turn.',
  head: '  <link rel="stylesheet" href="css/engine.css">\n  <link rel="stylesheet" href="css/world.css">\n  <link rel="modulepreload" href="js/kernel.js">\n',
  body: read(`${C}/home.html`).replaceAll('{{ARROW}}', ARROW).replaceAll('{{REPO}}', REPO),
  script: '<script type="module" src="js/home.js"></script>',
}));

// ---- Technology ----
const T = JSON.parse(read(`${C}/technology/index.json`));
const arts = T.groups.flatMap((g) => g.articles.map((a) => ({ ...a, group: g })));
const side = (root, cur) => `<aside class="side" aria-label="Technology"><details class="toc" open><summary>${both('All topics', '全部专题')}</summary>
  <ul><li><a href="${root}technology/"${cur ? '' : ' aria-current="page"'}>${both('Overview', '总览')}</a></li></ul>
  ${T.groups.map((g) => `<h4>${both(g.en, g.zh)}</h4><ul>${g.articles.map((a) => `<li><a href="${root}technology/${a.slug}/"${a.slug === cur ? ' aria-current="page"' : ''}>${both(a.en.title, a.zh.title)}</a></li>`).join('')}</ul>`).join('\n  ')}
</details></aside>`;
let missing = 0;
arts.forEach((a, i) => {
  const base = `${C}/technology/${a.slug}`;
  if (!existsSync(`${base}.en.html`) || !existsSync(`${base}.zh.html`)) { console.warn('build-pages: no text for technology/' + a.slug); missing++; return; }
  const prev = arts[i - 1], next = arts[i + 1], root = '../../';
  const src = (a.sources || []).map((s) => `<a href="${REPO}/blob/main/${s}"><code>${s}</code></a>`).join(', ');
  out(`site/technology/${a.slug}/index.html`, page({
    root, here: 'tech', path: `technology/${a.slug}/`,
    title: `${a.en.title} — CanonEngine Technology`, description: a.en.summary,
    body: `<div class="doc">${side(root, a.slug)}
<article class="article">
  <header><div class="crumb"><a href="${root}technology/">${both('Technology', '技术')}</a> / ${both(a.group.en, a.group.zh)}</div>
    <h1>${both(a.en.title, a.zh.title)}</h1><p class="lede">${both(a.en.summary, a.zh.summary)}</p></header>
  <div class="prose">${lang2(base)}</div>
  ${src ? `<p class="sources">${both('In the repository: ', '仓库中的对应内容：')}${src}</p>` : ''}
  <nav class="next" aria-label="More">${prev ? `<a href="${root}technology/${prev.slug}/"><small>${both('Previous', '上一篇')}</small><b>${both(prev.en.title, prev.zh.title)}</b></a>` : ''}${next ? `<a class="fwd" href="${root}technology/${next.slug}/"><small>${both('Next', '下一篇')}</small><b>${both(next.en.title, next.zh.title)}</b></a>` : ''}</nav>
</article></div>`,
  }));
});
out('site/technology/index.html', page({
  root: '../', here: 'tech', path: 'technology/',
  title: 'Technology — CanonEngine', description: T.en.summary,
  body: `<div class="hub"><header><h1>${both(T.en.title, T.zh.title)}</h1><p class="lede">${both(T.en.summary, T.zh.summary)}</p></header>
<div class="prose">${lang2(`${C}/technology/_overview`)}</div>
${T.groups.map((g) => `<h2>${both(g.en, g.zh)}</h2><p>${both(g.en_note, g.zh_note)}</p><ol class="reading">${g.articles.map((a) => `<li><a href="${a.slug}/">${both(a.en.title, a.zh.title)}</a><p>${both(a.en.summary, a.zh.summary)}</p></li>`).join('')}</ol>`).join('\n')}
</div>`,
}));

// ---- Documentation ----
out('site/docs/index.html', page({
  root: '../', here: 'docs', path: 'docs/',
  title: 'Documentation — CanonEngine', description: 'How to play, install, integrate and build with CanonEngine: guides, references and the engineering records.',
  body: `<div class="hub">${lang2(`${C}/docs/index`).replaceAll('{{REPO}}', REPO)}</div>`,
}));
if (missing) console.warn(`build-pages: ${missing} article(s) without text`);
