// AG: arrange (src/core/kernel/arranging.ts) — where someone is and what they are about at a time, with no model:
// the stretches of their day, what could be done in each, what they are committed to. A boarding school's afternoon:
// lessons end at 16:00 and the house is shut at 19:00.
import { describe, expect, it } from 'vitest';
import { createWorld, reduce, type Entry } from '../../src/core/kernel/kernel';
import { arrange, type Commitment, type Stretch } from '../../src/core/kernel/api';
import type { DrawOption } from '../../src/core/kernel/reasoning';

type Opt = DrawOption & { place?: string; text?: string; options?: Opt[] };
const PEOPLE = ['mio', 'rin', 'saki', 'tomo', 'yuna', 'kaede', 'nao', 'hina'];
const world = () => createWorld({
  predicates: [{ id: 'open', value_type: 'boolean' }, { id: 'alive', value_type: 'boolean' }],
  entities: [...PEOPLE.map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1), kind: 'person' as const })),
    { id: 'school', name: 'the school', kind: 'place' }, { id: 'dorm', name: 'the dormitory', kind: 'place' }, { id: 'diner', name: 'the diner', kind: 'place' },
    { id: 'mall', name: 'the old mall', kind: 'place' }, { id: 'library', name: 'the library', kind: 'place' }, { id: 'gate', name: 'the school gate', kind: 'place' }],
});
const t = (day: number, h: number, m = 0) => day * 1440 + h * 60 + m;
/** one person's day: lessons, the free afternoon, the evening in the house */
const day = (d: number): Stretch<Opt>[] => [
  { id: 'lessons', from: t(d, 8), to: t(d, 16), options: [{ id: 'class', place: 'school' }] },
  { id: 'afternoon', from: t(d, 16), to: t(d, 19), options: [
    { id: 'stay', weight: 50, options: [{ id: 'library', weight: 2, takes: 30, place: 'library' }, { id: 'room', weight: 3, takes: 10, place: 'dorm' }] },
    { id: 'out', weight: 40, options: [{ id: 'eat', takes: 60, place: 'diner' }, { id: 'arcade', takes: 90, place: 'mall', needs: { fact: ['mall', 'open'], is: true } }] },
    { id: 'far', weight: 10, takes: 170, options: [{ id: 'badge-hunt', takes: 170, place: 'mall', needs: { fact: ['mall', 'open'], is: true } }] },
  ] },
  { id: 'evening', from: t(d, 19), to: t(d, 23), options: [{ id: 'in', place: 'dorm' }] },
];
const OPEN: Entry[] = [{ type: 'facts', at: 0, changes: [{ entity: 'mall', predicate: 'open', set: true }] }];
const everyone = (d: number) => PEOPLE.map((who) => ({ who, stretches: day(d) }));

describe('arrange', () => {
  it('AG1 a quiet afternoon over many days: people stay in, eat out, go far; the answer for a person and a time never changes with asking', () => {
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(0, 7) }]);
    const seen: Record<string, number> = {};
    for (let d = 0; d < 60; d++) for (const who of PEOPLE) {
      const w = arrange.at(s, { who, at: t(d, 17), seed: 'g1', stretches: day(d) });
      expect(w.by).toBe('draw');
      expect([w.from, w.to]).toEqual([t(d, 16), t(d, 19)]);
      seen[w.path.join('/')] = (seen[w.path.join('/')] || 0) + 1;
      expect(arrange.at(s, { who, at: t(d, 18, 30), seed: 'g1', stretches: day(d) }).path).toEqual(w.path);
    }
    expect(Object.keys(seen).sort()).toEqual(['far/badge-hunt', 'out/arcade', 'out/eat', 'stay/library', 'stay/room']);
    expect(seen['far/badge-hunt']).toBeGreaterThan(20);
    // during lessons everyone is at school, in the evening in the house
    expect(arrange.at(s, { who: 'mio', at: t(3, 10), seed: 'g1', stretches: day(3) })).toMatchObject({ by: 'draw', path: ['class'], place: 'school' });
    expect(arrange.at(s, { who: 'mio', at: t(3, 21), seed: 'g1', stretches: day(3) }).place).toBe('dorm');
    // another game is another afternoon
    const other = PEOPLE.map((who) => arrange.at(s, { who, at: t(5, 17), seed: 'g2', stretches: day(5) }).path.join('/'));
    expect(other).not.toEqual(PEOPLE.map((who) => arrange.at(s, { who, at: t(5, 17), seed: 'g1', stretches: day(5) }).path.join('/')));
  });

  it('AG2 by person or by place, in any order: the same people are at the diner, nobody is in two places, and looking again draws nobody again', () => {
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(4, 17) }]);
    const input = { people: everyone(4), seed: 'g1', at: t(4, 17) };
    const dinerFirst = arrange.present(s, { ...input, places: ['diner'] }).map((w) => w.who);
    const byPerson = PEOPLE.map((who) => arrange.at(s, { who, at: t(4, 17), seed: 'g1', stretches: day(4) }));
    const dormAfter = arrange.present(s, { ...input, places: ['dorm'] }).map((w) => w.who);
    expect(dinerFirst).toEqual(byPerson.filter((w) => w.place === 'diner').map((w) => w.who));
    expect(dormAfter).toEqual(byPerson.filter((w) => w.place === 'dorm').map((w) => w.who));
    for (let i = 0; i < 5; i++) expect(arrange.present(s, { ...input, places: ['diner'] }).map((w) => w.who)).toEqual(dinerFirst);
    const everywhere = arrange.present(s, input);
    expect(everywhere.map((w) => w.who).sort()).toEqual([...PEOPLE].sort());
    expect(new Set(everywhere.map((w) => w.who)).size).toBe(PEOPLE.length);
    // those who came from far are found at the place like anyone else
    const atMall = arrange.present(s, { ...input, places: ['mall'] });
    for (const w of atMall) expect(['out/arcade', 'far/badge-hunt']).toContain(w.path.join('/'));
  });

  it('AG3 only something real changes an afternoon: the mall shut sends nobody there; those who were going elsewhere go as before', () => {
    const open = reduce(world(), [...OPEN, { type: 'time', at: t(6, 15) }]);
    const shut = reduce(world(), [...OPEN, { type: 'facts', at: t(6, 12), changes: [{ entity: 'mall', predicate: 'open', set: false }] }, { type: 'time', at: t(6, 15) }]);
    let moved = 0, kept = 0;
    for (let d = 6; d < 40; d++) for (const who of PEOPLE) {
      const a = arrange.at(open, { who, at: t(d, 17), seed: 'g1', stretches: day(d) }), b = arrange.at(shut, { who, at: t(d, 17), seed: 'g1', stretches: day(d) });
      expect(b.place).not.toBe('mall');
      if (a.path[0] === 'stay') { expect(b.path).toEqual(a.path); kept++; }
      if (a.place === 'mall') moved++;
    }
    expect(moved).toBeGreaterThan(5);
    expect(kept).toBeGreaterThan(50);
    // and the days before it shut are as they were
    for (const who of PEOPLE) expect(arrange.at(shut, { who, at: t(2, 17), seed: 'g1', stretches: day(2) }).path).toEqual(arrange.at(open, { who, at: t(2, 17), seed: 'g1', stretches: day(2) }).path);
  });

  it('AG4 a commitment known when the afternoon begins leaves less time for it; she is at the commitment when it comes, and what is left after it is arranged anew', () => {
    // find a day on which Mio would go far
    const base = reduce(world(), [...OPEN, { type: 'time', at: t(0, 7) }]);
    let d = 0;
    while (arrange.at(base, { who: 'mio', at: t(d, 17), seed: 'g1', stretches: day(d) }).path[0] !== 'far') d++;
    // the evening before, she agrees to meet Rin at the gate at 17:00 for half an hour
    const meet: Entry = { type: 'consequence', at: t(d - 1, 20), id: 'meet-rin', what: 'Mio meets Rin at the school gate', by: ['mio'], to: ['rin', 'gate'], comes: t(d, 17), lapses: t(d, 17, 30) };
    const s = reduce(world(), [...OPEN, meet, { type: 'time', at: t(d, 15) }]);
    const before = arrange.at(s, { who: 'mio', at: t(d, 16, 20), seed: 'g1', stretches: day(d) });
    expect(before.path[0]).not.toBe('far');
    expect([before.from, before.to]).toEqual([t(d, 16), t(d, 17)]);
    expect(before.layers[0].options.find((o) => o.id === 'far')).toMatchObject({ open: false, why: 'time' });
    const during = arrange.at(s, { who: 'mio', at: t(d, 17, 10), seed: 'g1', stretches: day(d) });
    expect(during).toMatchObject({ by: 'commitment', place: 'gate', from: t(d, 17), to: t(d, 17, 30), commitment: { id: 'meet-rin', what: 'Mio meets Rin at the school gate' } });
    const after = arrange.at(s, { who: 'mio', at: t(d, 18), seed: 'g1', stretches: day(d) });
    expect(after.by).toBe('draw');
    expect([after.from, after.to]).toEqual([t(d, 17, 30), t(d, 19)]);
    expect(after.key).not.toBe(before.key);
    // nobody else's afternoon is touched by it
    for (const who of PEOPLE.filter((p) => p !== 'mio')) expect(arrange.at(s, { who, at: t(d, 17), seed: 'g1', stretches: day(d) }).path).toEqual(arrange.at(base, { who, at: t(d, 17), seed: 'g1', stretches: day(d) }).path);
    // found at the gate by place
    expect(arrange.present(s, { people: everyone(d), places: ['gate'], at: t(d, 17, 10), seed: 'g1' }).map((w) => w.who)).toEqual(['mio']);
  });

  it('AG5 a commitment made after the afternoon began does not change what she set out to do: it takes her from it when its time comes', () => {
    const base = reduce(world(), [...OPEN, { type: 'time', at: t(0, 7) }]);
    let d = 0;
    while (arrange.at(base, { who: 'mio', at: t(d, 17), seed: 'g1', stretches: day(d) }).path[0] !== 'far') d++;
    const meet: Entry = { type: 'consequence', at: t(d, 16, 30), id: 'meet-rin', what: 'Mio comes back to meet Rin at the gate', by: ['mio'], to: ['gate'], comes: t(d, 18), lapses: t(d, 18, 30) };
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(d, 16, 30) }, meet, { type: 'time', at: t(d, 16, 40) }]);
    const early = arrange.at(s, { who: 'mio', at: t(d, 16, 10), seed: 'g1', stretches: day(d) });
    expect(early.path).toEqual(['far', 'badge-hunt']);
    expect([early.from, early.to]).toEqual([t(d, 16), t(d, 18)]);
    expect(arrange.at(s, { who: 'mio', at: t(d, 18, 5), seed: 'g1', stretches: day(d) })).toMatchObject({ by: 'commitment', place: 'gate' });
    // called off before its time, it never held
    const off = reduce(world(), [...OPEN, { type: 'time', at: t(d, 16, 30) }, meet, { type: 'consequence', at: t(d, 16, 50), id: 'meet-rin', over: true }, { type: 'time', at: t(d, 17) }]);
    expect(arrange.at(off, { who: 'mio', at: t(d, 18, 5), seed: 'g1', stretches: day(d) })).toMatchObject({ by: 'draw', path: ['far', 'badge-hunt'], to: t(d, 19) });
    // a commitment of the caller's own (something of the story she has to be at) counts like one of the ledger
    const own = arrange.at(base, { who: 'mio', at: t(d, 18, 5), seed: 'g1', stretches: day(d), commitments: [{ id: 'roll-call', from: t(d, 18), to: t(d, 18, 20), what: 'the roll call in the yard', place: 'school' }] });
    expect(own).toMatchObject({ by: 'commitment', place: 'school', commitment: { id: 'roll-call' } });
    expect(arrange.at(base, { who: 'mio', at: t(d, 16, 10), seed: 'g1', stretches: day(d), commitments: [{ id: 'roll-call', from: t(d, 18), to: t(d, 18, 20), what: 'the roll call in the yard', place: 'school' }] }).path[0]).not.toBe('far');
  });

  it('AG6 a draw that was kept stands whatever changes later; outside every stretch, and for the dead, there is nothing', () => {
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(9, 17) }]);
    const w = arrange.at(s, { who: 'rin', at: t(9, 17), seed: 'g1', stretches: day(9) });
    const kept = { [w.key!]: w.path };
    // the options are weighed differently afterwards (a new version of the game): what was seen is not undone
    const changed = day(9).map((x) => (x.id === 'afternoon' ? { ...x, options: x.options.map((o) => ({ ...o, weight: o.id === w.path[0] ? 0.0001 : 1000 })) } : x));
    let drawnAgainDiffers = false;
    for (const who of PEOPLE) if (arrange.at(s, { who, at: t(9, 17), seed: 'g1', stretches: changed }).path[0] !== arrange.at(s, { who, at: t(9, 17), seed: 'g1', stretches: day(9) }).path[0]) drawnAgainDiffers = true;
    expect(drawnAgainDiffers).toBe(true);
    expect(arrange.at(s, { who: 'rin', at: t(9, 17), seed: 'g1', stretches: changed, kept })).toMatchObject({ path: w.path, place: w.place, by: 'draw' });
    // an option that no longer exists cannot be kept: it is drawn again
    expect(arrange.at(s, { who: 'rin', at: t(9, 17), seed: 'g1', stretches: day(9), kept: { [w.key!]: ['gone'] } }).path).toEqual(w.path);
    expect(arrange.at(s, { who: 'rin', at: t(9, 3), seed: 'g1', stretches: day(9) })).toMatchObject({ by: 'none', stretch: null, place: null, to: t(9, 8) });
    const dead = reduce(world(), [...OPEN, { type: 'facts', at: t(9, 12), changes: [{ entity: 'rin', predicate: 'alive', set: false }] }, { type: 'time', at: t(9, 17) }]);
    expect(arrange.at(dead, { who: 'rin', at: t(9, 17), seed: 'g1', stretches: day(9) })).toMatchObject({ by: 'none', place: null });
    expect(arrange.present(dead, { people: everyone(9), at: t(9, 17), seed: 'g1' }).map((x) => x.who)).not.toContain('rin');
    expect(() => arrange.at(s, { who: 'nobody', seed: 'g1', stretches: day(9) })).toThrow(/unknown entity/);
    expect(() => arrange.at(s, { who: 'rin', seed: 'g1', stretches: [...day(9), { id: 'x', from: t(9, 15), to: t(9, 17), options: [] }] })).toThrow(/overlap/);
  });

  it('AG7 two things for one time: what cannot be otherwise (firm) holds over the other, which stands for the rest of its time; of two that could, the one that began first', () => {
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(9, 12) }]);
    const meet: Commitment = { id: 'meet', from: t(9, 17), to: t(9, 18, 30), what: 'meets Mio at the gate', place: 'gate' };
    const roll: Commitment = { id: 'roll', from: t(9, 17, 30), to: t(9, 18), what: 'the roll call', place: 'school', firm: true };
    const at = (h: number, m: number, commitments: Commitment[] = [meet, roll]) => arrange.at(s, { who: 'rin', at: t(9, h, m), seed: 'g1', stretches: day(9), commitments });
    expect(at(17, 10)).toMatchObject({ by: 'commitment', place: 'gate', from: t(9, 17), to: t(9, 17, 30), commitment: { id: 'meet' } });
    expect(at(17, 40)).toMatchObject({ by: 'commitment', place: 'school', from: t(9, 17, 30), to: t(9, 18), commitment: { id: 'roll' } });
    expect(at(18, 10)).toMatchObject({ by: 'commitment', place: 'gate', from: t(9, 18), to: t(9, 18, 30), commitment: { id: 'meet' } });
    // neither firm: the one that began first holds while it lasts
    expect(at(17, 40, [meet, { ...roll, firm: undefined }]).commitment!.id).toBe('meet');
    expect(at(17, 40, [{ ...roll, firm: undefined }, meet]).commitment!.id).toBe('meet');
  });

  it('AG8 what has someone within a time: what the ledger has them undertake and the caller\'s own, as far as they overlap it; what cannot be otherwise first; no model', () => {
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(9, 12) },
      { type: 'consequence', at: t(9, 12), id: 'meet-mio', what: 'Rin meets Mio at the gate', by: ['rin'], to: ['mio', 'gate'], comes: t(9, 17), lapses: t(9, 17, 45) },
      { type: 'consequence', at: t(9, 12), id: 'book', what: 'Rin brings the book back', by: ['rin'], to: ['library'], comes: t(10, 9) },   // no end: a scene long
      { type: 'consequence', at: t(9, 12), id: 'off', what: 'Rin helps in the kitchen', by: ['rin'], to: ['dorm'], comes: t(9, 17), lapses: t(9, 18) },
      { type: 'consequence', at: t(9, 12), id: 'off', over: true },
      { type: 'grudge', at: t(9, 12), holder: 'rin', target: 'saki', why: 'Saki told on her', comes: t(9, 17) },
    ]);
    const roll: Commitment = { id: 'roll', from: t(9, 17, 30), to: t(9, 18), what: 'the roll call', place: 'school', firm: true };
    const ids = (from: number, to?: number, commitments?: Commitment[]) => arrange.held(s, { who: 'rin', from, ...(to ? { to } : {}), commitments }).map((c) => c.id);
    // free before it, held from when it comes until it lapses; a span that only touches its end is free
    expect(ids(t(9, 16), t(9, 17))).toEqual([]);
    expect(arrange.held(s, { who: 'rin', from: t(9, 17, 10), to: t(9, 17, 40) })).toEqual([{ id: 'meet-mio', from: t(9, 17), to: t(9, 17, 45), what: 'Rin meets Mio at the gate', place: 'gate', made: t(9, 12) }]);
    expect(ids(t(9, 17, 45), t(9, 19))).toEqual([]);
    // what was called off, and a grudge, have nobody; someone else is not held by her meeting
    expect(arrange.held(s, { who: 'mio', from: t(9, 17), to: t(9, 18) })).toEqual([]);
    // the caller's own, what cannot be otherwise first
    expect(ids(t(9, 17), t(9, 19), [roll])).toEqual(['roll', 'meet-mio']);
    // one with no end holds a scene long; a span left out is a scene long too
    const scene = s.world.calendar.scene;
    expect(ids(t(10, 9) + scene - 1, t(10, 9) + scene + 60)).toEqual(['book']);
    expect(ids(t(10, 9) + scene, t(10, 9) + scene + 60)).toEqual([]);
    expect(ids(t(10, 9) - scene + 1)).toEqual(['book']);
    expect(ids(t(10, 9) - scene)).toEqual([]);
    expect(() => arrange.held(s, { who: 'ghost', from: 0 })).toThrow(/unknown entity "ghost"/);
    expect(() => arrange.held(s, { who: 'rin', from: t(9, 17), to: t(9, 17) })).toThrow(/a later one/);
  });

  it('AG9 what someone undertook holds whatever stretches the caller gives: with none, with one that does not cover its time, and by person or by place the same', () => {
    const s = reduce(world(), [...OPEN, { type: 'time', at: t(9, 12) },
      { type: 'consequence', at: t(9, 12), id: 'book', what: 'Rin brings the book back', by: ['rin'], to: ['library'], comes: t(10, 1) },   // no end, before the day's first stretch
      { type: 'consequence', at: t(9, 12), id: 'meet-mio', what: 'Rin meets Mio at the gate', by: ['rin'], to: ['mio', 'gate'], comes: t(10, 23, 30), lapses: t(11, 0, 30) },   // after its last, over midnight
    ]);
    const scene = s.world.calendar.scene;
    for (const stretches of [[], day(10), [...day(9), ...day(10)]]) {
      // one with no end, where no stretch is: a scene long, as held has it
      expect(arrange.at(s, { who: 'rin', at: t(10, 1, 5), seed: 'g1', stretches })).toMatchObject({ by: 'commitment', place: 'library', from: t(10, 1), to: t(10, 1) + scene, commitment: { id: 'book' } });
      expect(arrange.at(s, { who: 'rin', at: t(10, 1) + scene, seed: 'g1', stretches }).by).toBe('none');
      expect(arrange.held(s, { who: 'rin', from: t(10, 1, 5), to: t(10, 1, 6) }).map((c) => [c.id, c.to])).toEqual([['book', t(10, 1) + scene]]);
      for (const at of [t(10, 23, 40), t(11, 0, 10)]) expect(arrange.at(s, { who: 'rin', at, seed: 'g1', stretches })).toMatchObject({ by: 'commitment', place: 'gate', from: t(10, 23, 30), to: t(11, 0, 30) });
      expect(arrange.present(s, { people: [{ who: 'rin', stretches }], places: ['library'], at: t(10, 1, 5), seed: 'g1' }).map((w) => w.who)).toEqual(['rin']);
    }
    // in a stretch it is as before: to the end of the stretch
    const late = reduce(world(), [...OPEN, { type: 'time', at: t(9, 12) }, { type: 'consequence', at: t(9, 12), id: 'tea', what: 'Rin has tea with the matron', by: ['rin'], to: ['dorm'], comes: t(10, 17) }]);
    expect(arrange.at(late, { who: 'rin', at: t(10, 17, 30), seed: 'g1', stretches: day(10) })).toMatchObject({ by: 'commitment', from: t(10, 17), to: t(10, 19) });
  });
});
