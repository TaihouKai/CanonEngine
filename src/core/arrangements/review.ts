// 约定 in the review of a reply: what someone undertakes for a later time (to meet, to come, to bring, to wait), read
// from the reply's own words, and what becomes of an arrangement that stands (called off, moved). The model reads;
// code takes only what the text bears out and the world can hold: people and a place that exist, a time that lies
// ahead, a person who is free then. Each becomes a consequence of the ledger (by: those who undertake it; to: whom it
// is with, and the place; comes, lapses), which is what the days of the world's people keep to and what stops time
// for a player character. Whether one with a player character took place is decided by code: its people were
// together in its time (met), or its time ran out without that (an occurrence: they waited, nobody came).
import { type Id, type Occurrence, type StoryTime, type Calendar, comingAt, dayNamed, newId, quoteInText, sha256, toTick, uniq, fromTick } from '../kernel';
import type { GameIndex } from '../game/game-index';
import type { RecordDraft } from '../runtime/types';

/** The review's part (evaluate): each thing proposed for a later time with how the one asked answers in the reply
 *  (only a yes is taken: asked to say which, the reviewer tells a question back from a yes; asked only for what was
 *  arranged, it returned the player character's request as arranged, 16 of 18 times measured), and what a reply does
 *  to an arrangement that stands. */
export interface ArrangementsEvalOut {
  arrangements?: { id?: string | null; status?: 'made' | 'changed' | 'called_off'; answer?: 'yes' | 'no' | 'open'; who?: string[]; with?: string[]; what?: string; place?: string | null;
    /** the day of the week the words name for it ("" none): code looks the day up by it */
    on?: string | null;
    at?: { day: number; minute: number } | null; until?: { day: number; minute: number } | null; quote?: string }[];
}

/** An arrangement that stands: a consequence of the ledger someone is to do (not a grudge), in force. by: who
 *  undertook it; to: whom it is with, and its place; place: that place (null: none said); from comes until lapses;
 *  met: its people have come together for it. */
export interface Arrangement { id: string; what: string; by: Id[]; to: Id[]; place: Id | null; comes: number; lapses?: number; met?: boolean }
/** Something proposed for a later time that the one asked has not answered yet (they asked back, hesitated, spoke of
 *  something else): kept from reply to reply while they are still with the player character and its time has not
 *  passed, so that a yes two messages later, which does not repeat the time and the place, finds them. */
export interface Proposal { ref: string; who: Id[]; with: Id[]; what: string; place: Id | null; at: number | null; until: number | null }
/** What a reply did to the arrangements: made or moved (as it now stands), or called off; quote: the words for it. */
export interface Arranged extends Arrangement { status: 'made' | 'changed' | 'called_off'; quote: string }

const placeOf = (index: GameIndex, ids: readonly Id[]): Id | null => ids.find((i) => index.entityExists(i) && index.entityKind(i) === 'place') ?? null;

/** The arrangements in force at a time (default: now), the soonest first. */
export function arrangementsNow(index: GameIndex, tick: number = index.state.clock.lo): Arrangement[] {
  return comingAt(index.state, tick).filter((c) => c.kind !== 'grudge' && c.by.length > 0)
    .map((c) => ({ id: c.id, what: c.what, by: c.by, to: c.to, place: placeOf(index, c.to), comes: c.comes, ...(c.lapses !== undefined ? { lapses: c.lapses } : {}), ...(c.met ? { met: true } : {}) }))
    .sort((a, b) => a.comes - b.comes || (a.id < b.id ? -1 : 1));
}

/** Whom the world has elsewhere within a time whatever is arranged (a fixed event of the original story), and whether
 *  they know of it by now. */
export type Elsewhere = (who: Id, from: number, to: number) => { what: string; from: number; to: number; known: boolean } | null;

/** Those an arrangement is by who do not come to it, as far as that shows at a time: its time has come, or they know
 *  by now that the world has them elsewhere. One who does not know yet still means to come: nothing is said of it. */
export function notComing(a: Arrangement, tick: number, scene: number, elsewhere: Elsewhere | undefined): { who: Id; what: string; from: number; to: number; due: boolean }[] {
  if (!elsewhere || a.met) return [];
  const due = a.comes <= tick;
  return a.by.flatMap((who) => { const e = elsewhere(who, a.comes, a.lapses ?? a.comes + scene); return e && (due || e.known) ? [{ who, what: e.what, from: e.from, to: e.to, due }] : []; });
}

/** The standing arrangements that concern these people, as the reviewer gets them (to call one off or move it, and
 *  not to make one twice); not_coming: who of those it is by the world has elsewhere then (at `tick`: see notComing). */
export function arrangementsForReview(index: GameIndex, people: readonly Id[], label: (tick: number) => string, tick: number = index.state.clock.lo, elsewhere?: Elsewhere): { id: string; who: string[]; what: string; at: string; time: { day: number; minute: number }; until?: string; not_coming?: string[] }[] {
  const set = new Set(people);
  return arrangementsNow(index).filter((a) => [...a.by, ...a.to].some((x) => set.has(x)))
    // (time: its time as the reviewer writes times, so that one moved by an hour is moved on its own day)
    .map((a) => {
      const out = notComing(a, tick, index.pack.calendar.scene, elsewhere).map((x) => `${index.entityName(x.who)}: from ${label(x.from)} to ${label(x.to)} at "${x.what}", a fixed event of the story`);
      return { id: a.id, who: a.by.map((x) => `${x} | ${index.entityName(x)}`), what: a.what, at: label(a.comes), time: fromTick(a.comes, index.pack.calendar), ...(a.lapses !== undefined ? { until: label(a.lapses) } : {}), ...(out.length ? { not_coming: out } : {}) };
    });
}

type Read = NonNullable<ArrangementsEvalOut['arrangements']>[number];
/** A day the words name by its day of the week is looked up by that name, not taken as the model counted it
 *  (kernel dayNamed); `until` moves with it. */
function byName<R extends Read>(r: R, from: number, cal: Calendar, note?: (text: string) => void): R {
  if (!r.on || !r.at || !Number.isInteger(r.at.day)) return r;
  const day = dayNamed(r.at.day, r.on, from, cal.origin, cal);
  if (day === r.at.day) return r;
  note?.(`arrangement: "${String(r.on).trim()}" is D${day}; the reading had D${r.at.day}`);
  return { ...r, at: { ...r.at, day }, ...(r.until && Number.isInteger(r.until.day) ? { until: { ...r.until, day: r.until.day + day - r.at.day } } : {}) };
}
const tickAt = (t: unknown, cal: Calendar): number | null => { const v = t as { day?: unknown; minute?: unknown } | null; return v && Number.isInteger(v.day) && Number.isInteger(v.minute) ? toTick(v as { day: number; minute: number }, cal) : null; };

/** Who undertakes something for which time in a reading, as the gate will take it: for the engine to find out,
 *  before the gate, what has those people then (and whether they know of it). */
export function arrangedTimes(read: NonNullable<ArrangementsEvalOut['arrangements']>, a: { calendar: Calendar; from: number }): { who: string[]; at: number; until: number }[] {
  const out: { who: string[]; at: number; until: number }[] = [];
  for (const r0 of read) {
    if (!r0 || typeof r0 !== 'object' || r0.status === 'called_off' || r0.answer !== 'yes') continue;
    const r = byName(r0, a.from, a.calendar), at = tickAt(r.at, a.calendar);
    if (at === null) continue;
    const until = tickAt(r.until, a.calendar);
    out.push({ who: (r.who || []).map((x) => String(x || '').trim()).filter(Boolean), at, until: until !== null && until > at ? until : at + a.calendar.scene });
  }
  return out;
}

/** The answers of the request about what was open (proposal_answer), put into the review's reading: for what was
 *  open only that request answers (the review's own entries naming it are dropped). Two things code decides, both
 *  seen live:
 *  - a yes does not stand when the review read, from the same people in the same reply, a refusal or a calling off
 *    (the player character took the proposal back, and "okay, off it is" was read as agreeing to it). Two readings
 *    that contradict each other make no commitment: the proposal is answered no;
 *  - the same words make one arrangement. The review, which is not told what was open, reads "Fine. Five, by the
 *    side door." as something new (and for today), while the request reads it as the yes to what was asked for
 *    tomorrow. The review's entry is the second reading of that yes when it is by the same people and cites the
 *    same words, or is for the same time of day: it is dropped. */
export function answersIntoReview(read: NonNullable<ArrangementsEvalOut['arrangements']>, open: readonly Proposal[],
  answers: readonly { id: string; answer: 'yes' | 'no' | 'open'; quote?: string | null; on?: string | null; at?: { day: number; minute: number } | null }[], cal: Calendar): NonNullable<ArrangementsEvalOut['arrangements']> {
  const byRef = new Map(open.map((p) => [p.ref, p]));
  const own = read.filter((x) => !x.id || !byRef.has(String(x.id)));
  const theirs = (x: (typeof read)[number], p: Proposal) => (x.who || []).some((w) => p.who.includes(w));
  const against = (p: Proposal) => own.some((x) => (x.status === 'called_off' || x.answer === 'no') && theirs(x, p));
  const taken = answers.filter((x) => byRef.has(x.id) && x.answer !== 'open').map((x) => {
    const answer = x.answer === 'yes' && against(byRef.get(x.id)!) ? 'no' as const : x.answer;
    return { id: x.id, status: 'made' as const, answer, quote: x.quote || '', ...(x.at && answer === 'yes' ? { at: x.at, ...(x.on ? { on: x.on } : {}) } : {}) };
  });
  const again = (x: (typeof read)[number]) => !x.id && x.status !== 'called_off' && x.answer === 'yes' && taken.some((y) => {
    const p = byRef.get(y.id)!;
    if (y.answer !== 'yes' || !theirs(x, p)) return false;
    const minute = y.at ? y.at.minute : p.at === null ? null : fromTick(p.at, cal).minute;
    return (!!x.quote && !!y.quote && (quoteInText(x.quote, y.quote) || quoteInText(y.quote, x.quote))) || (!!x.at && minute !== null && x.at.minute === minute);
  });
  return [...own.filter((x) => !again(x)), ...taken];
}

/** What is proposed and not yet answered, as the reviewer gets it (to say which one a yes or a no in this reply is to). */
export function proposalsForReview(index: GameIndex, open: readonly Proposal[], label: (tick: number) => string): { id: string; who: string[]; what: string; at?: string; place?: string }[] {
  return open.map((p) => ({ id: p.ref, who: p.who.map((x) => `${x} | ${index.entityName(x)}`), what: p.what, ...(p.at !== null ? { at: label(p.at) } : {}), ...(p.place ? { place: p.place } : {}) }));
}

const record = (st: StoryTime, summary: string, change: NonNullable<RecordDraft['consequences']>[number], extra: Partial<RecordDraft> = {}): RecordDraft => ({
  recordId: newId('rec'), kind: 'consequence', storyTime: st, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
  visibility: { mode: 'public', knower_ids: [] }, summary: summary.slice(0, 300), evidenceKind: 'direct', consequences: [change], ...extra,
});
const asChange = (a: Arrangement) => ({ id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, ...(a.lapses !== undefined ? { lapses: a.lapses } : {}) });

/** What had someone within a time that is past (an event of the original story that took place with them in it). */
export type Away = (who: Id, from: number, to: number) => { what: string } | null;

/** The arrangements with a player character whose time ran out within (from, to] without their people having come
 *  together: for each, what happened instead, as an occurrence those concerned know of. The one who undertook it
 *  kept to it and the player character did not come; unless the original story had them elsewhere at that time
 *  (`away`: a fixed event nobody saw coming took them): then they are the one who did not come, and it says why.
 *  Decided by code: no reply has to tell it. `index`: the world with what happened in that time already in it. */
export function missedRecords(index: GameIndex, from: number, to: number, when: (tick: number) => string, skip: ReadonlySet<string> = new Set(), away?: Away): RecordDraft[] {
  const players = new Set(index.playerIds), name = (id: Id) => index.entityName(id);
  const out: RecordDraft[] = [];
  for (const a of arrangementsNow(index, from)) {
    if (a.met || skip.has(a.id) || a.lapses === undefined || a.lapses > to || a.comes >= a.lapses) continue;
    // it still stood when its time ran out: one whose people died on the way did not wait (the index holds what
    // the world did within the time crossed)
    if (!arrangementsNow(index, a.lapses - 1).some((x) => x.id === a.id)) continue;
    const absent = a.to.filter((x) => players.has(x));
    if (!absent.length) continue;
    const people = uniq([...a.by, ...a.to.filter((x) => x !== a.place)]);
    const st: StoryTime = { lo: a.comes, hi: a.lapses, precision: 'minute' };
    const id = `missed:${a.id}:${a.comes}`;
    const taken = a.by.map((p) => ({ p, at: away?.(p, a.comes, a.lapses!) ?? null })).filter((x) => x.at), kept = a.by.filter((p) => !taken.some((x) => x.p === p));
    const why = taken.map((x) => `${name(x.p)} did not come: at that time ${name(x.p)} was at "${x.at!.what}".`).join(' ');
    const title = kept.length ? `${kept.map(name).join(', ')} waited; ${absent.map(name).join(', ')} did not come` : `${a.by.map(name).join(', ')} did not come: ${a.what}`;
    const visibility = { mode: 'restricted' as const, knower_ids: people };
    const occ: Occurrence = {
      occurrenceId: id, title, account: kept.length
        ? `It was arranged: ${a.what} (${when(a.comes)}). ${kept.map(name).join(', ')} kept to it${a.place ? ` at ${name(a.place)}` : ''} until ${when(a.lapses)}; ${absent.map(name).join(', ')} did not come, and sent no word.${why ? ` ${why}` : ''}`
        : `It was arranged: ${a.what} (${when(a.comes)}). It did not take place. ${why} ${a.by.map(name).join(', ')} sent no word beforehand.`,
      actors: kept.length ? kept : a.by, affected: absent, locations: a.place ? [a.place] : [], time: st, outcome: [], causes: [], refPhrases: [], origin: 'offscreen', visibility,
    };
    out.push({ recordId: newId('rec'), kind: 'world_event', storyTime: st, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [id], occurrences: [occ], visibility, summary: title.slice(0, 300), evidenceKind: 'direct' });
  }
  return out;
}

export function gateArrangements(ev: ArrangementsEvalOut, a: {
  index: GameIndex; text: string; userText: string; resolve: (x: string) => Id | null; isPerson: (id: Id) => boolean; isPlace: (id: Id) => boolean;
  sceneEnd: StoryTime; calendar: Calendar; playerIds: readonly Id[]; when: (tick: number) => string;
  /** who is with the player character in this reply (as it ends, and as the host told it began) */
  together: readonly Id[];
  /** what cannot be otherwise that has someone within a time and that they know of beforehand (the cast of a fixed
   *  event: a duty, an appointment; not what comes on them without warning) */
  held?: (who: Id, from: number, to: number) => { what: string; from: number; to: number } | null;
  /** what had someone within a time that is past (an event of the original story that took place with them in it) */
  away?: Away;
  /** a reply being written (a refusal sends it back); else what cannot stand is left out */
  draft: boolean;
  /** what was proposed before this reply and not yet answered */
  open?: readonly Proposal[];
}): { records: RecordDraft[]; violations: string[]; warnings: string[]; arranged: Arranged[]; proposed: Proposal[] } {
  const records: RecordDraft[] = [], violations: string[] = [], warnings: string[] = [], arranged: Arranged[] = [];
  const from = a.index.state.clock.lo, now = Math.max(a.sceneEnd.lo, from);
  const name = (id: Id) => a.index.entityName(id);
  const standing = new Map(arrangementsNow(a.index, from).map((x) => [x.id, x]));
  const players = new Set(a.playerIds), here = new Set(a.together);
  const ids = (list: unknown) => uniq((Array.isArray(list) ? list : []).map((x) => a.resolve(String(x || '').trim())).filter((x): x is Id => !!x));
  const tickOf = (t: unknown) => tickAt(t, a.calendar);
  const sameSet = (x: readonly Id[], y: readonly Id[]) => x.length === y.length && x.every((p) => y.includes(p));
  const openBefore = a.open || [];
  const every = (ev.arrangements || []).filter((r) => r && typeof r === 'object').map((r) => byName(r, from, a.calendar, (w) => warnings.push(w))).map((r) => {
    const quote = String(r.quote || '').trim(), ref = r.id ? String(r.id).trim() : '';
    return { r, quote, old: ref ? standing.get(ref) : undefined, prop: ref ? openBefore.find((p) => p.ref === ref) : undefined, ref, status: r.status || 'made', label: String(r.what || r.id || quote).slice(0, 60) };
  });
  // ---- proposed and not answered: carried to the next reply while those asked are still here and its time is ahead ----
  const answered = new Set(every.filter((x) => x.prop && (x.r.answer === 'yes' || x.r.answer === 'no')).map((x) => x.prop!.ref));
  const proposed = new Map<string, Proposal>();
  for (const p of openBefore) if (!answered.has(p.ref) && (p.at === null || p.at > now) && p.who.some((w) => here.has(w))) proposed.set(p.ref, p);
  for (const x of every) {
    if (x.status === 'called_off' || x.old || x.r.answer !== 'open') continue;
    const who = (x.r.who?.length ? ids(x.r.who).filter((p) => a.isPerson(p)) : x.prop?.who || []).filter((p) => !players.has(p));
    const what = String(x.r.what || x.prop?.what || '').trim().slice(0, 200);
    if (!who.length || !what) continue;
    const at = tickOf(x.r.at) ?? x.prop?.at ?? null;
    if (at !== null && at <= now) continue;
    const placeGiven = x.r.place ? a.resolve(String(x.r.place).trim()) : null;
    const place = placeGiven && a.isPlace(placeGiven) ? placeGiven : x.prop?.place ?? null;
    const until = tickOf(x.r.until) ?? x.prop?.until ?? null;
    const ref = x.prop?.ref ?? `prop.${sha256(`${[...who].sort().join(',')}|${at ?? ''}|${place ?? ''}`).slice(0, 10)}`;
    proposed.set(ref, { ref, who, with: x.r.with?.length ? ids(x.r.with).filter((p) => !who.includes(p)) : x.prop?.with || [], what, place, at, until: until !== null && at !== null && until > at ? until : null });
  }
  const read = every.filter((x) => x.status === 'called_off' || x.r.answer === 'yes').filter((x) => {
    // their own words bear it out: an arrangement is made, moved or called off in the reply (the player's message
    // asks). One with a player character is also off when the player character says so: that is theirs to say
    if (x.quote && quoteInText(x.quote, a.text)) return true;
    if (x.quote && x.status === 'called_off' && x.old?.to.some((p) => players.has(p)) && quoteInText(x.quote, a.userText)) return true;
    warnings.push(`arrangement "${x.label}" ignored: its words are not in the reply`);
    return false;
  });
  // ---- called off: first, so that what replaces one does not collide with it ----
  const gone = new Set<string>();
  for (const x of read) {
    if (x.status !== 'called_off') continue;
    if (!x.old) { warnings.push(`arrangement "${x.label}" ignored: nothing standing is called "${x.ref}"`); continue; }
    if (gone.has(x.old.id)) continue;
    gone.add(x.old.id);
    records.push(record(a.sceneEnd, `Called off: ${x.old.what}`, { ...asChange(x.old), over: true, quote: x.quote, source: 'play' }));
    arranged.push({ ...x.old, status: 'called_off', quote: x.quote });
  }
  // ---- made, or one that stands moved ----
  const taken = new Set<string>();
  for (const x of read) {
    if (x.status === 'called_off') continue;
    const { r, old, label } = x;
    // one that stands, named by its id: it is that one as it now stands (moved, or only said again), not a second one
    const moved = !!old && !gone.has(old.id);
    // those who undertake it are people of the world (what a player character means to do is the player's)
    const named = ids(r.who).filter((p) => a.isPerson(p) && !players.has(p));
    // a yes to something proposed before: by its id, or — when the yes gives no time — the one thing open with them
    const prop = moved ? undefined : x.prop ?? (tickOf(r.at) === null && named.length ? (() => { const m = openBefore.filter((p) => sameSet(p.who, named)); return m.length === 1 ? m[0] : undefined; })() : undefined);
    const who = (named.length ? named : moved ? old!.by : prop?.who || []).filter((p) => !players.has(p));
    if (!who.length) { warnings.push(`arrangement "${label}" ignored: nobody of the world undertakes it`); continue; }
    const at = tickOf(r.at) ?? (moved ? old!.comes : prop?.at ?? null);
    if (at === null) { warnings.push(`arrangement "${label}" ignored: no time that can be told`); continue; }
    if (at <= now) { warnings.push(`arrangement "${label}" ignored: its time is not ahead`); continue; }
    const untilGiven = tickOf(r.until) ?? (prop && prop.at === at ? prop.until : null);
    // no end told: as long as a scene lasts in this world's calendar (one moved keeps its length)
    const lapses = untilGiven !== null && untilGiven > at ? untilGiven : at + (moved && old!.lapses !== undefined ? old!.lapses - old!.comes : a.calendar.scene);
    const placeGiven = r.place ? a.resolve(String(r.place).trim()) : null;
    const place = placeGiven && a.isPlace(placeGiven) ? placeGiven : moved ? old!.place : prop?.place ?? null;
    const withWhom = r.with?.length ? ids(r.with).filter((p) => !who.includes(p)) : moved ? old!.to.filter((p) => p !== old!.place) : prop?.with || [];
    const what = String(r.what || (moved ? old!.what : prop?.what || '')).trim().slice(0, 200);
    if (!what) { warnings.push(`arrangement "${label}" ignored: it does not say what`); continue; }
    if (prop) proposed.delete(prop.ref);
    // the same people at the same time and place are one arrangement, however often it is said
    const id = moved ? old!.id : `arr.${sha256(`${[...who].sort().join(',')}|${at}|${place ?? ''}`).slice(0, 10)}`;
    if (taken.has(id)) continue;
    const same = standing.get(id);
    // said again, it stands as it is (the same people, time and place; an end estimated anew changes nothing)
    if (same && !gone.has(id) && same.comes === at && same.place === place && (x.status !== 'changed' || (same.lapses ?? null) === lapses)) continue;
    // free then: nothing that cannot be otherwise has them, and nothing they undertook before and did not call off
    let clash = '';
    for (const p of who) {
      const h = a.held?.(p, at, lapses);
      if (h) { clash = `${name(p)} undertakes this for ${a.when(at)} ("${x.quote.slice(0, 160)}"), and cannot: from ${a.when(h.from)} to ${a.when(h.to)} ${name(p)} is at "${h.what}", which takes place whatever is arranged. ${name(p)} knows it: in this reply they say so, and refuse or offer another time.`; break; }
      const other = [...standing.values()].find((s) => s.id !== id && !gone.has(s.id) && s.by.includes(p) && s.comes < lapses && at < (s.lapses ?? s.comes + a.calendar.scene));
      if (other) { clash = `${name(p)} undertakes this for ${a.when(at)} ("${x.quote.slice(0, 160)}"), and has already undertaken "${other.what}" for ${a.when(other.comes)}. ${name(p)} remembers it: in this reply they either say so and another time is found, or call the earlier one off in so many words.`; break; }
    }
    if (clash) { (a.draft ? violations : warnings).push(a.draft ? clash : `arrangement "${label}" ignored: ${clash}`); continue; }
    taken.add(id);
    const to = uniq([...withWhom, ...(place ? [place] : [])]);
    records.push(record(a.sceneEnd, `${moved ? 'Moved' : 'Arranged'}: ${what}`, { id, what, by: who, to, comes: at, lapses, quote: x.quote, source: 'play' }));
    arranged.push({ id, what, by: who, to, place, comes: at, lapses, status: moved ? 'changed' : 'made', quote: x.quote });
    // what was open with the same people for that time is answered by it
    for (const p of [...proposed.values()]) if (sameSet(p.who, who) && (p.at === null || p.at === at)) proposed.delete(p.ref);
  }
  // ---- one with a player character whose time has come, with its people together: it takes place ----
  // (a reply that ends after its time has run out, with its people together, shows neither that it took place nor
  // that it did not — they may have met as arranged, or the one who waited in vain may have come to say so: code
  // writes down neither, and the reply stands for itself)
  const met = new Set<string>(), untold = new Set<string>();
  for (const s of standing.values()) {
    if (s.met || gone.has(s.id) || taken.has(s.id) || s.comes > a.sceneEnd.hi || !s.to.some((p) => players.has(p)) || !s.by.every((p) => here.has(p))) continue;
    if (s.lapses !== undefined && s.lapses <= a.sceneEnd.lo) { untold.add(s.id); continue; }
    met.add(s.id);
    records.push(record(a.sceneEnd, `Took place: ${s.what}`, { ...asChange(s), met: true, source: 'play' }));
  }
  // ---- and one whose time ran out in this reply without that ----
  records.push(...missedRecords(a.index, from, now, a.when, new Set([...met, ...gone, ...taken, ...untold]), a.away));
  return { records, violations, warnings, arranged, proposed: [...proposed.values()] };
}
