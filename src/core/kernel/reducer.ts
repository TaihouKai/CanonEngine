// Pure history replay, the kernel's part: a world + ordered ledger records -> the general state (ledger.ts: the whole).
// Occurrences are kept separate from fluent state; a later reversal never erases an occurrence.
import { applyCombat, emptyCombatState, type CombatState } from './confrontation';
import type { ConsequenceChange, RelationChange, TieInfo, FactDelta, FactValue, Id, LedgerRecord, Occurrence, RuntimeEntity, StoryTime } from './types';
import type { World } from './world';
import { normalizeValue, valuesEqual } from './values';
import { applyChange } from './delta';
import { applyNames, type NameEntry } from './names';

export interface Transition {
  tick: number;
  tickHi: number;
  seq: number;
  op: 'set' | 'unset';
  value?: FactValue;
  recordId: string;
  kind: LedgerRecord['kind'];
  /** An add/remove as it was given. Its value is the fact as it stands before it with this applied, and is worked
   *  out again when a change is put in at an earlier time (a record's time can lie before changes already there). */
  change?: { op: 'add' | 'remove'; value: FactValue };
  /** Over from this tick on (its effect said for how long, or until when); then the fact is what it was before. */
  end?: number;
  /** Over once this event is settled, if that comes before `end` (its window end). */
  untilEvent?: Id;
}

export interface OccurrenceEntry extends Occurrence {
  /** Who came to know of it later, and when (records' `learned`). */
  learned?: { who: Id; tick: number }[];
  /** Public from this time on (a record made it so): before it, known to those it was known to. */
  published?: number;
  recordId: string;
  seq: number;
  commitId: string;
  kind: LedgerRecord['kind'];
  sourceMessageIds: string[];
}

export interface TieEntry extends TieInfo { recordId: string; seq: number; tick: number }
export interface RelationEntry extends RelationChange { recordId: string; seq: number; tick: number }

/** A turning point of the world (a marker) settled: when, by which record, and whether it happened or was ruled out.
 *
 *  A marker is something the world's definition names ahead of time as a point other things hang on: a fact may hold
 *  until one is settled (in hospital until the discharge), a person's written nature or abilities may have a version
 *  from one on, two people's relation a stage from one on. The kernel knows nothing more about a marker than its id,
 *  the latest time it is over by (World.markers) and, once settled, this.
 *
 *  This is NOT the original story's "disposition". A history pack's events are one kind of marker, and a game on a
 *  pack keeps more about each settled one (occurred / diverged / omitted, the reason, the occurrence: ledger.ts
 *  Disposition, which extends this); the kernel reads none of that, only `happened`. */
export interface Settled { tick: number; seq: number; recordId: string; happened: boolean }

/** Settle a marker (the one place the table is written). The first settling stands unless `replace`. */
export function settle<S extends Settled>(state: { settled: Map<Id, S> }, marker: Id, s: S, replace = false): void {
  if (!replace && state.settled.has(marker)) return;
  state.settled.set(marker, s);
  // What lasted until this marker is over from its settling on. A set changed after that time stood on it (the
  // settling can come to be known later than the change): it is worked out again on what holds now.
  const facts = (state as Partial<KernelState>).facts, idle = (state as Partial<KernelState>).idleChanges;
  if (!facts || !idle) return;
  for (const [k, list] of [...facts]) {
    const upto = list.find((t) => t.untilEvent === marker);
    if (!upto || ![...list, ...(idle.get(k) || [])].some((t) => t.change && t.tick >= s.tick)) continue;
    rework(state as unknown as KernelState, k, null);
  }
}

/** The state the records give, as the kernel keeps it: nothing here knows of an original story, a player or a chat
 *  (ledger.ts adds what the session and its modules keep). */
export interface KernelState {
  packHash: string;
  facts: Map<string, Transition[]>;
  /** add/remove changes that change nothing where they stand (not part of a fact's history; one may come to change
   *  something when an earlier change is put in before it). */
  idleChanges: Map<string, Transition[]>;
  occurrences: Map<string, OccurrenceEntry>;
  /** The markers settled so far (see Settled). */
  settled: Map<Id, Settled>;
  /** The confrontation state (confrontation.ts), replayed in record order. */
  combat: CombatState;
  /** Who knows what about whom, as the records changed it (record order). */
  ties: TieEntry[];
  /** Relations between two people as the records set them (record order; see WorldIndex.relationNow). */
  relations: RelationEntry[];
  /** What is to come of what happened, as the records changed it (consequences.ts), grudges among them. */
  consequences: (ConsequenceChange & { recordId: string; seq: number; tick: number })[];
  runtimeEntities: Map<Id, RuntimeEntity & { recordId: string }>;
  /** 称呼: whom words of the story were found to mean, in record order (names.ts; WorldIndex.whoIs reads them). */
  names: NameEntry[];
  clock: StoryTime;
  /** The latest time of each marker of the world: an effect that holds until a marker is over by then. */
  eventEnds: Map<Id, number>;
  records: LedgerRecord[];
  recordById: Map<string, LedgerRecord>;
  lastSeq: number;
  /** This state is a projection of a ledger (knowing.ts): whose grounds it holds, as of when. Absent: the world. */
  view?: import('./knowing').Viewing;
}

export const factKey = (entity: Id, predicate: Id) => `${entity}|${predicate}`;
export const splitKey = (k: string) => { const i = k.indexOf('|'); return { entity_id: k.slice(0, i), predicate: k.slice(i + 1) }; };

export function emptyKernelState(world: World): KernelState {
  return {
    packHash: world.hash,
    facts: new Map(),
    idleChanges: new Map(),
    occurrences: new Map(),
    settled: new Map(),
    combat: emptyCombatState(),
    ties: [],
    relations: [],
    consequences: [],
    runtimeEntities: new Map(),
    names: [],
    clock: { lo: world.start, hi: world.start, precision: 'minute' },
    eventEnds: new Map([...world.markers].filter(([, by]) => Number.isFinite(by))),
    records: [],
    recordById: new Map(),
    lastSeq: 0,
  };
}

/** Apply one record's general part: facts, what happened, who knows what, relations, what is to come, who and what
 *  there is, names, the clock. Idempotent: re-applying the same recordId is a no-op (P16). */
export function applyKernel(state: KernelState, rec: LedgerRecord): void {
  if (state.recordById.has(rec.recordId)) return;
  state.recordById.set(rec.recordId, rec);
  state.records.push(rec);
  state.lastSeq = Math.max(state.lastSeq, rec.sequence);
  for (const m of rec.settles || []) settle(state, m.marker, { tick: rec.storyTime.lo, seq: rec.sequence, recordId: rec.recordId, happened: m.happened }, true);
  const tick = rec.storyTime.lo;
  for (const d of rec.factsSetOrUnset) applyDelta(state, d, rec, tick);
  applyCombat(state.combat, rec, tick);
  for (const occ of rec.occurrences || []) {
    if (state.occurrences.has(occ.occurrenceId)) continue;
    state.occurrences.set(occ.occurrenceId, {
      ...occ,
      recordId: rec.recordId,
      seq: rec.sequence,
      commitId: rec.commitId,
      kind: rec.kind,
      sourceMessageIds: rec.sourceRefs.map((s) => s.messageId),
    });
  }
  if (rec.tie) state.ties.push({ ...rec.tie, recordId: rec.recordId, seq: rec.sequence, tick });
  for (const r of rec.relations || []) state.relations.push({ ...r, recordId: rec.recordId, seq: rec.sequence, tick });
  for (const c of rec.consequences || []) state.consequences.push({ ...c, recordId: rec.recordId, seq: rec.sequence, tick });
  // a later Persona read describes the player (and the Persona's own people, groups, places) anew: it wins
  for (const re of rec.runtimeEntities || []) if (!state.runtimeEntities.has(re.id) || rec.kind === 'persona_seed') state.runtimeEntities.set(re.id, { ...re, recordId: rec.recordId });
  for (const r of rec.renames || []) {
    const re = state.runtimeEntities.get(r.id);
    if (re && re.name !== r.name) state.runtimeEntities.set(r.id, { ...re, name: r.name, aliases: [...new Set([...(re.aliases || []), re.name])].filter((x) => x !== r.name) });
  }
  applyNames(state.names, rec, tick);
  for (const l of rec.learned || []) {
    const o = state.occurrences.get(l.occurrenceId);
    if (o) state.occurrences.set(l.occurrenceId, { ...o, learned: [...(o.learned || []), ...l.who.map((who) => ({ who, tick }))], ...(l.public ? { published: Math.min(o.published ?? Infinity, tick) } : {}) });
  }
  // The committed clock moves only through time-advance/bootstrap records and never backwards;
  // flashbacks change scene framing, not the world clock.
  if ((rec.kind === 'time_advance' || rec.kind === 'initial_bootstrap') && rec.storyTime.lo >= state.clock.lo) {
    state.clock = { ...rec.storyTime };
  }
}

function applyDelta(state: KernelState, d: FactDelta, rec: LedgerRecord, tick: number) {
  const k = factKey(d.entity_id, d.predicate);
  const t: Transition = {
    tick,
    tickHi: rec.storyTime.hi,
    seq: rec.sequence,
    op: d.op === 'unset' ? 'unset' : 'set',
    value: d.op === 'set' ? normalizeValue(d.value) : undefined,
    recordId: rec.recordId,
    kind: rec.kind,
  };
  if (d.op === 'add' || d.op === 'remove') t.change = { op: d.op, value: d.value };
  if (d.op !== 'unset' && d.until && d.until !== 'lasting') {
    // Who holds an object does not end by the clock: it changes when the object changes hands. (A model filled in
    // minutes because every change must say how long; when they ran out, the object was "back" with whoever the
    // record before named, and a reply weeks later failed on it.) Until an event still ends it.
    if ('minutes' in d.until) { if (d.predicate !== HOLDER) t.end = tick + Math.max(1, Math.round(d.until.minutes)); }
    else { t.untilEvent = d.until.event; t.end = state.eventEnds.get(d.until.event); }
  }
  rework(state, k, t);
}

/** The changes of one fact put in order, with every add/remove from `first` on worked out again (first: a change
 *  just made, put in at its time; none: all of them — what they stood on has changed, a marker being settled). */
function rework(state: KernelState, k: string, first: Transition | null): void {
  // ordered by (tick, seq), with the changes that change nothing in their places
  const all = [...(state.facts.get(k) || []), ...(state.idleChanges.get(k) || []), ...(first ? [first] : [])].sort((a, b) => a.tick - b.tick || a.seq - b.seq);
  // add/remove apply to the fact as it stands at their time: to what holds then, among the changes before it — not to
  // the last change before it, which may have held only for a while and be over (a place avoided for an hour is not
  // avoided the next day, and what was so before that hour is so again). This one is worked out, and every one after
  // it: a set/unset between them does not shield a later one, since one that held for a while is over by then and
  // the later change stands on what was before it.
  const list: Transition[] = [], idle: Transition[] = [];
  const was = new Set(state.idleChanges.get(k) || []), at = first ? all.indexOf(first) : 0;
  const standing = (x: Transition) => { for (let j = list.length - 1; j >= 0; j--) if (!transitionOver(state, list[j], x.tick)) return list[j]; return undefined; };
  // (how long it holds: no end — until it is changed)
  const lastsAsLong = (cur: Transition | undefined, x: Transition) => !cur || (cur.end === undefined && !cur.untilEvent) || (x.end !== undefined && cur.end !== undefined && cur.end >= x.end && cur.untilEvent === x.untilEvent);
  for (let i = 0; i < all.length; i++) {
    const x = all[i];
    if (x.change && i >= at) {
      const cur = standing(x);
      const r = applyChange(cur && cur.op === 'set' ? cur.value : undefined, { ...x.change, entity_id: '', predicate: '' });
      // it changes nothing: the same members, for at least as long (one that makes what is there last longer does)
      if (r === 'same' && lastsAsLong(cur, x)) { idle.push(x); continue; }
      const value = r === 'same' ? (cur && cur.op === 'set' ? cur.value : undefined) : r.value;
      x.op = value === undefined ? 'unset' : 'set';
      x.value = value === undefined ? undefined : normalizeValue(value);
    } else if (x.change && was.has(x)) { idle.push(x); continue; }
    list.push(x);
  }
  if (list.length) state.facts.set(k, list); else state.facts.delete(k);
  if (idle.length) state.idleChanges.set(k, idle); else state.idleChanges.delete(k);
}

export interface Checkpoint { tick: number; seq?: number }

export interface FactAt {
  known: boolean;
  value?: FactValue;
  validFrom?: number;
  /** When what holds now is over (it was set for a while); absent: until it is changed. */
  endsAt?: number;
  supportRecordId?: string;
  /** Transitions whose uncertain time overlaps the checkpoint (reported, never silently resolved). */
  uncertain: Transition[];
}

/** Who holds an object (a pack's and a game's objects alike). */
export const HOLDER = 'holder';

/** A set-valued fact (an organization's members) given as a whole list by a model that read a text: the difference
 *  from the set as it stands. A set changes by who joins and who leaves; a whole list silently drops whoever the
 *  model forgot, so the caller reports the difference it is read as. */
export function setDifference(state: KernelState, entity: Id, predicate: Id, given: readonly Id[], cp?: Checkpoint): { joins: Id[]; leaves: Id[] } {
  const cur = factAt(state, entity, predicate, cp);
  const had: Id[] = cur.known && Array.isArray(cur.value) ? cur.value as Id[] : [];
  return { joins: given.filter((x) => !had.includes(x)), leaves: had.filter((x) => !given.includes(x)) };
}

/** Value of a fact at a checkpoint (tick, optional sequence bound). */
/** Whether a transition is over at a time: its end has come, or the event it lasted until is settled by then. */
export function transitionOver(state: KernelState, t: Transition, tick: number): boolean {
  if (t.end !== undefined && tick >= t.end) return true;
  const d = t.untilEvent ? state.settled.get(t.untilEvent) : undefined;
  return !!d && d.tick <= tick && d.tick >= t.tick;
}

/** Value of a fact at a checkpoint (tick, optional sequence bound; none: the current clock). A change that held only
 *  for a while is over at its end: the fact is then what the last change still holding made it. */
export function factAt(state: KernelState, entity: Id, predicate: Id, cp?: Checkpoint): FactAt {
  const list = state.facts.get(factKey(entity, predicate)) || [];
  const now = cp ? cp.tick : state.clock.lo;
  let cur: Transition | undefined;
  const uncertain: Transition[] = [];
  for (const t of list) {
    if (cp) {
      if (cp.seq !== undefined && t.seq > cp.seq) continue;
      if (t.tick > cp.tick) continue;
      if (t.tickHi > cp.tick && t.tick < cp.tick) uncertain.push(t);
    }
    if (transitionOver(state, t, now)) continue;
    cur = t;
  }
  if (!cur || cur.op === 'unset') return { known: false, uncertain, supportRecordId: cur?.recordId };
  const endsAt = cur.end !== undefined ? cur.end : undefined;
  return { known: true, value: cur.value, validFrom: cur.tick, supportRecordId: cur.recordId, uncertain, ...(endsAt !== undefined ? { endsAt } : {}) };
}

/** All transitions (history) of a fact, independent of the current value. */
export function factHistory(state: KernelState, entity: Id, predicate: Id): Transition[] {
  return [...(state.facts.get(factKey(entity, predicate)) || [])];
}
