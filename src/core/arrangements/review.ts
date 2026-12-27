// 约定 in the review of a reply: what someone undertakes for a later time (to meet, to come, to bring, to wait), read
// from the reply's own words, and what becomes of an arrangement that stands (called off, moved). The model reads;
// code takes only what the text bears out and the world can hold: people and a place that exist, a time that lies
// ahead, a person who is free then. Each becomes a consequence of the ledger (by: those who undertake it; to: whom it
// is with, and the place; comes, lapses), which is what the days of the world's people keep to and what stops time
// for a player character. Whether one with a player character took place is decided by code: its people were
// together in its time (met), or its time ran out without that (an occurrence: they waited, nobody came).
// A player character is held to their word like anyone: what they undertake themselves for someone of the world, in
// the player's own words, is an arrangement by them. Nobody acts it out for them and nothing keeps them from
// undertaking two things for one hour; but when its time runs out without their having come to those it was for,
// code writes down that they did not, and those people know it.
import { type Id, type Occurrence, type StoryTime, type Calendar, comingAt, dayNamed, factAt, newId, quoteInText, sha256, shownTo, tellingsAt, toTick, uniq, fromTick } from '../kernel';
import type { GameIndex } from '../game/game-index';
import type { RecordDraft } from '../runtime/types';

/** The review's part (evaluate): each thing proposed for a later time with how the one asked answers in the reply
 *  (only a yes is taken: asked to say which, the reviewer tells a question back from a yes; asked only for what was
 *  arranged, it returned the player character's request as arranged, 16 of 18 times measured), and what a reply does
 *  to an arrangement that stands. own: what a player character undertakes themselves, where nobody is asked (told to
 *  write it as a yes, the reviewer found it 8 times of 8 and answered "open" 4 times of them, the other having said
 *  no yes: an answer of its own is what fits). */
export interface ArrangementsEvalOut {
  arrangements?: { id?: string | null; status?: 'made' | 'changed' | 'called_off'; answer?: 'yes' | 'no' | 'open' | 'own'; who?: string[]; with?: string[]; what?: string; place?: string | null;
    /** the day of the week the words name for it ("" none): code looks the day up by it */
    on?: string | null;
    at?: { day: number; minute: number } | null; until?: { day: number; minute: number } | null; quote?: string }[];
}

/** An arrangement that stands: a consequence of the ledger someone is to do (not a grudge), in force. by: who
 *  undertook it; to: whom it is with, and its place; place: that place (null: none said); from comes until lapses;
 *  met: its people have come together for it; came, away: who of them has been shown at its place within its time,
 *  and who shown not there; free: those of `by` whose time it does not take (it stands as what was said). */
export interface Arrangement { id: string; what: string; by: Id[]; to: Id[]; place: Id | null; comes: number; lapses?: number; met?: boolean; came?: Id[]; away?: Id[]; free?: Id[]; yields?: boolean }
/** Something of their own that someone already has within the time asked, and that gives way (a consequence with
 *  `yields`): whose, which, and the time of it. */
export interface InTheWay { who: Id; id: string; what: string; from: number; to: number; place: Id | null }
/** What a reply shows of who was at an arrangement's place within its time, and who was not: one telling of it (those
 *  it names as there were there together). */
export interface Shown { came: Id[]; away: Id[] }
/** Something proposed for a later time that the one asked has not answered yet (they asked back, hesitated, spoke of
 *  something else): kept from reply to reply while they are still with the player character and its time has not
 *  passed, so that a yes two messages later, which does not repeat the time and the place, finds them. */
export interface Proposal { ref: string; who: Id[]; with: Id[]; what: string; place: Id | null; at: number | null; until: number | null }
/** What a reply did to the arrangements: made or moved (as it now stands), or called off; quote: the words for it. */
/** inTheWay: what of their own those who undertake it have within its time, that gives way (the program running the
 *  game decides it: its ruling may refuse, let it stand — the other gives way for that time — or have them say yes
 *  with their time left as it is, `free`). */
export interface Arranged extends Arrangement { status: 'made' | 'changed' | 'called_off'; quote: string; inTheWay?: InTheWay[] }

const placeOf = (index: GameIndex, ids: readonly Id[]): Id | null => ids.find((i) => index.entityExists(i) && index.entityKind(i) === 'place') ?? null;

/** The arrangements in force at a time (default: now), the soonest first. */
export function arrangementsNow(index: GameIndex, tick: number = index.state.clock.lo): Arrangement[] {
  return comingAt(index.state, tick).filter((c) => c.kind !== 'grudge' && c.by.length > 0)
    .map((c) => ({ id: c.id, what: c.what, by: c.by, to: c.to, place: placeOf(index, c.to), comes: c.comes, ...(c.lapses !== undefined ? { lapses: c.lapses } : {}), ...(c.met ? { met: true } : {}), ...(c.came?.length ? { came: c.came } : {}), ...(c.away?.length ? { away: c.away } : {}), ...(c.free?.length ? { free: c.free } : {}), ...(c.yields ? { yields: true } : {}) }))
    .sort((a, b) => a.comes - b.comes || (a.id < b.id ? -1 : 1));
}

/** Where a reply ends. told: the program running the game said where the scene is, and the reply did not move it —
 *  that is where they are, exactly. Otherwise the places are read from the reply (the innermost of them), which may
 *  say less than where they are (the town, for a room in it). */
export interface SceneEndsAt { places: Id[]; told: boolean; moved: boolean }
export function sceneEndsAt(index: GameIndex, told: Id | null | undefined, read: readonly Id[]): SceneEndsAt {
  // (without those that only lie around another of them: the room, not also its house)
  const inner = read.filter((p) => !read.some((q) => q !== p && index.isAt(q, p)));
  if (!told || !index.entityExists(told)) return { places: inner, told: false, moved: false };
  // a reply that names only what lies around where they are has not moved them
  const moved = read.length > 0 && !read.includes(told) && !inner.every((p) => index.isAt(told, p));
  return moved ? { places: inner, told: false, moved } : { places: [told], told: true, moved };
}
/** Whether being where a reply ends is being at an arrangement's place: at it or within it (the hall, for one at
 *  the school). A place only read from the reply may be the wider one (the school, for one at its hall): that does
 *  not say they are elsewhere; nor does a place the story brought in without saying where it lies (a café a reply
 *  named: it may be in the very street arranged). A place the program told is exact: the school is not its hall. No
 *  place arranged, or none known: nothing says they are elsewhere. */
export function atPlaceOf(index: GameIndex, place: Id | null, at: SceneEndsAt | undefined): boolean {
  if (!place || !at?.places.length) return true;
  if (at.told) return at.places.some((l) => index.isAt(l, place));
  // (where it lies is known: a place of the world's definition, or one brought in as part of another)
  const lies = (p: Id) => index.world.entities.has(p) || !!index.placeWithin(p);
  return at.places.some((l) => index.isAt(l, place) || index.isAt(place, l) || !lies(l) || !lies(place));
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
 *  not to make one twice); not_coming: who of those it is by the world has elsewhere then (at `tick`: see notComing).
 *  The index is the one the scene is told from (runtime/told.ts): what none of its people is party to is not in it. */
export function arrangementsForReview(index: GameIndex, people: readonly Id[], label: (tick: number) => string, tick: number = index.state.clock.lo, elsewhere?: Elsewhere, here?: readonly Id[]): { id: string; who: string[]; what: string; at: string; time: { day: number; minute: number }; until?: string; not_coming?: string[] }[] {
  const set = new Set(people);
  return arrangementsNow(index).filter((a) => [...a.by, ...a.to].some((x) => set.has(x)))
    // (time: its time as the reviewer writes times, so that one moved by an hour is moved on its own day)
    .map((a) => {
      // (here: the scene's people as the program told them — where the world has someone who is not among them is
      // nothing the scene knows: only that they do not come)
      const out = notComing(a, tick, index.pack.calendar.scene, elsewhere).flatMap((x) => (here && !here.includes(x.who) ? (x.due ? [`${index.entityName(x.who)}: does not come; why is not known in this scene`] : [])
        : [`${index.entityName(x.who)}: from ${label(x.from)} to ${label(x.to)} at "${x.what}", a fixed event of the story`]));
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
const asChange = (a: Arrangement) => ({ id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, ...(a.lapses !== undefined ? { lapses: a.lapses } : {}) });   // (what was shown of it and whose time it does not take carry over: kernel consequences.ts carried)

/** What had someone within a time that is past (an event of the original story that took place with them in it). */
export type Away = (who: Id, from: number, to: number) => { what: string } | null;

/** The id of what the world writes down when an arrangement's time runs out without its people having met; and of
 *  what one of its people has of that for themselves, where it is less than the whole. */
export const missedId = (a: { id: string; comes: number }): string => `missed:${a.id}:${a.comes}`;
export const missedFor = (missed: string, who: Id): string => `${missed}:${who}`;

/** The arrangements with a player character whose time ran out within (from, to] without their people having come
 *  together: for each, what happened instead. The one who undertook it kept to it and the player character did not
 *  come; unless the original story had them elsewhere at that time (`away`: a fixed event nobody saw coming took
 *  them): then they are the one who did not come, and it says why. One a player character undertook themselves:
 *  they did not come to those it was for (not counting one who was dead by then, or whom the original story had
 *  elsewhere: nobody was let down there).
 *
 *  What is written down, and who has it. The world's account (missed:<id>:<comes>) says all there is: it is what
 *  is so. That its people did not meet is so when its time has run out, and not before: it is an event of that
 *  moment (not of the whole time arranged — nobody knew at the first minute how it would end).
 *  Who has grounds for what is another matter.
 *  - Something was shown (who was there, who elsewhere). What was shown was shown to someone in particular, and it
 *    is not "whoever was there has the whole": two people who came at two times were never there together, and
 *    neither saw the other come. Each of those who were there has their own account (missed:<id>:<comes>:<who>):
 *    what was shown of themselves, of the others what was shown in one telling with their own being there (kernel
 *    shownTo), and of anyone else only that they were not found. The world's account is nobody's by this — always,
 *    also where someone's own happens to say the same: which of the two someone has must not depend on what
 *    another did where they could not see it.
 *  - Nothing was shown against the usual course. What is taken for granted is taken so by all of its people
 *    alike: the one account is theirs together. Only why someone did not come (the story had them elsewhere) is
 *    theirs: with such a reason in it the world's account is known to whoever it holds nothing back from, and the
 *    others have their own, which says that they did not come and not why.
 *  Someone who later comes to know the whole of it (a `learn` of missed:<id>:<comes>) has the world's account.
 *  Decided by code: no reply has to tell it. `index`: the world with what happened in that time already in it.
 *  shownNow: what the reply being read shows of each, not in the ledger yet (one telling). */
export function missedRecords(index: GameIndex, from: number, to: number, when: (tick: number) => string, skip: ReadonlySet<string> = new Set(), story?: Away, shownNow?: ReadonlyMap<string, Shown>): RecordDraft[] {
  const players = new Set(index.playerIds), name = (id: Id) => index.entityName(id), names = (ids: readonly Id[]) => ids.map(name).join(', ');
  const dead = (id: Id, tick: number) => { const f = factAt(index.state, id, 'alive', { tick }); return f.known && f.value === false; };
  const out: RecordDraft[] = [];
  for (const a of arrangementsNow(index, from)) {
    if (a.met || skip.has(a.id) || a.lapses === undefined || a.lapses > to || a.comes >= a.lapses) continue;
    // it still stood when its time ran out: one whose people died on the way did not wait (the index holds what
    // the world did within the time crossed)
    if (!arrangementsNow(index, a.lapses - 1).some((x) => x.id === a.id)) continue;
    const mine = uniq([...a.by, ...a.to]).filter((x) => players.has(x));
    if (!mine.length) continue;
    const lapses = a.lapses, st: StoryTime = { lo: lapses, hi: lapses, precision: 'minute' }, id = missedId(a);
    // the people of the world it is with: those who undertook it, or — what a player character undertook — those it
    // was for. The same account is given of the same facts, whoever undertook it
    const doers = a.by.filter((p) => !players.has(p)), own = !doers.length;
    const all = own ? a.to.filter((x) => x !== a.place && !players.has(x) && index.entityExists(x) && index.entityKind(x) === 'person' && !dead(x, lapses - 1)) : doers;
    // (whom the original story had elsewhere: that is why they were not there — and theirs to know)
    const taken = all.map((p) => ({ p, at: story?.(p, a.comes, lapses) ?? null })).filter((x) => x.at), theirs = all.filter((p) => !taken.some((x) => x.p === p));
    if (own && !theirs.length) continue;
    const why = (v: Id | null) => taken.map((x) => (v === null || v === x.p ? `${name(x.p)} did not come: at that time ${name(x.p)} was at "${x.at!.what}".` : `${name(x.p)} did not come.`)).join(' ');
    // what was shown, telling by telling (the ledger's, and this reply's); all of it, and as one of them has it
    const tellings = [...tellingsAt(index.state, a.id, from), ...(shownNow?.has(a.id) ? [shownNow.get(a.id)!] : [])];
    const shown = (v: Id | null) => { const s = tellings.map((t) => (v === null ? { came: t.came || [], away: t.away || [] } : shownTo(t, new Set([v])))); return { came: new Set(s.flatMap((x) => x.came)), away: new Set(s.flatMap((x) => x.away)) }; };
    const { came, away } = shown(null), free = new Set(a.free || []);
    const there = a.place ? `at ${name(a.place)}` : 'there';
    const intro = own ? `${names(mine)} had undertaken, for ${names(theirs)}: ${a.what} (${when(a.comes)}).` : `It was arranged: ${a.what} (${when(a.comes)}).`;
    const rest = { locations: a.place ? [a.place] : [], time: st, outcome: [], causes: [], refPhrases: [], origin: 'offscreen' as const };
    // who has grounds for any of it; who did something in it; whom else it is of; and what is said of it — all of it
    // (null), or as one of them has it
    let people: Id[], actors: Id[], affected: Id[], tell: (v: Id | null) => { title: string; account: string }, each = false;
    // Something was shown that the usual course would go against: a player character was there, or someone of the
    // world was not, or does not mean to be. Then only what was shown is written down: who was there, who was
    // elsewhere, who was not found — not who waited the time out, who sent no word, or whose fault it is.
    if (theirs.length && (mine.some((p) => came.has(p)) || theirs.some((p) => away.has(p) || free.has(p)) || (theirs.some((p) => came.has(p)) && mine.some((p) => away.has(p))))) {
      const everyone = [...mine, ...theirs], comers = everyone.filter((p) => came.has(p));
      // (who was there saw it; nobody there: what each did is their own to know, and nobody learns of the other's)
      people = comers; actors = comers; affected = everyone.filter((p) => !came.has(p)); each = true;
      tell = (v) => {
        const s = shown(v);
        const told = everyone.map((p) => (s.came.has(p) && s.away.has(p) ? `${name(p)} was ${there} for it for a part of its time` : s.came.has(p) ? `${name(p)} was ${there} for it within its time`
          : s.away.has(p) ? `${name(p)} was not ${there}: within its time ${name(p)} was elsewhere` : comers.length ? `${name(p)} was not found there` : '')).filter(Boolean);
        const m = mine.filter((p) => s.came.has(p)), t = theirs.filter((p) => s.came.has(p)), w = why(v);
        return { title: m.length && t.length ? `They did not meet: ${a.what}` : m.length ? `${names(m)} came; ${names(theirs)} was not there: ${a.what}` : t.length ? `${names(t)} came; ${names(mine)} was not there: ${a.what}` : `It did not take place: ${a.what}`,
          account: `${intro} ${told.length ? `${told.join('; ')}. ` : ''}${comers.length ? 'They did not meet.' : 'It did not take place.'}${w ? ` ${w}` : ''}` };
      };
    } else if (own) {
      // the usual course, nothing shown against it: the people of the world keep their word and are where they said,
      // and a player character of whom nothing shows they came did not come
      people = uniq([...mine, ...theirs]); actors = theirs; affected = mine;
      tell = () => ({ title: `${names(mine)} did not keep to it: ${a.what}`, account: `${intro} Until ${when(lapses)} ${names(mine)} did not come to ${names(theirs)}, and sent no word.` });
    } else {
      people = uniq([...a.by, ...a.to.filter((x) => x !== a.place)]); actors = theirs.length ? theirs : doers; affected = mine;
      // (shown there: said as shown, and no more — that they were there, not that they stayed the time out)
      const seen = theirs.some((p) => came.has(p));
      tell = (v) => {
        const w = why(v);
        return { title: !theirs.length ? `${names(doers)} did not come: ${a.what}` : seen ? `${names(theirs)} came; ${names(mine)} was not there: ${a.what}` : `${names(theirs)} waited; ${names(mine)} did not come`,
          account: !theirs.length ? `${intro} It did not take place. ${w} ${names(doers)} sent no word beforehand.`
            : seen ? `${intro} ${names(theirs)} was ${there} for it within its time; ${names(mine)} did not come.${w ? ` ${w}` : ''}`
              : `${intro} ${names(theirs)} kept to it${a.place ? ` at ${name(a.place)}` : ''} until ${when(lapses)}; ${names(mine)} did not come, and sent no word.${w ? ` ${w}` : ''}` };
      };
    }
    const whole = tell(null), has = new Map(people.map((p) => [p, tell(p)]));
    // (each: something was shown — everyone their own, whatever it says)
    const full = each ? [] : people.filter((p) => has.get(p)!.account === whole.account && has.get(p)!.title === whole.title);
    const written = (occurrenceId: string, said: { title: string; account: string }, did: Id[], of: Id[], knowers: Id[]): RecordDraft => {
      const visibility = { mode: 'restricted' as const, knower_ids: knowers };
      const occ: Occurrence = { occurrenceId, ...said, actors: did, affected: of, ...rest, visibility };
      return { recordId: newId('rec'), kind: 'world_event', storyTime: st, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [occurrenceId], occurrences: [occ], visibility, summary: said.title.slice(0, 300), evidenceKind: 'direct' };
    };
    // (whoever did something in an event knows of it: those who have less than the whole are not its doers)
    const everyoneOf = uniq([...actors, ...affected]);
    out.push(written(id, whole, actors.filter((p) => full.includes(p)), everyoneOf.filter((p) => !(actors.includes(p) && full.includes(p))), full));
    for (const p of people) if (!full.includes(p)) out.push(written(missedFor(id, p), has.get(p)!, actors.includes(p) ? [p] : [], everyoneOf.filter((x) => !(x === p && actors.includes(p))), [p]));
  }
  return out;
}

/** The program's ruling on something a reply arranges had some of those who undertake it say yes with their time left
 *  as it is (Ruling.free): the arrangement as it is recorded, and as the reply is said to have made it, has them free
 *  of it. Only those who undertake it and are no player character; others named are left out. */
export function freeByRuling(records: RecordDraft[], made: Arranged, free: readonly Id[], playerIds: readonly Id[]): void {
  const who = made.by.filter((p) => free.includes(p) && !playerIds.includes(p));
  if (!who.length) return;
  const all = uniq([...(made.free || []), ...who]);
  made.free = all;
  for (const r of records) for (const c of r.consequences || []) if (c.id === made.id && !c.over && c.comes === made.comes && c.source === 'play' && c.quote === made.quote) c.free = all;
}

/** What one reply arranges, taken together: someone of the world who in the same reply undertakes two things for
 *  times that overlap, at two different places, and whose time both would take. Each was checked against what stood
 *  before the reply, and neither against the other. Said for the reply to be written again — which of the two they
 *  agree to is theirs to say, and neither is dropped by code.
 *  Not this: one of the two takes none of their time (`free`: by the program's word beforehand, or by its ruling);
 *  one ends as the other begins; the two are at the same place, one place lies within the other (the hall, and the
 *  school it is in: in the hall they are at both), or one has no place (one stay can serve several things); what a player character undertakes themselves (theirs to choose between); one called off in the reply.
 *  `made`: what the reply made or moved, as it would stand after the program's rulings. */
export function exclusive(made: readonly Arranged[], playerIds: readonly Id[], name: (id: Id) => string, when: (tick: number) => string, scene: number, isAt: (at: Id, place: Id) => boolean): string[] {
  const out: string[] = [], end = (x: Arranged) => x.lapses ?? x.comes + scene;
  const live = made.filter((x) => x.status !== 'called_off');
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const x = live[i], y = live[j];
    if (x.id === y.id || !(x.comes < end(y) && y.comes < end(x)) || !x.place || !y.place || isAt(x.place, y.place) || isAt(y.place, x.place)) continue;
    const both = x.by.filter((p) => y.by.includes(p) && !playerIds.includes(p) && !x.free?.includes(p) && !y.free?.includes(p));
    for (const p of both) out.push(`In this reply ${name(p)} undertakes two things for the same time at two places: "${x.what}" (${when(x.comes)} to ${when(end(x))}, at ${name(x.place)}: "${x.quote.slice(0, 120)}") and "${y.what}" (${when(y.comes)} to ${when(end(y))}, at ${name(y.place)}: "${y.quote.slice(0, 120)}"). ${name(p)} cannot be at both. In this reply ${name(p)} agrees to one of them only, and of the other says no or names another time.`);
  }
  return out;
}

export function gateArrangements(ev: ArrangementsEvalOut, a: {
  index: GameIndex; text: string; userText: string; resolve: (x: string) => Id | null; isPerson: (id: Id) => boolean; isPlace: (id: Id) => boolean;
  sceneEnd: StoryTime; calendar: Calendar; playerIds: readonly Id[]; when: (tick: number) => string;
  /** who is with the player character in this reply (as it ends, and as the host told it began): where they are.
   *  What takes being there — that its people met, who came, who was elsewhere — is settled by this and nothing else */
  together: readonly Id[];
  /** who does something in what the reply shows. With `exact`, someone of them who is not among `together` acts from
   *  somewhere else (the program named them as in reach of the scene): they speak for themselves, and can be asked
   *  and undertake something; they are not where the scene is */
  acting?: readonly Id[];
  /** the host said who is with the player character: `together` is the scene, and nobody else is in it. Someone who
   *  is not in it undertakes nothing in this reply — what is said there of their time is what someone there says, not
   *  their word — and what else they have is not looked at for it: nothing of theirs is told to the reply by a
   *  refusal, and whether one comes does not depend on it. Without it (a conversation) who is there is read from the
   *  texts, and whoever is named as undertaking is taken to do so. */
  exact?: boolean;
  /** who says yes to what is asked of them for a later time whether or not they are free then: the decision of the
   *  program running the game for them. What they agree to stands and does not take their time */
  assents?: readonly Id[];
  /** the program running the game rules on what a reply arranges (it has a `rule`): what gives way (`yields`) and is
   *  in the way of something asked is then its to decide, and is given to it with the arrangement. Without it such a
   *  thing stands in the way like anything else they undertook */
  decides?: boolean;
  /** where the reply ends, as far as that is known (sceneEndsAt). Empty: not known */
  at?: SceneEndsAt;
  /** what cannot be otherwise that has someone within a time and that they know of beforehand (the cast of a fixed
   *  event: a duty, an appointment; not what comes on them without warning) */
  held?: (who: Id, from: number, to: number) => { what: string; from: number; to: number } | null;
  /** A fixed event has them within that time and whether they know of it could not be judged (no answer was had):
   *  that is not "they do not know". Nothing is agreed for that time in this reply. */
  unsure?: (who: Id, from: number, to: number) => boolean;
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
  const players = new Set(a.playerIds), here = new Set(a.together), speaking = new Set([...a.together, ...(a.acting || [])]);
  const assenting = new Set(a.assents || []);
  // (whose word a reply can carry: those in the scene, and whoever acts in it from elsewhere)
  const inScene = (p: Id) => !a.exact || speaking.has(p);
  const ids = (list: unknown) => uniq((Array.isArray(list) ? list : []).map((x) => a.resolve(String(x || '').trim())).filter((x): x is Id => !!x));
  const tickOf = (t: unknown) => tickAt(t, a.calendar);
  const sameSet = (x: readonly Id[], y: readonly Id[]) => x.length === y.length && x.every((p) => y.includes(p));
  const openBefore = a.open || [];
  const every = (ev.arrangements || []).filter((r) => r && typeof r === 'object').map((r) => byName(r, from, a.calendar, (w) => warnings.push(w))).map((r) => {
    const quote = String(r.quote || '').trim(), ref = r.id ? String(r.id).trim() : '';
    return { r, quote, old: ref ? standing.get(ref) : undefined, prop: ref ? openBefore.find((p) => p.ref === ref) : undefined, ref, status: r.status || 'made', label: String(r.what || r.id || quote).slice(0, 60) };
  });
  // what a player character undertakes themselves: nobody of the world is named as undertaking it (one that stands
  // being moved: it was theirs)
  const worldly = (r: Read) => ids(r.who).filter((p) => a.isPerson(p) && !players.has(p));
  const ownOf = (x: (typeof every)[number]): boolean => !worldly(x.r).length && (x.old ? x.old.by.some((p) => players.has(p)) && !x.old.by.some((p) => !players.has(p)) : ids(x.r.who).some((p) => players.has(p)));
  // ---- proposed and not answered: carried to the next reply while those asked are still here and its time is ahead ----
  const answered = new Set(every.filter((x) => x.prop && (x.r.answer === 'yes' || x.r.answer === 'no')).map((x) => x.prop!.ref));
  const proposed = new Map<string, Proposal>();
  for (const p of openBefore) if (!answered.has(p.ref) && (p.at === null || p.at > now) && p.who.some((w) => speaking.has(w))) proposed.set(p.ref, p);
  for (const x of every) {
    if (x.status === 'called_off' || x.old || x.r.answer !== 'open') continue;
    const who = (x.r.who?.length ? ids(x.r.who).filter((p) => a.isPerson(p)) : x.prop?.who || []).filter((p) => !players.has(p) && inScene(p));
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
  const read = every.filter((x) => x.status === 'called_off' || x.r.answer === 'yes' || x.r.answer === 'own').filter((x) => {
    // their own words bear it out: an arrangement is made, moved or called off in the reply (the player's message
    // asks). One with a player character is also off when the player character says so: that is theirs to say
    // What a player character undertakes themselves is in the player's own words, and only there
    if (x.status !== 'called_off' && ownOf(x)) { if (x.quote && quoteInText(x.quote, a.userText)) return true; warnings.push(`arrangement "${x.label}" ignored: a player character undertakes it, and its words are not in the player's message`); return false; }
    if (x.quote && quoteInText(x.quote, a.text)) return true;
    if (x.quote && x.status === 'called_off' && x.old && [...x.old.by, ...x.old.to].some((p) => players.has(p)) && quoteInText(x.quote, a.userText)) return true;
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
    // those who undertake it are people of the world; a player character only for what they undertake themselves
    // (own), and one named beside people of the world is whom it is with
    const named = worldly(r), mine = ids(r.who).filter((p) => players.has(p)), own = ownOf(x);
    // a yes to something proposed before: by its id, or — when the yes gives no time — the one thing open with them
    const prop = moved ? undefined : x.prop ?? (tickOf(r.at) === null && named.length ? (() => { const m = openBefore.filter((p) => sameSet(p.who, named)); return m.length === 1 ? m[0] : undefined; })() : undefined);
    const whoSaid = own ? (moved ? old!.by : mine) : (named.length ? named : moved ? old!.by : prop?.who || []).filter((p) => !players.has(p));
    const who = own ? whoSaid : whoSaid.filter(inScene);
    if (who.length < whoSaid.length) warnings.push(`arrangement "${label}": ${whoSaid.filter((p) => !who.includes(p)).map(name).join(', ')} is not in the scene and undertakes nothing in this reply (it is what was said there of them)`);
    if (!who.length) { warnings.push(`arrangement "${label}" ignored: nobody undertakes it`); continue; }
    const at = tickOf(r.at) ?? (moved ? old!.comes : prop?.at ?? null);
    if (at === null) { warnings.push(`arrangement "${label}" ignored: no time that can be told`); continue; }
    if (at <= now) { warnings.push(`arrangement "${label}" ignored: its time is not ahead`); continue; }
    const untilGiven = tickOf(r.until) ?? (prop && prop.at === at ? prop.until : null);
    // no end told: as long as a scene lasts in this world's calendar (one moved keeps its length)
    const lapses = untilGiven !== null && untilGiven > at ? untilGiven : at + (moved && old!.lapses !== undefined ? old!.lapses - old!.comes : a.calendar.scene);
    const placeGiven = r.place ? a.resolve(String(r.place).trim()) : null;
    const place = placeGiven && a.isPlace(placeGiven) ? placeGiven : moved ? old!.place : prop?.place ?? null;
    const withSaid = uniq([...(r.with?.length ? ids(r.with).filter((p) => !who.includes(p)) : moved ? old!.to.filter((p) => p !== old!.place) : prop?.with || []), ...(own ? [] : mine)]);
    // (whom it is with is party to it, and knows of it: someone who is not in the scene is not made party to
    // anything by what is said there — it is theirs when they are asked. One whose it already was stays)
    const withWhom = withSaid.filter((p) => !a.isPerson(p) || players.has(p) || inScene(p) || (moved && old!.to.includes(p)));
    if (withWhom.length < withSaid.length) warnings.push(`arrangement "${label}": ${withSaid.filter((p) => !withWhom.includes(p)).map(name).join(', ')} is not in the scene and is not party to what is arranged there`);
    if (own) {
      const those = withWhom.filter((p) => a.isPerson(p) && !players.has(p));
      if (!those.length) { warnings.push(`arrangement "${label}" ignored: a player character undertakes it for nobody of the world`); continue; }
      // what is asked of someone is not also undertaken apart from them: when the same reading has those people
      // asked for that time, their answer is the whole of it (a yes is their arrangement, with the player
      // character in it; anything else was a request they did not grant). The same for one of theirs that stands
      const asked = every.some((y) => y !== x && y.status !== 'called_off' && !ownOf(y) && worldly(y.r).some((p) => those.includes(p)) && [null, at].includes(tickOf(y.r.at)));
      const theirs = [...standing.values()].some((s) => s.id !== old?.id && !gone.has(s.id) && s.by.some((p) => those.includes(p)) && [...s.by, ...s.to].some((p) => who.includes(p)) && s.comes < lapses && at < (s.lapses ?? s.comes + a.calendar.scene));
      if (asked || theirs) { warnings.push(`arrangement "${label}" not kept apart: ${asked ? 'the same is asked of those it is for, and their answer decides it' : 'those it is for have undertaken it with the player character already'}`); continue; }
    }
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
    // (a player character is free to undertake two things for one hour: which they keep is the player's to choose)
    let clash = '';
    const hollow = who.filter((p) => assenting.has(p)), inTheWay: InTheWay[] = [];
    for (const p of own ? [] : who) {
      // (the program decided it for them: they say yes knowing what else they have. What they have stays theirs, and
      // this takes none of their time: nobody is in two places)
      if (assenting.has(p)) continue;
      const h = a.held?.(p, at, lapses);
      if (!h && a.unsure?.(p, at, lapses)) { clash = `${name(p)} undertakes this for ${a.when(at)} ("${x.quote.slice(0, 160)}"), and it is not settled in this reply: ${name(p)} is not sure of being free then. In this reply ${name(p)} says neither yes nor no: they have to see what they have on at that time, and will answer later. Nothing is agreed yet.`; break; }
      if (h) { clash = `${name(p)} undertakes this for ${a.when(at)} ("${x.quote.slice(0, 160)}"), and cannot: from ${a.when(h.from)} to ${a.when(h.to)} ${name(p)} is at "${h.what}", which takes place whatever is arranged. ${name(p)} knows it: in this reply they say so, and refuse or offer another time.`; break; }
      const others = [...standing.values()].filter((s) => s.id !== id && !gone.has(s.id) && s.by.includes(p) && !s.free?.includes(p) && s.comes < lapses && at < (s.lapses ?? s.comes + a.calendar.scene));
      // Something of their own that gives way is the program's to decide, when it rules on what a reply arranges and
      // nothing else they have then stands against it (one thing that does not give way refuses it, as before): it
      // goes to the ruling with the arrangement, and is not said to anyone here
      const other = others.find((s) => !(a.decides && a.draft && s.yields));
      if (!other) inTheWay.push(...others.map((s) => ({ who: p, id: s.id, what: s.what, from: Math.max(s.comes, at), to: Math.min(s.lapses ?? s.comes + a.calendar.scene, lapses), place: s.place })));
      if (other) { clash = `${name(p)} undertakes this for ${a.when(at)} ("${x.quote.slice(0, 160)}"), and has already undertaken "${other.what}" for ${a.when(other.comes)}. ${name(p)} remembers it: in this reply they either say so and another time is found, or call the earlier one off in so many words.`; break; }
    }
    if (clash) { (a.draft ? violations : warnings).push(a.draft ? clash : `arrangement "${label}" ignored: ${clash}`); continue; }
    taken.add(id);
    const to = uniq([...withWhom, ...(place ? [place] : [])]);
    records.push(record(a.sceneEnd, `${moved ? 'Moved' : 'Arranged'}: ${what}`, { id, what, by: who, to, comes: at, lapses, ...(hollow.length ? { free: hollow } : {}), quote: x.quote, source: 'play' }));
    arranged.push({ id, what, by: who, to, place, comes: at, lapses, ...(hollow.length ? { free: hollow } : {}), status: moved ? 'changed' : 'made', quote: x.quote, ...(inTheWay.length ? { inTheWay } : {}) });
    // what was open with the same people for that time is answered by it
    for (const p of [...proposed.values()]) if (sameSet(p.who, who) && (p.at === null || p.at === at)) proposed.delete(p.ref);
  }
  // ---- one with a player character whose time has come, with its people together at its place: it takes place ----
  // (a reply that ends after its time has run out, with its people together, shows neither that it took place nor
  // that it did not — they may have met as arranged, or the one who waited in vain may have come to say so: code
  // writes down neither, and the reply stands for itself)
  const met = new Set<string>(), untold = new Set<string>();
  for (const s of standing.values()) {
    // (whom the player character has to be with for it: those who undertook it, or — their own — those it is for)
    const doers = s.by.filter((p) => !players.has(p)), others = doers.length ? doers : s.to.filter((p) => p !== s.place && !players.has(p) && a.isPerson(p));
    if (s.met || gone.has(s.id) || taken.has(s.id) || s.comes > a.sceneEnd.hi || ![...s.by, ...s.to].some((p) => players.has(p)) || !others.length || !others.every((p) => here.has(p))) continue;
    if (s.lapses !== undefined && s.lapses <= a.sceneEnd.lo) { untold.add(s.id); continue; }
    // together, and somewhere else: it has not taken place (talking in town is not meeting in the hall). It stands: it
    // takes place when they are at its place within its time. Its time running out in this reply with them together
    // elsewhere is no one waiting in vain for the other: code writes down neither
    if (!atPlaceOf(a.index, s.place, a.at)) { if (s.lapses !== undefined && s.lapses <= a.sceneEnd.hi) untold.add(s.id); continue; }
    met.add(s.id);
    records.push(record(a.sceneEnd, `Took place: ${s.what}`, { ...asChange(s), met: true, source: 'play' }));
  }
  // ---- who came, and who was elsewhere: a scene within an arrangement's time shows its people in that scene at its
  // place (the player character alone in the hall at five did come), or shows them somewhere else (talking in town at
  // half past five, she is not waiting in the hall). Only a place that is known shows either; an arrangement with no
  // place has nowhere to be shown at ----
  const shown = new Map<string, Shown>();
  for (const s of standing.values()) {
    if (s.met || met.has(s.id) || gone.has(s.id) || taken.has(s.id) || !s.place || !a.at?.places.length || s.comes > a.sceneEnd.hi || (s.lapses !== undefined && s.lapses <= (a.at.told ? from : a.sceneEnd.lo))) continue;   // (a place the program told is where the reply began)
    const there = a.at.places.some((l) => a.index.isAt(l, s.place!)), elsewhere = !atPlaceOf(a.index, s.place, a.at);
    const its = uniq([...s.by, ...s.to]).filter((p) => p !== s.place && (players.has(p) || here.has(p)));
    // (one telling: all of them this scene shows there — they are there together — when it shows something new)
    const came = there && its.some((p) => !s.came?.includes(p)) ? its : [], away = elsewhere && its.some((p) => !s.away?.includes(p)) ? its : [];
    if (!came.length && !away.length) continue;
    shown.set(s.id, { came, away });
    records.push(record(a.sceneEnd, `${there ? 'Came for it' : 'Elsewhere at its time'}: ${s.what}`, { ...asChange(s), ...(came.length ? { came } : {}), ...(away.length ? { away } : {}), source: 'play' }));
  }
  // ---- and one whose time ran out in this reply without that ----
  records.push(...missedRecords(a.index, from, now, a.when, new Set([...met, ...gone, ...taken, ...untold]), a.away, shown));
  return { records, violations, warnings, arranged, proposed: [...proposed.values()] };
}
