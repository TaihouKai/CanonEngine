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

  const dies = (at: number, who = 'sora', alive = false): Entry => ({ type: 'facts', at, changes: [{ entity: who, predicate: 'alive', set: alive }] });
  it('OC5 void is from when the last of those who were to do it died, not from when it is asked; it stays void past its time; a death after its time changes nothing of it', () => {
    const base = [meet(10), dies(40)];
    expect(of([...base, { type: 'time', at: 50 }])).toMatchObject([{ state: 'void', at: 40 }]);
    expect(of([...base, { type: 'time', at: 90 }])).toMatchObject([{ state: 'void', at: 40 }]);
    expect(of([...base, { type: 'time', at: 200 }])).toMatchObject([{ state: 'void', at: 40 }]);
    // as known at earlier times
    expect(of([...base, { type: 'time', at: 200 }], { id: 'meet', at: 39 })).toMatchObject([{ state: 'standing', at: 10 }]);
    expect(of([...base, { type: 'time', at: 200 }], { id: 'meet', at: 40 })).toMatchObject([{ state: 'void', at: 40 }]);
    // dead only after its time ran out: it lapsed
    expect(of([meet(10), { type: 'time', at: 140 }, dies(150), { type: 'time', at: 200 }])).toMatchObject([{ state: 'lapsed', at: 130 }]);
    // they met, and she died afterwards: they met
    expect(of([meet(10), meet(105, { met: true }), dies(110), { type: 'time', at: 200 }])).toMatchObject([{ state: 'met', at: 105 }]);
    // two were to do it: void only when both are dead, from the second death
    const two = (at: number) => meet(at, { by: ['sora', 'yui'], to: ['hall'] });
    expect(of([two(10), dies(30), { type: 'time', at: 50 }])).toMatchObject([{ state: 'standing' }]);
    expect(of([two(10), dies(30), dies(60, 'yui'), { type: 'time', at: 200 }])).toMatchObject([{ state: 'void', at: 60 }]);
    expect(of([two(10), dies(30), { type: 'time', at: 200 }])).toMatchObject([{ state: 'lapsed', at: 130 }]);
    // whom it is with is not who is to do it: her death does not void it
    expect(of([meet(10), dies(30, 'yui'), { type: 'time', at: 200 }])).toMatchObject([{ state: 'lapsed', at: 130 }]);
    // dead and back before its time ran out: it was in force at the end, and lapsed
    expect(of([meet(10), dies(30), dies(60, 'sora', true), { type: 'time', at: 200 }])).toMatchObject([{ state: 'lapsed', at: 130 }]);
    expect(of([meet(10), dies(30), dies(60, 'sora', true), { type: 'time', at: 200 }], { id: 'meet', at: 45 })).toMatchObject([{ state: 'void', at: 30 }]);
    // called off or moved after she was dead: it had ended with her; called off while she lived: over
    expect(of([meet(10), dies(30), { type: 'consequence', at: 50, id: 'meet', over: true }, { type: 'time', at: 200 }])).toMatchObject([{ state: 'void', at: 30 }]);
    expect(of([meet(10), { type: 'consequence', at: 20, id: 'meet', over: true }, dies(30), { type: 'time', at: 200 }])).toMatchObject([{ state: 'over', at: 20 }]);
    // dead before it was made: void from when it was made
    expect(of([dies(5), meet(10), { type: 'time', at: 200 }])).toMatchObject([{ state: 'void', at: 10 }]);
  });

  it('OC6 that they met, said only after its time ran out, is not taken: it lapsed; who came, said late, still is', () => {
    expect(of([meet(10), { type: 'time', at: 140 }, meet(150, { met: true, came: ['sora'] }), { type: 'time', at: 200 }])).toEqual([{ state: 'lapsed', at: 130, comes: 100, came: ['sora'], away: [], free: [] }]);
    expect(of([meet(10), meet(129, { met: true }), { type: 'time', at: 200 }])).toMatchObject([{ state: 'met', at: 129 }]);
  });

  it('OC7 an answer is the caller\'s own: changing what a query gave changes nothing of the ledger, and the next answer is the same', () => {
    const s = reduce(world(), [{ type: 'event', at: 5, id: 'quarrel', title: 'They quarrel', actors: ['sora'], affected: ['yui'], places: ['hall'], knownTo: ['sora', 'yui'] },
      meet(10, { free: ['sora'], because: ['quarrel'], informs: ['yui'] }), meet(101, { came: ['yui'], away: ['sora'] }),
      { type: 'grudge', at: 20, holder: 'sora', target: 'yui', why: 'the quarrel', because: ['quarrel'] } as Entry, { type: 'time', at: 110 }]);
    const ask = () => JSON.stringify([query.outcomes(s), query.consequences(s), query.due(s), query.event(s, 'quarrel'), query.recall(s, { about: ['sora'] }), query.grudges(s)]);
    const before = ask(), state = JSON.stringify(s._state.consequences);
    const empty = (v: unknown): void => { if (Array.isArray(v)) { v.forEach(empty); v.length = 0; } else if (v && typeof v === 'object') for (const x of Object.values(v)) empty(x); };
    for (const answer of [query.outcomes(s), query.consequences(s), query.due(s), query.event(s, 'quarrel'), query.recall(s, { about: ['sora'] }), query.grudges(s)]) empty(answer);
    expect(ask()).toBe(before);
    expect(JSON.stringify(s._state.consequences)).toBe(state);
  });
});
