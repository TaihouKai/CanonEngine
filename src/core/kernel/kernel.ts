// Canon Engine kernel: a ledger of what happened in a story world, the state it gives, and what to recall from it.
// Pure functions: entries in, state and answers out. The same input always gives the same output; nothing is stored,
// no model is called, no clock is read, no id is drawn at random. The caller keeps the entries (a JSON array).
//
// This file is a public entry point (docs/GENERAL_ENGINE_DESIGN_ZH.md): what it exports is the kernel's interface,
// versioned by API_VERSION. Everything it imports is internal and may change.
import { aspectReader } from './aspects';
import { localTime } from './frames';
import { tiesOf } from './confrontation';
import type { MindProfile } from './types';
import { settingNodes, fightNow, linksOf, statusesOf, styleOf, walkSetting } from './confrontation';
import { inPlayAfter, namedInText, readSetting } from './setting-read';
import type { AbilityPart } from './types';
import { createWorld, type World, type WorldDef, type WorldEntityDef } from './world';
import { applyKernel, emptyKernelState, factAt, factHistory, type KernelState, type OccurrenceEntry, type Transition } from './reducer';
import { WorldIndex } from './world-query';
import { normalizeName } from './values';
import { comingAt, grudgesNow, outcomesAt, type Outcome } from './consequences';
export type { Outcome } from './consequences';
import type { FactValue, Id, LedgerRecord } from './types';
import { EngineError, deepClone } from './util';
import { bad, toRecords } from './entries';
import { agoLabel, formatTick, fromTick, weekdayOf } from './time';
import { knowersOf, knowsEvent, type Viewing } from './knowing';

/** Version of this interface (semantic versioning; 0.x: still being shaped). */
export const API_VERSION = '0.23.1';

export { createWorld, EngineError, type World, type WorldDef, type WorldEntityDef, type FactValue, type Id };

/** A story time in ticks (whole numbers; what a tick is — a minute, a turn — is the caller's): a moment, or a span. */
export type Time = number | { from: number; to: number };

/** How long a value holds: until a later change of the same fact, for so many ticks, or until a marker of the world
 *  is over. When it is over the fact is what it was before. */
export type Lasts = 'lasting' | { ticks: number } | { marker: Id };

/** One change of a fact. set: the value from now on. clear: nothing is recorded any more. add / drop: members joining
 *  or leaving a set of entities (an organization's members). */
export type Change =
  | { entity: Id; predicate: Id; set: FactValue; lasts?: Lasts }
  | { entity: Id; predicate: Id; clear: true }
  | { entity: Id; predicate: Id; add: Id[]; lasts?: Lasts }
  | { entity: Id; predicate: Id; drop: Id[]; lasts?: Lasts };

/** Who knows of something that happened: everyone, or only those named and the ones who did it. Someone it was done
 *  to knows only when named (a theft is done to its victim, who need not know of it). Written on an event, it is who
 *  knows from the start; read from one (EventView.knownTo), it is who has grounds to know by then: those who did it,
 *  those named, those who came to know since (learn) — or everyone, once it was made public. */
export type KnownTo = 'public' | Id[];

/** One entry of the ledger. Entries are applied in the order given; `at` never moves the clock back. */
export type Entry = {
  /** The words an entry rests on, when it was read from a text (read gives them). Kept with the entry by the
   *  caller; the ledger does not use them. */
  quote?: string;
} & (
  /** Someone or something the story brought in (not in the world's definition). */
  | { type: 'entity'; at: Time; entity: WorldEntityDef }
  /** Something that happened: who did it, to whom, where, what it changed, what caused it (ids of earlier events),
   *  the words it may later be spoken of by. id: unique among events (default: "e<position>"). */
  | { type: 'event'; at: Time; id?: string; title: string; account?: string; actors?: Id[]; affected?: Id[]; places?: Id[];
      changes?: Change[]; causes?: string[]; phrases?: string[]; knownTo?: KnownTo }
  /** Facts that changed with no event worth telling (a correction, a setup). */
  | { type: 'facts'; at: Time; changes: Change[]; note?: string }
  /** Time passes. */
  | { type: 'time'; at: Time }
  /** A marker of the world is settled: it happened (default), or it was ruled out for good (happened: false). What
   *  lasts until it is over from then on; stages and versions written from it on hold only when it happened. A later
   *  entry for the same marker replaces the earlier one. */
  | { type: 'settle'; at: Time; marker: Id; happened?: boolean }
  /** A confrontation — a contest whose result depends on one side's abilities against the other's — is under way
   *  (default) or over: who is in it, the things of the setting at work in it (a device running, a field on the
   *  place), those of them that stopped. The judge step rules its turns. */
  | { type: 'confrontation'; at: Time; participants: Id[]; over?: boolean; things?: { node: Id; why?: string }[]; ended?: Id[]; why?: string }
  /** A state someone is in — hurt, bleeding, exhausted, carrying something — with a count where it is counted and
   *  how long it holds. The same text again replaces it; removed takes it away. node: what of the setting it brings
   *  (holding a sword brings what the sword is in a confrontation). */
  | { type: 'state'; at: Time; who: Id; text: string; count?: number; lasts?: 'lasting' | { ticks: number }; removed?: boolean; node?: Id;
      /** A thing at work in the confrontation the state lasts as long as: it ends when that thing stops or the confrontation is over. */
      while?: Id }
  /** What someone has of the setting from now on — a link to a node of the setting graph (label: what it is to
   *  them: "has", "trained in") — or no longer has (removed). Over what the world's definition gives them. */
  | { type: 'link'; at: Time; who: Id; node: Id; label: string; removed?: boolean;
      /** Filled in where the setting says nothing (the fill step): the lowest source — a ruling never stops a stated outcome by it. */
      filled?: boolean }
  /** How someone acts in a confrontation, a sentence each: when they start one, how much force they use, what they
   *  do when attacked, what they would risk their life for, when they stop. Over what the world's definition writes. */
  | { type: 'style'; at: Time; who: Id; style: { start: string; force: string; response: string; limit: string; stop: string }; filled?: boolean }
  /** People who saw an ability (or one part of it) used: they know it from then on. */
  | { type: 'saw'; at: Time; who: Id[]; node: Id; part?: AbilityPart }
  /** Words of the story that mean someone ("the tall one" is Kol). */
  /** Words that mean someone. passing: words of the scene (a description a text used: "the woman in the grey coat"),
   *  over a scene's length after they were last used for that one, and taken by a later entry that gives them to
   *  someone else; without it the words hold until taken away. removed: the words do not mean this one (any more):
   *  no passing name gives them back, only an entry that states them again. */
  | { type: 'name'; at: Time; words: string; entity: Id; passing?: boolean; removed?: boolean }
  /** Something that will come of what happened: what (in words), the events it comes of (because), who will do it
   *  (by; nobody: it happens by itself — a poison takes effect, a fire spreads), whom or what it will reach (to:
   *  people, a group, a place; nobody in particular: none), the earliest time it comes (default: at once) and, when
   *  it can be missed, the time from which it no longer comes (lapses). hostile: those who do it mean harm to those
   *  it reaches. informs: those who, when it happens, come to know of the events it comes of (a witness tells the
   *  reeve: by the witness, informs the reeve); write their `learn` entries when it has happened. id: default "c<position>"; an entry with the id of an earlier one changes that one. over (with the
   *  id): it is settled — it happened (write the event down, with what it came of among its causes), or it was
   *  averted. met: its people have come together for it (an arrangement being kept: it stands until it lapses or
   *  is over, and is no longer something anyone failed to come to). came: who of its people has been where it is
   *  for within its time; away: who of them was shown not to be there within its time. In neither: nothing was
   *  shown of them. What was shown adds up: an entry that names one person takes nothing back of what an earlier
   *  one said (of the same arrangement at the same time). free: those of `by` whose time it does not take — what
   *  was said stands, and it is not where they will be (left out: as it was; []: it takes everyone's time again).
   *  yields: it is something of their own that gives way (an errand): where its time overlaps something else they
   *  have undertaken that does not yield, the other has them; it keeps the rest of its time, and stands. It is also
   *  what lets the program running a game decide a later request for that time (runtime: Ask.arrange.inTheWay). */
  | { type: 'consequence'; at: Time; id?: string; what?: string; because?: string[]; by?: Id[]; to?: Id[]; informs?: Id[]; comes?: number; lapses?: number; hostile?: boolean; met?: boolean; came?: Id[]; away?: Id[]; free?: Id[]; yields?: boolean; over?: boolean }
  /** A grudge: the consequence in which one person holds something against one other and means to act on it (the
   *  same as a hostile consequence by the holder to the target; kept as an entry of its own because a holder's
   *  grudges against someone are taken up and settled together). Someone comes to hold a grudge against someone and means to act on it: why, the events it is held for
   *  (because: ids of earlier events), and the earliest time they come (default: at once). Each entry is a grudge of
   *  its own (id; default "g<position>"): a second one of the same holder against the same target stands beside the
   *  first. An entry with the id of an earlier one changes that one (a new reason, a later time). over: settled
   *  (acted on, or made up): the one with that id, or without an id every grudge of the holder against the target. */
  | { type: 'grudge'; at: Time; holder: Id; target: Id; id?: string; why?: string; because?: string[]; comes?: number; over?: boolean }
  /** How two people stand with each other changes (they meet, grow close, fall out). The parts given replace those
   *  parts of the relation as it stands, the rest stays: bond (what they are to each other), views (how each sees
   *  the other, and the forms of address each uses for the other: a form given replaces that form, use "dropped"
   *  ends it), together (what they do when together). ended: the relation is over. */
  | { type: 'relation'; at: Time; people: [Id, Id]; bond?: string; views?: { who: Id; sees?: string; address?: { term: string; use: 'always' | 'usually' | 'sometimes' | 'dropped'; when?: string }[] }[]; together?: string; ended?: boolean }
  /** People come to know of an event that happened earlier (told of it, found it out). who 'public': it is public
   *  from then on — everyone has grounds to know of it (before that time it stays known to those it was known to). */
  | { type: 'learn'; at: Time; who: Id[] | 'public'; event: string }
  /** What someone knows about someone else that is not an event (a secret, an identity), and the earlier events it
   *  comes from (events). Each entry is one thing known (id; default "k<position>"): a second one of the same pair
   *  stands beside the first. An entry with the id of an earlier one replaces that one. forgotten: they no longer
   *  know the one with that id, or without an id anything about the subject. */
  | { type: 'knows'; at: Time; knower: Id; subject: Id; id?: string; about?: string; events?: string[]; forgotten?: boolean });

/** A relation as it stands. views: how each of the two sees the other and the forms of address they use. */
export interface RelationView_ { people: [Id, Id]; bond: string; views: { who: Id; sees: string; address?: { term: string; use: 'always' | 'usually' | 'sometimes'; when?: string }[] }[]; together?: string; ended?: boolean; since: number | null }

export interface State {
  readonly world: World;
  /** @internal the engine's own form: not part of the interface, and left out of the published types. */
  readonly _state: KernelState;
  /** @internal */
  readonly _index: WorldIndex;
}

/** The state the entries give in this world. */
export function reduce(world: World, entries: readonly Entry[]): State {
  const s = emptyKernelState(world);
  for (const r of toRecords(entries, world)) applyKernel(s, r);
  return { world, _state: s, _index: new WorldIndex(world, s) };
}

/** What made a fact what it is: the entry (its position in the entries, from 1), and the id of its event, or the
 *  note of a facts entry that has one. */
export interface Source { entry?: number; event?: string; note?: string }
export interface FactAnswer extends Source {
  known: boolean; value?: FactValue;
  /** Since when it holds, and (a value that lasts only so long) when it is over by itself. */
  since?: number; until?: number;
}
export interface Change_ { at: number; value?: FactValue; cleared: boolean; /** Over by itself from this time on (a change that lasts only so long): the fact is then what the latest change still holding made it. */ until?: number }
export interface EventView { id: string; title: string; account: string; at: { from: number; to: number }; actors: Id[]; affected: Id[]; places: Id[]; causes: string[]; knownTo: KnownTo }
export interface GrudgeView { id: string; holder: Id; target: Id; why: string; because: string[]; since: number; comes: number }
/** Something that is to come of what happened, in force. kind: a consequence, or a grudge (by: its holder, to: its
 *  target, what: its reason, hostile). unaware: those of `by` with no reason to know, at the time asked, of some
 *  event it comes of (nobody acts on what they do not know: a consequence with someone here is not ready). */
export interface ConsequenceView { id: string; kind: 'consequence' | 'grudge'; what: string; by: Id[]; to: Id[]; /** Who comes to know of its causes when it happens. */ informs: Id[]; because: string[]; since: number; comes: number; lapses?: number; hostile: boolean; /** Its people have come together for it. */ met?: boolean; /** Who of them has been shown where it is for within its time. */ came?: Id[]; /** Who of them was shown not to be there within its time. */ away?: Id[]; /** Those of `by` whose time it does not take. */ free?: Id[]; unaware: Id[] }
export interface KnowledgeView { id: string; knower: Id; subject: Id; about: string; events: string[]; since: number }
export interface Recalled extends EventView {
  /** Why it came up: it involves someone asked about, its words match the text, it was asked for by id, or it is a
   *  cause or an effect of one that did. */
  why: ('about' | 'text' | 'event' | 'cause' | 'effect')[];
}

/** Those with grounds to know of an event by a time (knowing.ts), as this state has them: in a projection, those of
 *  the people it is for. */
const knowers = (s: State, o: OccurrenceEntry, at: number): KnownTo => {
  const k = knowersOf(o, at), as = s._state.view?.as;
  return k === 'public' || !as ? k : k.filter((x) => as.includes(x));
};
const view = (s: State, o: OccurrenceEntry, at = Infinity): EventView => ({ id: o.occurrenceId, title: o.title, account: o.account, at: { from: o.time.lo, to: o.time.hi }, actors: [...o.actors], affected: [...o.affected], places: [...o.locations],
  causes: [...o.causes], knownTo: knowers(s, o, at) });

// (entry: the position the record's id carries; a record a layer above wrote in its own way has none)
// (in a projection no position is given: where an entry stands among the others says how many there are)
const why = (s: State, rec: LedgerRecord | undefined): Source => (!rec ? {} : { ...(/^r\d+/.test(rec.recordId) && !s._state.view ? { entry: Number(/\d+/.exec(rec.recordId)![0]) } : {}),
  ...(rec.eventOccurrenceIds[0] ? { event: rec.eventOccurrenceIds[0] } : rec.kind === 'authored_intervention' && rec.summary ? { note: rec.summary } : {}) });
/** When a change that lasts only so long is over by itself (never, or not yet known: nothing). */
const over = (s: State, t: Transition): number | undefined => {
  const d = t.untilEvent ? s._state.settled.get(t.untilEvent) : undefined;
  const marked = d && d.tick >= t.tick ? d.tick : undefined;
  return t.end !== undefined && marked !== undefined ? Math.min(t.end, marked) : t.end ?? marked;
};
// A question that names what is not there is the caller's slip, said at once: it must not read as "nothing known".
const there = (s: State, id: unknown, what: string): void => {
  if (typeof id !== 'string') bad(`${what}: an entity is named by its id (a text), not by ${Array.isArray(id) ? 'a list' : id === null ? 'null' : `a ${typeof id}`}`);
  if (!s._index.entityExists(id as string)) bad(`${what}: unknown entity "${String(id)}"`);
};
const some = (v: unknown): Id[] | null => (v === undefined ? null : Array.isArray(v) ? v as Id[] : [v as Id]);
const when = (at: unknown, what: string): void => { if (at !== undefined && !Number.isInteger(at)) bad(`${what}: "at" is a whole number of ticks`); };

/** What is to come, in force at a time: consequences (the latest change of each, not over, not lapsed, not one whose
 *  doers are all dead) and grudges, earliest first. */
function coming(s: State, at: number): ConsequenceView[] {
  const unaware = (by: Id[], because: string[]) => by.filter((who) => because.some((e) => { const o = s._state.occurrences.get(e); return !!o && !knowsEvent(o, who, at); }));
  const out: ConsequenceView[] = [];
  // (the lists given out are the caller's own: an answer that is changed changes nothing of the ledger)
  for (const c of comingAt(s._state, at)) {
    const because = [...(c.because || [])], by = [...c.by], to = [...c.to];
    if (c.kind === 'grudge') { if (c.to.length) out.push({ id: c.key ?? '', kind: 'grudge', what: c.what, by, to, informs: [], because, since: c.since, comes: c.comes, hostile: true, unaware: unaware(c.by, because) }); }
    else out.push({ id: c.id, kind: 'consequence', what: c.what, by, to, informs: [...(c.informs || [])], because, since: c.since, comes: c.comes, ...(c.lapses !== undefined ? { lapses: c.lapses } : {}), hostile: !!c.hostile, ...(c.met ? { met: true } : {}), ...(c.came?.length ? { came: [...c.came] } : {}), ...(c.away?.length ? { away: [...c.away] } : {}), ...(c.free?.length ? { free: [...c.free] } : {}), ...(c.yields ? { yields: true as const } : {}), unaware: unaware(c.by, because) });
  }
  return out.sort((a, b) => a.comes - b.comes || a.since - b.since || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.kind < b.kind ? -1 : 1));
}

const projections = new WeakMap<KernelState, Map<string, State>>();
/** The world as some people have grounds to know it: the same kind of state, for the same queries, holding only
 *  what they have grounds for — so that whatever reads it (a line a character says, a page of the player's
 *  handbook, a prompt written for the people of a scene) needs no rule of its own about who knows what.
 *
 *  as: one person, or several together (what any one of them has grounds to know; each event still says who of
 *  them does); left out: everyone, and only `at` bounds it. at: as of that time (default: everything recorded) —
 *  what happened later is not there, and neither is what was learned later. It looks back with the entries as they
 *  are now; it is not the state as it was computed then.
 *
 *  What someone has grounds to know (knowing.ts): an event that is public, that they did, that they were named as
 *  knowing, or that they came to know of (learn) — with the events it came of that they know of too; what they
 *  know about someone (knows); what is to come that they are to do or, where nobody means harm by it, that is with
 *  them, and of it what is theirs (whose time it does not take is that one's alone; who was there, those who were
 *  there). Being asked about, being named in a text, being the one something was done to are none of these.
 *
 *  facts 'known' (default): each fact as they last had grounds to know it — a change made by an event they do not
 *  know of is not there, so a value may be out of date, which is what they have. A change no event made (a `facts`
 *  entry, the world's definition) has no knowers of its own and is so for everyone. facts 'world': each fact as it
 *  is, with what made a change left unsaid where they do not know of it — for whoever tells a scene to these
 *  people: a door someone locked in secret is locked.
 *
 *  Who and what there is, how they are called, which markers are settled, how two people stand, the confrontation
 *  and the states people are in are world state and are as they are. Nothing is stored: the same entries, people and
 *  time give the same state.
 *
 *  A projection is always made from the world. Given a state that is itself a projection, this is the same call
 *  on the world that one was made from, within what that one has: some of its people (left out: all of them), a
 *  time no later than its own (left out: its own), and — as on the world — the facts as they know them unless
 *  'world' is asked for, which it gives only where it has them so. Anything wider is refused: what was taken out
 *  of a projection is not in it to be found again, and what it left unsaid (who made a change) does not come back
 *  as something nobody made. So a state can be handed on and looked at more closely, never opened up.
 *
 *  As of a time, it is what the entries written by now say they had grounds for then — an entry written later for
 *  an earlier time counts from the time it gives. It is not what was written down by then. */
const madeFrom = new WeakMap<KernelState, State>();
export function project(s: State, o: { as?: Id | Id[]; at?: number; facts?: 'known' | 'world' } = {}): State {
  if (!o || typeof o !== 'object') bad('project: an object ({ as, at, facts })');
  const was = s._state.view;
  if (was) {
    const root = madeFrom.get(s._state);
    if (!root) bad('project: this state is a projection whose world is not at hand; project the world it was made from');
    const want = o.as === undefined ? null : [...new Set(Array.isArray(o.as) ? o.as : [o.as])];
    const outside = was.as ? (want || []).filter((p) => !was.as!.includes(p)) : [];
    if (outside.length) bad(`project: this state is what ${was.as!.join(', ')} ${was.as!.length > 1 ? 'have' : 'has'} grounds to know; ${outside.join(', ')} ${outside.length > 1 ? 'are' : 'is'} not among them (project the world for them)`);
    when(o.at, 'project');
    if (o.at !== undefined && o.at > was.at) bad(`project: this state is as of ${was.at}; a later time is not in it (project the world)`);
    if (o.facts === 'world' && was.facts !== 'world') bad('project: this state has the facts as its people know them; the facts as they are are not in it (project the world)');
    const people = want ?? (was.as ? [...was.as] : undefined), at = Math.min(o.at ?? Infinity, was.at);
    return project(root!, { ...(people ? { as: people } : {}), ...(at !== Infinity ? { at } : {}), ...(o.facts ? { facts: o.facts } : {}) });
  }
  const as = o.as === undefined ? null : [...new Set(Array.isArray(o.as) ? o.as : [o.as])];
  for (const p of as || []) there(s, p, 'project (as)');
  when(o.at, 'project');
  if (o.facts !== undefined && o.facts !== 'known' && o.facts !== 'world') bad('project: "facts" is "known" or "world"');
  const v: Viewing = { as, at: o.at ?? Infinity, facts: o.facts ?? 'known' };
  // (kept with the state it was made from: the same entries, people and time are worked out once)
  const made = projections.get(s._state) || new Map<string, State>();
  projections.set(s._state, made);
  // (a state that was added to since — one being worked on — is another ledger)
  const key = JSON.stringify([as, v.at === Infinity ? null : v.at, v.facts, s._state.records.length]);
  let p = made.get(key);
  if (!p) { const index = s._index.viewed(v); p = { world: s.world, _state: index.state, _index: index }; made.set(key, p); madeFrom.set(index.state, s); }
  return p;
}

const WRITTEN = aspectReader(['nature', 'mind', 'combat_style', 'abilities', 'fighting'] as const);
/** A relation as an answer: the asker's own copy (what is given is never what the state holds). */
const relView = (r: { people: [Id, Id]; bond: string; views: RelationView_['views']; together?: string; ended?: boolean; since: number | null }): RelationView_ =>
  ({ people: [...r.people], bond: r.bond, views: deepClone(r.views), ...(r.together ? { together: r.together } : {}), ...(r.ended ? { ended: true } : {}), since: r.since });

export const query = {
  /** The clock: the latest time the entries reached. */
  now(s: State): number { return s._state.clock.hi; },
  /** A time as the world's calendar writes it (default: now): the tick, its day and the tick within the day (null
   *  in a world without days), a label to show ("D3 16:00"; with the date when the calendar gives day 0 one), how
   *  long before now it was in words ("3 days ago"), the day of the week it falls on (null: the calendar has none),
   *  and the calendar itself. */
  time(s: State, at?: number): { tick: number; day: number | null; of_day: number | null; label: string; ago: string; weekday: string | null; calendar: { tick: string; day: number | null; hour: number | null; origin: { y: number; m: number; d: number } | null; scene: number; week?: string[] } } {
    when(at, 'time');
    const cal = s.world.calendar, t = at ?? s._state.clock.hi, p = fromTick(t, cal);
    return { tick: t, day: cal.day ? p.day : null, of_day: cal.day ? p.minute : null, label: formatTick(t, cal.origin, cal), ago: agoLabel(t, s._state.clock.hi, cal), weekday: weekdayOf(t, cal.origin, cal), calendar: { ...cal, origin: cal.origin ? { ...cal.origin } : null, ...(cal.week ? { week: [...cal.week] } : {}) } };
  },
  /** How two people stand with each other now: the world's definition (the stage its markers have reached) with the
   *  changes entries made; null: nothing between them. since: the time of the latest change (null: from the start). */
  relation(s: State, a: Id, b: Id): RelationView_ | null {
    for (const x of [a, b]) if (!s._index.entityExists(x)) bad(`relation: unknown entity "${String(x)}"`);
    const r = s._index.relationNow(a, b);
    return r ? relView(r) : null;
  },
  /** Everyone someone has a relation with now. */
  relations(s: State, of: Id): RelationView_[] {
    if (!s._index.entityExists(of)) bad(`relations: unknown entity "${String(of)}"`);
    return s._index.relationsOf(of).map(({ rel: r }) => relView(r));
  },
  /** What the world's definition writes of an entity, as it holds now: a part that has versions gives the one in
   *  force (a version from a marker on holds once that marker happened), a list the items in force. nature: how
   *  they are (habits, how they use what they can do, how they are with others, limits); mind: how they think;
   *  style: how they act in a confrontation; abilities: what they can do, told in parts; fighting: what a thing or
   *  a group is in a confrontation. */
  written(s: State, id: Id): { nature?: { habits: string; uses: string; others: string; limits: string; perceives?: { kinds: string[]; how?: string } }; mind?: MindProfile; style?: { start: string; force: string; response: string; limit: string; stop: string };
    abilities: { id: Id; name: string; gist: string; text: string; parts: { part: string; text: string }[] }[]; fighting?: { gist: string; text: string } } {
    there(s, id, 'written');
    const a = WRITTEN({ pack: s.world, state: s._state }, id);
    // (how they act in a confrontation: as it stands now, with what entries wrote or filled in over the definition)
    const n = a.nature?.version, c = styleOf(s.world, s._state, id)?.style ?? a.combat_style?.version;
    return { ...(n ? { nature: { habits: n.habits, uses: n.uses, others: n.others, limits: n.limits, ...(n.perceives ? { perceives: { kinds: [...n.perceives.kinds], ...(n.perceives.how ? { how: n.perceives.how } : {}) } } : {}) } } : {}), ...(a.mind ? { mind: a.mind } : {}),
      ...(c ? { style: { start: c.start, force: c.force, response: c.response, limit: c.limit, stop: c.stop } } : {}),
      abilities: a.abilities.map((x) => ({ id: x.id, name: x.name, gist: x.gist, text: x.text, parts: (x.parts || []).map((p) => ({ part: p.part, text: p.text })) })),
      ...(a.fighting ? { fighting: { gist: a.fighting.gist, text: a.fighting.text } } : {}) };
  },
  /** What someone holds and what they belong to now (or at a time): the objects whose holder they are, the groups
   *  whose members they are among. */
  ties(s: State, id: Id, at?: number): { holds: Id[]; memberOf: Id[] } {
    there(s, id, 'ties'); when(at, 'ties');
    const t = tiesOf(s._state, id, at ?? s._state.clock.hi);
    return { holds: [...t.holds], memberOf: [...t.memberOf] };
  },
  /** Local time: the world's frames (places whose time is not the main clock's: another calendar, another speed),
   *  each with its time at the main clock's `at` (now by default) and the places in it. */
  frames(s: State, at?: number): { id: Id; name: string; local: string; linked: boolean; places: Id[] }[] {
    when(at, 'frames');
    const fx = s.world.frames, t = at ?? s._state.clock.hi;
    return [...fx.frames.values()].map((f) => ({ id: f.id, name: f.name, local: localTime(f, t), linked: f.clock.kind === 'linked', places: [...fx.placeFrame].filter(([, fid]) => fid === f.id).map(([p]) => p) }));
  },
  /** The confrontation under way, if one is: who is in it, since when, the things of the setting at work in it. */
  confrontation(s: State): { under_way: boolean; participants: Id[]; since?: number; things: { node: Id; why: string }[] } {
    const f = fightNow(s._state);
    return { under_way: f.ongoing, participants: f.ongoing ? [...f.participants] : [], ...(f.ongoing && f.since !== null ? { since: f.since } : {}), things: f.ongoing ? f.things.map((t) => ({ ...t })) : [] };
  },
  /** The states someone is in now (hurt, carrying something): each with its count where counted, since when, and
   *  the time it is over by itself (until) when it does not last. */
  states(s: State, of: Id): { text: string; count?: number; since: number; until?: number; node?: Id }[] {
    there(s, of, 'states');
    return statusesOf(s._state, of).map((x) => ({ text: x.text, ...(x.count != null ? { count: x.count } : {}), since: x.tick, ...(x.endsAt !== undefined ? { until: x.endsAt } : {}), ...(x.node ? { node: x.node } : {}) }));
  },
  /** What someone has of the setting now: the nodes of the setting graph they are linked to — by the world's
   *  definition (their abilities, what they are written to have), by an object they hold or a group they belong to
   *  (via, how), by a link entry. */
  links(s: State, of: Id): { node: Id; name: string; label: string; via?: Id; how?: 'holds' | 'belongs' }[] {
    there(s, of, 'links');
    const N = settingNodes(s.world, s._state);
    return linksOf(s.world, s._state, of).map((l) => ({ node: l.node, name: N.get(l.node)?.name || l.node, label: l.label, ...(l.via && l.via !== l.node ? { via: l.via, how: l.how === 'holds' ? 'holds' as const : 'belongs' as const } : {}) }));
  },
  /** The setting graph confrontations are judged by: what the world runs on (basis), its nodes (concepts, rules,
   *  abilities, precedents, fights; owner: whose ability it is) and the links between them. Empty for a world without one. */
  setting(s: State): { basis: string; nodes: { id: Id; kind: string; name: string; gist: string; text: string; /** what must be so for it to hold (left out: it holds everywhere in this world). */ premise?: string; owner?: Id }[]; links: { from: Id; to: Id; label: string }[] } {
    const N = settingNodes(s.world, s._state);
    return { basis: s.world.setting.basis, nodes: [...N.values()].map((n) => ({ id: n.id, kind: n.kind, name: n.name, gist: n.gist, text: n.text, ...(n.premise ? { premise: n.premise } : {}), ...(n.owner ? { owner: n.owner } : {}) })),
      links: [...s.world.setting.linksFrom.values()].flat().map((l) => ({ from: l.from, to: l.to, label: l.label })) };
  },
  /** The nodes of the setting a text names, in the order of the text, with the words that name each: concepts,
   *  rules and abilities whose name stands in it. What belongs to one entity (its own abilities, what an
   *  organization or an object is) counts only when that entity is among `owners` (those in the scene, those the
   *  text speaks of). Code, no model: what a text only describes is not found. With `reach` (from these nodes,
   *  `inward`): the part of the setting a text brings into play. */
  named(s: State, o: { text: string; owners?: Id[] }): { node: Id; name: string; words: string }[] {
    if (!o || typeof o.text !== 'string') throw new EngineError('invalid_input', 'query.named: "text" is the text to read');
    for (const id of o.owners || []) there(s, id, 'named');
    const N = settingNodes(s.world, s._state);
    return namedInText(s._index, o.text, o.owners || []).map((n) => ({ node: n.node, name: N.get(n.node)!.name, words: n.words }));
  },
  /** The part of the setting graph that some people and things reach: from each of `from` (entities: people, a
   *  place, an object; or nodes of the graph themselves) what they are linked to and the fights they were in,
   *  then outward along the links between nodes up to maxDepth (default 3). The walk never goes into another entity.
   *  Nodes up to fullDepth (default 2) come whole (text, parts), further ones as their gist.
   *  Precedents come by what they are a case of: one is reached when a start is, is linked to, or has as its own
   *  ability a thing the precedent is linked to. It comes with `caseOf`, those things; whole when all it is a case
   *  of is in play here. So people the world never wrote still get how such meetings went.
   *  In the order of what matters first (what the starts are linked to; the precedents that fit whole or bear on
   *  more than one start, and fights the starts share; then further out and a few precedents that fit in part; the
   *  starts take turns), until `chars` is used up (default 9000; null: no bound): what did not fit is in `left`.
   *  filled: false leaves out links that are a guess (source "fill"). The walk `judge` shows its model, for a host's own.
   *  inward: from a start that is a node (true: every such start; or those listed), also the nodes that link to it —
   *  one step, marked `inward`, after everything reached along the links, and never what belongs to one entity: what
   *  depends on it, what is made of it, what counters it. For reading around what a text names (`named`).
   *  A node that holds only under a condition gives it as `premise`, whole or as a gist. */
  reach(s: State, o: { from: Id[]; maxDepth?: number; fullDepth?: number; chars?: number | null; filled?: boolean; inward?: boolean | Id[] }): {
    nodes: { id: Id; kind: string; name: string; owner?: Id; depth: number; /** which of `from` reach it. */ from: Id[]; /** what it was reached from (one of `from`, or a node) and by which link (null: the start itself, or a fight it was in). */ through: { from: Id; label: string | null };
      /** it links to `through.from` (the walk went against the link). */ inward?: true;
      /** a precedent: the things `from` have in play that it is a case of (through.from: the first of them). */ caseOf?: Id[];
      full: boolean; gist: string; premise?: string; text?: string; parts?: { part: string; text: string }[]; who?: Id[] }[];
    left: Id[]; chars: number;
  } {
    if (!o || !Array.isArray(o.from) || !o.from.length) throw new EngineError('invalid_input', 'query.reach: "from" is a list of entities or nodes, at least one');
    const N = settingNodes(s.world, s._state);
    for (const id of o.from) if (typeof id !== 'string' || !(N.has(id) || s._index.entityExists(id))) throw new EngineError('invalid_input', `query.reach: unknown entity or node "${String(id)}"`);
    const depth = (v: unknown, what: string, d: number) => { if (v === undefined) return d; if (!Number.isInteger(v) || (v as number) < 1) throw new EngineError('invalid_input', `query.reach: "${what}" is a whole number, 1 or more`); return v as number; };
    if (o.chars !== undefined && o.chars !== null && !(typeof o.chars === 'number' && o.chars > 0)) throw new EngineError('invalid_input', 'query.reach: "chars" is a number above 0, or null for no bound');
    const maxDepth = depth(o.maxDepth, 'maxDepth', 3);
    const w = walkSetting(s.world, s._state, [...new Set(o.from)], { maxDepth, fullDepth: depth(o.fullDepth, 'fullDepth', 2), budgetChars: o.chars === null ? Infinity : o.chars ?? 9000, ...(o.filled === false ? { objective: true } : {}), ...(o.inward ? { inward: o.inward } : {}) });
    return {
      nodes: w.nodes.map((x) => ({ id: x.node.id, kind: x.node.kind, name: x.node.name, ...(x.node.owner ? { owner: x.node.owner } : {}), depth: x.depth, from: x.from, through: { from: x.viaFrom, label: x.viaLabel }, ...(x.inward ? { inward: true as const } : {}), ...(x.caseOf ? { caseOf: x.caseOf } : {}), full: x.full, gist: x.node.gist, ...(x.node.premise ? { premise: x.node.premise } : {}),
        ...(x.full ? { text: x.node.text, ...(x.node.parts ? { parts: x.node.parts.map((p) => ({ part: p.part, text: p.text })) } : {}) } : {}), ...(x.node.who ? { who: x.node.who } : {}) })),
      left: w.cut, chars: w.chars,
    };
  },
  /** The setting in play for some texts: the whole of reading the setting graph by what is written, as one step.
   *  The nodes the texts name (`named`) come whole; what they link to and what links to them, as gists; with them
   *  what the people acting are in this setting (`actors`, and whoever the texts speak of: the concepts they are
   *  linked to, as gists) and the rules those concepts come under — a rule often stands between the thing named and
   *  the one who touches it. `owners`: those whose own things the texts may name (the scene). `carried`: what was in
   *  play before these texts (the answer of `inPlayAfter` for the reading before): it starts the reading too, without
   *  its name. `chars`: the budget (default 2500; null: no bound); what did not fit is in `left`. `most`: how many
   *  nodes named or carried the reading starts from at most — those the texts name first, then the carried ones, the
   *  least idle first (default: all). `touched`: what the texts bring into play without naming it, with the words
   *  that show it (the answer of the `touch` step, which takes a model): each counts as named. `unmeant`: nodes whose
   *  name stands in the texts with another meaning (the same answer): not named by them. Each node says why it is there (`tie`). A node that holds only under a
   *  condition gives it as `premise`, whole or as a gist: whoever reads the node reads what must be so for it to
   *  hold. Nothing in play: no nodes. */
  inPlay(s: State, o: { texts: string[]; owners?: Id[]; actors?: Id[]; carried?: { node: Id; idle: number }[]; touched?: { node: Id; words: string }[]; unmeant?: Id[]; chars?: number | null; most?: number | null }): {
    nodes: { id: Id; kind: string; name: string; owner?: Id; depth: number; full: boolean; gist: string; premise?: string; text?: string; parts?: { part: string; text: string }[];
      /** named: the texts name it (words). meant: they bring it into play without its name (`touched`; words). carried: in play since before. is: what `who` is (by the link `label`). link: reached from `from` by the link `label` (inward: it links to `from`). */
      tie: { how: 'named'; words: string } | { how: 'meant'; words: string } | { how: 'carried' } | { how: 'is'; who: Id; label: string } | { how: 'link'; from: Id; label: string | null; inward?: true } }[];
    named: { node: Id; name: string; words: string; meant?: true }[]; carried: { node: Id; idle: number }[]; are: { node: Id; who: Id }[]; left: Id[]; chars: number;
  } {
    if (!o || !Array.isArray(o.texts) || o.texts.some((x) => typeof x !== 'string')) throw new EngineError('invalid_input', 'query.inPlay: "texts" is a list of texts');
    for (const id of [...(o.owners || []), ...(o.actors || [])]) there(s, id, 'inPlay');
    if (o.chars !== undefined && o.chars !== null && !(typeof o.chars === 'number' && o.chars > 0)) throw new EngineError('invalid_input', 'query.inPlay: "chars" is a number above 0, or null for no bound');
    if (o.most !== undefined && o.most !== null && !(Number.isInteger(o.most) && o.most >= 1)) throw new EngineError('invalid_input', 'query.inPlay: "most" is a whole number, 1 or more, or null for all');
    const N = settingNodes(s.world, s._state);
    for (const c of o.carried || []) if (!c || typeof c.node !== 'string' || !N.has(c.node) || !Number.isInteger(c.idle) || c.idle < 0) throw new EngineError('invalid_input', 'query.inPlay: "carried" is a list of { node, idle }: a node of the setting and a whole number, 0 or more');
    for (const t of o.touched || []) if (!t || typeof t.node !== 'string' || !N.has(t.node) || typeof t.words !== 'string') throw new EngineError('invalid_input', 'query.inPlay: "touched" is a list of { node, words }: a node of the setting and the words that show it');
    for (const id of o.unmeant || []) if (typeof id !== 'string' || !N.has(id)) throw new EngineError('invalid_input', 'query.inPlay: "unmeant" is a list of nodes of the setting');
    const r = readSetting(s._index, { texts: o.texts, owners: o.owners, actors: o.actors, carried: o.carried, touched: o.touched, unmeant: o.unmeant, chars: o.chars === null ? Infinity : o.chars ?? 2500, most: o.most ?? null });
    if (!r) return { nodes: [], named: [], carried: [], are: [], left: [], chars: 0 };
    return {
      nodes: r.nodes.map((x) => ({ id: x.node.id, kind: x.node.kind, name: x.node.name, ...(x.node.owner ? { owner: x.node.owner } : {}), depth: x.depth, full: x.full, gist: x.node.gist, ...(x.node.premise ? { premise: x.node.premise } : {}),
        ...(x.full ? { text: x.node.text, ...(x.node.parts ? { parts: x.node.parts.map((p) => ({ part: p.part, text: p.text })) } : {}) } : {}), tie: x.tie })),
      named: r.read.named.map((n) => ({ node: n.node, name: N.get(n.node)!.name, words: n.words, ...(n.meant ? { meant: true as const } : {}) })), carried: r.read.carried || [], are: r.read.are, left: r.read.left, chars: r.read.chars,
    };
  },
  /** What stays in play after a reply to a reading (`inPlay`), for the next one's `carried`. What the reading named
   *  stays; what it carried stays until `turns` replies in a row have gone by in which nothing named it (`again`:
   *  the carried nodes the reply itself names — idle from 0 again); what the reply brings up by name and was not in
   *  the reading (`raised`) is in play for the next turn only, unless named again. A host keeps the answer with the
   *  reply and drops it when the story leaves the scene behind (a jump in time). */
  inPlayAfter(s: State, o: { named: Id[]; carried?: { node: Id; idle: number }[]; again?: Id[]; raised?: Id[]; turns: number }): { node: Id; idle: number }[] {
    if (!o || !Array.isArray(o.named)) throw new EngineError('invalid_input', 'query.inPlayAfter: "named" is the list of the nodes the reading named');
    if (!Number.isInteger(o.turns) || o.turns < 0) throw new EngineError('invalid_input', 'query.inPlayAfter: "turns" is a whole number, 0 or more (0: nothing stays)');
    const N = settingNodes(s.world, s._state);
    for (const id of [...o.named, ...(o.again || []), ...(o.raised || []), ...(o.carried || []).map((c) => c?.node)]) if (typeof id !== 'string' || !N.has(id)) throw new EngineError('invalid_input', `query.inPlayAfter: unknown node "${String(id)}"`);
    return inPlayAfter({ named: o.named.map((node) => ({ node, words: '' })), carried: o.carried, are: [], nodes: [], left: [], chars: 0, used: o.again, raised: o.raised }, o.turns);
  },
  /** A marker of the world: whether it is settled (by an entry, at `at`; happened, or ruled out), and the time it is
   *  over at the latest when nothing settles it (by). */
  marker(s: State, id: Id): { settled: boolean; happened?: boolean; at?: number; by?: number } {
    const by = s.world.markers.get(id);
    if (by === undefined) bad(`unknown marker "${String(id)}"`);
    const d = s._state.settled.get(id);
    return { settled: !!d, ...(d ? { happened: d.happened, at: d.tick } : {}), ...(Number.isFinite(by) ? { by } : {}) };
  },
  /** A fact now, or as it stood at a time. */
  fact(s: State, entity: Id, predicate: Id, at?: number): FactAnswer {
    there(s, entity, 'fact'); when(at, 'fact');
    const f = factAt(s._state, entity, predicate, at === undefined ? undefined : { tick: at });
    if (!f.known) return { known: false };
    const rec = f.supportRecordId ? s._state.recordById.get(f.supportRecordId) : undefined;
    return { known: true, value: f.value, since: f.validFrom, ...(f.endsAt !== undefined ? { until: f.endsAt } : {}), ...why(s, rec) };
  },
  /** Every change a fact went through, in order. until: that change was over by itself then. */
  history(s: State, entity: Id, predicate: Id): (Change_ & Source)[] {
    there(s, entity, 'history');
    return factHistory(s._state, entity, predicate).map((t) => { const u = over(s, t); return { at: t.tick, ...(t.op === 'set' ? { value: t.value } : {}), cleared: t.op === 'unset', ...(u !== undefined ? { until: u } : {}), ...why(s, s._state.recordById.get(t.recordId)) }; });
  },
  /** An entity as it stands: its name, kind and every fact known of it now (or at a time). */
  entity(s: State, id: Id, at?: number): { id: Id; name: string; kind: string; facts: { predicate: Id; value: FactValue; since: number }[] } | null {
    when(at, 'entity');
    if (!s._index.entityExists(id)) return null;
    const facts: { predicate: Id; value: FactValue; since: number }[] = [];
    for (const k of s._state.facts.keys()) {
      if (!k.startsWith(id + '|')) continue;
      const p = k.slice(id.length + 1);
      const f = factAt(s._state, id, p, at === undefined ? undefined : { tick: at });
      if (f.known) facts.push({ predicate: p, value: f.value!, since: f.validFrom! });
    }
    return { id, name: s._index.entityName(id), kind: s._index.entityKind(id), facts };
  },
  /** Where a place lies: the places it is part of, the nearest first (within: the house a room is in, the street
   *  the house is in), and the places that are part of it, at any depth (contains). From the world's definition and
   *  the entries that brought places in (an entity's `within`). null: not a place of this world. */
  place(s: State, id: Id): { id: Id; name: string; within: Id[]; contains: Id[] } | null {
    const idx = s._index;
    if (!idx.entityExists(id) || idx.entityKind(id) !== 'place') return null;
    return { id, name: idx.entityName(id), within: idx.placesAround(id), contains: idx.placesInside(id) };
  },
  /** The grudges in force (at a time): all, or those of one holder, or those against one target. */
  grudges(s: State, q: { holder?: Id; target?: Id; at?: number } = {}): GrudgeView[] {
    if (q.holder !== undefined) there(s, q.holder, 'grudges (holder)');
    if (q.target !== undefined) there(s, q.target, 'grudges (target)');
    when(q.at, 'grudges');
    return grudgesNow(s._state, q.at ?? s._state.clock.hi).filter((g) => g.target !== null && (!q.holder || g.holder === q.holder) && (!q.target || g.target === q.target))
      .map((g) => ({ id: g.key ?? '', holder: g.holder, target: g.target!, why: g.why, because: [...(g.because || [])], since: g.since, comes: g.comes }));
  },
  /** What is to come of what happened, in force (at a time), grudges among them: all, or what any of those named is to
   *  do (by), or what is to reach any of those named (to). Each: one id or several ( — a person, the groups they belong to, the
   *  place they are in). Earliest first. */
  consequences(s: State, q: { by?: Id | Id[]; to?: Id | Id[]; at?: number } = {}): ConsequenceView[] {
    if ('target' in q || 'holder' in q) bad('consequences / due: the filters are "by" and "to"');
    const by = some(q.by), to = some(q.to);
    for (const b of by || []) there(s, b, 'consequences (by)');
    for (const t of to || []) there(s, t, 'consequences (to)');
    when(q.at, 'consequences');
    return coming(s, q.at ?? s._state.clock.hi).filter((c) => (!by || c.by.some((b) => by.includes(b))) && (!to || c.to.some((t) => to.includes(t))));
  },
  /** How what was to come ended, or that it stands: one outcome for each time a thing was set for, in the order they
   *  began (id: of that one thing; left out: of everything). Unlike `consequences`, which lists what is in force,
   *  this stays answerable after its time: met, lapsed (its time ran out and its people had not met), over (called
   *  off or settled), moved (to another time: the next outcome of that id), void, or standing — with who was shown
   *  there and who was shown away. What the ledger was told and no more: it does not say who was to blame, who
   *  waited, or who knows of it (the events written of it say that: knowsOf). at: as known at that time. */
  outcomes(s: State, q: { id?: string; at?: number } = {}): Outcome[] {
    if (q.id !== undefined && typeof q.id !== 'string') bad('outcomes: "id" is the id of something that was to come');
    when(q.at, 'outcomes');
    return outcomesAt(s._state, q.at ?? s._state.clock.hi, q.id);
  },
  /** What comes now: those of `consequences` whose time has come. The host stages each (or lets it pass), writes
   *  down what happened, and settles it (over). */
  due(s: State, q: { by?: Id | Id[]; to?: Id | Id[]; at?: number } = {}): ConsequenceView[] {
    const at = q.at ?? s._state.clock.hi;
    return query.consequences(s, q).filter((c) => c.comes <= at);
  },
  /** Whether someone has reason to know of an event (at a time): it is public, they did it, or they were told. */
  knowsOf(s: State, who: Id, event: string, at?: number): boolean {
    there(s, who, 'knowsOf'); when(at, 'knowsOf');
    const o = s._state.occurrences.get(event);
    if (!o) bad(`knowsOf: unknown event "${String(event)}"`);
    const t = at ?? s._state.clock.hi;
    return o!.time.lo <= t && knowsEvent(o!, who, t);
  },
  /** What people know about each other that is not an event: all, or by knower, or by subject. */
  knowledge(s: State, q: { knower?: Id; subject?: Id; at?: number } = {}): KnowledgeView[] {
    if (q.knower !== undefined) there(s, q.knower, 'knowledge (knower)');
    if (q.subject !== undefined) there(s, q.subject, 'knowledge (subject)');
    when(q.at, 'knowledge');
    const at = q.at ?? s._state.clock.hi;
    const last = new Map<string, KnowledgeView & { gone: boolean }>();
    for (const t of s._state.ties) {
      if (t.tick > at || !t.who || !t.subject) continue;
      const k = `${t.who}|${t.subject}|${t.key ?? ''}`;
      const was = last.get(k);
      last.delete(k);   // (replaced: it takes its place among the latest)
      last.set(k, { id: t.key ?? '', knower: t.who, subject: t.subject, about: t.about, events: [...(t.events || [])], since: was && !was.gone && was.about === t.about ? was.since : t.tick, gone: !!t.removed });
    }
    return [...last.values()].filter((k) => !k.gone && (!q.knower || k.knower === q.knower) && (!q.subject || k.subject === q.subject)).map(({ gone: _g, ...k }) => k);
  },
  /** Whom words of the story mean (a name, an alias, or words an entry bound): the ids, one when it is clear. */
  who(s: State, words: string): Id[] { return s._index.whoIs(words); },
  /** One event. */
  event(s: State, id: string): EventView | null { const o = s._state.occurrences.get(id); return o ? view(s, o) : null; },
  /** (What a viewer knows is as of `at`: someone told of an event later did not know of it before.)
   *  What is worth recalling now: the events that involve those asked about or changed a fact of theirs, those whose
   *  words match the text (words shared with an event's title, account, phrases or the names of those in it: by the
   *  words, not by the meaning), those asked for by id (a grudge's `because`), with the events that caused them
   *  (two steps back) and those that came of them (two steps on). Only what happened by `at`. viewer: only what that character has
   *  reason to know of (without it: everything, as a narrator who knows all). Newest first, causes after what they
   *  explain. */
  recall(s: State, q: { about?: Id[]; text?: string; events?: string[]; at?: number; viewer?: Id; limit?: number }): Recalled[] {
    for (const e of q.about || []) there(s, e, 'recall (about)');
    if (q.viewer !== undefined) there(s, q.viewer, 'recall (viewer)');
    for (const e of q.events || []) if (!s._state.occurrences.has(e)) bad(`recall (events): unknown event "${String(e)}"`);
    when(q.at, 'recall');
    if (q.limit !== undefined && !(Number.isInteger(q.limit) && q.limit >= 1)) bad('recall: "limit" is a whole number, 1 or more');
    const at = q.at ?? s._state.clock.hi;
    // What a viewer has grounds to know, and what had happened by an earlier time, is the ledger projected so
    // (project): everything below — what matches, how it ranks, what it came of — is then worked out among what is
    // there, and what is not there can neither be found nor crowd anything out.
    const all = s;
    // (asked of a state that is itself a projection: for one of its people, or not at all)
    const held = s._state.view?.as;
    if (q.viewer !== undefined && held && !held.includes(q.viewer)) bad(`recall: this state is what ${held.join(', ')} ${held.length > 1 ? 'have' : 'has'} grounds to know; ${q.viewer} is not among them (ask the world)`);
    if (q.viewer !== undefined || at < s._state.clock.hi) s = project(s, { ...(q.viewer !== undefined ? { as: q.viewer } : {}), at });
    const why = new Map<string, Set<Recalled['why'][number]>>();
    const mark = (id: string, w: Recalled['why'][number]) => { if (!why.has(id)) why.set(id, new Set()); why.get(id)!.add(w); };
    for (const e of q.about || []) for (const id of s._index.occurrencesForEntity(e)) mark(id, 'about');
    // an event is about what it changed as well (the stall an event wrecked took no part in it)
    const about = new Set(q.about || []);
    if (about.size) for (const o of s._state.occurrences.values()) if (o.outcome.some((d) => about.has(d.entity_id))) mark(o.occurrenceId, 'about');
    if (q.text) for (const h of s._index.semanticSearch(q.text, Math.max(8, q.limit ?? 0))) mark(h.occurrenceId, 'text');
    for (const e of q.events || []) mark(e, 'event');
    const ok = (id: string) => { const o = s._state.occurrences.get(id); return !!o && o.time.lo <= at; };
    const direct = [...why.keys()].filter(ok);
    for (const id of s._index.causalClosure(direct, { maxDepth: 2 })) if (!why.has(id) || !direct.includes(id)) { if (ok(id)) mark(id, 'cause'); }
    // and what came of them (two steps on): the events that name them among their causes
    const from = new Map<string, string[]>();
    for (const o of s._state.occurrences.values()) for (const c of o.causes) from.set(c, [...(from.get(c) || []), o.occurrenceId]);
    let level = direct;
    for (let depth = 0; depth < 2 && level.length; depth++) {
      const next: string[] = [];
      for (const id of level) for (const e of from.get(id) || []) if (!direct.includes(e) && ok(e) && !why.get(e)?.has('effect')) { mark(e, 'effect'); next.push(e); }
      level = next;
    }
    // (who knows of each: as the whole ledger has it when nobody in particular asks, else those asked for)
    const out = [...why.keys()].filter(ok).map((id) => ({ ...view(q.viewer !== undefined ? s : all, (q.viewer !== undefined ? s : all)._state.occurrences.get(id)!, at), why: [...why.get(id)!] }));
    const rank = (r: Recalled) => (r.why.some((w) => w === 'about' || w === 'text' || w === 'event') ? 0 : 1);
    out.sort((a, b) => rank(a) - rank(b) || b.at.to - a.at.to || (a.id < b.id ? -1 : 1));
    return out.slice(0, q.limit ?? 12);
  },
  /** Whether a condition holds now (or at a time), part by part. A condition is data: a host writes what must be so
   *  for a line to be said, a choice to be offered, a scene to start, a route to stay open, and asks it here; the
   *  answer says which parts hold and what each rests on. Every test is computed from the ledger (no model). */
  check(s: State, c: Condition, at?: number): CheckAnswer {
    when(at, 'check');
    const t = at ?? s._state.clock.hi;
    const parts: CheckPart[] = [];
    const ok = test(s, c, t, true, parts, 'check');
    return { ok, parts };
  },
};

/** What a host can ask of the ledger as data (query.check). Atoms: */
export type Condition =
  | { all: Condition[] } | { any: Condition[] } | { not: Condition }
  /** An event is in the ledger, at or before the time. */
  | { happened: string }
  /** Someone has reason to know of an event (knowsOf): false while it has not happened. */
  | { knows: Id; of: string }
  /** Someone knows something about someone that is not an event (a `knows` entry in force; id: that one). */
  | { knows: Id; about: Id; id?: string }
  /** A fact holds: it is known, and (when given) its value is `is`, a set of entities has `has` among it, a number is
   *  at least `atLeast` and below `below`. */
  | { fact: [Id, Id]; is?: FactValue; has?: Id; atLeast?: number; below?: number }
  /** A marker of the world is settled: it happened (default), or (happened: false) it was ruled out. */
  | { settled: Id; happened?: boolean }
  /** A consequence or grudge is in force (not over, not lapsed); due: it has come (its time is here). */
  | { coming: string; due?: boolean }
  /** Two people have a relation that is not over. */
  | { related: [Id, Id] }
  /** Someone is in a state, by its text as written (hurt, carrying the letter). */
  | { state: string; of: Id };
/** One atom of a condition: whether it holds, whether the condition wants it to (false under an odd number of
 *  `not`), and what it rests on (the entry, the event) when it holds. ok: holds === wanted. */
export interface CheckPart extends Source { test: Condition; holds: boolean; wanted: boolean; ok: boolean; why?: string }
export interface CheckAnswer { ok: boolean; parts: CheckPart[] }

function test(s: State, c: Condition, t: number, wanted: boolean, parts: CheckPart[], at: string): boolean {
  if (!c || typeof c !== 'object' || Array.isArray(c)) bad(`${at}: a condition is an object (all, any, not, happened, knows, fact, settled, coming, related, state)`);
  const keys = Object.keys(c);
  if ('all' in c || 'any' in c) {
    const list = 'all' in c ? c.all : (c as { any: Condition[] }).any;
    if (!Array.isArray(list)) bad(`${at}: "${keys[0]}" is a list of conditions`);
    const r = list.map((x, i) => test(s, x, t, wanted, parts, `${at}.${keys[0]}[${i}]`));   // (every part is asked: a host shows them all)
    return 'all' in c ? r.every(Boolean) : r.some(Boolean);
  }
  if ('not' in c) return !test(s, c.not, t, !wanted, parts, `${at}.not`);
  const part = (holds: boolean, extra: Partial<CheckPart> = {}): boolean => { parts.push({ test: c, holds, wanted, ok: holds === wanted, ...extra }); return holds; };
  const ev = (id: unknown): string | null => { if (typeof id !== 'string' || !id) bad(`${at}: an event is given by its id`); const o = s._state.occurrences.get(id as string); return o && o.time.lo <= t ? id as string : null; };
  if ('happened' in c) { const o = ev(c.happened); return part(!!o, o ? { event: o } : { why: 'not in the ledger (yet)' }); }
  if ('knows' in c) {
    there(s, c.knows, `${at} (knows)`);
    if ('of' in c) { const o = ev(c.of); if (!o) return part(false, { why: 'the event is not in the ledger (yet)' }); return part(query.knowsOf(s, c.knows, o, t), { event: o }); }
    if ('about' in c) {
      there(s, c.about, `${at} (about)`);
      const k = query.knowledge(s, { knower: c.knows, subject: c.about, at: t }).filter((x) => c.id === undefined || x.id === c.id);
      return part(k.length > 0, k.length ? { note: k[k.length - 1].about } : {});
    }
    bad(`${at}: "knows" goes with "of" (an event) or "about" (someone)`);
  }
  if ('fact' in c) {
    if (!Array.isArray(c.fact) || c.fact.length !== 2) bad(`${at}: "fact" is [entity, predicate]`);
    const [e, p] = c.fact;
    there(s, e, `${at} (fact)`);
    if (!s.world.predicates.has(p)) bad(`${at}: unknown predicate "${String(p)}"`);
    const f = query.fact(s, e, p, t);
    const src: Partial<CheckPart> = { ...(f.entry !== undefined ? { entry: f.entry } : {}), ...(f.event ? { event: f.event } : {}), ...(f.note ? { note: f.note } : {}) };
    if (!f.known) return part(false, { why: 'not known' });
    const v = f.value;
    let holds = true;
    if ('is' in c && c.is !== undefined) holds &&= Array.isArray(c.is) ? Array.isArray(v) && c.is.length === v.length && c.is.every((x) => v.includes(x)) : v === c.is;
    if (c.has !== undefined) holds &&= Array.isArray(v) && v.includes(c.has);
    if (c.atLeast !== undefined || c.below !== undefined) {
      if (typeof v !== 'number') bad(`${at}: atLeast / below need a number fact ("${p}" of "${e}" is ${JSON.stringify(v)})`);
      if (c.atLeast !== undefined) holds &&= (v as number) >= c.atLeast;
      if (c.below !== undefined) holds &&= (v as number) < c.below;
    }
    return part(holds, src);
  }
  if ('settled' in c) {
    const m = query.marker(s, c.settled);
    const yes = m.settled && m.at !== undefined && m.at <= t && m.happened === (c.happened ?? true);
    return part(yes, m.settled ? {} : { why: 'not settled' });
  }
  if ('coming' in c) {
    const k = coming(s, t).find((x) => x.id === c.coming);
    return part(!!k && (!c.due || k.comes <= t), k ? {} : { why: 'not in force' });
  }
  if ('related' in c) {
    if (!Array.isArray(c.related) || c.related.length !== 2) bad(`${at}: "related" is [a, b]`);
    for (const x of c.related) there(s, x, `${at} (related)`);
    const r = query.relation(s, c.related[0], c.related[1]);
    return part(!!r && !r.ended && (r.since ?? 0) <= t);
  }
  if ('state' in c) {
    there(s, c.of, `${at} (state)`);
    const want = normalizeName(String(c.state));
    return part(statusesOf(s._state, c.of, t).some((x) => normalizeName(x.text) === want));
  }
  return bad(`${at}: unknown condition ${JSON.stringify(keys)} (all, any, not, happened, knows, fact, settled, coming, related, state)`);
}
