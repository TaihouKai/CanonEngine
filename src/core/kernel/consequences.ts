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
 *  to another time starts anew. free, yields: as they were, unless the change says. */
export function carried<C extends ConsequenceChange>(prev: ConsequenceChange, c: C): C {
  if (prev.over || c.over || prev.comes !== c.comes) return c;
  const both = (a?: Id[], b?: Id[]) => { const u = [...new Set([...(a || []), ...(b || [])])]; return u.length ? u : undefined; };
  const came = both(prev.came, c.came), away = both(prev.away, c.away), free = c.free ?? prev.free, yields = c.yields ?? prev.yields;
  return { ...c, ...(prev.met || c.met ? { met: true } : {}), ...(came ? { came } : {}), ...(away ? { away } : {}), ...(free ? { free } : {}), ...(yields !== undefined ? { yields } : {}) };
}

/** The tellings something to come is made of as it stands at `tick`: each change of it since it was last made anew
 *  (carried puts them together: who came and who was away add up). What one of them shows was shown at one time;
 *  two of them are two times. */
export function tellingsAt(state: KernelState, id: string, tick: number = state.clock.lo): ConsequenceChange[] {
  let run: ConsequenceChange[] = [];
  for (const c of state.consequences) {
    if (c.tick > tick || c.kind === 'grudge' || c.id !== id) continue;
    const prev = run.at(-1);
    run = prev && !prev.over && !c.over && prev.comes === c.comes ? [...run, c] : [c];
  }
  return run;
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

/** How one thing that was to come ended, or that it stands: one for each time it was set for (moved to another time,
 *  the one before is `moved` and a new one begins; made again after it was over or had lapsed, a new one begins).
 *  state: standing (still to come, or in its time) — met (its people came together for it within its time: that is
 *  final, whatever was said of it later) — lapsed (its time ran out and they had not; said to have met only after
 *  that, it stays lapsed) — over (called off or settled before that; ended: how, when that was said) — moved (set
 *  for another time: movedTo) — void (all who were to do it, `by`, were dead when it would have ended: it ended when
 *  the last of them died, and a death after its time changes nothing of it).
 *  at: when it came to be so (standing: when it was first made) — never the time of asking. came, away, free: what
 *  was shown of who was there and who was not, and whose time it did not take, as it stood at the end. This is what
 *  the ledger was told, with nothing taken for granted: someone in neither `came` nor `away` was not shown either
 *  way. The lists are the caller's own: changing them changes nothing here. */
export interface Outcome { id: string; comes: number; lapses?: number; what: string; by: Id[]; to: Id[]; since: number;
  state: 'standing' | 'met' | 'lapsed' | 'over' | 'moved' | 'void'; at: number; came: Id[]; away: Id[]; free: Id[]; ended?: ConsequenceChange['ended']; movedTo?: number }

/** The outcomes of what was to come under one id (or of everything), as known at `tick`: in the order they began. */
export function outcomesAt(state: KernelState, tick: number = state.clock.lo, id?: string): Outcome[] {
  interface Run { c: ConsequenceChange; since: number; met?: number; closed?: { state: Outcome['state']; at: number; movedTo?: number } }
  const runs = new Map<string, Run[]>();
  for (const c of state.consequences) {
    if (c.tick > tick || c.kind === 'grudge' || (id !== undefined && c.id !== id)) continue;
    const list = runs.get(c.id) || [], last = list.at(-1);
    runs.set(c.id, list);
    // (its time had run out by then: what is said of it afterwards at the same time is still of it — who came, told
    // late; anything else begins a new one)
    const lapsed = (r: Run) => r.c.lapses !== undefined && c.tick >= r.c.lapses;
    const open = last && !last.closed && !(lapsed(last) && (c.over || c.comes !== last.c.comes)) ? last : undefined;
    if (!open) {
      // (said over with nothing standing: nothing began and nothing ended)
      if (c.over) continue;
      list.push({ c, since: c.tick, ...(c.met ? { met: c.tick } : {}) });
      continue;
    }
    if (c.over) { open.closed = { state: 'over', at: c.tick }; if (c.ended) open.c = { ...open.c, ended: c.ended }; continue; }
    if (c.comes !== open.c.comes) { open.closed = { state: 'moved', at: c.tick, movedTo: c.comes }; list.push({ c, since: c.tick, ...(c.met ? { met: c.tick } : {}) }); continue; }
    // (that they met, said only after its time had run out, is not taken: by then it had lapsed, and what was shown
    // of who came is still added)
    const late = lapsed(open);
    open.c = carried(open.c, late && c.met ? { ...c, met: undefined } : c);
    if (c.met && !late && open.met === undefined) open.met = c.tick;
  }
  const out: Outcome[] = [];
  for (const list of runs.values()) for (const r of list) {
    const c = r.c;
    // How it ended, by what came first. Its last moment: the one before it was called off, moved or lapsed, or the
    // time asked. All who were to do it dead at that moment: it was void from when the last of them died (not from
    // the time asked, and not undone by its time running out afterwards); someone dead only after its time changes
    // nothing of it.
    const until = r.closed?.at ?? (c.lapses !== undefined && tick >= c.lapses ? c.lapses : undefined), last = until !== undefined ? until - 1 : tick;
    const died = c.by.map((p) => { const a = factAt(state, p, 'alive', { tick: last }); return a.known && a.value === false ? a.validFrom ?? last : null; });
    const gone = c.by.length && died.every((d) => d !== null) ? Math.max(r.since, ...(died as number[])) : null;
    const end: { state: Outcome['state']; at: number; movedTo?: number } = r.met !== undefined && (gone === null || r.met <= gone) ? { state: 'met', at: r.met }
      : gone !== null ? { state: 'void', at: gone }
        : r.closed ?? (until !== undefined ? { state: 'lapsed', at: until } : { state: 'standing', at: r.since });
    out.push({ id: c.id, comes: c.comes, ...(c.lapses !== undefined ? { lapses: c.lapses } : {}), what: c.what, by: [...c.by], to: [...c.to], since: r.since, state: end.state, at: end.at,
      came: [...(c.came || [])], away: [...(c.away || [])], free: [...(c.free || [])], ...(end.state === 'over' && c.ended ? { ended: c.ended } : {}), ...(end.movedTo !== undefined ? { movedTo: end.movedTo } : {}) });
  }
  return out.sort((a, b) => a.since - b.since || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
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
