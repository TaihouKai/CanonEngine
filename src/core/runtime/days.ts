// The days of the world's people in a game driven by a program (createGame's `days`): where each one is and what
// they are about, worked out with no model by the kernel's arrange — from the stretches of a day the program gives,
// what the game's ledger has them committed to, and what the original story needs them at (storyHas: the story's own,
// whatever the program tells of anyone's day). Nothing is stored for a
// day nobody looked at; what was looked at once it began is kept (so that what the program showed does not change
// when its options are weighed differently later), in the game's save.
import { EngineError, arrange, formatTick, type Commitment, type DrawOption, type Stretch, type Whereabouts, type State, type Id } from '../kernel';
import type { LoadedPack } from '../game/pack';
import { evalCondition } from '../game/ledger';
import type { GameIndex } from '../game/game-index';

/** One day of the world's calendar: its number, and its first tick and the next day's. */
export interface DayOf { n: number; from: number; to: number }
/** Whose days are arranged, and the stretches of one person's day: a function of its arguments alone, the same
 *  answer whenever it is asked (what changes with the world belongs in the options' `needs`). A stretch may run past
 *  the end of its day. */
export interface Days<O extends DrawOption = DrawOption> { people: Id[] | (() => Id[]); of: (who: Id, day: DayOf) => Stretch<O>[] | null | undefined }

const castOf = new WeakMap<LoadedPack, Map<Id, Id[]>>();
/** The events of the original story each person is in the cast of. */
function castEvents(pack: LoadedPack, who: Id): Id[] {
  let m = castOf.get(pack);
  if (!m) {
    m = new Map();
    for (const t of pack.timeIndex) for (const c of pack.events.get(t.id)!.cast || []) { const l = m.get(c.entity_id); if (l) { if (!l.includes(t.id)) l.push(t.id); } else m.set(c.entity_id, [t.id]); }
    castOf.set(pack, m);
  }
  return m.get(who) || [];
}

/** Everyone who is in the cast of an event of the original story. */
function castPeople(pack: LoadedPack): Id[] { castEvents(pack, ''); return [...castOf.get(pack)!.keys()]; }

/** Something the original story has someone at. event: the pack event; occurred: it took place in this game (else
 *  it is still to come). firm (a Commitment's): a fixed event, which takes place whatever is arranged.
 *  Whether an event is settled and whether it has someone are two things: one with a single time is settled at that
 *  time and has its people after it, until `to`. Nothing here stops having someone because it took place. */
export interface StoryHold extends Commitment { event: Id; occurred: boolean }

/** What the original story has someone at: each event they are in the cast of whose time is known to within a day
 *  (one whose time is only known to within days does not say where they are at an hour) — one that took place, and
 *  one still to come unless its original conditions have failed (a fixed event happens all the same). From its time
 *  until the end of its window; one with a single time, until `endOf` says (the end of the part of their day it
 *  falls in, where the program tells their days), else a scene long.
 *  This is the story's, and asks nothing of how the program arranges anyone's day: someone whose day it does not
 *  tell, and an event that runs across two parts of a day or into the next day, are held all the same. The soonest
 *  first. */
export function storyHas(index: GameIndex, who: Id, endOf?: (at: number) => number | undefined): StoryHold[] {
  const { pack, state } = index, now = state.clock.hi, day = pack.calendar.day;
  const out: StoryHold[] = [];
  for (const id of castEvents(pack, who)) {
    const settled = state.settled.get(id);
    if (settled && settled.disposition !== 'occurred') continue;
    const t = pack.timeIndex.find((x) => x.id === id)!, ev = pack.events.get(id)!;
    if (day && t.hi - t.lo >= day) continue;
    if (!settled && ev.classification !== 'HARD' && evalCondition(ev.canonical_preconditions, state, pack, { tick: now }) === false) continue;
    const end = t.hi > t.lo ? t.hi : endOf?.(t.lo);
    const place = ev.location_ids.find((l) => pack.entities.get(l)?.kind === 'place') ?? null;
    out.push({ id: `event:${id}`, event: id, occurred: !!settled, from: t.lo, to: end !== undefined && end > t.lo ? end : t.lo + pack.calendar.scene, what: ev.title, place, ...(ev.classification === 'HARD' ? { firm: true } : {}) });
  }
  return out.sort((x, y) => x.from - y.from || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
}
const within = (h: Commitment, from: number, to: number) => h.from < to && from < h.to;

/** What cannot be otherwise that has someone within a time: the fixed events of the original story with them in
 *  its cast, as far as they overlap it — still to come, under way, or settled with its time not over yet. What
 *  someone would not agree to be elsewhere for. */
export function fixedHold(index: GameIndex, who: Id, from: number, to: number, endOf?: (at: number) => number | undefined): StoryHold[] {
  return storyHas(index, who, endOf).filter((h) => h.firm && within(h, from, to));
}

/** What the original story has or had someone at within a time, as a fact of this game: each fixed event (it takes
 *  place whatever is arranged), and any other event once it took place, the soonest first. Why someone did not come. */
export function storyIn(index: GameIndex, who: Id, from: number, to: number, endOf?: (at: number) => number | undefined): StoryHold[] {
  return storyHas(index, who, endOf).filter((h) => (h.firm || h.occurred) && within(h, from, to));
}

/** The days of a game: asked by person or by place, with what was looked at kept. */
export class GameDays<O extends DrawOption = DrawOption> {
  constructor(private days: Days<O>, private o: { seed: () => string; kept: () => Record<string, string[]>; keep: (key: string, path: string[]) => void }) {}

  people(): Id[] { return typeof this.days.people === 'function' ? this.days.people() : this.days.people; }

  /** The stretches of someone's day around a time: that day's and the day before's (one of them may run on). None
   *  for someone the program tells no days of (`people` says whose days are told: nothing is drawn for anyone else,
   *  and only what binds them says where they are). */
  stretches(world: State, who: Id, at: number): Stretch<O>[] {
    if (!this.people().includes(who)) return [];
    const len = world.world.calendar.day;
    const dayOf = (n: number): DayOf => (len ? { n, from: n * len, to: (n + 1) * len } : { n: 0, from: -Infinity, to: Infinity });
    const out: Stretch<O>[] = [];
    for (const d of len ? [Math.floor(at / len) - 1, Math.floor(at / len)] : [0]) for (const x of this.days.of(who, dayOf(d)) || []) {
      if (!x || typeof x.id !== 'string' || !Number.isFinite(x.from) || !Number.isFinite(x.to)) throw new EngineError('invalid_input', `days.of("${who}", day ${d}): each stretch has an id, a from and a to`);
      out.push(x);
    }
    return out;
  }

  private work(world: State, index: GameIndex, who: Id, at: number): Whereabouts<O> {
    if (!index.entityExists(who)) throw new EngineError('invalid_input', `whereabouts: unknown entity "${who}"`);
    return arrange.at(world, { who, at, seed: this.o.seed(), stretches: this.stretches(world, who, at), commitments: this.story(world, index, who), kept: this.o.kept() });
  }
  /** What has begun and was looked at stands from now on. */
  private looked(world: State, w: Whereabouts<O>): Whereabouts<O> {
    if (w.by === 'draw' && w.key && w.from <= world._state.clock.hi && !this.o.kept()[w.key]) this.o.keep(w.key, w.path);
    return w;
  }

  /** Until when a time in someone's day runs as the program has it: the end of the stretch it falls in (none: not
   *  said). */
  endOf(world: State, who: Id): (at: number) => number | undefined {
    return (at) => this.stretches(world, who, at).find((x) => x.from <= at && at < x.to)?.to;
  }
  /** What the original story has someone at, in their day: whatever stretches they have, or none. */
  story(world: State, index: GameIndex, who: Id): StoryHold[] { return storyHas(index, who, this.endOf(world, who)); }

  /** As at, for a look that keeps nothing (what comes next for someone). */
  peek(world: State, index: GameIndex, who: Id, at: number): Whereabouts<O> { return this.work(world, index, who, at); }

  /** Where someone is and what they are about (default: now). */
  at(world: State, index: GameIndex, who: Id, at: number = world._state.clock.hi): Whereabouts<O> {
    return this.looked(world, this.work(world, index, who, at));
  }

  /** The people of the world something may bind at a time: those in the cast of an event of the original story, and
   *  those something of the ledger is coming by. Not the player characters: where they are is the program's. */
  private bound(world: State, index: GameIndex): Id[] {
    const ids = new Set<Id>(castPeople(index.pack));
    for (const c of world._state.consequences) for (const p of c.by) ids.add(p);
    return [...ids].filter((p) => index.entityExists(p) && index.entityKind(p) === 'person' && !index.playerIds.includes(p)).sort();
  }

  /** Who is at one of these places (omitted: everyone who is somewhere), each with what they are about. */
  present(world: State, index: GameIndex, input: { places?: string[]; at?: number } = {}): Whereabouts<O>[] {
    // (someone in a room of the house is at the house: a place asked for stands for its parts too)
    const at = input.at ?? world._state.clock.hi, places = input.places ? new Set(input.places.flatMap((p) => [p, ...index.placesInside(p)])) : null;
    const out: Whereabouts<O>[] = [];
    const told = new Set(this.people());
    for (const who of told) {
      if (!index.entityExists(who)) continue;
      const w = this.work(world, index, who, at);
      if (w.place !== null && (!places || places.has(w.place))) out.push(this.looked(world, w));
    }
    // someone whose day the program does not tell is still where the world has them: at what they undertook, and at
    // what the original story has them at (asked by person or by place, the answer is the same)
    for (const who of this.bound(world, index)) {
      if (told.has(who)) continue;
      const w = this.work(world, index, who, at);
      if (w.place !== null && (!places || places.has(w.place))) out.push(w);
    }
    return out;
  }
}

/** What someone is about, in words: the text of what was drawn (an option's `text`, else its id), or the commitment. */
export function aboutOf(w: Whereabouts): string {
  if (w.by === 'commitment') return w.commitment!.what;
  const texts = w.doing.map((o) => (o as { text?: unknown }).text).filter((t): t is string => typeof t === 'string' && !!t);
  return texts.length ? texts[texts.length - 1] : w.path.join(' / ');
}

/** For the GM: what the people of the scene are about by their day; of those named who are not here, that they are
 *  not here and nothing else. Where someone is, is the world's (whereabouts, present; what brings them into a scene is
 *  asked of the program). Who knows it is another thing: what someone here has of an absent person's day comes with
 *  its knowers from what they share (ARRANGED) and from what the story records — never from the day itself, which
 *  nobody but its person is given to know. A narrator told the day writes it into the mouth of whoever is asked. */
export function daysSection(days: GameDays, world: State, index: GameIndex, here: readonly Id[], named: readonly Id[], origin: { y: number; m: number; d: number } | null): string {
  const cal = world.world.calendar, when = (t: number) => formatTick(t, origin, cal);
  const placeName = (p: string | null) => (p === null ? '' : index.entityExists(p) ? index.entityName(p) : p);
  const lines: string[] = [];
  const seen = new Set<Id>();
  for (const who of [...here, ...named]) {
    if (seen.has(who) || !index.entityExists(who) || index.playerIds.includes(who)) continue;
    seen.add(who);
    const w = days.at(world, index, who);
    // (someone whose day the program does not tell: told when something binds them now)
    if (w.by === 'none') continue;
    const until = Number.isFinite(w.to) ? `, until ${when(w.to)}` : '';
    // what they were about before this, so that what is said of their day so far is true too
    const was = Number.isFinite(w.from) && w.from > -Infinity ? days.at(world, index, who, w.from - 1) : null;
    const before = was && was.by !== 'none' ? ` Before that, since ${when(was.from)}: ${aboutOf(was)}.` : '';
    if (here.includes(who)) {
      const next = Number.isFinite(w.to) ? days.peek(world, index, who, w.to) : null;
      lines.push(`- ${index.entityName(who)} (here): ${aboutOf(w)}${until}.${before}${next?.by === 'commitment' ? ` Then: ${next.commitment!.what}${next.place ? ` (${placeName(next.place)})` : ''}.` : ''}`);
    } else if (w.place !== null) lines.push(`- ${index.entityName(who)} (not here).`);
  }
  if (!lines.length) return '';
  return [`PEOPLE'S DAYS (what those here are about now and were before, as the world has it; not something you decide. Keep it true. People know their own day. Someone marked "not here" is not in this scene, and does not come into it by being spoken of, called for or looked for. Where they are and what they are about is not told here, and by this nobody in the scene knows it: someone asked about them says what they have from elsewhere in this prompt (something arranged with them, something the story so far tells), which may be out of date, or that they do not know; a guess is spoken as a guess. The narration itself places them nowhere.)`, ...lines].join('\n');
}
