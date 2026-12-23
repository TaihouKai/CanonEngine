// A person's day: where someone is and what they are about at a time, worked out with no model. The caller gives the
// stretches of their day, each with the things they could do in it (choose.draw draws one); the ledger gives what
// they are committed to (what is coming by them), and the caller may add commitments of its own. The answer is a
// function of what it is given: asked for a person or for a place, in any order and any number of times, it is the
// same, so nobody is in two places and nobody is drawn again by being looked for. Only something real changes it: a
// commitment made, a fact one of the options needs.
//
// A stretch is cut by the commitments that fall in it. Each free part between them has its own draw, made as things
// stood when it began: with the time there was until the next commitment known by then. A commitment made later
// does not change the draw; it takes the person away from it when its time comes.
import type { State } from './kernel';
import type { Id } from './types';
import { choose, type DrawLayer, type DrawOption } from './reasoning';
import { factAt } from './reducer';
import { EngineError } from './util';

/** A stretch of someone's day (ticks: from, up to and not including to) and what they could do in it. */
export interface Stretch<O extends DrawOption = DrawOption> { id: string; from: number; to: number; options: O[] }
/** A time someone is spoken for: from when to when, what for, where (null: not said), and when it was made (what was
 *  not made yet when a free part of the day began did not shorten it; left out: known from the start). firm: it holds
 *  over the others where they overlap (something that cannot be otherwise; of the rest, the one that began first).
 *  yields: it gives way to the others where they overlap (something of their own that can wait), and has the rest of
 *  its time. */
export interface Commitment { id: string; from: number; to: number; what: string; place: string | null; made?: number; firm?: boolean; yields?: boolean }
/** Where someone is and what they are about at a time. from, to: the span this holds for. by: a draw among the
 *  options of the stretch, a commitment, or none (no stretch covers the time, nothing was open, or they are dead).
 *  doing / path: the options drawn, first to last. place: the place of the last drawn option that has one, or the
 *  commitment's. key: what the draw is known by (keep `path` under it and give it back in `kept`, and the draw
 *  stands whatever changes later). layers: how the draw stood, for a developer — not something anyone in the world
 *  knows. */
export interface Whereabouts<O extends DrawOption = DrawOption> {
  who: Id; at: number; from: number; to: number;
  by: 'draw' | 'commitment' | 'none';
  stretch: string | null;
  doing: O[]; path: string[];
  commitment: Commitment | null;
  place: string | null;
  key: string | null;
  layers: DrawLayer[];
}
export interface ArrangeInput<O extends DrawOption = DrawOption> {
  who: Id;
  /** The time asked about. Default: now. */
  at?: number;
  /** What tells this game's draws from another's. */
  seed: string;
  /** The stretches of their day around the time asked (they do not overlap). */
  stretches: Stretch<O>[];
  /** Commitments beside those of the ledger (what is coming by them). */
  commitments?: Commitment[];
  /** Draws kept from before, by key: used as they are while their options still exist. */
  kept?: Record<string, string[]>;
}

const placeOf = (s: State, ids: readonly Id[]): string | null => ids.find((i) => s._index.entityExists(i) && s._index.entityKind(i) === 'place') ?? null;

/** What the ledger has someone committed to: each thing that is coming by them (not a grudge, which is a standing
 *  with someone and no errand), from the time it comes until it lapses or was settled; one with no end holds until
 *  `until(comes)` (the end of the stretch it comes in, or a scene long). One settled before its time never held; one
 *  that does not take their time (its `free`) does not hold them, though it stands. What changes later — its time,
 *  who is free of it — holds from the change on: the part of its time already past stays as it was. */
export function committed(s: State, who: Id, until: (comes: number) => number): Commitment[] {
  // Each change of an arrangement is how it stood from the time the change was made until the next one: a later
  // change (another time, someone free of it, called off) alters what is still to come, and what its time had
  // already taken stays as it was. So a look back at an hour that has passed answers as it did then.
  interface Version { at: number; comes: number; lapses?: number; what: string; to: Id[]; by: Id[]; free?: Id[]; yields?: boolean; ends?: number; first: boolean }
  const versions = new Map<string, Version[]>();
  for (const c of s._state.consequences) {
    if (c.kind === 'grudge') continue;
    const list = versions.get(c.id) || [], had = list.at(-1), live = had && had.ends === undefined ? had : undefined;
    if (live) live.ends = c.tick;
    if (c.over) continue;
    // (free: those whose time it does not take; as it was while it stands at the same time, unless the change says)
    list.push({ at: c.tick, comes: c.comes, lapses: c.lapses, what: c.what, to: c.to, by: c.by, free: c.free ?? (live && live.comes === c.comes ? live.free : undefined), yields: c.yields ?? (live && live.comes === c.comes ? live.yields : undefined), first: !live });
    versions.set(c.id, list);
  }
  const out: Commitment[] = [];
  for (const [id, list] of versions) for (const v of list) {
    // (it stands as what was said and is not where they will be: nothing of their day is taken by it)
    if (!v.by.includes(who) || v.free?.includes(who)) continue;
    // from when it comes — a change of one that stood: from when the change was made — until it lapses, the next
    // change, or (with no end) the end of the stretch it comes in
    const from = v.first ? v.comes : Math.max(v.comes, v.at);
    const to = Math.min(v.lapses ?? Infinity, v.ends ?? Infinity, v.lapses === undefined ? Math.max(until(v.comes), v.comes) : Infinity);
    if (!(to > from)) continue;
    const place = placeOf(s, v.to), last = out.at(-1);
    // (changes that left its time, its words and its place as they were — a report of who came — are one stretch)
    if (last && last.id === id && last.to === from && last.what === v.what && last.place === place && !!last.yields === !!v.yields) last.to = to;
    // (made: when this stretch of it came to be known — one who is held again after being free of it was not known
    // to be held before, and what they were about until then is not shortened by it)
    else out.push({ id, from, to, what: v.what, place, made: v.at, ...(v.yields ? { yields: true } : {}) });
  }
  return out;
}

function check<O extends DrawOption>(s: State, input: ArrangeInput<O>): void {
  if (!input || typeof input.who !== 'string' || !s._index.entityExists(input.who)) throw new EngineError('invalid_input', `arrange: unknown entity "${String(input?.who)}"`);
  if (typeof input.seed !== 'string' || !input.seed) throw new EngineError('invalid_input', 'arrange: "seed" is a string that tells this game\'s draws from another\'s');
  if (input.at !== undefined && !Number.isFinite(input.at)) throw new EngineError('invalid_input', 'arrange: "at" is a time in ticks');
  if (!Array.isArray(input.stretches)) throw new EngineError('invalid_input', 'arrange: "stretches" is a list of { id, from, to, options }');
  const sorted = [...input.stretches].sort((a, b) => a.from - b.from);
  sorted.forEach((x, i) => {
    if (!x || typeof x.id !== 'string' || !x.id || !Number.isFinite(x.from) || !Number.isFinite(x.to) || !(x.to > x.from) || !Array.isArray(x.options)) throw new EngineError('invalid_input', 'arrange: each stretch has an id, a from and a later to, and options');
    if (i && sorted[i - 1].to > x.from) throw new EngineError('invalid_input', `arrange: stretches "${sorted[i - 1].id}" and "${x.id}" overlap`);
  });
  for (const c of input.commitments || []) if (!c || typeof c.id !== 'string' || !Number.isFinite(c.from) || !(c.to > c.from)) throw new EngineError('invalid_input', 'arrange: each commitment has an id, a from and a later to');
}

export const arrange = {
  /** Where someone is and what they are about at a time. */
  at<O extends DrawOption>(s: State, input: ArrangeInput<O>): Whereabouts<O> {
    check(s, input);
    const now = s._state.clock.hi, at = input.at ?? now, who = input.who;
    const none = (from: number, to: number, stretch: string | null): Whereabouts<O> => ({ who, at, from, to, by: 'none', stretch, doing: [], path: [], commitment: null, place: null, key: null, layers: [] });
    const alive = factAt(s._state, who, 'alive', { tick: Math.min(at, now) });
    if (alive.known && alive.value === false) return none(at, at, null);
    const stretches = [...input.stretches].sort((a, b) => a.from - b.from);
    const S = stretches.find((x) => x.from <= at && at < x.to) ?? null;
    // (one with no end: to the end of the stretch it comes in; where no stretch is, a scene long, as held has it —
    // what someone undertook holds whether or not the caller tells that part of their day)
    const endOf = (t: number) => stretches.find((x) => x.from <= t && t < x.to)?.to ?? t + s.world.calendar.scene;
    const all = [...committed(s, who, endOf), ...(input.commitments || []).map((c) => ({ ...c, place: c.place ?? null }))]
      .sort((a, b) => a.from - b.from || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    const covering = all.filter((c) => c.from <= at && at < c.to);
    // which one has them where several overlap: what cannot be otherwise, then what they undertook, then what gives
    // way; of the same, the one that began first
    const weight = (c: Commitment) => (c.firm ? 2 : c.yields ? 0 : 1);
    // Of the same weight, one whose place lies within the other's: there they are at both, so that is where they
    // are — whichever was made or began first (the hall, for something in the hall and something at the school it
    // is in).
    const inside = (c: Commitment, of: Commitment) => !!c.place && !!of.place && c.place !== of.place && s._index.isAt(c.place, of.place);
    const takes = (c: Commitment, from: Commitment) => weight(c) > weight(from) || (weight(c) === weight(from) && inside(c, from));
    let on = covering.find((c) => c.firm) ?? covering.find((c) => !c.yields) ?? covering[0];
    for (let next; on && (next = covering.find((c) => weight(c) === weight(on!) && inside(c, on!)));) on = next;
    // (it holds until its end, or until one that takes them from it does; and from when such a one let them go)
    const over = on ? all.filter((c) => takes(c, on!)) : [];
    const cut = on ? Math.min(on.to, ...over.filter((c) => c.from > at).map((c) => c.from)) : undefined;
    const since = on ? Math.max(on.from, ...over.filter((c) => c.to <= at && c.to > on.from).map((c) => c.to)) : undefined;
    if (on) return { who, at, from: since!, to: cut!, by: 'commitment', stretch: S?.id ?? null, doing: [], path: [], commitment: on, place: on.place, key: null, layers: [] };
    if (!S) {
      const before = Math.max(-Infinity, ...stretches.filter((x) => x.to <= at).map((x) => x.to), ...all.filter((c) => c.to <= at).map((c) => c.to));
      const after = Math.min(Infinity, ...stretches.filter((x) => x.from > at).map((x) => x.from), ...all.filter((c) => c.from > at).map((c) => c.from));
      return none(Number.isFinite(before) ? before : at, Number.isFinite(after) ? after : at, null);
    }
    // the free part of the stretch the time is in: from the end of the last commitment before it, or the stretch's start
    const inS = all.filter((c) => c.to > S.from && c.from < S.to);
    const last = inS.filter((c) => c.to <= at).sort((a, b) => b.to - a.to)[0];
    const began = last ? Math.max(S.from, last.to) : S.from;
    const ends = Math.min(S.to, ...inS.filter((c) => c.from > at).map((c) => c.from));
    // drawn as things stood when it began: the time there was until the next commitment known by then
    const hand = Math.min(S.to, ...inS.filter((c) => c.from >= began && (c.made ?? -Infinity) <= began).map((c) => c.from)) - began;
    const key = `${input.seed}|${who}|${S.id}|${S.from}|${last ? last.id : ''}`;
    const held = input.kept?.[key];
    if (held) {
      const doing: O[] = [];
      let list: DrawOption[] | undefined = S.options;
      for (const id of held) { const o: DrawOption | undefined = list?.find((x) => x.id === id); if (!o) break; doing.push(o as O); list = o.options; }
      if (doing.length === held.length) return { who, at, from: began, to: ends, by: held.length ? 'draw' : 'none', stretch: S.id, doing, path: [...held], commitment: null, place: placeIn(doing), key, layers: [] };
    }
    if (!S.options.length) return { ...none(began, ends, S.id), key };
    const d = choose.draw(s, { options: S.options, key, time: hand, at: Math.min(began, now) });
    return { who, at, from: began, to: ends, by: d.path.length ? 'draw' : 'none', stretch: S.id, doing: d.chosen, path: d.path, commitment: null, place: placeIn(d.chosen), key, layers: d.layers };
  },

  /** Who of these people is at one of these places at a time (places omitted: everyone who is somewhere), each with
   *  what they are about. Everyone's day is asked: someone who came from far away is found like someone who is
   *  always there. */
  present<O extends DrawOption>(s: State, input: { people: { who: Id; stretches: Stretch<O>[]; commitments?: Commitment[] }[]; places?: string[]; at?: number; seed: string; kept?: Record<string, string[]> }): Whereabouts<O>[] {
    if (!input || !Array.isArray(input.people) || input.people.some((p) => !p || typeof p.who !== 'string')) throw new EngineError('invalid_input', 'arrange.present: "people" is a list of { who, stretches, commitments? }');
    if (new Set(input.people.map((p) => p.who)).size !== input.people.length) throw new EngineError('invalid_input', 'arrange.present: each of "people" is given once');
    // (someone in a room of the house is at the house: a place asked for stands for its parts too)
    const places = input.places ? new Set(input.places.flatMap((p) => [p, ...s._index.placesInside(p)])) : null;
    const out: Whereabouts<O>[] = [];
    for (const p of input.people) {
      const w = arrange.at(s, { who: p.who, at: input.at, seed: input.seed, stretches: p.stretches, commitments: p.commitments, kept: input.kept });
      if (w.place !== null && (!places || places.has(w.place))) out.push(w);
    }
    return out;
  },

  /** What has someone within a span of time (from, up to and not including to; left out: a scene long): what the
   *  ledger has them committed to (something coming by them, from the time it comes until it lapses or was settled;
   *  one with no end, a scene long) and the caller's own commitments, as far as they overlap the span. Those that
   *  cannot be otherwise first, then the soonest. Empty: nothing has them then. With no model: the question to ask
   *  before someone is offered to undertake something for that time. */
  held(s: State, input: { who: Id; from: number; to?: number; commitments?: Commitment[] }): Commitment[] {
    if (!input || typeof input.who !== 'string' || !s._index.entityExists(input.who)) throw new EngineError('invalid_input', `arrange.held: unknown entity "${String(input?.who)}"`);
    const scene = s.world.calendar.scene, from = input.from, to = input.to ?? from + scene;
    if (!Number.isFinite(from) || !Number.isFinite(to) || !(to > from)) throw new EngineError('invalid_input', 'arrange.held: "from" is a time in ticks, and "to" a later one');
    for (const c of input.commitments || []) if (!c || typeof c.id !== 'string' || !Number.isFinite(c.from) || !(c.to > c.from)) throw new EngineError('invalid_input', 'arrange.held: each commitment has an id, a from and a later to');
    return [...committed(s, input.who, (comes) => comes + scene), ...(input.commitments || []).map((c) => ({ ...c, place: c.place ?? null }))]
      .filter((c) => c.from < to && from < c.to)
      .sort((a, b) => Number(!!b.firm) - Number(!!a.firm) || a.from - b.from || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  },
};

function placeIn(doing: readonly DrawOption[]): string | null {
  for (let i = doing.length - 1; i >= 0; i--) { const p = (doing[i] as { place?: unknown }).place; if (typeof p === 'string' && p) return p; }
  return null;
}
