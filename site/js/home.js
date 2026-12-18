// The home page: the story told beat by beat with the world the kernel keeps of it, the same world asked again after
// its records are changed, and the engine's own panels (the chronicle, the setting graph, the mind cards) started
// when the visitor nears them.
import { lang, t } from './i18n.js';
import { startShell } from './shell.js';
import { story, TALKS } from './story.js';
import { renderMinds } from './minds.js';
import { startSetting } from './setting.js';
import { startGame } from './ford-game.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (id) => document.getElementById(id);
const when = (tick) => `${t('day', { d: Math.floor(tick / 1440) + 1 })} · ${String(Math.floor((tick % 1440) / 60)).padStart(2, '0')}:${String(tick % 60).padStart(2, '0')}`;

let K = null, S = story('en'), beat = 0, demo = null;
const ask = { talks: false, noRiver: false, viewer: 'maren' };

// ---- the story and the world beside it ----
function recorded(e) {
  if (e.type === 'event') return [[t('rec.event'), esc(e.title)], ...(e.changes || []).map((c) => [t('rec.facts'), esc(c.predicate === 'owes_life_to' ? S.facts.debt : S.facts.wanted)])];
  if (e.type === 'relation') return [[t('rec.relation'), `${esc(S.names[e.people[0]])} · ${esc(S.names[e.people[1]])}: ${esc(e.bond)}`]];
  if (e.type === 'consequence') return [[t('rec.consequence'), `${esc(e.what)} (${t('kept.from', { t: when(e.comes) })})`]];
  if (e.type === 'time') return [[t('rec.time'), when(e.at)]];
  if (e.type === 'learn') return [[t('rec.learn'), `${e.who.map((w) => esc(S.names[w])).join(', ')}: ${esc(S.short[e.event] || S.titles[e.event])}`]];
  return [];
}
function drawStory(fresh) {
  const el = $('beat');
  el.innerHTML = S.beats[beat].text;
  if (fresh && !reduced) { el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); }
  $('beat-n').textContent = t('told.beat', { n: beat + 1, m: S.beats.length });
  $('next').firstElementChild.textContent = beat === S.beats.length - 1 ? t('told.again') : t('told.next');
  [...$('dots').children].forEach((b, i) => { if (i === beat) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
  if (!K) return;
  const ledger = [...S.start, ...S.beats.slice(0, beat + 1).flatMap((b) => b.entries)];
  const s = K.reduce(K.createWorld(S.world), ledger);
  $('clock').textContent = when(K.query.now(s));
  // a draft line is sent back when the kernel says its speaker does not know what the line needs them to know; a draft
  // of what the player does, when the kernel's read finds it brings about what must not come about (fixed → broken)
  const d = S.beats[beat].draft;
  let back = false, code = '';
  if (d?.fixed) {
    const before = K.reduce(K.createWorld(S.world), [...S.start, ...S.beats.slice(0, beat).flatMap((b) => b.entries)]);
    const r = K.read.accept(before, K.read.prepare(before, { text: d.text, at: d.at, idPrefix: 'draft', fixed: d.fixed }), JSON.stringify(d.reading));
    const b = r.ok && r.broken?.[0];
    back = !!b; code = b ? `read(s, { text, fixed }) → broken: ${b.entity}.${b.predicate} = false` : '';
  } else if (d) { back = !K.query.knowsOf(s, d.who, d.event); code = `query.knowsOf(s, '${d.who}', '${d.event}') → false`; }
  $('back-wrap').hidden = !back;
  $('back').innerHTML = back ? `<li class="${fresh ? 'new' : ''}"><s>${esc(d.text)}</s><span class="why">${esc(d.why)}</span><code>${esc(code)}</code></li>` : '';
  const rows = S.beats[beat].entries.flatMap(recorded);
  $('recs').innerHTML = rows.map(([k, v]) => `<li class="${fresh ? 'new' : ''}"><span class="k">${k}</span><span>${v}</span></li>`).join('') || `<li><span class="none">${t('kept.none')}</span></li>`;
  const secrets = S.secrets.filter((id) => K.query.event(s, id));
  $('know').innerHTML = secrets.length
    ? `<thead><tr><th></th>${secrets.map((id) => `<th scope="col">${esc(S.short[id])}</th>`).join('')}</tr></thead><tbody>${S.people.map((p) => `<tr><th scope="row">${esc(S.names[p])}</th>${secrets.map((id) => { const y = K.query.knowsOf(s, p, id); return `<td class="${y ? 'y' : 'n'}">${t(y ? 'kept.yes' : 'kept.no')}</td>`; }).join('')}</tr>`).join('')}</tbody>`
    : `<tbody><tr><td class="n">${t('kept.none')}</td></tr></tbody>`;
  const due = new Set(K.query.due(s, {}).map((c) => c.id));
  const coming = K.query.consequences(s);
  $('come').innerHTML = coming.map((c) => `<li><span class="k">${due.has(c.id) ? t('kept.due') : t('kept.from', { t: when(c.comes) })}</span><span>${esc(c.what)}</span></li>`).join('') || `<li><span class="none">${t('kept.nothing')}</span></li>`;
  $('due-note').hidden = !coming.some((c) => due.has(c.id));
}
$('dots').innerHTML = S.beats.map((_, i) => `<button type="button" aria-label="${i + 1}"></button>`).join('');
$('dots').addEventListener('click', (e) => { const i = [...$('dots').children].indexOf(e.target.closest('button')); if (i >= 0) { beat = i; drawStory(true); } });
$('next').addEventListener('click', () => { beat = (beat + 1) % S.beats.length; drawStory(true); });

// ---- the same world, changed and asked again ----
function drawAsk(changed) {
  for (const b of document.querySelectorAll('#viewer button')) { b.textContent = S.names[b.dataset.who]; b.setAttribute('aria-pressed', String(b.dataset.who === ask.viewer)); }
  if (!K) return;
  const all = S.beats.flatMap((b) => b.entries).filter((e) => !(ask.noRiver && e.id === 'rescue'));
  const ledger = [...S.start, ...all, ...(ask.talks ? TALKS : [])].sort((a, b) => a.at - b.at);
  const s = K.reduce(K.createWorld(S.world), ledger);
  const who = S.names[ask.viewer];
  const got = K.query.recall(s, { about: ['you'], viewer: ask.viewer });
  const fact = (entity, predicate, key) => { const f = K.query.fact(s, entity, predicate); return f.known ? `<li>${esc(t(key, { v: S.names[f.value] || f.value }))}<small>${t('ask.since', { t: when(f.since ?? 0) })}</small></li>` : ''; };
  const facts = fact('you', 'wanted_by', 'ask.fact.wanted') + fact('tobin', 'owes_life_to', 'ask.fact.debt');
  const due = K.query.due(s, {});
  const before = new Set([...$('answer').querySelectorAll('li')].map((li) => li.textContent));
  const knows = S.people.map((p) => { const y = K.query.knowsOf(s, p, 'desertion'); return `<li>${esc(S.names[p])}<small${y ? ' class="y"' : ''}>${t(y ? 'kept.yes' : 'kept.no')}</small></li>`; }).join('');
  $('answer').innerHTML = `
    <div><h4>${t('ask.a0')}</h4><div class="q">K.query.<b>knowsOf</b>(s, person, 'desertion')</div>
      <ul class="who-knows" style="margin-top:6px">${knows}</ul></div>
    <div><h4>${esc(t('ask.a1', { who }))}</h4><div class="q">K.query.<b>recall</b>(s, { about: ['you'], viewer: '${ask.viewer}' })</div>
      <ul style="margin-top:6px">${got.map((r) => `<li>${esc(r.title)}<small>${when(r.at.from)}</small></li>`).join('') || `<li class="none">${esc(t('ask.none', { who }))}</li>`}</ul></div>
    <div><h4>${t('ask.a2')}</h4><div class="q">K.query.<b>fact</b>(s, 'tobin', 'owes_life_to')</div>
      <ul style="margin-top:6px">${facts || `<li class="none">${t('ask.nofacts')}</li>`}</ul></div>
    <div><h4>${t('ask.a3')}</h4><div class="q">K.query.<b>due</b>(s, {})</div>
      <ul style="margin-top:6px">${due.map((c) => `<li>${esc(c.what)}<small>${t('ask.was', { t: when(c.comes) })}</small></li>`).join('') || `<li class="none">${t('ask.nodue')}</li>`}</ul></div>`;
  // only what this change altered lights up
  if (changed) for (const li of $('answer').querySelectorAll('li')) if (!before.has(li.textContent)) li.classList.add('changed');
}
$('s-talks').addEventListener('change', (e) => { ask.talks = e.target.checked; drawAsk(true); });
$('s-river').addEventListener('change', (e) => { ask.noRiver = e.target.checked; drawAsk(true); });
$('viewer').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ask.viewer = b.dataset.who; drawAsk(true); } });

// On a narrow screen the two halves stack: the story's beats go beside the records they make (a paper strip inside the
// world field), so a beat and what it wrote down are on the screen together.
const narrow = matchMedia('(max-width: 900px)');
const place = () => { const told = $('told'); if (narrow.matches) document.querySelector('#hero-w .kept').before(told); else document.querySelector('.spread > .p').append(told); };
place(); narrow.addEventListener('change', place);

// ---- language, and the kernel ----
startShell((l) => { S = story(l); demo?.setLang(l); drawStory(false); drawAsk(false); });
import('./kernel.js').then((m) => {
  K = m; drawStory(false); drawAsk(false);
  // the game below the first screen: started when it comes near, and paused when it is out of sight
  lazy('#game', () => { const g = startGame(document.querySelector('#game .fg'), K, lang); document.addEventListener('langchange', (e) => g.setLang(e.detail)); g.resume(); return g; });
}).catch((e) => console.error('kernel', e));

// ---- the engine's own panels: the engine and the example pack (7 MB) are loaded when the visitor nears them ----
const lazy = (sel, start) => {
  const el = document.querySelector(sel);
  if (!el) return;
  let ctl = null;
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { if (!ctl) ctl = start(el) || { resume() {}, pause() {} }; else ctl.resume?.(); } else ctl?.pause?.();
  }, { rootMargin: '200px 0px' }).observe(el);
};
const PANELS = ['#chronicle', '#setting', '#minds'];
let started = false, moved = false;
for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { moved = true; }, { once: true, passive: true });
const startDemo = () => {
  if (started) return;
  started = true;
  import('./engine-demo.js')
    .then((m) => m.startDemo('data/toaru-index.canon.json', $('engine-demo'), $('demo-controls'), lang()).then((d) => [m, d]))
    .then(([m, d]) => {
      demo = d;
      chronPacks(d);
      lazy('#sg', (el) => { const c = startSetting(el, d.setting, m.loadSetting, reduced); c.resume(); return c; });
      document.querySelector('.demo-loading')?.remove();
      renderMinds($('mind-deck'), d.nature, d.label);
      document.addEventListener('langchange', () => renderMinds($('mind-deck'), d.nature, d.label));
      // what was just drawn made the page longer: a visitor who came by a link to a section and has not moved is put back on it
      if (PANELS.includes(location.hash) && !moved) requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView({ behavior: 'instant' }));
    })
    .catch((e) => {
      console.error('demo', e);
      const el = document.querySelector('.demo-loading');
      if (el) el.textContent = t('chron.failed');
      const sg = document.querySelector('#sg .sg-msg');
      if (sg) { sg.classList.remove('busy'); sg.removeAttribute('data-i18n'); sg.textContent = t('chron.failed'); }
    });
};
// the history pack shown: the Index chronicle, or the Fate/Grand Order one (a clock of its own, eras as frames)
const CHRON = { toaru: 'data/toaru-index.canon.json', fgo: 'data/fgo-chronicle.canon.json' };
function chronPacks(d) {
  const bar = document.querySelector('#chronicle .chron-packs');
  let nums = null, which = 'toaru';
  const fill = () => {
    if (nums) for (const [sel, n] of [['.n-ev', nums.events], ['.n-hard', nums.hard]]) for (const el of document.querySelectorAll(`#chronicle ${sel}`)) el.textContent = n.toLocaleString('en');
    const data = $('chron-data');
    data.dataset.i18n = which === 'fgo' ? 'chron.data.fgo' : 'chron.data';
    data.innerHTML = t(data.dataset.i18n);
  };
  document.addEventListener('langchange', fill);
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-pack]');
    if (!b || b.classList.contains('on') || bar.classList.contains('busy')) return;
    for (const x of bar.querySelectorAll('button')) x.classList.toggle('on', x === b);
    bar.classList.add('busy');
    d.show(CHRON[b.dataset.pack]).then((st) => { which = b.dataset.pack; nums = st; fill(); })
      .catch((err) => console.error('demo', err)).finally(() => bar.classList.remove('busy'));
  });
}
const obs = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { obs.disconnect(); startDemo(); } }, { rootMargin: '1200px 0px' });
for (const id of PANELS) obs.observe(document.querySelector(id));
const atPanel = () => { if (PANELS.includes(location.hash)) { obs.disconnect(); startDemo(); } };
atPanel();
addEventListener('hashchange', atPanel);
