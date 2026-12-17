// History graph views: the pack's canonical graph and the current playthrough's actual history.
// Pure SVG (no external libraries). Layout: a real time axis left→right (each box spans its event's
// start to end), swim lanes by classification (HARD / SOFT / FREE / 本局事件), greedy row packing inside lanes.
import type { LoadedPack } from '../game/pack';
import type { WorldState } from '../game/ledger';
import { formatTick, formatStoryTime, occurrenceTime, localTime, uniq, deltaText, type FactDelta } from '../kernel';
import { sceneRoot, segmentSceneChain } from '../runtime/scenes';
import { summaryLines } from '../game/summary';
import { getLang, t } from './i18n';

export type GStatus = 'occurred' | 'diverged' | 'omitted' | 'pending' | 'future' | 'unresolved' | 'unscheduled' | 'runtime';
export interface GNode {
  id: string;
  title: string;
  lane: 'HARD' | 'SOFT' | 'FREE' | 'RUNTIME';
  tick: number;
  /** End of the event's time window (defaults to tick). */
  tickHi?: number;
  /** Second line of the box (set by the renderer). */
  sub?: string;
  when: string;
  short?: string;
  summary: string;
  required?: string | null;
  arc?: string | null;
  status?: GStatus;
  origin?: string;
  detail?: string[];
  masked?: boolean;
  /** The player forced this event to complete ("强制完成"). */
  forced?: boolean;
  /** Shown under way in play; the result is not settled yet. */
  inProgress?: boolean;
  /** Linked by hand to story events (关联本局事件); undone like 强制完成. */
  linked?: boolean;
  /** Concluded by the player from the story (结束事件); undone like 强制完成. */
  concluded?: boolean;
  /** Its 已发生/已改变 was recorded from a chat message and can be re-examined. */
  reanalyzable?: boolean;
  /** A story beat or scene box (本局事件): the occurrences it shows. */
  members?: string[];
  /** After story entries (later developments of a closed event, merged by 重新分析). */
  afterStory?: number;
  /** The player marked this event 关注. */
  focused?: boolean;
  /** Time frames: the frame the event happens in (not the main one), its local start time and its color index. */
  frame?: { id: string; name: string; local: string; idx: number; linked: boolean };
}
export interface GEdge { from: string; to: string; kind: string; note?: string }
export interface GraphData {
  nodes: GNode[]; edges: GEdge[]; nowTick: number | null; arcs: { id: string; title: string }[]; origin?: { y: number; m: number; d: number } | null;
  /** Time frames (packs that have them): the frames for the legend, and the scene's frame now (current view). */
  frames?: { list: { id: string; name: string; idx: number }[]; now?: { id: string; name: string; local: string | null; main: boolean } | null };
}

const ORIGIN_KEYS = new Set(['player', 'gm', 'canon', 'offscreen', 'bootstrap', 'intervention']);
const originLabel = (o: string) => (ORIGIN_KEYS.has(o) ? t(`g_origin_${o}`) : o);
/** A text with {name} fields filled in. */
const tf = (key: string, vars: Record<string, string | number>) => t(key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

/** Canonical graph straight from the pack (Graph A). */
export function packGraph(L: LoadedPack, origin: { y: number; m: number; d: number } | null): GraphData {
  const nodes: GNode[] = [];
  const frameList = [...L.frames.frames.values()].map((f, idx) => ({ id: f.id, name: f.name, idx }));
  for (const ev of L.pack.events) {
    const ti = L.timeIndex.find((x) => x.id === ev.id);
    const fr = L.frames.frames.get(L.frames.eventFrame.get(ev.id) || '');
    const frame = fr ? { id: fr.id, name: fr.name, local: localTime(fr, ti ? ti.lo : 0), idx: frameList.findIndex((x) => x.id === fr.id), linked: fr.clock.kind === 'linked' } : undefined;
    nodes.push({
      frame,
      id: ev.id, title: ev.title, lane: ev.classification, tick: ti ? ti.lo : Number.NEGATIVE_INFINITY, tickHi: ti ? ti.hi : undefined,
      when: ti ? (ti.lo === ti.hi ? formatTick(ti.lo, origin) : `${formatTick(ti.lo, origin)} – ${formatTick(ti.hi, origin)}`) + ` · ${ev.when.label}` : ev.when.label,
      short: ti ? shortRange(ti.lo, ti.hi, origin) : ev.when.label,
      // a structured summary one section per line (the details panel keeps line breaks)
      summary: ev.sections ? summaryLines(ev.sections, /^zh/i.test(L.pack.language)).join('\n') : ev.summary, required: ev.required_description, arc: ev.arc_id,
      detail: [
        ...(frame ? [tf('g_frame', { name: frame.name, local: frame.local, until: ti && ti.hi > ti.lo ? tf('g_frameUntil', { t: localTime(fr!, ti.hi) }) : '' })] : []),
        ...(ev.outcomes.length ? [t('g_canonOutcome') + ev.outcomes.map((o) => `${name(L, o.entity_id)}.${o.predicate}=${JSON.stringify(o.value)}`).join(t('g_semi'))] : []),
        ...(ev.author_note ? [t('g_note') + ev.author_note] : []),
      ],
    });
  }
  // a time that is not known is "some time then": events of one afternoon share its window and are shown with it, and
  // with their place in the original order (live: five 大霸星祭 beats all "12:00–17:59" read as at the same time)
  const same = new Map<string, GNode[]>();
  for (const n of nodes) {
    const ti = L.timeIndex.find((x) => x.id === n.id);
    if (!ti || ti.exact) continue;
    n.short = `${n.short}${t('g_someTime')}`;
    const k = `${ti.lo}|${ti.hi}`;
    same.set(k, [...(same.get(k) || []), n]);
  }
  for (const ns of same.values()) if (ns.length > 1) ns.forEach((n, i) => { n.short = `${n.short} · ${tf('g_nth', { n: i + 1, of: ns.length })}`; });
  const edges: GEdge[] = L.pack.edges.map((e) => ({ from: e.from, to: e.to, kind: e.relation, note: e.note }));
  return { nodes, edges, nowTick: null, arcs: L.pack.arcs.map((a) => ({ id: a.id, title: a.title })), origin, ...(frameList.length ? { frames: { list: frameList } } : {}) };
}

/** Current playthrough (Graph B): canon statuses + runtime occurrences with actual causal links. */
export function currentGraph(L: LoadedPack, s: WorldState, origin: { y: number; m: number; d: number } | null, spoilers: boolean, digest: { id: string; title: string; summary: string; members: string[] }[] = []): GraphData {
  const now = s.clock.lo;
  const g = packGraph(L, origin);
  const occByPack = new Map<string, string[]>();
  for (const o of s.occurrences.values()) if (o.packEventId) occByPack.set(o.packEventId, [...(occByPack.get(o.packEventId) || []), o.occurrenceId]);
  for (const n of g.nodes) {
    const d = s.settled.get(n.id);
    const ti = L.timeIndex.find((x) => x.id === n.id);
    if (d) n.status = d.disposition;
    else if (!ti) n.status = 'unscheduled';
    else if (ti.lo > now) n.status = 'future';
    else if (ti.hi >= now) n.status = 'pending';
    else n.status = 'unresolved';
    if (d) {
      const occ = d.occurrenceId ? s.occurrences.get(d.occurrenceId) : undefined;
      const actual = occ?.outcome.length ? [t('g_actualOutcome') + occ.outcome.map((x) => (x.op === 'unset' ? `${name(L, x.entity_id, s)}.${x.predicate} ${t('g_unknownValue')}` : deltaText(x, (id) => name(L, id, s)))).join(t('g_semi'))] : [];
      if (occ?.origin === 'intervention') n.forced = true;
      if (occ?.linkedFrom?.length) n.linked = true;
      if (/^concluded by the player/.test(d.reason || '')) { n.concluded = true; n.forced = true; }
      // after story: what the story showed of it after it closed, not yet merged into the result (重新分析 merges it)
      const merged = new Set(occ?.linkedFrom || []);
      const after = [...s.occurrences.values()].filter((o) => o.afterOf === n.id && !merged.has(o.occurrenceId)).sort((a, b) => a.time.lo - b.time.lo);
      if (after.length) n.afterStory = after.length;
      n.detail = [t('g_status') + statusLabel(n.status), ...(occ ? [t('g_account') + occ.account, t('g_source') + originLabel(occ.origin)] : []), ...actual, ...after.map((o) => tf('g_after', { t: formatTick(o.time.lo, origin) }) + o.account), ...(n.detail || [])];
    } else {
      // shown under way in play, result not settled yet: judged when it ends
      const beats = [...s.occurrences.values()].filter((o) => o.inProgressOf === n.id).sort((a, b) => a.time.lo - b.time.lo);
      if (beats.length) n.inProgress = true;
      n.detail = [t('g_status') + (beats.length ? t('g_underWay') : statusLabel(n.status)), ...beats.map((o) => t('g_soFar') + o.account), ...(n.detail || [])];
    }
    if (!spoilers && (n.status === 'future' || n.status === 'pending')) {
      n.masked = true;
      n.title = n.lane === 'HARD' ? t('g_hardHidden') : '？？？';
      n.summary = t('g_futureHidden');
      n.required = n.lane === 'HARD' ? t('g_hidden') : null;
      n.detail = [t('g_status') + statusLabel(n.status)];
      n.frame = undefined;
    }
  }
  // runtime occurrences (actual play) that are not a canon event's own record; a scene chain
  // (occurrences that continue one another) is shown as one box
  // 整理本局事件: events in a digest episode are drawn as that episode's box
  const digestOf = new Map<string, (typeof digest)[number]>();
  for (const dg of digest) for (const m of dg.members) if (s.occurrences.has(m)) digestOf.set(m, dg);
  const chains = new Map<string, Array<typeof s.occurrences extends Map<string, infer V> ? V : never>>();
  for (const o of s.occurrences.values()) {
    if (o.packEventId || digestOf.has(o.occurrenceId)) continue;
    const root = sceneRoot(s.occurrences, o.occurrenceId);
    chains.set(root, [...(chains.get(root) || []), o]);
  }
  const outcomeText = (o: { outcome: FactDelta[] }) => o.outcome.map((d) => (d.op === 'unset' ? `${name(L, d.entity_id, s)}.${d.predicate} ${t('g_unknownValue')}` : deltaText(d, (id) => name(L, id, s))));
  const segments: [string, typeof s.occurrences extends Map<string, infer V> ? V[] : never, (typeof digest)[number]?][] = [];
  for (const [root, ms] of chains) {
    ms.sort((a, b) => a.time.lo - b.time.lo);
    segmentSceneChain(ms).forEach((seg, i) => segments.push([i === 0 ? root : seg[0].occurrenceId, seg]));
  }
  for (const dg of digest) {
    const ms = dg.members.map((m) => s.occurrences.get(m)!).filter((o) => o && digestOf.get(o.occurrenceId) === dg).sort((a, b) => a.time.lo - b.time.lo);
    if (ms.length) segments.push([`digest:${dg.id}`, ms, dg]);
  }
  const boxOf = new Map<string, string>();
  for (const [id, seg] of segments) for (const m of seg) boxOf.set(m.occurrenceId, id);
  for (const [root, members, dg] of segments) {
    const first = members[0];
    // an undated backstory sits just before its latest possible time, not across the whole range it may be in
    const lo = Math.min(...members.map((m) => (m.undated ? m.time.hi : m.time.lo))), hi = Math.max(...members.map((m) => m.time.hi));
    const span = members.length > 1 ? { lo, hi, precision: 'range' as const } : first.time;
    const when = members.length === 1 ? occurrenceTime(first, origin, getLang()) : formatStoryTime(span, origin);
    const outcomes = members.flatMap(outcomeText);
    g.nodes.push({
      id: root, title: dg ? dg.title + tf('g_parts', { n: members.length }) : members.length > 1 ? first.title + tf('g_parts', { n: members.length }) : first.title, lane: 'RUNTIME', tick: lo, tickHi: hi, when, short: shortRange(lo, hi, origin),
      summary: dg ? `${dg.summary}\n\n${members.map((m) => `· ${formatTick(m.time.lo, origin).split(' ')[1]} ${m.title}`).join('\n')}` : members.length > 1 ? members.map((m) => `${m.title}：${m.account}`).join('\n') : first.account,
      status: 'runtime', origin: first.origin, members: members.map((m) => m.occurrenceId),
      detail: [t('g_source') + uniq(members.map((m) => originLabel(m.origin))).join(t('g_sep')), ...(members.length > 1 && !dg ? [t('g_sameScene') + members.map((m) => `${formatTick(m.time.lo, origin).split(' ')[1]} ${m.title}`).join(' → ')] : []), ...(outcomes.length ? [t('g_actualOutcome') + outcomes.join(t('g_semi'))] : [])],
    });
  }
  // actual causal links (occurrence -> occurrence), mapped onto canon nodes / scene boxes where applicable
  const nodeOf = (occId: string) => { const o = s.occurrences.get(occId); return o?.packEventId || boxOf.get(occId) || sceneRoot(s.occurrences, occId); };
  const edgeSeen = new Set<string>();
  for (const o of s.occurrences.values()) for (const c of o.causes) {
    const from = nodeOf(c), to = nodeOf(o.occurrenceId);
    if (from === to || edgeSeen.has(`${from}>${to}`)) continue;
    edgeSeen.add(`${from}>${to}`);
    g.edges.push({ from, to, kind: 'cause', note: t('g_actualCause') });
  }
  if (!spoilers) {
    const hidden = new Set(g.nodes.filter((n) => n.masked && n.lane !== 'HARD').map((n) => n.id));
    g.nodes = g.nodes.filter((n) => !hidden.has(n.id));
    g.edges = g.edges.filter((e) => !hidden.has(e.from) && !hidden.has(e.to));
  }
  g.nowTick = now;
  void occByPack;
  return g;
}

function shortRange(lo: number, hi: number, origin: { y: number; m: number; d: number } | null): string {
  const a = formatTick(lo, origin).split(' ')[0], b = formatTick(hi, origin).split(' ')[0];
  const hm = (t: number) => formatTick(t, origin).split(' ')[1];
  if (a === b) return hi - lo >= 1439 ? a : `${a} ${hm(lo)}${hi > lo ? '–' + hm(hi) : ''}`;
  return `${a} ~ ${b.replace(/^(\d{4})-/, (m, y) => (a.startsWith(y) ? '' : m))}`;
}

/** A membership change as the table shows it: who joins (+) or leaves (−), or the leader. */
function memberChange(c: { what: 'members' | 'leader'; op: string; names: string[] }): string {
  const who = c.names.join('、');
  if (c.what === 'members') return c.op === 'add' ? `+${who}` : c.op === 'remove' ? `−${who}` : c.op === 'set' && c.names.length ? who : t('membersEmptied');
  return c.op === 'add' || c.op === 'set' ? `${t('membersLeader')} → ${who}` : c.op === 'remove' ? `${t('membersLeader')} −${who}` : `${t('membersLeader')} → ${t('membersNoLeader')}`;
}

function name(L: LoadedPack, id: string, s?: WorldState): string {
  return L.entities.get(id)?.name || s?.runtimeEntities.get(id)?.name || id;
}

export function statusLabel(st?: GStatus): string {
  const known = ['occurred', 'diverged', 'omitted', 'pending', 'future', 'unresolved', 'unscheduled', 'runtime'];
  return st ? (known.includes(st) ? t(`g_st_${st}`) : st) : '';
}

// ---------------------------------------------------------------------------------------------
// Layout + rendering

// Time axis: x is a monotone function of story time. Between consecutive event boundaries the
// distance grows with the logarithm of the gap, so hours stay readable next to decades while order
// and overlap stay exact. A box runs from its start to its end time; a box too narrow for its text
// shows the text beside it.
const NODE_H = 46, ROW_GAP = 10, LANE_PAD = 28, AXIS_H = 40, LEFT = 92, MIN_BAR = 10, UNK_W = 168;
const LANES: GNode['lane'][] = ['HARD', 'SOFT', 'FREE', 'RUNTIME'];
const laneLabel = (l: string) => t(`g_lane_${l}`);
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthLabel = (mo: number) => (getLang() === 'en' ? MONTHS_EN[mo - 1] : t('g_month').replace('{m}', String(mo)));

interface Placed extends GNode { x: number; y: number; w: number; inside: boolean; title2: string; sub2: string }

/** Pixels between two adjacent boundaries `dt` minutes apart. */
const gapPx = (dt: number) => (dt <= 0 ? 0 : 10 + 26 * Math.log2(1 + dt / 60));
const textW = (s: string, px: number) => [...s].reduce((a, c) => a + (/[\u0000-ÿ]/.test(c) ? px * 0.56 : px), 0);

export function timeScale(ticks: number[], x0: number): { x: (t: number) => number; end: number } {
  const bps = [...new Set(ticks.filter(Number.isFinite))].sort((a, b) => a - b);
  const xs: number[] = [];
  let x = x0;
  bps.forEach((t, i) => { if (i) x += gapPx(t - bps[i - 1]); xs.push(x); });
  const at = (t: number) => {
    if (!bps.length) return x0;
    if (t <= bps[0]) return xs[0] - gapPx(bps[0] - t);
    if (t >= bps[bps.length - 1]) return xs[xs.length - 1] + gapPx(t - bps[bps.length - 1]);
    let lo = 0, hi = bps.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (bps[m] <= t) lo = m; else hi = m; }
    return xs[lo] + ((t - bps[lo]) / (bps[hi] - bps[lo])) * (xs[hi] - xs[lo]);
  };
  return { x: at, end: xs.length ? xs[xs.length - 1] : x0 };
}

export function layout(g: GraphData): { placed: Placed[]; width: number; height: number; laneY: Record<string, [number, number]>; ticks: { x: number; label: string; major: boolean }[]; nowX: number | null; axisStart: number } {
  // events at the same time (several of one day whose order alone is known) are stacked in the order they come in —
  // the pack's order, which the nodes keep — never by title (live: "其中第 5/8 件" drawn above 4/8, 3/8, 6/8 …)
  const seq = new Map(g.nodes.map((n, i) => [n.id, i]));
  const sorted = [...g.nodes].sort((a, b) => a.tick - b.tick || (a.tickHi ?? a.tick) - (b.tickHi ?? b.tick) || LANES.indexOf(a.lane) - LANES.indexOf(b.lane) || seq.get(a.id)! - seq.get(b.id)!);
  const unknown = sorted.filter((n) => !Number.isFinite(n.tick));
  // undated background events sit in their own column left of the axis
  const unkRows = Math.max(...LANES.map((l) => unknown.filter((n) => n.lane === l).length), 0);
  const axisStart = LEFT + (unknown.length ? UNK_W + 40 : 0);
  const bounds = sorted.filter((n) => Number.isFinite(n.tick)).flatMap((n) => [n.tick, n.tickHi ?? n.tick]);
  if (g.nowTick !== null) bounds.push(g.nowTick);
  const sc = timeScale(bounds, axisStart + 10);
  const rowsByLane: Record<string, number[]> = { HARD: [], SOFT: [], FREE: [], RUNTIME: [] };
  const geo = new Map<string, { x: number; w: number; row: number; inside: boolean; title2: string; sub2: string }>();
  const unkIdx: Record<string, number> = { HARD: 0, SOFT: 0, FREE: 0, RUNTIME: 0 };
  for (const n of sorted) {
    const subRaw = n.sub || n.short || n.when.split(' · ')[0];
    if (!Number.isFinite(n.tick)) {
      const row = unkIdx[n.lane]++;
      geo.set(n.id, { x: LEFT, w: UNK_W, row, inside: true, title2: clip(n.title, 13), sub2: clip(subRaw, 26) });
      continue;
    }
    const x = sc.x(n.tick);
    const w = Math.max(MIN_BAR, sc.x(n.tickHi ?? n.tick) - x);
    const title2 = clip(n.title, 16), sub2 = clip(subRaw, 28);
    const need = Math.max(textW(title2, 12.5), textW(sub2, 10.5)) + 16;
    const inside = w >= need;
    const end = x + w + (inside ? 0 : 6 + need);
    const rows = rowsByLane[n.lane];
    let r = rows.findIndex((e) => e + 8 <= x);
    if (r < 0) { rows.push(0); r = rows.length - 1; }
    rows[r] = end;
    geo.set(n.id, { x, w, row: r, inside, title2, sub2 });
  }
  const laneY: Record<string, [number, number]> = {};
  let y = AXIS_H;
  for (const l of LANES) {
    if (!g.nodes.some((n) => n.lane === l)) { laneY[l] = [y, y]; continue; }
    const rows = Math.max(1, rowsByLane[l].length, unknown.length ? unkIdx[l] : 0);
    laneY[l] = [y, y + LANE_PAD + rows * (NODE_H + ROW_GAP)];
    y = laneY[l][1] + 6;
  }
  void unkRows;
  const placed: Placed[] = sorted.map((n) => { const p = geo.get(n.id)!; return { ...n, x: p.x, w: p.w, inside: p.inside, title2: p.title2, sub2: p.sub2, y: laneY[n.lane][0] + LANE_PAD / 2 + p.row * (NODE_H + ROW_GAP) }; });
  const ticks = axisTicks(g, sc, bounds);
  const nowX = g.nowTick !== null ? sc.x(g.nowTick) : null;
  const width = Math.max(sc.end, ...placed.map((p) => p.x + p.w + (p.inside ? 0 : 6 + textW(p.title2, 12.5) + 16))) + 60;
  return { placed, width, height: y + 10, laneY, ticks, nowX, axisStart };
}

/** Year / month / day / hour marks, as dense as the scale allows without overlapping labels. */
function axisTicks(g: GraphData, sc: { x: (t: number) => number }, bounds: number[]) {
  const out: { x: number; label: string; major: boolean }[] = [];
  if (!bounds.length) return out;
  const lo = Math.min(...bounds), hi = Math.max(...bounds);
  const origin = g.origin || null;
  const cands: { t: number; label: string; major: boolean }[] = [];
  const day0 = Math.floor(lo / 1440), day1 = Math.ceil(hi / 1440);
  if (origin) {
    // calendar: month starts (major, with the year at January / first) and day starts
    const base = Date.UTC(origin.y, origin.m - 1, origin.d);
    const dayOf = (d: number) => new Date(base + d * 86400000);
    let prevY = NaN;
    const span = day1 - day0;
    if (span > 4000) {
      for (let yr = dayOf(day0).getUTCFullYear(); yr <= dayOf(day1).getUTCFullYear() + 1; yr++) {
        const d = Math.round((Date.UTC(yr, 0, 1) - base) / 86400000);
        cands.push({ t: d * 1440, label: `${yr}`, major: true });
      }
    }
    for (let d = Math.max(day0, day1 - 20000); d <= day1; d++) {
      const dt = dayOf(d);
      const yr = dt.getUTCFullYear(), mo = dt.getUTCMonth() + 1, dd = dt.getUTCDate();
      if (dd === 1) { cands.push({ t: d * 1440, label: yr !== prevY ? `${yr}-${String(mo).padStart(2, '0')}` : monthLabel(mo), major: true }); prevY = yr; }
      else cands.push({ t: d * 1440, label: `${mo}/${dd}`, major: false });
    }
  } else {
    for (let d = Math.max(day0, day1 - 20000); d <= day1; d++) cands.push({ t: d * 1440, label: `D${d}`, major: d % 30 === 0 });
  }
  // hour marks inside days that are drawn wide enough
  for (let d = day0; d <= day1 && d - day0 < 2000; d++) {
    if (sc.x((d + 1) * 1440) - sc.x(d * 1440) < 240) continue;
    for (let h = 3; h < 24; h += 3) cands.push({ t: d * 1440 + h * 60, label: `${String(h).padStart(2, '0')}:00`, major: false });
  }
  // majors first, then minors in the free space; a label needs its own width to the next mark
  const placedX: { x: number; w: number }[] = [];
  const free = (x: number, w: number) => placedX.every((p) => x + w <= p.x || x >= p.x + p.w);
  for (const major of [true, false]) {
    for (const c of cands.filter((k) => k.major === major).sort((a, b) => a.t - b.t)) {
      const x = sc.x(c.t);
      const w = textW(c.label, 11) + 10;
      if (!free(x, w)) continue;
      placedX.push({ x, w });
      out.push({ x, label: c.label, major: c.major });
    }
  }
  return out.sort((a, b) => a.x - b.x);
}

/** 现在, with the scene's time frame when the pack has frames (and its local time in another frame). */
function nowLabel(g: GraphData): string {
  const f = g.frames?.now;
  if (!f) return t('g_now');
  return f.main ? `${t('g_now')} · ${f.name}` : `${t('g_now')} · ${f.name} ${f.local || ''}`.trim();
}

const clip = (s: string, n: number) => ([...s].length > n ? [...s].slice(0, n - 1).join('') + '…' : s);

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** The part of the graph to draw: a window in layout coordinates, and whether text is drawn (zoomed far out it is
 *  not: thousands of labels too small to read only make panning slow). */
export interface GraphView { x0: number; x1: number; y0: number; y1: number; detail: boolean }
export interface GraphLayout { g: GraphData; mode: 'pack' | 'current'; L: ReturnType<typeof layout>; pos: Map<string, Placed> }

/** Positions of every box (computed once per data change; drawing a window of it is cheap). */
export function graphLayout(g: GraphData, mode: 'pack' | 'current'): GraphLayout {
  // an event in another time frame shows its local time in the box (the axis keeps the main clock)
  const timeText = (n: GNode) => (n.frame ? (n.frame.linked ? `${n.frame.name} ${n.frame.local.split(' ')[0]}` : n.frame.name) : n.short || n.when.split(' · ')[0]);
  const g2 = { ...g, nodes: g.nodes.map((n) => ({ ...n, sub: mode === 'current' && n.status ? `${statusLabel(n.status)} · ${timeText(n)}` : timeText(n) })) };
  const L = layout(g2);
  return { g, mode, L, pos: new Map(L.placed.map((p) => [p.id, p])) };
}

/** The SVG's contents for a window of the layout (everything when no window is given). A very large pack (FGO: 3,747
 *  events, a 2.9 MB SVG) made the browser crawl when every box, label and link was in the page at once. */
export function graphContent(GL: GraphLayout, view?: GraphView | null): string {
  const { g, mode, L, pos } = GL;
  const v = view || { x0: -Infinity, x1: Infinity, y0: -Infinity, y1: Infinity, detail: true };
  const boxEnd = (n: Placed) => n.x + n.w + (n.inside || !v.detail ? 0 : 6 + Math.max(textW(n.title2, 12.5), textW(n.sub2, 10.5)) + 12);
  const shown = (n: Placed) => boxEnd(n) >= v.x0 && n.x <= v.x1 && n.y + NODE_H >= v.y0 && n.y <= v.y1;
  const lanes = LANES.filter((l) => L.laneY[l][1] > L.laneY[l][0]).map((l, i) => `<rect x="0" y="${L.laneY[l][0]}" width="${L.width}" height="${L.laneY[l][1] - L.laneY[l][0]}" class="cg-lane cg-lane-${i % 2}"/><text x="${Math.max(8, Math.min(v.x0 + 8, L.width - 120))}" y="${L.laneY[l][0] + 18}" class="cg-lane-label">${laneLabel(l)}</text>`).join('');
  const ticks = L.ticks.filter((tk) => tk.x >= v.x0 - 200 && tk.x <= v.x1).map((tk) => `<line x1="${tk.x}" y1="${AXIS_H - 6}" x2="${tk.x}" y2="${L.height}" class="cg-tick${tk.major ? ' cg-tick-major' : ''}"/><text x="${tk.x + 3}" y="${AXIS_H - 12}" class="cg-tick-label${tk.major ? ' cg-tick-major' : ''}">${esc(tk.label)}</text>`).join('')
    + (L.axisStart > LEFT && v.x0 <= L.axisStart ? `<text x="${LEFT}" y="${AXIS_H - 12}" class="cg-tick-label">${t('g_timeUnknown')}</text><line x1="${L.axisStart - 20}" y1="${AXIS_H - 6}" x2="${L.axisStart - 20}" y2="${L.height}" class="cg-tick cg-tick-major"/>` : '');
  // zoomed far out the links are a tangle too small to follow: boxes only
  const edges = !v.detail ? '' : g.edges.map((e) => {
    const a = pos.get(e.from), b = pos.get(e.to);
    if (!a || !b) return '';
    // a link is drawn when its span crosses the window
    if (Math.max(a.x + a.w, b.x + b.w) < v.x0 || Math.min(a.x, b.x) > v.x1 || Math.max(a.y, b.y) + NODE_H + 60 < v.y0 || Math.min(a.y, b.y) > v.y1) return '';
    const x1 = a.x + a.w, y1 = a.y + NODE_H / 2, x2 = b.x, y2 = b.y + NODE_H / 2;
    const dx = Math.max(40, Math.abs(x2 - x1) / 2);
    const d = x2 >= x1 ? `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` : `M${a.x + a.w / 2},${a.y + NODE_H} C${a.x + a.w / 2},${a.y + NODE_H + 60} ${b.x + b.w / 2},${b.y + NODE_H + 60} ${b.x + b.w / 2},${b.y + NODE_H}`;
    return `<path d="${d}" class="cg-edge cg-edge-${esc(e.kind)}" data-from="${esc(e.from)}" data-to="${esc(e.to)}" marker-end="url(#cg-arrow-${esc(e.kind)})"><title>${esc(e.kind)}${e.note ? '：' + esc(e.note) : ''}</title></path>`;
  }).join('');
  const clsOf = (n: Placed) => (mode === 'pack' ? `cg-c-${n.lane}` : `cg-c-${n.lane} cg-s-${n.status}`);
  // zoomed far out: one path per kind of box instead of one element per box. In SillyTavern every element added to
  // the page is seen by other observers; 12,000 of them blocked the page for seconds (the same SVG alone painted in a
  // frame). A click there zooms in on the box under the pointer.
  const far = () => {
    const groups = new Map<string, string[]>();
    for (const n of L.placed) if (shown(n)) groups.set(clsOf(n), [...(groups.get(clsOf(n)) || []), `M${n.x.toFixed(1)},${n.y}h${n.w.toFixed(1)}v${NODE_H}h${(-n.w).toFixed(1)}z`]);
    return [...groups].map(([cls, ds]) => `<g class="cg-far ${cls}"><path class="cg-agg" d="${ds.join('')}"/></g>`).join('');
  };
  const nodes = !v.detail ? far() : L.placed.filter(shown).map((n) => {
    const cls = clsOf(n);
    const tx = n.inside ? 8 : n.w + 6;
    const tc = n.inside ? '' : ' cg-out';
    const head = `<g class="cg-node ${cls}${n.inside ? '' : ' cg-narrow'}" data-id="${esc(n.id)}" transform="translate(${n.x},${n.y})"><rect width="${n.w}" height="${NODE_H}" rx="${Math.min(7, n.w / 2)}"/>`
      + (n.frame ? `<rect class="cg-frame cg-frame-${n.frame.idx % 8}" width="${n.w}" height="5" rx="2"/>` : '');
    const tip = `<title>${esc(n.title)} · ${esc(n.when)}${n.frame ? ` · ${esc(n.frame.name)} ${t('g_local')} ${esc(n.frame.local)}` : ''}</title></g>`;
    // a long bar repeats its title so it stays readable wherever it is in view (only the copies near the window)
    const repeats = n.inside && n.w > 1400 ? Array.from({ length: Math.floor((n.w - 400) / 1000) }, (_, k) => 8 + (k + 1) * 1000).filter((x) => n.x + x >= v.x0 - 1000 && n.x + x <= v.x1) : [];
    return head
      + (n.inside ? '' : `<rect class="cg-hit" x="${n.w}" width="${Math.max(textW(n.title2, 12.5), textW(n.sub2, 10.5)) + 12}" height="${NODE_H}"/>`)
      + `<text x="${tx}" y="18" class="cg-node-title${tc}">${esc(n.title2)}</text><text x="${tx}" y="36" class="cg-node-sub${tc}">${esc(n.sub2)}</text>`
      + repeats.map((x) => `<text x="${x}" y="18" class="cg-node-title">${esc(n.title2)}</text>`).join('')
      + tip;
  }).join('');
  const now = L.nowX !== null ? `<line x1="${L.nowX}" y1="0" x2="${L.nowX}" y2="${L.height}" class="cg-now"/><text x="${L.nowX + 4}" y="12" class="cg-now-label">${esc(nowLabel(g))}</text>` : '';
  const markers = ['enables', 'motivates', 'precedes', 'related', 'cause'].map((k) => `<marker id="cg-arrow-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="cg-arrow-${k}"/></marker>`).join('');
  return `<defs>${markers}</defs>${lanes}${ticks}${edges}${nodes}${now}`;
}

export function renderGraphSvg(g: GraphData, mode: 'pack' | 'current', view?: GraphView | null, GL?: GraphLayout): string {
  const lay = GL || graphLayout(g, mode);
  const L = lay.L;
  return `<svg class="cg-svg" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMinYMin meet" data-w="${L.width}" data-h="${L.height}" viewBox="0 0 ${Math.min(L.width, 1600)} ${L.height}">${graphContent(lay, view)}</svg>`;
}

/** Interactive panel controller (pan/zoom, selection, filters). */
export interface MembersView {
  now: { id: string; name: string; leader: string | null; members: string[]; status: string | null; statusSince?: string | null }[];
  changes: { when: string; event: string; org: string; what: 'members' | 'leader'; op: string; names: string[]; state: 'occurred' | 'diverged' | 'pending' | 'future' }[];
  hidden: number;
}

/** 常态 of the pack's people as the timeline shows them (see CanonEngine.natureView). */
export interface NatureView {
  people: { id: string; name: string; player?: boolean; mind?: { deliberation: string; sharpness: string; approach: string; thinks_hard_about?: string; pushed?: string; notices?: string; blind?: string; speaks?: string }; versions: { from: string | null; until: string | null; why?: string; habits: string; uses: string; others: string; limits: string; perceives?: { kinds: string[]; how?: string }; state: 'now' | 'ended' | 'later' }[]; }[];
  hidden: number;
}

/** 角色关系 as the timeline shows them (see CanonEngine.relationsView). */
type RelSide = { address?: { term: string; use: string; when?: string }[]; sees: string };
export interface RelationsView {
  rows: { a: string; b: string; player?: boolean; state: 'now' | 'later'; when: string | null; source?: string; bond: string; ended?: boolean; ab?: RelSide; ba?: RelSide; together?: string }[];
  hidden: number;
}

/** Forms of address as the panels show them: 「姐姐大人」（总是）；「那个笨蛋」（有时：跟别人提起他时）. */
export function addressText(list: { term: string; use: string; when?: string }[]): string {
  return list.map((f) => `「${f.term}」（${t('addrUse_' + f.use)}${f.when ? `：${f.when}` : ''}）`).join('；');
}

export class GraphPanel {
  el: HTMLElement;
  private data: { pack: GraphData | null; current: GraphData | null } = { pack: null, current: null };
  private mode: 'pack' | 'current' = 'current';
  private filter = { q: '', arc: '', lanes: new Set(['HARD', 'SOFT', 'FREE', 'RUNTIME']) };
  private vb = { x: 0, y: 0, w: 1600, h: 600 };
  private keepView = false;
  private followNow = false;
  private sig = '';
  private selected: string | null = null;
  /** `preview` names a library pack shown without a chat binding (only its canon reference view). */
  private getData: (spoilers: boolean) => { pack: GraphData | null; current: GraphData | null; spoilers: boolean; digested?: boolean; preview?: string };
  /** Called when the panel closes or the user leaves a library pack preview. */
  onPreviewEnd: (() => void) | null = null;
  private setSpoilers: (v: boolean) => void;
  private onEventAction: (act: 'force' | 'unforce' | 'focus' | 'digest' | 'undigest' | 'reanalyze' | 'conclude' | 'link-occurred' | 'link-diverged' | 'set-frame', id: string, ids?: string[]) => Promise<void>;
  private linkCandidates: (id: string) => { id: string; title: string; when: string }[];
  private armed: string | null = null;
  private showMembers = false;
  /** A preview has no game to act on: no game actions (force, link, digest...) are offered. */
  private preview = false;
  private acts() { return this.mode === 'current' && !this.preview; }
  /** The current layout and the window of it that is drawn (see graphContent). */
  private GL: GraphLayout | null = null;
  private drawn: GraphView | null = null;
  private redrawTimer: ReturnType<typeof setTimeout> | null = null;
  private dragged = false;
  private getMembers: (spoilers: boolean) => MembersView | null;
  private showNature = false;
  private getNature: (spoilers: boolean) => NatureView | null;
  private showRelations = false;
  private getRelations: (spoilers: boolean) => RelationsView | null;

  constructor(getData: GraphPanel['getData'], setSpoilers: (v: boolean) => void, onEventAction: GraphPanel['onEventAction'] = async () => undefined, linkCandidates: GraphPanel['linkCandidates'] = () => [], getMembers: GraphPanel['getMembers'] = () => null, getNature: GraphPanel['getNature'] = () => null, getRelations: GraphPanel['getRelations'] = () => null) {
    this.getData = getData;
    this.getRelations = getRelations;
    this.getMembers = getMembers;
    this.getNature = getNature;
    this.setSpoilers = setSpoilers;
    this.onEventAction = onEventAction;
    this.linkCandidates = linkCandidates;
    this.el = document.createElement('div');
    this.el.id = 'canon-graph-panel';
    this.el.className = 'canon-graph-panel';
    this.el.style.display = 'none';
    document.body.appendChild(this.el);
    this.el.addEventListener('click', (ev) => this.onClick(ev));
    this.el.addEventListener('input', (ev) => this.onInput(ev));
    this.el.addEventListener('change', (ev) => this.onInput(ev));
  }

  isOpen() { return this.el.style.display !== 'none'; }
  toggle(open?: boolean) {
    const o = open ?? !this.isOpen();
    this.el.style.display = o ? '' : 'none';
    if (o) this.refresh(); else this.onPreviewEnd?.();
  }

  refresh() {
    if (!this.isOpen()) return;
    const d = this.getData(false);
    this.data = { pack: d.pack, current: d.current };
    this.preview = !!d.preview;
    // a library pack seen without a world: only its canon reference view
    if (d.preview && !d.current) { this.mode = 'pack'; this.showMembers = false; this.showNature = false; this.showRelations = false; }
    if (!d.current && this.mode === 'current') this.mode = 'pack';
    const g0 = this.mode === 'pack' ? d.pack : d.current;
    const g = g0 ? this.applyFilter(g0) : null;
    // lay out and draw first: the legend lists the frames near the view
    const canvasHtml = this.showRelations ? this.relationsHtml(d.spoilers) : this.showNature ? this.natureHtml(d.spoilers) : this.showMembers ? this.membersHtml(d.spoilers) : !g ? `<div class="cg-empty">${t('graphNoData')}</div>` : this.firstSvg(g);
    const arcs = (d.pack?.arcs || []).map((a) => `<option value="${esc(a.id)}" ${a.id === this.filter.arc ? 'selected' : ''}>${esc(a.title)}</option>`).join('');
    this.el.innerHTML = `
      <div class="cg-head">
        <b>${t('graphTitle')}</b>${d.preview ? `<span class="cg-preview">${t('libViewing')}：${esc(d.preview)}</span><button class="menu_button" data-act="preview-exit">${t('libViewExit')}</button>` : ''}
        <div class="cg-tabs">
          <button class="menu_button ${this.mode === 'current' ? 'active' : ''}" data-mode="current" ${d.current ? '' : 'disabled'}>${t('graphCurrent')}</button>
          <button class="menu_button ${this.mode === 'pack' ? 'active' : ''}" data-mode="pack" ${d.pack ? '' : 'disabled'}>${t('graphPack')}</button>
        </div>
        <input class="text_pole cg-q" placeholder="${t('graphSearch')}" value="${esc(this.filter.q)}">
        <select class="text_pole cg-arc"><option value="">${t('graphAllArcs')}</option>${arcs}</select>
        ${LANES.map((l) => `<label class="cg-lanechk"><input type="checkbox" data-lane="${l}" ${this.filter.lanes.has(l) ? 'checked' : ''}>${laneLabel(l)}</label>`).join('')}
        ${d.preview ? '' : `<label class="cg-lanechk"><input type="checkbox" class="cg-spoil" ${d.spoilers ? 'checked' : ''}>${t('spoilers')}</label>`}
        ${this.acts() && d.current ? `<button class="menu_button cg-digest" data-act="digest" title="${esc(t('digestTip'))}">${t('digest')}</button>${d.digested ? `<button class="menu_button" data-act="undigest" title="${esc(t('undigestTip'))}">${t('undigest')}</button>` : ''}` : ''}
        ${this.mode === 'current' && d.current?.frames?.now ? this.frameSelect(d.current) : ''}
        ${d.preview && !d.current ? '' : `<button class="menu_button ${this.showMembers ? 'active' : ''}" data-act="members" title="${esc(t('membersTip'))}">${t('members')}</button>`}
        ${d.preview && !d.current ? '' : `<button class="menu_button cg-nature-btn ${this.showNature ? 'active' : ''}" data-act="nature" title="${esc(t('natureTip'))}">${t('nature')}</button>`}
        ${d.preview && !d.current ? '' : `<button class="menu_button cg-relations-btn ${this.showRelations ? 'active' : ''}" data-act="relations" title="${esc(t('relationsTip'))}">${t('relations')}</button>`}
        <button class="menu_button" data-act="fit">${t('graphFit')}</button>
        <button class="menu_button" data-act="close">✕</button>
      </div>
      <div class="cg-legend">${this.legend()}<span class="cg-flegend">${this.frameLegend()}</span><span class="cg-hint">${this.mode === 'pack' ? t('graphPackNote') : t('graphCurrentNote')}</span></div>
      <div class="cg-body">
        <div class="cg-canvas">${canvasHtml}</div>
        <div class="cg-detail"${this.showMembers || this.showNature || this.showRelations ? ' style="display:none"' : ''}><div class="cg-empty">${t('graphPick')}</div></div>
      </div>`;
    this.bindCanvas();
    if (this.selected) this.select(this.selected);
  }

  /** Re-render only when the underlying data changed; keeps viewport and selection. followNow: "now" moved, and the
   *  view goes with it (at the zoom it has). */
  refreshIfChanged(sig: string, opts: { followNow?: boolean } = {}) {
    if (sig === this.sig) return;
    this.sig = sig;
    if (!this.isOpen()) return;
    this.keepView = true;
    this.followNow = !!opts.followNow;
    this.refresh();
  }

  /** 组织成员: organizations now in this game, and the pack's membership changes (upcoming ones only with spoilers). */
  private membersHtml(spoilers: boolean): string {
    const m = this.getMembers(spoilers);
    if (!m) return `<div class="cg-empty">${t('graphNoData')}</div>`;
    const now = m.now.length
      ? `<table class="canon-table cg-members"><tr><th>${t('membersOrg')}</th><th>${t('membersLeader')}</th><th>${t('membersList')}</th><th>${t('membersStatus')}</th></tr>${m.now.map((o) => `<tr><td>${esc(o.name)}</td><td>${esc(o.leader || '—')}</td><td>${esc(o.members.join('、') || '—')}</td><td>${esc(o.status || '')}${o.statusSince ? ` <span class="cg-since">(${t('membersSince')} ${esc(o.statusSince)})</span>` : ''}</td></tr>`).join('')}</table>`
      : `<div class="cg-empty">${t('membersNone')}</div>`;
    const ch = m.changes.length
      ? `<table class="canon-table cg-members"><tr><th>${t('membersWhen')}</th><th>${t('membersEvent')}</th><th>${t('membersOrg')}</th><th>${t('membersChange')}</th><th></th></tr>${m.changes.map((c) => `<tr class="cg-mstate-${c.state}"><td>${esc(c.when)}</td><td>${esc(c.event)}</td><td>${esc(c.org)}</td><td>${esc(memberChange(c))}</td><td><span class="cg-key cg-s-${c.state}">${statusLabel(c.state as GStatus)}</span></td></tr>`).join('')}</table>`
      : '';
    return `<div class="cg-memberswrap"><h4>${t('membersNowTitle')}</h4>${now}<h4>${t('membersChangesTitle')}</h4>${ch || `<div class="cg-empty">${t('membersNoChanges')}</div>`}${m.hidden ? `<div class="cg-hint">${t('membersHidden').replace('{n}', String(m.hidden))}</div>` : ''}</div>`;
  }

  /** 常态: each person's versions, the one in force in this game marked; the search box filters by name. */
  private natureHtml(spoilers: boolean): string {
    const v = this.getNature(spoilers);
    if (!v) return `<div class="cg-empty">${t('graphNoData')}</div>`;
    if (!v.people.length) return `<div class="cg-empty">${t('natureNone')}</div>`;
    const q = this.filter.q.trim().toLowerCase();
    const people = v.people.filter((p) => !q || p.name.toLowerCase().includes(q));
    const field = (k: string, x: string) => (x.trim() ? `<div class="cg-nfield"><b>${t(k.startsWith('mind_') ? k : 'nature_' + k)}</b>${esc(x)}</div>` : '');
    const ver = (x: NatureView['people'][number]['versions'][number], player = false) => {
      const head = player ? t('naturePersona') : x.from ? t('natureFrom').replace('{e}', x.from) + (x.until ? t('natureUntil').replace('{e}', x.until) : '') : t('natureStart');
      return `<div class="cg-nver cg-nver-${x.state}"><div class="cg-nhead">${esc(head)} <span class="cg-key cg-nstate-${x.state}">${t('natureState_' + x.state)}</span>${x.why ? `<span class="cg-nwhy">${esc(x.why)}</span>` : ''}</div>${field('habits', x.habits)}${field('uses', x.uses)}${field('others', x.others)}${field('limits', x.limits)}${x.perceives?.kinds.length ? field('perceives', x.perceives.kinds.map((k) => t('perceive_' + k)).join('、') + (x.perceives.how ? `（${x.perceives.how}）` : '')) : ''}</div>`;
    };
    const mind = (m: NonNullable<NatureView['people'][number]['mind']>) => `<div class="cg-nver cg-nmind"><div class="cg-nhead">${t('mindTitle')} <span class="cg-key">${t('mindDelib_' + m.deliberation)} · ${t('mindSharp_' + m.sharpness)}</span></div>${(['approach', 'thinks_hard_about', 'pushed', 'notices', 'blind', 'speaks'] as const).map((k) => field('mind_' + k, m[k] || '')).join('')}</div>`;
    return `<div class="cg-memberswrap cg-naturewrap"><div class="cg-hint">${t('natureNote').replace('{n}', String(v.people.length))}</div>${people.map((p) => `<details class="cg-nperson"${people.length <= 3 ? ' open' : ''}><summary>${esc(p.name)}${p.player ? ` <span class="cg-hint">${t('naturePlayer')}</span>` : ''}${p.versions.length > 1 ? ` <span class="cg-hint">${t('natureVersions').replace('{n}', String(p.versions.length))}</span>` : ''}</summary>${p.versions.map((x) => ver(x, !!p.player)).join('')}${p.mind ? mind(p.mind) : ''}</details>`).join('')}${v.hidden ? `<div class="cg-hint">${t('natureHidden').replace('{n}', String(v.hidden))}</div>` : ''}</div>`;
  }

  /** 角色关系: a table, one row a relation — in force in this game now, or (spoilers) a pack stage still to come; the
   *  search box filters by name. */
  private relationsHtml(spoilers: boolean): string {
    const v = this.getRelations(spoilers);
    if (!v) return `<div class="cg-empty">${t('graphNoData')}</div>`;
    if (!v.rows.length) return `<div class="cg-empty">${t('relationsNone')}</div>`;
    const q = this.filter.q.trim().toLowerCase();
    const rows = v.rows.filter((r) => !q || r.a.toLowerCase().includes(q) || r.b.toLowerCase().includes(q));
    const side = (x?: RelSide) => (x ? `${x.address?.length ? `<span class="cg-hint">${esc(t('relAddress'))}${esc(addressText(x.address))}</span><br>` : ''}${esc(x.sees)}` : '');
    const when = (r: RelationsView['rows'][number]) => r.state === 'later'
      ? `<span class="cg-key cg-nstate-later">${t('natureState_later')}</span><br>${esc(r.when ? t('natureFrom').replace('{e}', r.when) : t('natureStart'))}`
      : `<span class="cg-key cg-nstate-now">${t(r.ended ? 'relationsEnded' : 'natureState_now')}</span><br>${esc(r.when ? t('relSince').replace('{t}', r.when) : t('relStart'))}${r.source && r.source !== 'pack' ? `<br>${t('relSource_' + r.source)}` : ''}`;
    const body = rows.map((r) => `<tr class="cg-mstate-${r.state}"><td>${esc(r.a)}${r.player ? ` <span class="cg-hint">${t('naturePlayer')}</span>` : ''}</td><td>${esc(r.b)}</td><td>${when(r)}</td><td>${esc(r.bond)}</td><td>${side(r.ab)}</td><td>${side(r.ba)}</td><td>${esc(r.together || '')}</td></tr>`).join('');
    return `<div class="cg-memberswrap"><div class="cg-hint">${t('relationsNote').replace('{n}', String(rows.length))}</div><table class="canon-table cg-members cg-relations"><tr><th>${t('relationsA')}</th><th>${t('relationsB')}</th><th>${t('relationsWhen')}</th><th>${t('relationsBond')}</th><th>${t('relationsAB')}</th><th>${t('relationsBA')}</th><th>${t('relationsTogether')}</th></tr>${body}</table>${v.hidden ? `<div class="cg-hint">${t('relationsHidden').replace('{n}', String(v.hidden))}</div>` : ''}</div>`;
  }

  /** 当前时空: the scene's time frame, changeable by hand when the reviewer missed a move between frames. */
  private frameSelect(g: GraphData): string {
    const now = g.frames!.now!;
    const opts = [{ id: 'main', name: now.main ? now.name : t('frameMain') }, ...g.frames!.list.map((f) => ({ id: f.id, name: f.name }))];
    return `<label class="cg-lanechk" title="${esc(t('frameTip'))}">${t('frameNow')} <select class="text_pole cg-frame-sel">${opts.map((o) => `<option value="${esc(o.id)}" ${o.id === now.id ? 'selected' : ''}>${esc(o.name)}</option>`).join('')}</select></label>`;
  }

  /** The frames of the boxes near the view (a pack with many frames — FGO has 21 — would fill rows with all of them). */
  private frameLegend(): string {
    const list = this.GL?.g.frames?.list || [];
    if (!list.length || !this.GL) return '';
    const v = this.drawn;
    const used = new Set(this.GL.L.placed.filter((n) => n.frame && (!v || (n.x + n.w >= v.x0 && n.x <= v.x1))).map((n) => n.frame!.id));
    return list.filter((f) => used.has(f.id)).map((f) => `<span class="cg-key cg-fkey cg-frame-${f.idx % 8}">${esc(f.name)}</span>`).join('');
  }

  private legend(): string {
    if (this.mode === 'pack') return `<span class="cg-key cg-c-HARD">HARD</span><span class="cg-key cg-c-SOFT">SOFT</span><span class="cg-key cg-c-FREE">FREE</span><span class="cg-ek cg-edge-enables">${t('g_rel_enables')}</span><span class="cg-ek cg-edge-motivates">${t('g_rel_motivates')}</span><span class="cg-ek cg-edge-precedes">${t('g_rel_precedes')}</span><span class="cg-ek cg-edge-related">${t('g_rel_related')}</span>`;
    return ['occurred', 'diverged', 'omitted', 'pending', 'future', 'runtime'].map((s) => `<span class="cg-key cg-s-${s}">${statusLabel(s as GStatus)}</span>`).join('') + `<span class="cg-ek cg-edge-cause">${t('g_rel_cause')}</span><span class="cg-ek cg-edge-enables">${t('g_rel_pack')}</span>`;
  }

  private applyFilter(g: GraphData): GraphData {
    const q = this.filter.q.trim().toLowerCase();
    const nodes = g.nodes.filter((n) => this.filter.lanes.has(n.lane) && (!this.filter.arc || n.arc === this.filter.arc) && (!q || `${n.title} ${n.summary}`.toLowerCase().includes(q)));
    const ids = new Set(nodes.map((n) => n.id));
    return { ...g, nodes, edges: g.edges.filter((e) => ids.has(e.from) && ids.has(e.to)) };
  }

  /** The view box for a new graph (near "now" in the current view, else at the beginning), and the SVG drawn for it. */
  private firstSvg(g: GraphData): string {
    this.GL = graphLayout(g, this.mode);
    const canvas = this.el.querySelector('.cg-canvas') as HTMLElement | null;
    const cw = canvas?.clientWidth || Math.max(600, (this.el.clientWidth || 1300) - 340), ch = canvas?.clientHeight || Math.max(400, (this.el.clientHeight || 800) - 120);
    const nowX = this.GL.L.nowX;
    if (!this.keepView) this.vb = { x: nowX !== null ? Math.max(0, nowX - cw * 0.6) : 0, y: 0, w: cw, h: ch };
    else if (this.followNow && nowX !== null) this.vb = { ...this.vb, x: Math.max(0, nowX - this.vb.w * 0.6) };
    this.followNow = false;
    this.drawn = this.windowFor();
    return renderGraphSvg(g, this.mode, this.drawn, this.GL);
  }

  /** The window to draw for the current view box: one view width on each side, so short pans need no redraw. */
  private windowFor(): GraphView {
    const svg = this.el.querySelector('.cg-svg') as SVGSVGElement | null;
    const scale = this.vb.w / (svg?.clientWidth || this.vb.w || 1);
    return { x0: this.vb.x - this.vb.w, x1: this.vb.x + 2 * this.vb.w, y0: this.vb.y - this.vb.h, y1: this.vb.y + 2 * this.vb.h, detail: scale <= 4 };
  }

  /** After panning or zooming: draw the new window when the view left the drawn one or the zoom changed the detail. */
  private scheduleRedraw() {
    if (this.redrawTimer) clearTimeout(this.redrawTimer);
    this.redrawTimer = setTimeout(() => {
      this.redrawTimer = null;
      const svg = this.el.querySelector('.cg-svg') as SVGSVGElement | null;
      if (!svg || !this.GL || !this.drawn) return;
      const want = this.windowFor();
      const d = this.drawn;
      const inside = this.vb.x >= d.x0 && this.vb.x + this.vb.w <= d.x1 && this.vb.y >= d.y0 && this.vb.y + this.vb.h <= d.y1;
      if (inside && want.detail === d.detail && this.vb.w * 3 >= d.x1 - d.x0 - 1) return;
      this.drawn = want;
      svg.innerHTML = graphContent(this.GL, want);
      const fl = this.el.querySelector('.cg-flegend');
      if (fl) fl.innerHTML = this.frameLegend();
      if (this.selected) this.highlight(this.selected);
    }, 120);
  }

  private bindCanvas() {
    const svg = this.el.querySelector('.cg-svg') as SVGSVGElement | null;
    if (!svg) return;
    const W = Number(svg.dataset.w), H = Number(svg.dataset.h);
    const canvas = this.el.querySelector('.cg-canvas') as HTMLElement;
    const cw = canvas.clientWidth || 1000, ch = canvas.clientHeight || 600;
    // the canvas size is known only now: correct the first view box to it (keeping its left edge)
    if (!this.keepView) this.vb = { x: this.vb.x, y: 0, w: cw, h: ch };
    this.keepView = false;
    const apply = () => { svg.setAttribute('viewBox', `${this.vb.x} ${this.vb.y} ${this.vb.w} ${this.vb.h}`); this.scheduleRedraw(); };
    apply();
    let drag: { x: number; y: number; vx: number; vy: number } | null = null;
    svg.addEventListener('mousedown', (e) => { this.dragged = false; if ((e.target as Element).closest('.cg-node')) return; drag = { x: e.clientX, y: e.clientY, vx: this.vb.x, vy: this.vb.y }; svg.classList.add('cg-grab'); });
    window.addEventListener('mouseup', () => { drag = null; svg.classList.remove('cg-grab'); });
    svg.addEventListener('mousemove', (e) => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) this.dragged = true;
      const k = this.vb.w / svg.clientWidth;
      this.vb.x = drag.vx - (e.clientX - drag.x) * k;
      this.vb.y = drag.vy - (e.clientY - drag.y) * k;
      apply();
    });
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { this.vb.x += (e.deltaX || e.deltaY) * (this.vb.w / svg.clientWidth); apply(); return; }
      const r = svg.getBoundingClientRect();
      const px = this.vb.x + ((e.clientX - r.left) / r.width) * this.vb.w;
      const py = this.vb.y + ((e.clientY - r.top) / r.height) * this.vb.h;
      const f = e.deltaY > 0 ? 1.15 : 1 / 1.15;
      const nw = Math.min(Math.max(this.vb.w * f, cw / 3), Math.max(W, cw) * 1.2);
      const nf = nw / this.vb.w;
      this.vb = { x: px - (px - this.vb.x) * nf, y: py - (py - this.vb.y) * nf, w: nw, h: this.vb.h * nf };
      apply();
    }, { passive: false });
    (this as unknown as { fit: () => void }).fit = () => {
      const k = Math.max(W / cw, H / ch, 1); // never zoom in beyond 1:1
      this.vb = { x: 0, y: 0, w: cw * k, h: ch * k }; apply();
    };
  }

  private onInput(ev: Event) {
    const tg = ev.target as HTMLInputElement;
    if (tg.classList.contains('cg-q')) { this.filter.q = tg.value; if (ev.type === 'change') { this.keepView = false; this.refresh(); } return; }
    if (tg.classList.contains('cg-arc')) { this.filter.arc = tg.value; this.keepView = true; this.refresh(); return; }
    if (tg.dataset.lane) { if (tg.checked) this.filter.lanes.add(tg.dataset.lane); else this.filter.lanes.delete(tg.dataset.lane); this.keepView = true; this.refresh(); return; }
    if (tg.classList.contains('cg-spoil')) { this.setSpoilers(tg.checked); this.keepView = true; this.refresh(); return; }
    if (tg.classList.contains('cg-frame-sel') && ev.type === 'change') { tg.disabled = true; void this.onEventAction('set-frame', tg.value).finally(() => { this.keepView = true; this.refresh(); }); }
  }

  private onClick(ev: Event) {
    const tg = ev.target as HTMLElement;
    const b = tg.closest('[data-mode],[data-act]') as HTMLElement | null;
    if (b?.dataset.mode) { this.mode = b.dataset.mode as 'pack' | 'current'; this.selected = null; this.refresh(); return; }
    if (b?.dataset.act === 'close') { this.toggle(false); return; }
    if (b?.dataset.act === 'preview-exit') { this.onPreviewEnd?.(); this.selected = null; this.keepView = false; this.refresh(); return; }
    if (b?.dataset.act === 'members') { this.showMembers = !this.showMembers; this.showNature = false; this.showRelations = false; this.keepView = true; this.refresh(); return; }
    if (b?.dataset.act === 'nature') { this.showNature = !this.showNature; this.showMembers = false; this.showRelations = false; this.keepView = true; this.refresh(); return; }
    if (b?.dataset.act === 'relations') { this.showRelations = !this.showRelations; this.showMembers = false; this.showNature = false; this.keepView = true; this.refresh(); return; }
    if (b?.dataset.act === 'fit') { (this as unknown as { fit?: () => void }).fit?.(); return; }
    if (b?.dataset.act === 'digest' || b?.dataset.act === 'undigest') {
      (b as HTMLButtonElement).disabled = true;
      if (b.dataset.act === 'digest') b.textContent = t('digestBusy');
      void this.onEventAction(b.dataset.act, '').finally(() => { this.keepView = true; this.refresh(); });
      return;
    }
    if (b?.dataset.act === 'linkopen') {
      const id = b.dataset.id!;
      const box = this.el.querySelector('.cg-linkpick') as HTMLElement | null;
      if (!box) return;
      if (box.innerHTML) { box.innerHTML = ''; return; }
      const cands = this.linkCandidates(id);
      box.innerHTML = cands.length
        ? `<div class="cg-linkhint">${esc(t('linkPick'))}</div>` + cands.map((c) => `<label class="cg-linkrow"><input type="checkbox" value="${esc(c.id)}"> <span class="cg-linkwhen">${esc(c.when)}</span> ${esc(c.title)}</label>`).join('') +
          `<div class="cg-linkbtns"><button class="menu_button" data-act="link-occurred" data-id="${esc(id)}" title="${esc(t('linkOccurredTip'))}">${t('linkOccurred')}</button><button class="menu_button" data-act="link-diverged" data-id="${esc(id)}" title="${esc(t('linkDivergedTip'))}">${t('linkDiverged')}</button></div>`
        : `<div class="cg-linkhint">${esc(t('linkNone'))}</div>`;
      return;
    }
    if (b && (b.dataset.act === 'link-occurred' || b.dataset.act === 'link-diverged')) {
      const ids = [...this.el.querySelectorAll('.cg-linkpick input:checked')].map((x) => (x as HTMLInputElement).value);
      if (!ids.length) { const h = this.el.querySelector('.cg-linkhint') as HTMLElement | null; if (h) h.textContent = t('linkPickFirst'); return; }
      (b as HTMLButtonElement).disabled = true;
      b.textContent = '…';
      void this.onEventAction(b.dataset.act as 'link-occurred' | 'link-diverged', b.dataset.id!, ids).finally(() => { this.keepView = true; this.refresh(); });
      return;
    }
    if (b?.dataset.act === 'focus') {
      (b as HTMLButtonElement).disabled = true;
      void this.onEventAction('focus', b.dataset.id!).finally(() => { this.keepView = true; this.refresh(); });
      return;
    }
    if (b && (b.dataset.act === 'force' || b.dataset.act === 'unforce' || b.dataset.act === 'reanalyze' || b.dataset.act === 'conclude')) {
      const id = b.dataset.id!, act = b.dataset.act;
      // two clicks: the first arms the button (no browser dialog), the second acts
      if (this.armed !== act + ':' + id) { this.armed = act + ':' + id; b.textContent = act === 'force' ? t('forceConfirm') : act === 'reanalyze' ? t('reanalyzeConfirm') : act === 'conclude' ? t('concludeConfirm') : t('unforceConfirm'); return; }
      this.armed = null;
      (b as HTMLButtonElement).disabled = true;
      b.textContent = '…';
      const members = act === 'reanalyze' ? this.data.current?.nodes.find((x) => x.id === id)?.members : undefined;
      void this.onEventAction(act as 'force' | 'unforce' | 'reanalyze' | 'conclude', id, members).finally(() => { this.keepView = true; this.refresh(); });
      return;
    }
    const node = tg.closest('.cg-node') as SVGGElement | null;
    if (node) { this.select(node.dataset.id!); return; }
    if (tg.closest('.cg-far') && !this.dragged) this.zoomTo(ev as MouseEvent);
  }

  /** Zoomed far out: zoom in on the box under the pointer (1:1) and select it. */
  private zoomTo(e: MouseEvent) {
    const svg = this.el.querySelector('.cg-svg') as SVGSVGElement | null;
    if (!svg || !this.GL) return;
    const r = svg.getBoundingClientRect();
    const px = this.vb.x + ((e.clientX - r.left) / r.width) * this.vb.w, py = this.vb.y + ((e.clientY - r.top) / r.height) * this.vb.h;
    const tol = (this.vb.w / r.width) * 3;
    const hit = this.GL.L.placed.find((n) => px >= n.x - tol && px <= n.x + n.w + tol && py >= n.y && py <= n.y + NODE_H);
    const cw = r.width, ch = r.height;
    this.vb = { x: Math.max(0, px - cw / 2), y: Math.max(0, py - ch / 2), w: cw, h: ch };
    svg.setAttribute('viewBox', `${this.vb.x} ${this.vb.y} ${this.vb.w} ${this.vb.h}`);
    this.scheduleRedraw();
    if (hit) setTimeout(() => this.select(hit.id), 200);
  }

  /** Marks the selected box and its links (again after a redraw of the window). */
  private highlight(id: string) {
    this.el.querySelectorAll('.cg-node.cg-sel').forEach((x) => x.classList.remove('cg-sel'));
    this.el.querySelectorAll('.cg-edge.cg-hl').forEach((x) => x.classList.remove('cg-hl'));
    this.el.querySelector(`.cg-node[data-id="${CSS.escape(id)}"]`)?.classList.add('cg-sel');
    this.el.querySelectorAll(`.cg-edge[data-from="${CSS.escape(id)}"], .cg-edge[data-to="${CSS.escape(id)}"]`).forEach((x) => x.classList.add('cg-hl'));
  }

  private select(id: string) {
    const g = this.mode === 'pack' ? this.data.pack : this.data.current;
    const n = g?.nodes.find((x) => x.id === id);
    if (!g || !n) return;
    this.selected = id;
    this.armed = null;
    this.highlight(id);
    const titleOf = (x: string) => g.nodes.find((k) => k.id === x)?.title || x;
    const ins = g.edges.filter((e) => e.to === id).map((e) => `← ${esc(titleOf(e.from))}（${esc(e.kind)}）`);
    const outs = g.edges.filter((e) => e.from === id).map((e) => `→ ${esc(titleOf(e.to))}（${esc(e.kind)}）`);
    (this.el.querySelector('.cg-detail') as HTMLElement).innerHTML = `
      <h3>${esc(n.title)}</h3>
      <div class="cg-badges"><span class="cg-key cg-c-${n.lane}">${n.lane === 'RUNTIME' ? t('g_lane_RUNTIME') : n.lane}</span>${n.status ? `<span class="cg-key cg-s-${n.status}">${statusLabel(n.status)}</span>` : ''}</div>
      <div class="cg-when">${esc(n.when)}</div>
      ${n.required ? `<div class="cg-req"><b>${t('g_required')}</b>${esc(n.required)}</div>` : ''}
      <p style="white-space:pre-line">${esc(n.summary)}</p>
      ${this.acts() && (n.lane === 'SOFT' || n.lane === 'FREE') && (n.status === 'future' || n.status === 'pending') ? `<button class="menu_button cg-focus${n.focused ? ' active' : ''}" data-act="focus" data-id="${esc(n.id)}" title="${esc(t('focusTip'))}">${n.focused ? t('unfocus') : t('focus')}</button>` : ''}
      ${this.acts() && n.lane !== 'RUNTIME' && n.status !== 'occurred' && n.status !== 'diverged' ? `<button class="menu_button cg-force" data-act="force" data-id="${esc(n.id)}">${t('force')}</button>` : ''}
      ${this.acts() && n.forced ? `<button class="menu_button cg-unforce" data-act="unforce" data-id="${esc(n.id)}">${n.concluded ? t('unconclude') : n.linked ? t('unlink') : t('unforce')}</button>` : ''}
      ${this.acts() && n.lane !== 'RUNTIME' && !n.forced && (n.inProgress || n.status === 'pending' || n.status === 'unresolved') ? `<button class="menu_button cg-conclude" data-act="conclude" data-id="${esc(n.id)}" title="${esc(t('concludeTip'))}">${t('conclude')}</button>` : ''}
      ${this.acts() && n.lane !== 'RUNTIME' && !n.forced ? `<button class="menu_button cg-linkopen" data-act="linkopen" data-id="${esc(n.id)}" title="${esc(t('linkTip'))}">${t('link')}</button><div class="cg-linkpick"></div>` : ''}
      ${this.mode === 'current' && n.reanalyzable && !n.forced ? `<button class="menu_button cg-reanalyze" data-act="reanalyze" data-id="${esc(n.id)}" title="${esc(t(n.members ? 'reanalyzeOccTip' : 'reanalyzeTip'))}">${t('reanalyze')}</button>` : ''}
      ${(n.detail || []).map((x) => `<div class="cg-line">${esc(x)}</div>`).join('')}
      ${ins.length || outs.length ? `<div class="cg-rel"><b>${t('g_relations')}</b><br>${[...ins, ...outs].join('<br>')}</div>` : ''}`;
  }
}
