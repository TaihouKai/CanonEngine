// What is to come of what happened: someone means to do something, or something will happen by itself, at some time,
// because of events (the records carry the changes; the reducer keeps them in record order). General: anyone, anything.
// A grudge is the consequence in which one holds something against one other and means to act on it (kind grudge:
// hostile, by its holder, to its target). What a game makes of one that comes (a scene, a fight) is its host's.
import type { ConsequenceChange, Id } from './types';
import { factAt, type KernelState } from './reducer';

/** One in force: the latest change of it, not over. since: when it began (the first change of this run of it). */
export interface Coming extends ConsequenceChange { since: number; recordId: string }

/** A grudge's id: one per holder and target, or with a key one of several of that pair. */
export const grudgeId = (holder: Id, target?: Id | null, key?: string) => `${holder}|${target ?? ''}${key === undefined ? '' : `|${key}`}`;

/** A change of something that stood before, with what was shown of it so far: who came, who was away and that its
 *  people met are things that happened, and a later change that does not repeat them takes nothing back (a program
 *  that reports one person and then another has reported both). Only for the same thing at the same time: one moved
 *  to another time starts anew. free: as it was, unless the change says. */
export function carried<C extends ConsequenceChange>(prev: ConsequenceChange, c: C): C {
  if (prev.over || c.over || prev.comes !== c.comes) return c;
  const both = (a?: Id[], b?: Id[]) => { const u = [...new Set([...(a || []), ...(b || [])])]; return u.length ? u : undefined; };
  const came = both(prev.came, c.came), away = both(prev.away, c.away), free = c.free ?? prev.free;
  return { ...c, ...(prev.met || c.met ? { met: true } : {}), ...(came ? { came } : {}), ...(away ? { away } : {}), ...(free ? { free } : {}) };
}

/** What is to come, in force at `tick`, in the order each first came up: the latest change of each (not over, not
 *  lapsed, not one whose doers are all dead). */
export function comingAt(state: KernelState, tick: number = state.clock.lo): Coming[] {
  const last = new Map<string, { c: KernelState['consequences'][number]; since: number }>();
  for (const c of state.consequences) {
    if (c.tick > tick) continue;
    const k = `${c.kind ?? ''}|${c.id}`;
    const prev = last.get(k);
    last.set(k, { c: prev ? carried(prev.c, c) : c, since: prev && !prev.c.over ? prev.since : c.tick });
  }
  const dead = (id: Id) => { const a = factAt(state, id, 'alive', { tick }); return a.known && a.value === false; };
  const out: Coming[] = [];
  for (const { c, since } of last.values()) {
    if (c.over || (c.lapses !== undefined && tick >= c.lapses) || (c.by.length && c.by.every(dead))) continue;
    const { seq: _s, tick: _t, ...change } = c;
    out.push({ ...change, since });
  }
  return out;
}

/** A grudge in force. comes: the earliest story time they come. */
export interface Grudge { holder: Id; target: Id | null; why: string; quote: string; comes: number; since: number; source: 'play' | 'ui'; recordId: string; key?: string; because?: string[] }

/** The grudges in force at `tick`, earliest first. target: only those held against that one (a grudge recorded
 *  without a target counts for whoever is asked about). */
export function grudgesNow(state: KernelState, tick: number = state.clock.lo, target?: Id): Grudge[] {
  return comingAt(state, tick).filter((c) => c.kind === 'grudge' && (target === undefined || !c.to.length || c.to[0] === target))
    .map((c) => ({ holder: c.by[0], target: c.to[0] ?? null, why: c.what, quote: c.quote || '', comes: c.comes, since: c.since, source: c.source || 'play', recordId: c.recordId,
      ...(c.key !== undefined ? { key: c.key } : {}), ...(c.because ? { because: c.because } : {}) }))
    .sort((a, b) => a.comes - b.comes);
}
