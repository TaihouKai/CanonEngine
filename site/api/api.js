// The kernel's reference page: draws site/api/ref (the content) and runs its examples on the kernel itself
// (site/api/kernel/canon-kernel.mjs, copied there by scripts/build-site.mjs).
import { detectLang, saveLang } from '../js/i18n.js';
import { GROUPS, ITEMS, SAMPLE } from './ref/index.js';

const UI = {
  en: { what: 'Kernel API', search: 'Search the reference', run: 'Run', again: 'Run again', sample: 'starts from the sample world', result: 'Result', example: 'Example',
    fields: ['Field', 'Type', 'Meaning'], files: ['File', 'Kind', 'What it is'], versions: ['Version', '', 'What it added'], none: 'Nothing matches.',
    failed: 'The kernel could not be loaded here; the examples cannot run.', download: 'Download', threw: 'threw', sampleTitle: 'The sample world' },
  zh: { what: '内核 API', search: '搜索参考文档', run: '运行', again: '再运行一次', sample: '从示例世界开始', result: '结果', example: '示例',
    fields: ['字段', '类型', '含义'], files: ['文件', '种类', '说明'], versions: ['版本', '', '新增内容'], none: '没有匹配的内容。',
    failed: '这里无法加载内核，示例不能运行。', download: '下载', threw: '抛出', sampleTitle: '示例世界' },
};
const FILES = { 'dist/canon-kernel.mjs': 'kernel/canon-kernel.mjs', 'dist/canon-kernel.js': 'kernel/canon-kernel.js', 'dist/canon-kernel.d.mts': 'kernel/canon-kernel.d.mts',
  'dist/canon-kernel-cli.mjs': 'kernel/canon-kernel-cli.mjs', 'schemas/kernel/world.schema.json': 'kernel/world.schema.json', 'schemas/kernel/entry.schema.json': 'kernel/entry.schema.json' };

let lang = detectLang();
let K = null;
const kernel = import('./kernel/canon-kernel.mjs').then((m) => { K = m; for (const el of document.querySelectorAll('#version, [data-api-version]')) el.textContent = m.API_VERSION; }).catch(() => { K = false; });

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
/** A little colour for JavaScript and JSON: comments, strings, numbers, a few words. */
function paint(code) {
  const out = [];
  const re = /(\/\/[^\n]*|#[^\n]*$)|(`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")|\b(const|let|var|return|if|else|try|catch|new|import|from|export|await|async|function|class|extends|true|false|null|undefined)\b|\b(\d+(?:\.\d+)?)\b/gm;
  let last = 0, m;
  while ((m = re.exec(code))) {
    out.push(esc(code.slice(last, m.index)));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'n';
    out.push(`<span class="t-${cls}">${esc(m[0])}</span>`);
    last = m.index + m[0].length;
  }
  out.push(esc(code.slice(last)));
  return out.join('');
}
const title = (it) => it.title ? it.title[lang] : it.name;

function itemHtml(it) {
  const u = UI[lang];
  const heads = it.id === 'getting' ? u.files : it.id === 'stability' ? u.versions : u.fields;
  const rows = it.rows ? `<div class="tbl"><table><thead><tr>${heads.filter((h, i) => !(it.id === 'stability' && i === 1)).map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${it.rows.map((r) => {
    const name = FILES[r[0]] ? `<a href="${FILES[r[0]]}" download title="${u.download}">${esc(r[0])}</a>` : esc(r[0]);
    return `<tr><td><code>${name}</code></td>${it.id === 'stability' ? '' : `<td class="ty">${it.id === 'getting' ? esc(r[1]) : `<code>${esc(r[1])}</code>`}</td>`}<td>${r[lang === 'zh' ? 3 : 2]}</td></tr>`;
  }).join('')}</tbody></table></div>` : '';
  const head = it.name && it.title ? `${esc(it.title[lang])} <code class="hn">${esc(it.name)}</code>` : it.name ? `<code class="hn">${esc(it.name)}</code>` : esc(it.title[lang]);
  return `<section class="item${it.name ? ' named' : ''}" id="${it.id}" data-group="${it.group}">
  <h2><a class="anchor" href="#${it.id}" aria-label="link">#</a>${head}</h2>
  ${it.sig ? `<pre class="sig"><code>${paint(it.sig)}</code></pre>` : ''}
  <div class="prose">${it[lang]}</div>
  ${rows}
  ${it.sampleCode ? `<details class="sample" open><summary>${u.sampleTitle}</summary><pre><code>${paint(SAMPLE.trim())}</code></pre></details>` : ''}
  ${it.code ? `<pre class="code"><code>${paint(it.code)}</code></pre>` : ''}
  ${it.example ? `<div class="ex" data-ex="${it.id}"><div class="ex-head"><span>${u.example}${it.sample && !it.sampleCode ? ` <a class="from" href="#first">${u.sample}</a>` : ''}</span><button class="run" type="button">${u.run}</button></div><pre class="ex-code"><code>${paint(it.example)}</code></pre><div class="ex-out" hidden><div class="ex-label">${u.result}</div><pre><code></code></pre></div></div>` : ''}
</section>`;
}

function draw() {
  const u = UI[lang];
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.title = lang === 'zh' ? '内核 API 参考 — CanonEngine' : 'Kernel API reference — CanonEngine';
  document.getElementById('what').textContent = u.what;
  document.getElementById('search').placeholder = u.search;
  for (const sp of document.querySelectorAll('#lang span')) sp.classList.toggle('on', sp.dataset.l === lang);
  document.getElementById('side').innerHTML = GROUPS.map(([g, en, zh]) => `<div class="grp" data-group="${g}"><h3>${lang === 'zh' ? zh : en}</h3>${ITEMS.filter((it) => it.group === g).map((it) => `<a href="#${it.id}" data-to="${it.id}"${it.name && !it.title ? ' class="code"' : ''}>${esc(it.name && !it.title ? it.name.replace(/^query\./, '') : title(it))}</a>`).join('')}</div>`).join('');
  document.getElementById('main').innerHTML = ITEMS.map((it, i) => (i === 0 || ITEMS[i - 1].group !== it.group ? `<h1 class="group" data-group="${it.group}">${GROUPS.find((g) => g[0] === it.group)[lang === 'zh' ? 2 : 1]}</h1>` : '') + itemHtml(it)).join('') + `<p class="none" id="none" hidden>${u.none}</p>`;
  if (K) for (const el of document.querySelectorAll('#version, [data-api-version]')) el.textContent = K.API_VERSION;
  filter();
  watch();
  if (location.hash) jump(decodeURIComponent(location.hash.slice(1)));
}
/** To an item at once (the page scrolls smoothly otherwise, and a page just drawn has nowhere to scroll from). */
const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' });

/** Shows only the items whose words match the search. */
function filter() {
  const q = document.getElementById('search').value.trim().toLowerCase();
  let any = false;
  const shown = new Set();
  for (const it of ITEMS) {
    const hit = !q || [it.id, it.name, it.sig, it.title?.en, it.title?.zh, it.en, it.zh, ...(it.rows || []).flat()].filter(Boolean).join(' ').replace(/<[^>]+>/g, ' ').toLowerCase().includes(q);
    document.getElementById(it.id).hidden = !hit;
    document.querySelector(`#side a[data-to="${it.id}"]`).hidden = !hit;
    if (hit) { any = true; shown.add(it.group); }
  }
  for (const el of document.querySelectorAll('[data-group].grp, h1.group')) el.hidden = !shown.has(el.dataset.group);
  document.getElementById('none').hidden = any;
}

/** Marks in the side list the item being read: the last one whose heading has passed the top of the window. */
let pending = false;
function mark() {
  pending = false;
  let at = null;
  for (const el of document.querySelectorAll('section.item:not([hidden])')) { if (el.getBoundingClientRect().top <= 130) at = el.id; else break; }
  at ||= document.querySelector('section.item:not([hidden])')?.id;
  const on = document.querySelector('#side a.on');
  if (on?.dataset.to === at) return;
  on?.classList.remove('on');
  const a = at && document.querySelector(`#side a[data-to="${at}"]`);
  if (!a) return;
  a.classList.add('on');
  const side = document.getElementById('side'), r = a.getBoundingClientRect(), sr = side.getBoundingClientRect();
  if (r.top < sr.top + 40 || r.bottom > sr.bottom - 40) side.scrollTop += r.top - sr.top - sr.height / 2;   // the side list only: the page stays
}
function watch() { mark(); }
addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(mark); } }, { passive: true });

/** Runs an example as it is shown: K is the kernel; with the sample world when the item starts from it. */
async function run(box) {
  const it = ITEMS.find((x) => x.id === box.dataset.ex);
  const out = box.querySelector('.ex-out'), code = out.querySelector('code'), u = UI[lang];
  await kernel;
  out.hidden = false;
  out.classList.remove('bad');
  if (!K) { out.classList.add('bad'); code.textContent = u.failed; return; }
  try {
    const value = new Function('K', (it.sample || it.sampleCode ? SAMPLE : '') + '\n' + it.example)(K);
    code.innerHTML = paint(JSON.stringify(value, null, 2) ?? 'undefined');
  } catch (e) {
    out.classList.add('bad');
    code.textContent = `${u.threw} ${e?.name || 'Error'}${e?.kind ? ` (${e.kind})` : ''}: ${e?.message || e}`;
  }
  box.querySelector('.run').textContent = u.again;
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('.run');
  if (b) { run(b.closest('.ex')); return; }
  if (e.target.closest('#lang')) { lang = lang === 'zh' ? 'en' : 'zh'; saveLang(lang); const y = currentId(); history.replaceState(null, '', y ? `#${y}` : location.pathname); draw(); return; }
  if (e.target.closest('#menu')) { document.body.classList.toggle('open'); return; }
  if (e.target.closest('#side a')) document.body.classList.remove('open');
});
const currentId = () => document.querySelector('#side a.on')?.dataset.to || '';
document.getElementById('search').addEventListener('input', filter);
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); document.getElementById('search').focus(); }
  if (e.key === 'Escape' && document.activeElement?.id === 'search') { document.activeElement.value = ''; filter(); document.activeElement.blur(); }
});
draw();
