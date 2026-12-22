// Due-event ordering, crossed-interval collection and deterministic default adjudication.
import { SUMMARY_LABELS, summarySection } from './summary';
export { SUMMARY_LABELS, summarySection };
import { type FactDelta, type Id, type LedgerRecord, type Occurrence, type StoryTime, applyChange, factAt, formatTick, newId } from '../kernel';
import { type Effect } from './types';
import { deltaMeets, effectToDelta, withOutcomes } from './effects';
import type { PackEvent, Condition } from './types';
import type { LoadedPack } from './pack';
import type { WorldState } from './ledger';
import { applyRecord, evalCondition, reduce, triLabel } from './ledger';

export interface Candidate { event: PackEvent; lo: number; hi: number }

/**
 * Collect every finite-time canonical event that is undisposed and whose interval intersects the
 * proposed advance (from, to]. Includes earlier undisposed windows (missed after a rebuild).
 * Independent of causal graph, scene, location and anchor relevance.
 */
export function crossedCandidates(pack: LoadedPack, state: WorldState, fromExclusive: number, toInclusive: number): Candidate[] {
  const out: Candidate[] = [];
  for (const t of pack.timeIndex) {
    if (t.lo > toInclusive) break;
    if (state.settled.has(t.id)) continue;
    if (t.hi <= fromExclusive && t.hi < pack.coverage.start) continue;
    out.push({ event: pack.events.get(t.id)!, lo: t.lo, hi: t.hi });
  }
  return out;
}

/** Is an event's window over at `tick`? The one answer for the bootstrap (history up to the start point), the gate
 *  (a HARD deadline reached) and the player's messages: the window's last minute counts as reached. */
export function isDue(window: { hi: number }, tick: number): boolean {
  return window.hi <= tick;
}

/** HARD events whose latest bound is reached by `toInclusive` and which have not occurred. */
export function hardDeadlinesReached(pack: LoadedPack, state: WorldState, toInclusive: number): Candidate[] {
  return crossedCandidates(pack, state, -Infinity, toInclusive).filter((c) => c.event.classification === 'HARD' && isDue(c, toInclusive));
}

/** The pending HARD events near `at`: one of the next two, or one whose window opens within two days. Their outcomes
 *  only they establish (the reply check refuses them otherwise; a fight is told so beforehand). */
export function nearHard(pending: Candidate[], at: number): Candidate[] {
  return pending.filter((c, i) => i < 2 || c.lo <= at + 2 * 1440);
}

/** The story's events under way now or starting within three hours, not yet over, nearest first (at most 12): what
 *  may be about here, and whom they bring. */
export function eventsOfNow(pack: LoadedPack, state: WorldState, tick = state.clock.lo): Id[] {
  return pack.timeIndex.filter((t) => t.lo <= tick + 180 && t.hi >= tick - 60 && state.settled.get(t.id)?.disposition !== 'occurred')
    .sort((a, b) => Math.abs(a.lo - tick) - Math.abs(b.lo - tick)).slice(0, 12).map((t) => t.id);
}

/** Pending HARD obligations ordered by deadline (compact register). */
export function pendingHard(pack: LoadedPack, state: WorldState): Candidate[] {
  return pack.timeIndex
    .filter((t) => pack.events.get(t.id)!.classification === 'HARD' && state.settled.get(t.id)?.disposition !== 'occurred')
    .map((t) => ({ event: pack.events.get(t.id)!, lo: t.lo, hi: t.hi }));
}

/** What a HARD event cannot happen without — its necessary preconditions, never its route (user 2026-12-19: the rain,
 *  the place, who else is there are not fixed; the world finds another way). Read from the pack, no model:
 *  - everyone and everything its outcomes are about: the subject of each outcome, and an entity given as its value
 *    (a death, a change of hands, someone learning something — the one handed the flash drive too);
 *  - the people of its cast the pack marks essential (the one who brings the result about: who strikes, takes, decides).
 *  Witnesses, companions and people only there are not needed. Things are objects, organizations and places. */
export function neededBy(pack: LoadedPack, ev: PackEvent): { people: Id[]; things: Id[] } {
  const ids: Id[] = [];
  for (const o of ev.outcomes) {
    ids.push(o.entity_id);
    const vt = pack.predicates.get(o.predicate)?.value_type;
    if (vt === 'entity_ref' && typeof o.value === 'string') ids.push(o.value);
    if (vt === 'entity_set' && Array.isArray(o.value)) ids.push(...o.value.filter((v): v is string => typeof v === 'string'));
  }
  for (const c of ev.cast || []) if (c.essential) ids.push(c.entity_id);
  const kind = (i: Id) => pack.entities.get(i)?.kind;
  const uniqIds = [...new Set(ids)];
  return { people: uniqIds.filter((i) => kind(i) === 'person'), things: uniqIds.filter((i) => ['object', 'organization', 'place'].includes(kind(i) || '')) };
}

/** The pending HARD event a change pre-empts: the change establishes that event's exact required value (as a change,
 *  not the value already holding) while the event is near (nearHard). Such a fact comes about by the event taking
 *  place, and by nothing before it. Other values of the same fact are ordinary story (someone's whereabouts changes
 *  long before a HARD event that later requires a particular one). The rule is the same whoever brings the change: a
 *  reply (the gate) or a program's own entries (establish). */
export function preempts(pack: LoadedPack, state: WorldState, d: FactDelta, at: number, pending: Candidate[] = pendingHard(pack, state)): Candidate | undefined {
  if (d.op === 'unset') return undefined;
  const cur = factAt(state, d.entity_id, d.predicate, { tick: Number.MAX_SAFE_INTEGER });
  if (applyChange(cur.known ? cur.value : undefined, d) === 'same') return undefined;
  return nearHard(pending, at).find((c) => c.event.outcomes.some((o) => o.entity_id === d.entity_id && o.predicate === d.predicate && deltaMeets(d, o)));
}

export interface Kept { who: Id; event: PackEvent; lo: number; hi: number; as: 'alive' | 'being' }

/** The fact that says something is no more: a person's `alive`, and for a thing (an object, an organization, a place)
 *  `exists`. Both are booleans a world declares when it has use for them; false is the end. */
export const ENDED = { alive: 'alive', being: 'exists' } as const;

/** Which of what the story still needs (kept) a change ends: it sets their fact of being (ENDED) false. */
export function ends(needed: readonly Kept[], d: FactDelta): Kept | undefined {
  if (d.op !== 'set' || d.value !== false) return undefined;
  return needed.find((k) => k.who === d.entity_id && ENDED[k.as] === d.predicate);
}

/** What the story still needs, until the first HARD event still to come that needs it (neededBy): people alive,
 *  things in being (ENDED: the facts that say so). Not people already dead (the event is then the forced route's matter) and not `except` (the
 *  player character). With the player's acts taken as attempts (上帝模式 off), whatever is attempted against them
 *  falls short. */
export function kept(pack: LoadedPack, state: WorldState, tick: number, except: readonly Id[] = []): Kept[] {
  const out = new Map<Id, Kept>();
  for (const c of pendingHard(pack, state).sort((a, b) => a.lo - b.lo || a.hi - b.hi)) {
    const { people, things } = neededBy(pack, c.event);
    for (const who of people) {
      if (out.has(who) || except.includes(who)) continue;
      const alive = factAt(state, who, 'alive', { tick });
      if (alive.known && alive.value === false) continue;
      out.set(who, { who, event: c.event, lo: c.lo, hi: c.hi, as: 'alive' });
    }
    for (const who of things) {
      if (out.has(who)) continue;
      // (a thing already gone is like someone already dead: the event is then the forced route's matter)
      const there = factAt(state, who, ENDED.being, { tick });
      if (there.known && there.value === false) continue;
      out.set(who, { who, event: c.event, lo: c.lo, hi: c.hi, as: 'being' });
    }
  }
  return [...out.values()];
}

/** The people of kept(): whom the story still needs alive. */
export function keptAlive(pack: LoadedPack, state: WorldState, tick: number, except: readonly Id[] = []): Kept[] {
  return kept(pack, state, tick, except).filter((k) => k.as === 'alive');
}

export function effectsToDeltas(effects: Effect[]): FactDelta[] {
  return effects.map(effectToDelta);
}

/** Explain which atomic terms of a condition are FALSE/UNKNOWN (for recorded dispositions). */
export function explainCondition(c: Condition, state: WorldState, pack: LoadedPack, tick: number): string[] {
  const out: string[] = [];
  const walk = (x: Condition) => {
    if ('all' in x) x.all.forEach(walk);
    else if ('any' in x) x.any.forEach(walk);
    else if ('not' in x) walk(x.not);
    else {
      const v = evalCondition(x, state, pack, { tick });
      if (v !== true) {
        if ('fact' in x) {
          const f = factAt(state, x.fact.entity_id, x.fact.predicate, { tick });
          out.push(`${x.fact.entity_id}.${x.fact.predicate} required ${JSON.stringify(x.fact.value)} but is ${f.known ? JSON.stringify(f.value) : 'UNKNOWN'} (${triLabel(v)})`);
        } else if ('occurred' in x) out.push(`occurred(${x.occurred}) is ${triLabel(v)}`);
      }
    }
  };
  walk(c);
  return out;
}

export interface AdjudicationProposal {
  eventId: Id;
  /** 'deterministic' = untouched canonical route; 'needs_model' = actual state requires adjudication. */
  mode: 'deterministic' | 'needs_model';
  precondition: 'TRUE' | 'FALSE' | 'UNKNOWN';
  explanation: string[];
  record?: Omit<LedgerRecord, 'sequence' | 'branchId' | 'commitId'>;
}

export function occurrenceWindow(c: Candidate, fromExclusive: number, toInclusive: number): StoryTime {
  const lo = Math.max(c.lo, Number.isFinite(fromExclusive) ? fromExclusive + 1 : c.lo);
  const hi = Math.min(c.hi, toInclusive);
  return { lo: Math.min(lo, hi), hi, precision: lo === hi ? 'minute' : 'range' };
}

/**
 * Deterministic default adjudication: if the original preconditions are TRUE against actual state
 * the original route applies; FALSE for FREE/SOFT records an omission with its reason; HARD or
 * UNKNOWN requires model adjudication (HARD can never be omitted).
 */
export function adjudicateDefault(pack: LoadedPack, state: WorldState, c: Candidate, when: StoryTime, origin: Occurrence['origin'] = 'offscreen'): AdjudicationProposal {
  const ev = c.event;
  const v = evalCondition(ev.canonical_preconditions, state, pack, { tick: when.lo });
  const precondition = triLabel(v);
  const explanation = v === true ? [] : explainCondition(ev.canonical_preconditions, state, pack, when.lo);
  if (v === true) {
    const occId = newId('occ');
    const deltas = effectsToDeltas(ev.canonical_effects);
    const occ: Occurrence = {
      occurrenceId: occId,
      title: ev.title,
      account: /^zh/i.test(pack.pack.language) ? `${ev.summary}（本分支中按原作路线发生。）` : `${ev.summary} (Occurred in this branch along its original route.)`,
      actors: ev.entity_ids,
      affected: ev.entity_ids,
      locations: ev.location_ids,
      time: when,
      outcome: deltas,
      causes: [],
      refPhrases: [ev.title],
      packEventId: ev.id,
      origin,
      visibility: ev.visibility,
    };
    return {
      eventId: ev.id,
      mode: 'deterministic',
      precondition,
      explanation,
      record: {
        recordId: newId('rec'),
        kind: 'canon_occurrence',
        storyTime: when,
        sourceRefs: [],
        factsSetOrUnset: deltas,
        eventOccurrenceIds: [occId],
        occurrences: [occ],
        visibility: ev.visibility,
        summary: `${ev.title}: occurred (original route)`,
        evidenceKind: 'adjudication',
        packEventId: ev.id,
        disposition: 'occurred',
        dispositionReason: 'original preconditions satisfied by actual state',
      },
    };
  }
  if (v === false && ev.classification !== 'HARD') {
    return {
      eventId: ev.id,
      mode: 'deterministic',
      precondition,
      explanation,
      record: {
        recordId: newId('rec'),
        kind: 'canon_disposition',
        storyTime: when,
        sourceRefs: [],
        factsSetOrUnset: [],
        eventOccurrenceIds: [],
        visibility: ev.visibility,
        summary: `${ev.title}: did not occur in this branch (${ev.classification})`,
        evidenceKind: 'adjudication',
        packEventId: ev.id,
        disposition: 'omitted',
        dispositionReason: 'original preconditions false: ' + explanation.join('; '),
      },
    };
  }
  return { eventId: ev.id, mode: 'needs_model', precondition, explanation };
}

/** The player forced a canon event to complete ("强制完成"): it occurs along its original route with its
 *  effects and HARD outcomes, whatever its preconditions say. A past window keeps its time; an open or
 *  future window is completed now (facts apply from the current time, the clock does not move). */
export function forcedCompletion(pack: LoadedPack, state: WorldState, eventId: Id, nowTick: number): Omit<LedgerRecord, 'sequence' | 'branchId' | 'commitId'> {
  const ev = pack.events.get(eventId);
  if (!ev) throw new Error(`unknown event ${eventId}`);
  const t = pack.timeIndex.find((x) => x.id === eventId);
  const when: StoryTime = !t || t.lo > nowTick ? { lo: nowTick, hi: nowTick, precision: 'minute' }
    : t.hi <= nowTick ? { lo: t.lo, hi: t.hi, precision: t.lo === t.hi ? 'minute' : 'range' }
    : { lo: t.lo, hi: nowTick, precision: t.lo === nowTick ? 'minute' : 'range' };
  const deltas = withOutcomes(effectsToDeltas(ev.canonical_effects), ev.outcomes);
  const zh = /^zh/i.test(pack.pack.language);
  const occId = newId('occ');
  const prior = state.settled.get(eventId);
  return {
    recordId: newId('rec'),
    kind: 'canon_occurrence',
    storyTime: when,
    sourceRefs: [],
    factsSetOrUnset: deltas,
    eventOccurrenceIds: [occId],
    occurrences: [{
      occurrenceId: occId, title: ev.title,
      account: zh ? `${ev.summary}（玩家在本局历史中强制完成。）` : `${ev.summary} (Forced to complete by the player.)`,
      actors: ev.entity_ids, affected: ev.entity_ids, locations: ev.location_ids, time: when, outcome: deltas, causes: [],
      refPhrases: [ev.title], packEventId: ev.id, origin: 'intervention', visibility: ev.visibility,
    }],
    visibility: ev.visibility,
    summary: `${ev.title}: occurred (forced by the player)`,
    evidenceKind: 'adjudication',
    packEventId: ev.id,
    disposition: 'occurred',
    dispositionReason: 'forced to complete by the player' + (prior ? ` (was ${prior.disposition})` : ''),
    override: true,
  };
}

/** "关联本局事件": the player says these story beats ARE this canonical event. "occurred" keeps the original
 *  result (its effects and outcomes apply); "diverged" keeps what play established. Recorded like 强制完成. */
export function linkedCompletion(pack: LoadedPack, state: WorldState, eventId: Id, beatIds: string[], disposition: 'occurred' | 'diverged'): Omit<LedgerRecord, 'sequence' | 'branchId' | 'commitId'> {
  const ev = pack.events.get(eventId);
  if (!ev) throw new Error(`unknown event ${eventId}`);
  const beats = beatIds.map((id) => state.occurrences.get(id)).filter(Boolean) as Occurrence[];
  if (!beats.length) throw new Error('no story events to link');
  const when: StoryTime = { lo: Math.min(...beats.map((b) => b.time.lo)), hi: Math.max(...beats.map((b) => b.time.hi)), precision: 'range' };
  const deltas = disposition === 'occurred' ? withOutcomes(effectsToDeltas(ev.canonical_effects), ev.outcomes) : [];
  const zh = /^zh/i.test(pack.pack.language);
  const uniqIds = (xs: string[]) => [...new Set(xs)];
  const occId = newId('occ');
  const prior = state.settled.get(eventId);
  const story = beats.map((b) => b.account || b.title).join(zh ? '；' : '; ');
  return {
    recordId: newId('rec'),
    kind: 'canon_occurrence',
    storyTime: when,
    sourceRefs: [],
    factsSetOrUnset: deltas,
    eventOccurrenceIds: [occId],
    occurrences: [{
      occurrenceId: occId, title: ev.title,
      account: zh ? `${story}（玩家关联：${disposition === 'occurred' ? '原作结果成立' : '结果与原作不同'}。）` : `${story} (Linked by the player: ${disposition === 'occurred' ? 'the original result holds' : 'the result differs from the original'}.)`,
      actors: uniqIds(beats.flatMap((b) => b.actors)), affected: uniqIds(beats.flatMap((b) => b.affected)), locations: uniqIds(beats.flatMap((b) => b.locations)),
      time: when, outcome: deltas, causes: beats.map((b) => b.occurrenceId),
      refPhrases: [ev.title], packEventId: ev.id, origin: 'intervention', visibility: ev.visibility, linkedFrom: beats.map((b) => b.occurrenceId),
    }],
    visibility: ev.visibility,
    summary: `${ev.title}: ${disposition} (linked by the player to ${beats.length} story event(s))`,
    evidenceKind: 'adjudication',
    packEventId: ev.id,
    disposition,
    dispositionReason: `linked by the player to: ${beats.map((b) => b.title).join('; ')}` + (prior ? ` (was ${prior.disposition})` : ''),
    override: true,
  };
}

/** Text of an event summary that describes its starting situation ("起因：…" / "Cause: …"), i.e. what the
 *  characters know and intend before it happens; falls back to the first sentence. */
/** The cause (起因) of an event, short: the structured trigger, else read from the text. */
export function causeOf(ev: PackEvent): string {
  const t = ev.sections?.trigger;
  if (!t) return situationOf(ev.summary);
  return t.length > 180 ? t.slice(0, 177) + '…' : t;
}

export function situationOf(summary: string): string {
  const m = summary.match(/(?:起因|Cause|Background)[：:]\s*([\s\S]*?)(?=(?:动机|背景|经过|结果|后续|影响|备注|Course|Result|What happened)[：:]|$)/i);
  let s = (m ? m[1] : summary.split(/(?<=[。！？.!?])\s*/)[0] || summary).trim();
  if (s.length > 180) s = s.slice(0, 177) + '…';
  return s;
}

/** Events the player marked 关注 that can still start: not settled, preconditions not FALSE, window not over,
 *  and opening within `lead` minutes. */
export function focusedLive(pack: LoadedPack, state: WorldState, ids: Id[], nowTick: number, lead = 24 * 60): { event: PackEvent; lo: number; hi: number }[] {
  const out: { event: PackEvent; lo: number; hi: number }[] = [];
  for (const t of pack.timeIndex) {
    if (!ids.includes(t.id) || state.settled.has(t.id) || t.hi < nowTick || t.lo > nowTick + lead) continue;
    const ev = pack.events.get(t.id)!;
    if (ev.classification === 'HARD') continue;
    if (triLabel(evalCondition(ev.canonical_preconditions, state, pack, { tick: Math.max(nowTick, t.lo) })) === 'FALSE') continue;
    out.push({ event: ev, lo: t.lo, hi: t.hi });
  }
  return out;
}

/** Non-HARD original events whose window opens within (now, now+horizon], not settled and still possible. */
export function upcomingRoute(pack: LoadedPack, state: WorldState, nowTick: number, horizon: number, limit = 6): { event: PackEvent; lo: number; hi: number }[] {
  const out: { event: PackEvent; lo: number; hi: number }[] = [];
  for (const t of pack.timeIndex) {
    if (t.lo > nowTick + horizon) break;
    if (t.lo <= nowTick || state.settled.has(t.id)) continue;
    const ev = pack.events.get(t.id)!;
    if (ev.classification === 'HARD') continue;
    if (triLabel(evalCondition(ev.canonical_preconditions, state, pack, { tick: t.lo })) === 'FALSE') continue;
    out.push({ event: ev, lo: t.lo, hi: t.hi });
    if (out.length >= limit) break;
  }
  return out;
}

/** Pre-start bootstrap for a new binding: baseline facts + canonical history through the start point. */
export function buildBootstrap(pack: LoadedPack, startTick: number): { records: Omit<LedgerRecord, 'sequence' | 'branchId' | 'commitId'>[]; unresolved: { eventId: Id; explanation: string[] }[]; pending: Id[] } {
  const records: Omit<LedgerRecord, 'sequence' | 'branchId' | 'commitId'>[] = [];
  const cs = pack.coverage.start;
  records.push({
    recordId: newId('rec'),
    kind: 'initial_bootstrap',
    storyTime: { lo: cs, hi: cs, precision: 'minute' },
    sourceRefs: [],
    factsSetOrUnset: pack.pack.initial_state.facts.map((f) => ({ op: 'set', entity_id: f.fact.entity_id, predicate: f.fact.predicate, value: f.fact.value })),
    eventOccurrenceIds: [],
    visibility: { mode: 'public', knower_ids: [] },
    summary: `Pack baseline at coverage start (${pack.pack.pack_id}@${pack.pack.pack_version})`,
    evidenceKind: 'bootstrap',
  });
  const unresolved: { eventId: Id; explanation: string[] }[] = [];
  const pending: Id[] = [];
  // Adjudicate chronologically on a scratch state.
  const scratch = reduce(pack, records.map((r, i) => ({ ...r, sequence: i + 1, branchId: 'bootstrap', commitId: 'bootstrap' })));
  let seq = records.length;
  for (const t of pack.timeIndex) {
    const ev = pack.events.get(t.id)!;
    if (isDue(t, startTick)) {
      const when: StoryTime = { lo: t.lo, hi: t.hi, precision: t.lo === t.hi ? 'minute' : 'range' };
      const p = adjudicateDefault(pack, scratch, { event: ev, lo: t.lo, hi: t.hi }, when, 'bootstrap');
      let rec = p.record;
      if (!rec && ev.classification === 'HARD') {
        // HARD canon before the start point is part of the authored baseline history.
        const occId = newId('occ');
        const deltas = effectsToDeltas(ev.canonical_effects);
        rec = {
          recordId: newId('rec'), kind: 'canon_occurrence', storyTime: when, sourceRefs: [], factsSetOrUnset: deltas,
          eventOccurrenceIds: [occId],
          occurrences: [{ occurrenceId: occId, title: ev.title, account: ev.summary, actors: ev.entity_ids, affected: ev.entity_ids, locations: ev.location_ids, time: when, outcome: deltas, causes: [], refPhrases: [ev.title], packEventId: ev.id, origin: 'bootstrap', visibility: ev.visibility }],
          visibility: ev.visibility, summary: `${ev.title}: HARD baseline occurrence by the start`, evidenceKind: 'bootstrap', packEventId: ev.id, disposition: 'occurred',
          dispositionReason: 'HARD event due by the binding start point (bootstrap assumption)',
        };
      }
      if (!rec) {
        unresolved.push({ eventId: ev.id, explanation: p.explanation });
        continue;
      }
      rec.evidenceKind = 'bootstrap';
      rec.summary = '[bootstrap] ' + rec.summary;
      records.push(rec);
      applyRecord(scratch, { ...rec, sequence: ++seq, branchId: 'bootstrap', commitId: 'bootstrap' });
    } else if (t.lo <= startTick) {
      // under way at the start point
      pending.push(ev.id);
    }
  }
  // Clock record at the start point.
  records.push({
    recordId: newId('rec'), kind: 'time_advance', storyTime: { lo: startTick, hi: startTick, precision: 'minute' }, sourceRefs: [], factsSetOrUnset: [],
    eventOccurrenceIds: [], visibility: { mode: 'public', knower_ids: [] }, summary: `Binding start at ${formatTick(startTick)}`, evidenceKind: 'bootstrap',
  });
  return { records, unresolved, pending };
}
