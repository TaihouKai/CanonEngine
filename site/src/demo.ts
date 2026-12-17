// The site's live demo, built from the engine's own code (scripts/build-site.mjs bundles it): the example pack is
// validated and loaded as the engine loads it, its canon is replayed up to the story time the visitor picks (the
// bootstrap a new game runs), and the timeline window — the extension's own — shows the result, with its 组织成员
// and 常态 views. Nothing here reads the pack's format by itself, so the site follows the engine when packs change.
import { statsOf, type PackStats } from './stats';
import { settingDemo, type SettingDemo } from './setting';
export { loadSetting } from './setting';
import { validatePackText, buildBootstrap, reduce, GameIndex, WorldIndex, parseOriginLabel, formatTick, GraphPanel, packGraph, currentGraph, setLang, t, membershipView, natureView, type LoadedPack, type WorldState, type LedgerRecord, type NatureViewData, type PackValidationResult } from '../../src/core';

export type DemoStats = PackStats;
export interface Demo {
  stats: DemoStats;
  /** Everyone with a way of thinking or a nature, as the timeline's 常态 view lists them (spoilers on). */
  nature: NatureViewData;
  setLang(l: 'en' | 'zh'): void;
  /** The pack's setting graph, as a game at the end of its story has it. */
  setting: SettingDemo;
  /** The engine's own interface text, in the current language. */
  label(key: string): string;
  /** Shows the timeline of another example pack (by its url) in place of the one shown; its numbers. */
  show(url: string): Promise<DemoStats>;
}

const DAY = 1440;

/** Loads a pack as the engine loads it. */
async function loadPack(url: string) {
  const text = await (await fetch(url)).text();
  const r = validatePackText(text);
  if (!r.ok || !r.loaded) throw new Error('example pack failed validation: ' + r.errors.slice(0, 3).map((e) => `${e.path} ${e.message}`).join('; '));
  return r;
}

/** The canon replayed to a story time, as a game started then would have it. */
const worldAt = (L: LoadedPack, tick: number): { state: WorldState; idx: GameIndex } => {
  const boot = buildBootstrap(L, tick);
  const state = reduce(L, boot.records.map((x, i) => ({ ...x, sequence: i + 1, branchId: 'demo', commitId: 'demo' }) as LedgerRecord));
  return { state, idx: new GameIndex(L, state) };
};

/** Mounts the timeline window of a loaded pack into `host`, with a story-time slider in `controls`. */
function mountTimeline(L: LoadedPack, host: HTMLElement, controls: HTMLElement) {
  const origin = parseOriginLabel(L.pack.calendar.origin_label);
  WorldIndex.displayOrigin = origin;
  // the slider runs from the first dated arc after the prehistory to the end of the pack
  const starts = [...L.pack.arcs].map((a) => L.timeIndex.filter((t) => L.events.get(t.id)!.arc_id === a.id).map((t) => t.lo)).filter((x) => x.length).map((x) => Math.min(...x)).sort((a, b) => a - b);
  const lo = Math.max(L.coverage.start, starts.find((t) => t > -800 * DAY) ?? L.coverage.start);
  const hi = L.coverage.end;
  let tick = Math.min(hi, Math.max(lo, 30 * DAY));
  let world = worldAt(L, tick);

  const panel = new GraphPanel(() => {
    const pg = packGraph(L, origin); pg.nowTick = tick;
    const cur = currentGraph(L, world.state, origin, true); cur.nowTick = tick;
    return { pack: pg, current: cur, spoilers: true, preview: L.pack.title };
  }, () => undefined, async () => undefined, () => [], () => membershipView(world.idx, tick, origin, true), () => natureView(world.idx, true));
  host.appendChild(panel.el);
  panel.toggle(true);

  controls.innerHTML = `<input type="range" class="demo-time" min="${Math.floor(lo / DAY)}" max="${Math.ceil(hi / DAY)}" step="1" value="${Math.floor(tick / DAY)}"><output class="demo-date"></output>`;
  const slider = controls.querySelector('input')!, out = controls.querySelector('output')!;
  // the arc at a time: that of the last event begun by then (an arc can hold a flashback years before it, or after)
  const begun = L.timeIndex.filter((x) => Number.isFinite(x.lo)).map((x) => ({ lo: x.lo, arc: L.events.get(x.id)!.arc_id })).sort((a, b) => a.lo - b.lo);
  const titles = new Map(L.pack.arcs.map((a) => [a.id, a.title]));
  const arcAt = (t: number) => {
    let a = 0, b = begun.length - 1, hit = -1;
    while (a <= b) { const m = (a + b) >> 1; if (begun[m].lo <= t) { hit = m; a = m + 1; } else b = m - 1; }
    return hit >= 0 ? titles.get(begun[hit].arc) || '' : '';
  };
  const label = () => { const a = arcAt(tick); out.innerHTML = `<b>${formatTick(tick, origin).replace(/\s.*$/, '')}</b>${a ? `<span>${a.replace(/[<>&]/g, '')}</span>` : ''}`; };
  label();
  let timer: ReturnType<typeof setTimeout> | null = null;
  slider.addEventListener('input', () => {
    tick = Number(slider.value) * DAY;
    label();
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { WorldIndex.displayOrigin = origin; world = worldAt(L, tick); panel.refreshIfChanged(`${tick}`, { followNow: true }); }, 180);
  });
  return {
    setLang(l: string) { label(); panel.refreshIfChanged(`${tick}|${l}`); },
    remove() { if (timer) clearTimeout(timer); panel.el.remove(); controls.innerHTML = ''; },
  };
}

/** Loads the pack and mounts its timeline window into `host`, with a story-time slider in `controls`. `show`
 *  puts another example pack's timeline in its place (loaded once); the other panels keep the first pack. */
export async function startDemo(url: string, host: HTMLElement, controls: HTMLElement, lang: 'en' | 'zh'): Promise<Demo> {
  setLang(lang);
  const r = await loadPack(url);
  const L: LoadedPack = r.loaded!;
  const packs = new Map<string, Promise<PackValidationResult>>([[url, Promise.resolve(r)]]);
  let shown = mountTimeline(L, host, controls), current = url;

  const end = worldAt(L, L.coverage.end);
  WorldIndex.displayOrigin = parseOriginLabel(L.pack.calendar.origin_label);
  const all = natureView(end.idx, true);
  return {
    stats: statsOf(r),
    nature: all,
    setting: settingDemo(L, end.state),
    setLang(l) { setLang(l); shown.setLang(l); },
    label: (key) => t(key),
    async show(next) {
      if (!packs.has(next)) packs.set(next, loadPack(next));
      const got = await packs.get(next)!;
      if (current !== next) { shown.remove(); shown = mountTimeline(got.loaded!, host, controls); current = next; }
      return statsOf(got);
    },
  };
}
