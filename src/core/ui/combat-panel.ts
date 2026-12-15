// Two pages of the inspector from the combat module's data (combat/panel.ts):
// - 战斗: the fight now (with the player's correction), the last rulings, each person's states (editable), 对抗倾向
//   (editable) and links;
// - 设定: the pack's setting — its basis, a graph around one focus (setting-graph.ts) with the focus in full under it,
//   and chips to move the focus (a node's name on either page does too). Its own page under 世界 (user, 2026-11-20:
//   the setting is not part of fighting; 主动敌对's dangers and the player's abilities hang on it too).
import type { CombatChange, CombatViewData as CombatView } from '../combat';
import type { SettingReadView } from '../setting';
import { kindColor, mountSettingGraph } from './setting-graph';
import { t } from './i18n';

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const chip = (s: string, tone = '') => `<span class="ci-chip${tone ? ` ci-${tone}` : ''}">${esc(s)}</span>`;
const btn = (label: string, attrs: string, tone = '') => `<button class="menu_button ci-btn${tone ? ` ci-btn-${tone}` : ''}" ${attrs}>${esc(label)}</button>`;
const fold = (key: string, label: string, inner: string, cls = '') => `<details class="ci-fold${cls ? ` ${cls}` : ''}" data-key="${esc(key)}"><summary>${esc(label)}</summary><div class="ci-fold-in">${inner}</div></details>`;
const sec = (id: string, label: string, inner: string, tipHtml = '', cls = '') => `<section class="ci-sec${cls ? ` ${cls}` : ''}" data-sec="${id}"><h4 class="ci-sec-h"><span>${esc(label)}</span>${tipHtml}<span class="ci-sp"></span></h4>${inner}</section>`;
const empty = (s: string) => `<div class="ci-empty">${esc(s)}</div>`;
// a link's words: the engine's own (their ability, what they hold, where they belong) in the page's language, else the pack's
const linkWord = (l: { label: string | null; how?: string }, none = '') => (l.how ? t('cbHow_' + l.how) : l.label ?? none);
const nodeBtn = (id: string, label: string) => `<button class="ci-nodelink" data-act="cb-node" data-node="${esc(id)}">${esc(label)}</button>`;

/** The 战斗 page. query: the page's filter box (people by name); picked: the people ticked for a fight the player
 *  starts (kept across rebuilds). */
export function combatHtml(v: CombatView | null, query: string, picked: ReadonlySet<string>, tip: (k: string) => string): { html: string; secs: { id: string; label: string }[] } {
  if (!v) return { html: empty(t('graphNoData')), secs: [] };
  if (v.none !== null) return { html: empty(t('combatNone').replace('{r}', v.none)), secs: [] };
  const q = query.trim().toLowerCase();
  const src = (s: string) => chip(t('combatSrc_' + s), s === 'ui' ? 'accent' : 'muted');
  const fight = v.fight.ongoing
    ? `<div class="ci-banner ci-bad"><b>${t('combatFightOn').split('{p}').map((x) => esc(x.replace('{t}', v.fight.since || ''))).join(v.fight.people.map((p) => (p.as ? `<span title="${esc(p.asWhy || '')}">${esc(t('combatFightAs').replace('{n}', p.name).replace('{as}', p.as))}</span>` : esc(p.name))).join('、'))}</b>${v.fight.things.length ? `<div class="ci-meta">${esc(t('combatThings'))}${v.fight.things.map((x) => `<span title="${esc(x.why)}">${nodeBtn(x.node, x.name)}</span>`).join('、')}</div>` : ''}<div class="ci-actions">${btn(t('combatEnd'), `data-act="cb-fight-off" title="${esc(t('combatEndTip'))}"`)}</div></div>`
    : `<div class="ci-bar"><span>${esc(t('combatFightOff'))}</span><span class="ci-sp"></span>${btn(t('combatStart'), `data-act="cb-fight-on" title="${esc(t('combatStartTip'))}"`)}</div>`;
  const ruling = (r: CombatView['rulings'][number], i: number) => {
    const head = `<span class="ci-title ci-when">${esc(r.when)}</span>${r.over ? chip(t('combatOver') + r.overWhy, 'muted') : chip(t('combatGoesOn'), 'warn')}${r.joined?.length ? chip(`${t('combatJoined')}：${r.joined.join('、')}`, 'accent') : ''}${r.ended?.length ? chip(`${t('combatEnded')}：${r.ended.join('、')}`, 'muted') : ''}`;
    // the analysis' reasoning and the nodes it was given (those it cited first marked), folded under a button
    const walked = r.walked.map((w) => `<li>${nodeBtn(w.node, w.name)} ${chip(t('cbKind_' + w.kind), 'muted')}${w.used ? chip(t('cbUsed'), 'accent') : ''}<span class="ci-meta">${esc(t('cbVia').replace('{d}', String(w.depth)).replace('{f}', w.inFight ? t('cbInFight') : w.precedent ? t('cbCaseOf').replace('{w}', w.via) : w.label === null ? t('cbWasIn').replace('{w}', w.via) : `${w.via}「${w.label}」`))}${w.full ? '' : ` · ${esc(t('cbGist'))}`}</span></li>`).join('');
    const why = `<div class="ci-cbwhy">${r.reasoning ? `<div><b>${esc(t('cbReasoning'))}：</b>${esc(r.reasoning)}</div>` : `<div class="ci-muted">${esc(t('cbNoReasoning'))}</div>`}`
      + `<div><b>${esc(t('cbWalked').replace('{n}', String(r.walked.length)))}</b></div>${walked ? `<ol class="ci-cbwalk">${walked}</ol>` : `<div class="ci-muted">${esc(t('cbNoWalked'))}</div>`}`
      + (r.cut.length ? `<div class="ci-muted">${esc(t('cbCut'))}${r.cut.map((c) => nodeBtn(c.node, c.name)).join('、')}</div>` : '') + '</div>';
    const whyFold = (key: string) => fold(`${key}-why`, t('cbWhy').replace('{n}', String(r.walked.length)), why, 'ci-cbwhyfold');
    const inner = (r.stopped.length ? r.stopped.map((o) => `<div class="ci-banner ci-warn">${esc(t('combatOverrides'))}«${esc(o.quote)}»：${esc(o.why)}<div class="ci-meta">${esc(o.basis.join('；'))}</div></div>`).join('') : '')
      + `<ol class="ci-cbex">${r.exchanges.map((x) => `<li><b>${esc(x.who)}</b>：${esc(x.text)}<div class="ci-meta">${x.unsupported ? esc(t('combatUnsupported')) : esc(x.basis.join('；'))}</div></li>`).join('')}</ol>`
      + (r.states.length ? `<div><b>${esc(t('combatStates'))}：</b>${esc(r.states.join('；'))}</div>` : '')
      + (r.stands.length ? `<div class="ci-muted">${esc(t('combatStands'))}${r.stands.map((s) => `«${esc(s)}»`).join(' ')}</div>` : '')
      + (!r.over && r.stopAt ? `<div class="ci-muted">${esc(t('combatStop'))}${esc(r.stopAt)}</div>` : '')
      + (r.filled.length ? `<div class="ci-muted">${esc(t('combatFilled'))}${esc(r.filled.join('；'))}</div>` : '')
      + (r.notes.length ? `<div class="ci-muted">${esc(t('combatNotes'))}${esc(r.notes.join('；'))}</div>` : '');
    // the newest ruling open; the older ones folded (what the player opened stays open)
    const key = `cbr-${r.when}-${r.exchanges.length}`;
    return `<div class="ci-item" data-key="${esc(key)}"><div class="ci-head">${head}</div>${i === 0 ? `<div class="ci-body">${inner}${whyFold(key)}</div>` : fold(`${key}-f`, t('combatExchanges').replace('{n}', String(r.exchanges.length)), inner + whyFold(key))}</div>`;
  };
  const people = v.people.filter((p) => (q ? p.name.toLowerCase().includes(q) : p.relevant));
  const keys = ['start', 'force', 'response', 'limit', 'stop'] as const;
  const person = (p: CombatView['people'][number]) => {
    const states = p.states.length
      ? `<table class="ci-kv">${p.states.map((s) => `<tr><td>${esc(s.text)}${s.count !== null ? ` ×${s.count}` : ''}</td><td class="ci-meta">${s.while ? esc(t('combatWhile').replace('{t}', s.while)) : s.until ? esc(t('combatUntil').replace('{t}', s.until)) : ''}</td><td class="ci-meta">${src(s.source)}</td><td class="ci-meta">${btn('✕', `data-act="cb-state-del" data-entity="${esc(p.id)}" data-text="${esc(s.text)}" title="${esc(t('combatStateDel'))}"`)}</td></tr>`).join('')}</table>`
      : `<div class="ci-muted">${esc(t('combatNoStates'))}</div>`;
    const add = fold(`cba-${p.id}`, t('combatAddStateFold'), `<input class="text_pole cb-st-text" placeholder="${esc(t('combatStateText'))}"><div class="ci-cbrow"><input class="text_pole cb-st-count" type="number" min="0" placeholder="${esc(t('combatCount'))}"><input class="text_pole cb-st-min" type="number" min="1" placeholder="${esc(t('combatMinutes'))}"></div><div class="ci-actions">${btn(t('combatAddState'), `data-act="cb-state-add" data-entity="${esc(p.id)}"`, 'primary')}</div>`);
    const style = fold(`cbs-${p.id}`, p.style ? t('combatStyle') : `${t('combatStyle')} · ${t('combatStyleNone')}`, (p.style ? '' : `<div class="ci-muted">${esc(t('combatNoStyle'))}</div>`) + keys.map((k) => `<label class="ci-lbl">${esc(t('style_' + k))}</label><textarea class="text_pole cb-sty-${k}" rows="2">${esc(p.style?.[k] || '')}</textarea>`).join('')
      + `<div class="ci-actions">${p.style ? src(p.style.source) : ''}<span class="ci-sp"></span>${btn(t('combatStyleSave'), `data-act="cb-style-save" data-entity="${esc(p.id)}"`, 'primary')}</div>`, 'ci-edit');
    const links = p.links.length ? `<div class="ci-meta"><b>${esc(t('combatLinks'))}：</b>${p.links.map((l) => `${esc(l.via ? `${t('cbHow_' + l.how)}「${l.via}」·${l.label === 'has' ? t('cbHow_has') : l.label}` : linkWord(l))} ${nodeBtn(l.node, l.name)}${l.source !== 'pack' ? `（${esc(t('combatSrc_' + l.source))}）` : ''}`).join('；')}</div>` : '';
    const pick = !v.fight.ongoing ? `<label class="ci-check ci-cbpick" title="${esc(t('combatPickTip'))}"><input type="checkbox" class="cb-pick" data-entity="${esc(p.id)}" ${picked.has(p.id) ? 'checked' : ''}><span>${esc(t('combatPick'))}</span></label>` : '';
    const head = `<span class="ci-title">${esc(p.name)}</span>${p.player ? chip(t('naturePlayer'), 'accent') : ''}${p.fighting ? chip(t('combatFighting'), 'bad') : ''}<span class="ci-sp"></span>${pick}`;
    return `<div class="ci-item ci-cbperson" data-key="cbp-${esc(p.id)}" data-entity="${esc(p.id)}"><div class="ci-head">${head}</div><div class="ci-body">${states}${links}</div>${add}${style}</div>`;
  };
  const note = `<div class="ci-muted">${esc(t(q ? 'combatPeopleFound' : 'combatPeopleNote').replace('{n}', String(people.length)).replace('{all}', String(v.people.length)))}</div>`;
  const secs = [{ id: 'cb-now', label: t('combatNow') }, { id: 'cb-rulings', label: t('combatRulings') }, { id: 'cb-people', label: t('combatPeople') }];
  const html = sec('cb-now', t('combatNow'), fight, tip('combatTip'), 'ci-keep')
    + sec('cb-rulings', t('combatRulings'), v.rulings.length ? v.rulings.map(ruling).join('') : empty(t('combatNoRulings')))
    + sec('cb-people', t('combatPeople'), note + people.map(person).join('') + (v.hidden ? `<div class="ci-muted">${esc(t('combatHidden').replace('{n}', String(v.hidden)))}</div>` : ''));
  return { html, secs };
}

/** The 设定 page. The filter box (query, in the view) finds nodes by name or text and people by name. mount: draws
 *  the graph in root once it is in the document (pick: a point clicked); big: the inside of the large window that shows
 *  the graph again (mount draws there too). */
export function settingHtml(v: CombatView | null, tip: (k: string) => string, reads: SettingReadView[] = []): { html: string; secs: { id: string; label: string }[]; big?: string; mount?: (root: HTMLElement, pick: (id: string) => void) => void } {
  if (!v) return { html: empty(t('graphNoData')), secs: [] };
  if (v.none !== null) return { html: empty(t('stNone').replace('{r}', v.none)), secs: [] };
  const knownBy = (k: string[] | null) => (k ? chip(k.length ? t('cbKnownBy').replace('{w}', k.join('、')) : t('cbSecret'), 'warn') : '');
  const S = v.setting;
  const dot = (k: string) => `<i class="ci-kdot" style="--k:${kindColor(k)}"></i>`;
  const nodeChip = (x: { id: string; name: string; kind: string }) => `<button class="ci-nodechip${S.focus?.id === x.id ? ' ci-on' : ''}" data-act="cb-node" data-node="${esc(x.id)}">${dot(x.kind)}${esc(x.name)}</button>`;
  // the focus in full: what it is, its parts, its links both ways (each opens the graph on it)
  const card = (n: NonNullable<typeof S.focus>) => {
    const ins = n.in.slice(0, 40);
    const rows = [
      ...(n.of ? [`<div class="ci-muted">${esc(t('cbUseOf').replace('{a}', n.of.name))} ${nodeBtn(n.of.id, n.of.name)}</div>`] : []),
      ...(n.gist ? [`<div class="ci-muted">${esc(n.gist)}</div>`] : []),
      ...(n.text && n.text !== n.gist ? [`<div>${esc(n.text)}</div>`] : []),
      ...(n.premise ? [`<div><b>${esc(t('cbPremise'))}：</b>${esc(n.premise)}</div>`] : []),
      ...(n.parts.length ? [`<table class="ci-kv">${n.parts.map((p) => `<tr><th>${esc(t('cbPart_' + p.part))}</th><td>${esc(p.text)} ${knownBy(p.knowers)}</td></tr>`).join('')}</table>`] : []),
      ...(n.who.length ? [`<div><b>${esc(t('cbWho'))}：</b>${esc(n.who.join('、'))}</div>`] : []),
      ...(n.event ? [`<div><b>${esc(t('cbEvent'))}：</b>${esc(n.event)}</div>`] : []),
      ...(n.out.length ? [`<div><b>${esc(t('cbOut'))}：</b>${n.out.map((l) => `${esc(linkWord(l, t('cbFought')))} ${nodeBtn(l.node, l.name)}`).join('；')}</div>`] : []),
      ...(ins.length ? [`<div><b>${esc(t('cbIn'))}：</b>${ins.map((l) => `${nodeBtn(l.id, l.name)} ${esc(linkWord(l))}${l.source !== 'pack' ? `（${esc(t('combatSrc_' + l.source))}）` : ''}${l.later ? `（${esc(t('cbLater').replace('{e}', l.later))}）` : ''}`).join('；')}${n.in.length > ins.length ? esc(t('cbInMore').replace('{n}', String(n.in.length - ins.length))) : ''}</div>`] : []),
    ];
    const headHtml = `${dot(n.kind)}<span class="ci-title">${esc(n.name)}</span>${chip(t('cbKind_' + n.kind))}${n.generated ? chip(t('cbGenerated'), 'warn') : ''}${knownBy(n.knowers)}${n.frequency ? chip(t('hoFreq_' + n.frequency), 'muted') : ''}${n.hours ? chip(n.hours, 'muted') : ''}`;
    return `<div class="ci-item ci-cbnode ci-pin" data-key="cbn-focus"><div class="ci-head">${headHtml}</div><div class="ci-body">${rows.join('')}</div></div>`;
  };
  // a graph: its links named, its canvas, and the legend and notes under it
  const drawn = (gr: typeof S.graph) => {
    const g = { ...gr, edges: gr.edges.map((e) => ({ ...e, label: e.how ? t('cbHow_' + e.how) : e.label })) };
    const legend = [...new Set(g.nodes.map((p) => p.kind))].map((k) => `<span class="ci-legend">${dot(k)}${esc(t('cbKind_' + k))}</span>`).join('');
    const canvas = S.focus ? `<canvas class="ci-cbgraph" data-sig="${esc(`${S.focus.id}|${g.nodes.length}|${g.edges.length}`)}"></canvas>` : '';
    const cap = `<div class="ci-cbgraph-cap">${legend}<span class="ci-sp"></span>${g.morePeople ? `<span class="ci-muted">${esc(t('cbMorePeople').replace('{n}', String(g.morePeople)))}</span>` : ''}<span class="ci-muted">${esc(t('cbGraphHint'))}</span></div>`;
    return { g, canvas, cap };
  };
  const small = drawn(S.graph), wide = drawn(S.wide);
  const graph = S.focus
    ? `<div class="ci-cbgraph-wrap"><div class="ci-cbgraph-frame">${small.canvas}<button class="ci-cbgraph-big" data-act="cb-big" title="${esc(t('cbBig'))}" aria-label="${esc(t('cbBig'))}">⤢</button></div>${small.cap}</div>${card(S.focus)}`
    : empty(t('cbNoGraph'));
  // the graph in a large window over the page (the panel keeps its size), one step further out
  const big = S.focus
    ? `<div class="ci-big-head">${dot(S.focus.kind)}<b class="ci-title">${esc(S.focus.name)}</b><span class="ci-muted">${esc(t('cbBigSteps'))}</span><span class="ci-sp"></span><button class="menu_button ci-x" data-act="cb-big-close" title="${esc(t('ciClose'))}">✕</button></div>${wide.canvas}${wide.cap}`
    : undefined;
  const finder = S.found
    ? `<div class="ci-muted">${esc(t('cbFound').replace('{n}', String(S.found.length)))}</div><div class="ci-chips">${S.found.map(nodeChip).join('')}</div>${S.more ? `<div class="ci-muted">${esc(t('cbMore').replace('{n}', String(S.more)))}</div>` : ''}`
    : (S.starts.length ? `<div class="ci-chips"><span class="ci-muted">${esc(t('cbStarts'))}</span>${S.starts.map(nodeChip).join('')}</div>` : '')
      + S.byKind.map((k) => fold(`cbk-${k.kind}`, `${t('cbKind_' + k.kind)} · ${k.items.length}`, `<div class="ci-chips">${k.items.map((i) => nodeChip({ ...i, kind: k.kind })).join('')}</div>`)).join('')
      + `<div class="ci-muted">${esc(t('cbSearchHint').replace('{all}', String(S.total)))}</div>`;
  const setting = fold('cb-basis', t('cbBasisFold'), `<div class="ci-muted">${esc(v.basis)}</div>`) + graph + `<div class="ci-cbfind">${finder}</div>`
    + (S.hidden ? `<div class="ci-muted">${esc(t('cbHidden').replace('{n}', String(S.hidden)))}</div>` : '');
  // what the last replies were given of it: the things the message named, what those acting are, the rest taken
  // (✓: the reply itself names it), what did not fit
  const mark = (x: { id: string; name: string; kind: string; used?: boolean; words?: string }) => `<button class="ci-nodechip${S.focus?.id === x.id ? ' ci-on' : ''}" data-act="cb-node" data-node="${esc(x.id)}"${x.words ? ` title="«${esc(x.words)}»"` : ''}>${dot(x.kind)}${esc(x.name)}${x.used ? ' ✓' : ''}</button>`;
  const read = (r: SettingReadView) => `<div class="ci-item"><div class="ci-head"><span class="ci-muted">${esc(r.when)}</span><span class="ci-sp"></span><span class="ci-muted">${esc(t('stReadSize').replace('{n}', String(r.named.length + r.carried.length + r.are.length + r.taken.length)).replace('{c}', String(r.chars)))}</span></div><div class="ci-body">`
    + (r.named.some((x) => !x.meant) ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadNamed'))}</span>${r.named.filter((x) => !x.meant).map(mark).join('')}</div>` : '')
    + (r.named.some((x) => x.meant) ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadMeant'))}</span>${r.named.filter((x) => x.meant).map(mark).join('')}</div>` : '')
    + (r.carried.length ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadCarried'))}</span>${r.carried.map(mark).join('')}</div>` : '')
    + (r.are.length ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadAre'))}</span>${r.are.map((x) => `<span class="ci-muted">${esc(x.who)}:</span>${mark(x)}`).join('')}</div>` : '')
    + (r.taken.length ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadTaken'))}</span>${r.taken.map(mark).join('')}</div>` : '')
    + (r.left.length ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadLeft'))}</span>${r.left.map(mark).join('')}</div>` : '')
    + (r.raised.length ? `<div class="ci-chips"><span class="ci-muted">${esc(t('stReadRaised'))}</span>${r.raised.map(mark).join('')}</div>` : '')
    + `</div></div>`;
  const given = fold('st-reads', `${t('stReads')} · ${reads.length}`, reads.length ? `<div class="ci-muted">${esc(t('stReadsHint'))}</div>${reads.map(read).join('')}` : `<div class="ci-muted">${esc(t('stReadsNone'))}</div>`);
  const html = sec('cb-setting', t('cbSetting'), setting + given, tip('cbSettingTip'), 'ci-keep');
  const mount = (root: HTMLElement, pick: (id: string) => void) => {
    const c = root.querySelector<HTMLCanvasElement>('canvas.ci-cbgraph');
    // in the large window (this page's own markup): three steps out, the names written larger
    const inBig = !!c?.closest('.ci-big');
    if (c && S.focus) mountSettingGraph(c, inBig ? wide.g : small.g, { pick, fought: t('cbFought'), text: inBig ? 1.25 : 1 });
  };
  return { html, secs: [], big, mount };
}

/** The change a 战斗 page button makes (the engine keeps it as the player's own record); null: nothing to change. */
export function combatChange(b: HTMLElement, picked: ReadonlySet<string>): CombatChange | null {
  const act = b.dataset.act!, entity = b.dataset.entity || '';
  const box = b.closest('.ci-cbperson') as HTMLElement | null;
  const val = (sel: string) => ((box?.querySelector(sel) as HTMLInputElement | HTMLTextAreaElement | null)?.value || '').trim();
  let change: CombatChange | null = null;
  if (act === 'cb-fight-off') change = { fight: { ongoing: false } };
  else if (act === 'cb-fight-on') change = { fight: { ongoing: true, participants: [...picked] } };
  else if (act === 'cb-state-del') change = { status: { entity, text: b.dataset.text || '', removed: true } };
  else if (act === 'cb-state-add' && val('.cb-st-text')) change = { status: { entity, text: val('.cb-st-text'), count: val('.cb-st-count') ? Number(val('.cb-st-count')) : null, minutes: val('.cb-st-min') ? Number(val('.cb-st-min')) : null } };
  else if (act === 'cb-style-save') change = { style: { entity, style: { start: val('.cb-sty-start'), force: val('.cb-sty-force'), response: val('.cb-sty-response'), limit: val('.cb-sty-limit'), stop: val('.cb-sty-stop') } } };
  return change;
}
