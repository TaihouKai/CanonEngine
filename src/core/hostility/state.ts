// 主动敌对 as this game has it: who holds a grudge against the player (from play and the panel: consequences of the
// ledger, kind grudge) and the dangers of
// the setting that came to the player, replayed in record order; and the dangers that belong where the player is.
// Pure: pack + replayed state in, answers out.
import { type SettingNode, type ConsequenceChange, type Grudge, type Id, type KernelState, type LedgerRecord, grudgeId, grudgesNow, factAt, aspectReader, aspectWritten } from '../kernel';
import type { LoadedPack } from '../game/pack';
import { type WorldState } from '../game/ledger';

// what 主动敌对 reads of a place or organization: its links into the setting (the dangers met there)
const READ = aspectReader(['setting'] as const);
const WRITTEN = aspectWritten(['setting'] as const);

/** A change as replayed (record order). */
export type Replayed<T> = T & { recordId: string; seq: number; tick: number };

/** This game's hostility changes (WorldState.hostility). */
export interface HostilityState { dangers: Replayed<{ node: Id; place: Id | null }>[] }

export const emptyHostilityState = (): HostilityState => ({ dangers: [] });

export function applyHostility(hs: HostilityState, rec: LedgerRecord, tick: number): void {
  const at = { recordId: rec.recordId, seq: rec.sequence, tick };
  if (rec.danger) hs.dangers.push({ ...rec.danger, ...at });
}

export { grudgesNow, type Grudge } from '../kernel';
/** The grudges in force that are held against a player character (one recorded with no target is the lead's). This
 *  module is the world coming for the player: a grudge one person of the world holds against another is the world's
 *  own — the kernel keeps it and a program reads it (query.grudges) — and nothing here comes of it. */
export function grudgesOnPlayers(index: { state: KernelState; playerIds: readonly Id[] }, tick: number = index.state.clock.lo): Grudge[] {
  return grudgesNow(index.state, tick).filter((g) => g.target === null || index.playerIds.includes(g.target));
}

/** A grudge against a player character as this module changes it: taken up, given a new time, or over. */
export interface GrudgeChange { holder: Id; /** with several player characters, the one it is held against */ target?: Id; why: string; quote: string; comes: number; ended?: 'avenged' | 'reconciled' | 'ui'; source: 'play' | 'ui' }
/** The change as the ledger has it: a hostile consequence by the holder to the target. */
export const grudgeChange = (g: GrudgeChange): ConsequenceChange => ({ id: grudgeId(g.holder, g.target), kind: 'grudge', what: g.why, by: [g.holder], to: g.target === undefined ? [] : [g.target], comes: g.comes, hostile: true,
  ...(g.ended ? { over: true, ended: g.ended } : {}), quote: g.quote, source: g.source });

/** Minutes of the day ("HH:MM"). */
const hm = (x: string) => { const [h, m] = x.split(':').map(Number); return h * 60 + m; };

/** Whether a danger's hours hold at `tick` (no hours: any time; from > to: across midnight). */
export function inHours(n: Pick<SettingNode, 'hours'>, tick: number): boolean {
  if (!n.hours) return true;
  const m = ((tick % 1440) + 1440) % 1440, a = hm(n.hours.from), b = hm(n.hours.to);
  return a < b ? m >= a && m < b : m >= a || m < b;
}


/** The dangers of the pack linked from these places or organizations now (in its versions), whose hours hold at
 *  `tick` (anyHour: at whatever hour), with where each comes from. */
export function dangersAt(L: LoadedPack, state: WorldState, from: Id[], tick: number, anyHour = false): { node: SettingNode; from: Id }[] {
  const out: { node: SettingNode; from: Id }[] = [];
  const seen = new Set<Id>();
  for (const e of from) for (const l of READ({ pack: L, state }, e).setting) {
    const n = L.setting.nodes.get(l.node);
    if (!n || n.kind !== 'danger' || seen.has(n.id)) continue;
    if (!anyHour && !inHours(n, tick)) continue;
    seen.add(n.id);
    out.push({ node: n, from: e });
  }
  return out;
}

/** The places and organizations the pack's dangers are linked from (the reviewer gets them, so where the player is can
 *  be named as one of them). */
export function dangerSources(L: LoadedPack): Id[] {
  const out = new Set<Id>();
  const src = { pack: L, state: { runtimeEntities: new Map(), settled: new Map() } };
  for (const id of L.entities.keys()) if ((WRITTEN(src, id).setting || []).some((l) => L.setting.nodes.get(l.node)?.kind === 'danger')) out.add(id);
  return [...out];
}
