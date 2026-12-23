// How something that was to come ended (query.outcomes): answerable after its time, from what the ledger was told.
import { describe, expect, it } from 'vitest';
import { createWorld, reduce, query, type Entry } from '../../src/core/kernel/kernel';

const world = () => createWorld({ language: 'en', predicates: [{ id: 'alive', value_type: 'boolean' }],
  entities: [{ id: 'sora', name: 'Sora', kind: 'person' }, { id: 'yui', name: 'Yui', kind: 'person' }, { id: 'hall', name: 'the hall', kind: 'place' }] });
const meet = (at: number, more: Record<string, unknown> = {}): Entry => ({ type: 'consequence', at, id: 'meet', what: 'Sora meets Yui', by: ['sora'], to: ['yui', 'hall'], comes: 100, lapses: 130, ...more } as Entry);
const of = (entries: Entry[], q: { id?: string; at?: number } = { id: 'meet' }) => query.outcomes(reduce(world(), entries), q).map((o) => ({ state: o.state, at: o.at, comes: o.comes, came: o.came, away: o.away, free: o.free, ...(o.movedTo !== undefined ? { movedTo: o.movedTo } : {}) }));
const none = { came: [], away: [], free: [] };

describe('kernel: outcomes of what was to come', () => {
  it('OC1 standing, then met: met is final, and stays so after its time and whatever is said later', () => {
    expect(of([meet(10), { type: 'time', at: 50 }])).toEqual([{ state: 'standing', at: 10, comes: 100, ...none }]);
    const met = [meet(10), meet(105, { met: true }), { type: 'time', at: 200 } as Entry];
    expect(of(met)).toEqual([{ state: 'met', at: 105, comes: 100, ...none }]);
    expect(query.consequences(reduce(world(), met), {})).toEqual([]);
    expect(of([meet(10), meet(105, { met: true }), { type: 'consequence', at: 110, id: 'meet', over: true }, { type: 'time', at: 200 }])).toMatchObject([{ state: 'met', at: 105 }]);
  });

  it('OC2 its time ran out: lapsed, with who was shown there and away, added up; nothing shown is nothing said', () => {
    expect(of([meet(10), { type: 'time', at: 200 }])).toEqual([{ state: 'lapsed', at: 130, comes: 100, ...none }]);
    expect(of([meet(10, { free: ['sora'] }), meet(101, { came: ['yui'] }), meet(120, { away: ['sora'] }), { type: 'time', at: 200 }])).toEqual([{ state: 'lapsed', at: 130, comes: 100, came: ['yui'], away: ['sora'], free: ['sora'] }]);
    // told after its time: still of it
    expect(of([meet(10), { type: 'time', at: 140 }, meet(150, { came: ['sora'] }), { type: 'time', at: 200 }])).toEqual([{ state: 'lapsed', at: 130, comes: 100, came: ['sora'], away: [], free: [] }]);
    // as known before its time ran out
    expect(of([meet(10), meet(101, { came: ['yui'] }), { type: 'time', at: 200 }], { id: 'meet', at: 110 })).toEqual([{ state: 'standing', at: 10, comes: 100, came: ['yui'], away: [], free: [] }]);
  });

  it('OC3 called off, moved, and made again: each time it was set for has its own outcome', () => {
    expect(of([meet(10), { type: 'consequence', at: 40, id: 'meet', over: true }, { type: 'time', at: 200 }])).toEqual([{ state: 'over', at: 40, comes: 100, ...none }]);
    expect(of([meet(10), meet(40, { comes: 300, lapses: 330 }), { type: 'time', at: 200 }])).toEqual([{ state: 'moved', at: 40, comes: 100, movedTo: 300, ...none }, { state: 'standing', at: 40, comes: 300, ...none }]);
    expect(of([meet(10), meet(40, { comes: 300, lapses: 330 }), meet(305, { comes: 300, lapses: 330, met: true }), { type: 'time', at: 400 }]).map((o) => o.state)).toEqual(['moved', 'met']);
    // made again for another day after the first lapsed: the first stays lapsed
    expect(of([meet(10), { type: 'time', at: 200 }, meet(210, { comes: 300, lapses: 330 }), { type: 'time', at: 310 }]).map((o) => [o.state, o.comes])).toEqual([['lapsed', 100], ['standing', 300]]);
    // made again at the same time after being called off
    expect(of([meet(10), { type: 'consequence', at: 40, id: 'meet', over: true }, meet(50), { type: 'time', at: 60 }]).map((o) => o.state)).toEqual(['over', 'standing']);
  });

  it('OC4 all of them, by when they began; something with no end stands until it is over; one whose doers are dead is void; a grudge is not among them', () => {
    const s = reduce(world(), [meet(10), { type: 'consequence', at: 20, id: 'debt', what: 'Sora repays Yui', by: ['sora'], to: ['yui'] }, { type: 'grudge', at: 25, holder: 'sora', target: 'yui', why: 'the lie' } as Entry,
      { type: 'facts', at: 30, changes: [{ entity: 'sora', predicate: 'alive', set: false }] }, { type: 'time', at: 50 }]);
    expect(query.outcomes(s).map((o) => [o.id, o.state])).toEqual([['meet', 'void'], ['debt', 'void']]);
    expect(query.outcomes(s, { at: 28 }).map((o) => [o.id, o.state])).toEqual([['meet', 'standing'], ['debt', 'standing']]);
    expect(query.outcomes(s, { id: 'nothing' })).toEqual([]);
    expect(() => query.outcomes(s, { at: 1.5 })).toThrow(/whole number of ticks/);
  });
});
