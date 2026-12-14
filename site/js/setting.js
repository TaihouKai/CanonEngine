// "The setting, as a graph": the part of the example pack's setting graph the engine takes, drawn. From a person or
// a thing (as a fight reads it), or from a sentence (as any turn reads it): what is given whole, what as one line,
// what was reached against a link, what the budget left out. The reading itself is the engine's (js/engine-demo.js).
import { t } from './i18n.js';

// what to offer for each example pack (ids the pack does not have are dropped by the engine's own check)
const PACKS = {
  toaru: {
    picks: ['misaka-mikoto', 'kamijou-touma', 'accelerator', 'stiyl-magnus', 'esper', 'magic', 'idol-theory', 'aim-diffusion-field'],
    says: ['我一个能力者，想照着魔道书上写的试一次魔术。', '御坂美琴抬手就是一发超电磁炮。', '史提尔说，这件灵装是照偶像理论做出来的。', '我去便利店买了面包和牛奶。'],
  },
  fgo: {
    url: 'data/fgo-chronicle.canon.json',
    picks: ['mash-kyrielight', 'oberon', 'ishtar', 'servant', 'command-spell', 'true-name', 'noble-phantasm'],
    says: ['我问玛修，令咒到底能命令从者做什么。', '我想用宝具，可是真名还不能暴露。', '我在食堂吃了晚饭。'],
  },
};
const C = { start: [255, 198, 92], whole: [51, 230, 255], gist: [107, 150, 255], inward: [255, 79, 163], cut: [138, 148, 184], entity: [255, 255, 255] };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const short = (s, n) => ([...s].length > n ? [...s].slice(0, n - 1).join('') + '…' : s);
// the engine's own words for an entity's ties
const tie = (l) => {
  const s = String(l || '').replace(/\s*\(through .*\)$/, '');
  return s === 'has' ? t('sg.l.has') : s === 'belongs to' ? t('sg.l.belongs') : s === 'holds' ? t('sg.l.holds') : s;
};

export function startSetting(root, first, load, reduced) {
  const $ = (s) => root.querySelector(s);
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  const msg = $('.sg-msg'), detail = $('.sg-detail'), count = $('.sg-count'), meter = $('.sg-meter i');
  const q = $('.sg-q'), hits = $('.sg-hits'), text = $('.sg-text'), echo = $('.sg-echo'), raw = $('.sg-raw');
  const range = $('.sg-budget input'), out = $('.sg-budget output');
  const data = { toaru: first };
  const st = { pack: 'toaru', mode: 'around', id: null, say: '', budget: Number(range.value), view: null, sel: null, hover: null, born: 0 };
  let W = 0, H = 0, dpr = 1, pos = new Map(), byId = new Map(), kids = new Map(), ringCount = [], pulses = [];

  // ---- layout: where the reading starts in the middle, each step further out; a node sits within its parent's arc
  const layout = () => {
    pos = new Map(); byId = new Map(); kids = new Map(); ringCount = [];
    const v = st.view;
    if (!v) return;
    for (const n of v.nodes) { byId.set(n.id, n); ringCount[n.level] = (ringCount[n.level] || 0) + 1; }
    for (const n of v.nodes) if (n.parent && byId.has(n.parent)) kids.set(n.parent, [...(kids.get(n.parent) || []), n]);
    const roots = v.nodes.filter((n) => !n.parent || !byId.has(n.parent));
    const leaves = new Map();
    const count = (n) => { const k = kids.get(n.id) || []; const c = k.length ? k.reduce((s, x) => s + count(x), 0) : 1; leaves.set(n.id, c); return c; };
    for (const r of roots) count(r);
    const all = roots.reduce((s, r) => s + leaves.get(r.id), 0);
    const share = new Map(roots.map((r) => [r.id, Math.max(leaves.get(r.id), all * 0.14)]));
    const total = roots.reduce((s, r) => s + share.get(r.id), 0);
    const deep = Math.max(1, ...v.nodes.map((n) => n.level));
    const multi = roots.length > 1;
    const { rx, ry, cy } = radii();
    const frac = (l) => (multi ? 0.2 + 0.8 * (l / deep) : l / deep);
    const place = (n, a0, a1) => {
      const a = (a0 + a1) / 2, f = frac(n.level);
      pos.set(n.id, { x: W / 2 + Math.cos(a) * rx * f, y: cy + Math.sin(a) * ry * f, a });
      let at = a0;
      for (const k of kids.get(n.id) || []) { const span = (a1 - a0) * (leaves.get(k.id) / leaves.get(n.id)); place(k, at, at + span); at += span; }
    };
    let at = -Math.PI / 2 - (multi ? 0 : Math.PI / Math.max(2, total));
    for (const r of roots) { const span = Math.PI * 2 * (share.get(r.id) / total); place(r, at, at + span); at += span; }
  };
  const crowdedAt = (l) => (ringCount[l] || 0) > 13 || (W < 560 && (ringCount[l] || 0) > 7);
  const radii = () => {
    const narrow = W < 560, spokes = ringCount.some((_, l) => l > 0 && crowdedAt(l));
    // the legend lies along the bottom
    const foot = narrow ? 50 : 26;
    return { cy: (H - foot) / 2, rx: Math.max(60, W / 2 - (narrow ? 66 : 150)), ry: Math.max(60, (H - foot) / 2 - (narrow ? 66 : spokes ? 130 : 84)) };
  };
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layout();
  };

  // ---- drawing
  const colorOf = (n) => (n.entity ? C.entity : n.how === 'start' ? C.start : n.how === 'cut' ? C.cut : n.inward ? C.inward : n.how === 'whole' ? C.whole : C.gist);
  const radiusOf = (n) => (n.how === 'start' ? 9 : n.how === 'whole' ? 6.5 : n.how === 'cut' ? 4 : 5);
  const order = new Map();
  const shown = (n, now) => (reduced ? 1 : Math.min(1, Math.max(0, (now - st.born) / 1000 - (n.level * 0.32 + (order.get(n.id) || 0) * 0.02)) / 0.4));
  const trail = (id) => { const s = new Set(); for (let n = byId.get(id); n; n = n.parent ? byId.get(n.parent) : null) s.add(n.id); return s; };

  const draw = (now) => {
    ctx.clearRect(0, 0, W, H);
    const v = st.view;
    if (!v) return;
    const focus = st.hover || st.sel;
    const lit = st.hover ? trail(st.hover) : null;
    if (lit) for (const k of kids.get(st.hover) || []) lit.add(k.id);
    const way = focus ? trail(focus) : new Set();
    const near = new Set(way);
    if (focus) for (const k of kids.get(focus) || []) near.add(k.id);
    // the rings
    const deep = Math.max(1, ...v.nodes.map((n) => n.level));
    ctx.save(); ctx.setLineDash([2, 8]); ctx.lineWidth = 1;
    const { rx, ry, cy } = radii(), multi = v.nodes.filter((n) => !n.parent).length > 1;
    for (let l = multi ? 0 : 1; l <= deep; l++) { const f = multi ? 0.2 + 0.8 * (l / deep) : l / deep; ctx.strokeStyle = 'rgba(120,160,255,0.13)'; ctx.beginPath(); ctx.ellipse(W / 2, cy, rx * f, ry * f, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    // links that hold between nodes shown but were not walked
    for (const e of v.edges) if (!e.walked) {
      const a = pos.get(e.from), b = pos.get(e.to);
      if (!a || !b) continue;
      const k = Math.min(shown(byId.get(e.from), now), shown(byId.get(e.to), now)) * (lit ? (lit.has(e.from) && lit.has(e.to) ? 0.5 : 0.05) : 0.16);
      ctx.strokeStyle = `rgba(141,107,255,${k})`; ctx.lineWidth = 1; ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo((a.x + b.x) / 2 + (W / 2 - (a.x + b.x) / 2) * 0.35, (a.y + b.y) / 2 + (cy - (a.y + b.y) / 2) * 0.35, b.x, b.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    // the links the reading went along, each from what it was reached from
    for (const n of v.nodes) {
      const p = n.parent && pos.get(n.parent), c = pos.get(n.id);
      if (!p || !c) continue;
      const k = shown(n, now);
      if (k <= 0) continue;
      const on = !lit || (lit.has(n.id) && lit.has(n.parent));
      const col = colorOf(n), x = p.x + (c.x - p.x) * k, y = p.y + (c.y - p.y) * k;
      ctx.strokeStyle = rgba(col, (n.how === 'cut' ? 0.22 : 0.5) * (on ? 1 : 0.18)); ctx.lineWidth = on && lit ? 1.8 : 1.1;
      if (n.how === 'cut') ctx.setLineDash([2, 4]);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
      // the arrow: along the link (toward the parent for a node reached against it)
      if (k >= 1 && n.how !== 'cut') {
        const ang = Math.atan2(c.y - p.y, c.x - p.x) + (n.inward ? Math.PI : 0), mx = p.x + (c.x - p.x) * 0.55, my = p.y + (c.y - p.y) * 0.55;
        ctx.fillStyle = rgba(col, on ? 0.85 : 0.15);
        ctx.beginPath(); ctx.moveTo(mx + Math.cos(ang) * 5, my + Math.sin(ang) * 5); ctx.lineTo(mx + Math.cos(ang + 2.5) * 4.5, my + Math.sin(ang + 2.5) * 4.5); ctx.lineTo(mx + Math.cos(ang - 2.5) * 4.5, my + Math.sin(ang - 2.5) * 4.5); ctx.fill();
      }
      // the link's name: on the path in focus, or everywhere when there is room
      if (k >= 1 && n.label && ((way.has(n.id) && way.has(n.parent)) || (lit ? lit.has(n.id) && lit.has(n.parent) : v.nodes.length <= 12 && W >= 560))) {
        const mx = p.x + (c.x - p.x) * 0.5, my = p.y + (c.y - p.y) * 0.5;
        ctx.font = '11px "JetBrains Mono", ui-monospace, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const s = short(tie(n.label), 14), w = ctx.measureText(s).width + 10;
        ctx.fillStyle = 'rgba(6,8,22,0.88)'; ctx.fillRect(mx - w / 2, my - 9, w, 18);
        ctx.fillStyle = rgba(col, 0.95); ctx.fillText(s, mx, my + 0.5);
      }
    }
    // the reading going out along the links
    if (!reduced) {
      for (const pl of pulses) {
        const n = byId.get(pl.id), p = n && pos.get(n.parent), c = n && pos.get(n.id);
        if (!p || !c) continue;
        const k = (now - pl.t0) / 900;
        if (k < 0 || k > 1) continue;
        const x = p.x + (c.x - p.x) * k, y = p.y + (c.y - p.y) * k;
        const g = ctx.createRadialGradient(x, y, 0, x, y, 9);
        g.addColorStop(0, rgba(colorOf(n), 0.9 * (lit ? 0.3 : 1))); g.addColorStop(1, rgba(colorOf(n), 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      }
      pulses = pulses.filter((pl) => now - pl.t0 < 900);
    }
    // the nodes and their names
    for (const n of v.nodes) {
      const c = pos.get(n.id), k = shown(n, now);
      if (!c || k <= 0) continue;
      const on = !lit || lit.has(n.id), col = colorOf(n), r = radiusOf(n) * (0.6 + 0.4 * k) * (n.id === focus ? 1.3 : 1), a = k * (on ? 1 : 0.22);
      if (n.how === 'start' || n.how === 'whole') {
        const halo = r * (W < 560 && n.how !== 'start' ? 2.2 : 3.6);
        const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, halo);
        g.addColorStop(0, rgba(col, 0.42 * a)); g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, halo, 0, Math.PI * 2); ctx.fill();
      }
      ctx.beginPath();
      if (n.entity) { ctx.moveTo(c.x, c.y - r * 1.25); ctx.lineTo(c.x + r * 1.25, c.y); ctx.lineTo(c.x, c.y + r * 1.25); ctx.lineTo(c.x - r * 1.25, c.y); ctx.closePath(); }
      else ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      if (n.how === 'start' || n.how === 'whole') { ctx.fillStyle = rgba(col, a); ctx.fill(); }
      else { ctx.fillStyle = `rgba(6,8,22,${a})`; ctx.fill(); ctx.strokeStyle = rgba(col, a * (n.how === 'cut' ? 0.7 : 1)); ctx.lineWidth = 1.6; if (n.how === 'cut') ctx.setLineDash([2, 2.5]); ctx.stroke(); ctx.setLineDash([]); }
      if (n.id === st.sel) { ctx.strokeStyle = `rgba(255,255,255,${0.9 * a})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(c.x, c.y, r + 5, 0, Math.PI * 2); ctx.stroke(); }
      // the name
      const big = n.how === 'start', crowded = crowdedAt(n.level);
      if (W < 560 && !big && !near.has(n.id) && v.nodes.length > 16) continue;
      ctx.font = `${big ? 700 : 500} ${big ? 14 : 12}px "Space Grotesk", "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif`;
      ctx.fillStyle = n.how === 'cut' ? `rgba(138,148,184,${0.75 * a})` : `rgba(223,232,255,${(big ? 1 : 0.9) * a})`;
      const name = short(crowded && !big ? n.name.replace(/[（(].*$/, '') || n.name : n.name, big ? 16 : crowded ? 9 : 12), left = Math.cos(c.a) < -0.01, center = n.level === 0 && !n.parent && !(st.view.nodes.filter((x) => !x.parent).length > 1);
      ctx.save(); ctx.shadowColor = 'rgba(4,5,13,0.95)'; ctx.shadowBlur = 6;
      if (center) { ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText(name, c.x, c.y + r + 8); }
      else if (crowded && !big) {
        ctx.translate(c.x, c.y); ctx.rotate(left ? c.a + Math.PI : c.a);
        ctx.textAlign = left ? 'right' : 'left'; ctx.textBaseline = 'middle'; ctx.fillText(name, (left ? -1 : 1) * (r + 7), 0);
      } else {
        const up = Math.sin(c.a);
        ctx.textAlign = Math.abs(Math.cos(c.a)) < 0.25 ? 'center' : left ? 'right' : 'left'; ctx.textBaseline = 'middle';
        // kept inside the picture
        const w = ctx.measureText(name).width, x0 = c.x + (ctx.textAlign === 'center' ? 0 : (left ? -1 : 1) * (r + 8));
        const lo = ctx.textAlign === 'center' ? w / 2 + 4 : ctx.textAlign === 'right' ? w + 4 : 4, hi = ctx.textAlign === 'center' ? W - w / 2 - 4 : ctx.textAlign === 'right' ? W - 4 : W - w - 4;
        ctx.fillText(name, Math.min(Math.max(x0, lo), Math.max(lo, hi)), c.y + (ctx.textAlign === 'center' ? (up < 0 ? -1 : 1) * (r + 12) : 0));
      }
      ctx.restore();
    }
  };

  let running = false, raf = 0, nextPulse = 0, dirty = true;
  const frame = (now) => {
    raf = running ? requestAnimationFrame(frame) : 0;
    const v = st.view;
    if (v && !reduced && now > nextPulse) {
      const live = v.nodes.filter((n) => n.parent && n.how !== 'cut');
      if (live.length) pulses.push({ id: live[Math.floor(Math.random() * live.length)].id, t0: now });
      nextPulse = now + 260 + Math.random() * 420;
    }
    if (!reduced || dirty) { draw(now); dirty = false; }
  };
  const redraw = () => { dirty = true; if (!running) requestAnimationFrame((now) => { draw(now); dirty = false; }); };

  // ---- the side: what is selected, the numbers, the sentence
  const kindName = (k) => { const s = t('sg.k.' + k); return s === 'sg.k.' + k ? k : s; };
  const pathOf = (n) => {
    const chain = [];
    for (let x = n; x; x = x.parent ? byId.get(x.parent) : null) chain.unshift(x);
    return chain.map((x, i) => (i ? `<i>${x.inward ? '←' : '—'}${esc(tie(x.label)) || ''}${x.inward ? '—' : '→'}</i> ` : '') + `<b>${esc(x.name)}</b>`).join(' ');
  };
  const showDetail = () => {
    const n = st.sel && byId.get(st.sel);
    if (!n) { detail.innerHTML = `<p class="sg-d-empty">${t('sg.pick')}</p>`; return; }
    const how = n.entity ? 'entity' : n.how === 'start' ? (n.named ? 'named' : 'start') : n.how === 'cut' ? 'cut' : n.inward ? 'inward' : n.how;
    detail.innerHTML = `<div class="sg-d-name">${esc(n.name)}<span class="sg-badge">${esc(kindName(n.kind))}${n.owner ? ' · ' + esc(n.owner) : ''}</span></div>`
      + (n.parent ? `<div class="sg-d-path">${pathOf(n)}</div>` : '')
      + `<div class="sg-d-how h-${how}">${t('sg.how.' + how, { words: esc(n.named || '') })}</div>`
      + (n.text ? `<p class="sg-d-text">${esc(n.text).replace(/\n/g, '<br>')}</p>` : '')
      + (n.premise ? `<p class="sg-d-text sg-d-premise"><b>${t('sg.premise')}</b> ${esc(n.premise)}</p>` : '')
      + (st.id !== n.id || st.mode !== 'around' ? `<button class="sg-go" data-go="${esc(n.id)}">${t('sg.from')}</button>` : '');
  };
  const showCount = () => {
    const v = st.view;
    out.textContent = st.budget.toLocaleString('en-US');
    if (!v) { count.innerHTML = ''; meter.style.width = '0%'; return; }
    const real = v.nodes.filter((n) => !n.entity && n.how !== 'cut');
    const whole = real.filter((n) => n.how === 'whole' || n.how === 'start').length;
    meter.style.width = Math.min(100, (v.chars / v.budget) * 100) + '%';
    meter.parentElement.classList.toggle('full', v.cut > 0);
    count.innerHTML = t('sg.count', { n: real.length, whole, gist: real.length - whole, chars: v.chars.toLocaleString('en-US'), budget: v.budget.toLocaleString('en-US') })
      + (v.cut ? ` <b class="sg-cut">${t('sg.left', { n: v.cut })}</b>` : '');
  };
  const showEcho = () => {
    const v = st.view;
    if (st.mode !== 'say') { raw.hidden = true; return; }
    let html = esc(st.say);
    for (const w of [...new Set((v?.named || []).map((x) => x.words))].sort((a, b) => b.length - a.length)) html = html.replace(new RegExp(esc(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => `<mark>${m}</mark>`);
    echo.innerHTML = st.say.trim() ? html : '';
    raw.hidden = !v?.section;
    if (v?.section) raw.querySelector('pre').textContent = v.section;
  };

  const read = (keep) => {
    const d = data[st.pack];
    if (!d) return;
    st.view = st.mode === 'around' ? (st.id ? d.around(st.id, st.budget) : null) : (st.say.trim() ? d.say(st.say, st.budget) : null);
    order.clear();
    const seen = [];
    for (const n of st.view?.nodes || []) { seen[n.level] = (seen[n.level] || 0) + 1; order.set(n.id, seen[n.level]); }
    layout();
    if (!keep) { st.born = performance.now(); pulses = []; if (!st.view?.nodes.some((n) => n.id === st.sel && n.how === 'start')) st.sel = null; }
    st.hover = null;
    if (!st.view?.nodes.some((n) => n.id === st.sel)) st.sel = (st.view?.nodes.find((n) => !n.entity && n.how === 'start') || st.view?.nodes.find((n) => !n.entity))?.id || null;
    msg.hidden = !!st.view;
    if (!st.view) msg.textContent = st.mode === 'say' ? (st.say.trim() ? t('sg.none') : t('sg.type')) : t('sg.choose');
    msg.classList.remove('busy');
    showDetail(); showCount(); showEcho(); redraw();
  };

  const chips = () => {
    const d = data[st.pack], P = PACKS[st.pack];
    $('.sg-picks').innerHTML = d ? d.known(P.picks).map((p) => `<button data-go="${esc(p.id)}" class="${p.id === st.id ? 'on' : ''}">${esc(p.name)}</button>`).join('') : '';
    $('.sg-says').innerHTML = P.says.map((s, i) => `<button data-say="${i}">${esc(s)}</button>`).join('');
  };
  const go = (id) => { st.mode = 'around'; st.id = id; st.sel = id; q.value = ''; hits.innerHTML = ''; modes(); chips(); read(); };
  const say = (s) => { st.say = s; if (text.value !== s) text.value = s; read(); };
  const modes = () => {
    for (const b of root.querySelectorAll('.sg-tabs button')) b.classList.toggle('on', b.dataset.mode === st.mode);
    for (const el of root.querySelectorAll('.sg-in')) el.hidden = el.dataset.for !== st.mode;
  };
  const pack = async (name) => {
    st.pack = name;
    for (const b of root.querySelectorAll('.sg-packs button')) b.classList.toggle('on', b.dataset.pack === name);
    if (!data[name]) {
      st.view = null; layout(); redraw(); showCount(); detail.innerHTML = ''; msg.hidden = false; msg.textContent = t('sg.loading'); msg.classList.add('busy');
      try { data[name] = await load(PACKS[name].url); } catch (e) { console.error('setting', e); msg.classList.remove('busy'); msg.textContent = t('chron.failed'); return; }
      if (st.pack !== name) return;
    }
    const d = data[name];
    st.id = d.known(PACKS[name].picks)[0]?.id || null; st.sel = null; st.say = PACKS[name].says[0]; text.value = st.say;
    chips(); read();
  };

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !root.contains(b)) return;
    if (b.dataset.go) go(b.dataset.go);
    else if (b.dataset.say) say(PACKS[st.pack].says[Number(b.dataset.say)]);
    else if (b.dataset.mode) { st.mode = b.dataset.mode; st.sel = null; modes(); read(); }
    else if (b.dataset.pack && b.dataset.pack !== st.pack) pack(b.dataset.pack);
  });
  q.addEventListener('input', () => {
    const d = data[st.pack];
    hits.innerHTML = d ? d.search(q.value).map((h) => `<button data-go="${esc(h.id)}">${esc(h.name)}<span>${esc(kindName(h.kind))}</span></button>`).join('') : '';
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') hits.querySelector('button')?.click(); });
  let typing = 0;
  text.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(() => say(text.value), 160); });
  range.addEventListener('input', () => { st.budget = Number(range.value); read(true); });

  const at = (e) => {
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let best = null, bd = 22 * 22;
    for (const n of st.view?.nodes || []) { const p = pos.get(n.id); if (!p) continue; const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = n.id; } }
    return best;
  };
  canvas.addEventListener('pointermove', (e) => { const h = e.pointerType === 'mouse' ? at(e) : null; if (h !== st.hover) { st.hover = h; canvas.style.cursor = h ? 'pointer' : ''; redraw(); } });
  canvas.addEventListener('pointerleave', () => { if (st.hover) { st.hover = null; redraw(); } });
  canvas.addEventListener('click', (e) => { const h = at(e); st.sel = h || st.sel; showDetail(); redraw(); });
  canvas.addEventListener('dblclick', (e) => { const h = at(e); if (h) go(h); });
  addEventListener('resize', () => { resize(); redraw(); });
  document.addEventListener('langchange', () => { chips(); showDetail(); showCount(); if (!st.view) read(true); redraw(); });

  resize(); modes(); pack('toaru');
  return {
    resume() { if (!running) { running = true; resize(); raf = requestAnimationFrame(frame); } },
    pause() { running = false; cancelAnimationFrame(raf); },
  };
}
