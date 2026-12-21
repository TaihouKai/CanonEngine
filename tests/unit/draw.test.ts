// DR: choose.draw (src/core/kernel/reasoning.ts) — which of the things someone could do with a stretch of time is
// taken, with no model: by weight among those open, layer by layer, fixed by a key. The first tests are the table of
// the runtime plan's smallest sample (three kinds of arrangement, purposes under the second, places under one
// purpose), with the numbers drawn given.
import { describe, expect, it } from 'vitest';
import { createWorld, reduce, type Entry } from '../../src/core/kernel/kernel';
import { choose, type DrawOption } from '../../src/core/kernel/reasoning';

const world = () => createWorld({
  predicates: [{ id: 'open', value_type: 'boolean' }],
  entities: [{ id: 'mio', name: 'Mio', kind: 'person' }, { id: 'arcade', name: 'the arcade', kind: 'place' }],
});
const s0 = () => reduce(world(), []);
type Opt = DrawOption & { place?: string; options?: Opt[] };
/** categories 65 / 30 / 5; the third takes at least 155; under the second, purposes 3 / 3 / 4; under its third
 *  purpose, places A / B / C taking 65 / 95 / 105 all told, weighing 0.5 / 1.2 / 0.5 */
const table = (placesOfP1: Opt[] = [{ id: 'near', takes: 40, place: 'near' }]): Opt[] => [
  { id: 'c1-usual', weight: 65, options: [{ id: 'home', takes: 20 }] },
  { id: 'c2-errand', weight: 30, options: [
    { id: 'p1', weight: 3, options: placesOfP1 },
    { id: 'p2', weight: 3, options: [{ id: 'mid', takes: 70, place: 'mid' }] },
    { id: 'p3', weight: 4, options: [{ id: 'A', weight: 0.5, takes: 65, place: 'A' }, { id: 'B', weight: 1.2, takes: 95, place: 'B' }, { id: 'C', weight: 0.5, takes: 105, place: 'C' }] },
  ] },
  { id: 'c3-far', weight: 5, takes: 155, options: [{ id: 'far', takes: 155, place: 'far' }] },
];

describe('choose.draw', () => {
  it('DR1 the sample: 180 minutes, numbers drawn 0.7933, 0.8220, 0.4850 → the second kind, its third purpose, place B', () => {
    const r = choose.draw(s0(), { options: table(), key: 'k', time: 180, draws: [0.7933, 0.8220, 0.4850] });
    expect(r.path).toEqual(['c2-errand', 'p3', 'B']);
    expect(r.chosen.map((o) => o.id)).toEqual(['c2-errand', 'p3', 'B']);
    expect(r.chosen[2].place).toBe('B');
    expect(r.layers.map((l) => [l.of, l.chosen, l.draw])).toEqual([[null, 'c2-errand', 0.7933], ['c2-errand', 'p3', 0.8220], ['p3', 'B', 0.4850]]);
    expect(r.layers[0].options.map((o) => [o.id, o.open, +o.share.toFixed(4)])).toEqual([['c1-usual', true, 0.65], ['c2-errand', true, 0.3], ['c3-far', true, 0.05]]);
    expect(r.layers[2].options.map((o) => +o.share.toFixed(4))).toEqual([0.2273, 0.5455, 0.2273]);
  });

  it('DR2 with 80 minutes the far kind is out, and of the third purpose only place A is open: what is left is drawn from again', () => {
    const r = choose.draw(s0(), { options: table(), key: 'k', time: 80, draws: [0.7933, 0.8220, 0.4850] });
    expect(r.layers[0].options.find((o) => o.id === 'c3-far')).toMatchObject({ open: false, share: 0, why: 'time', takes: 155 });
    expect(r.layers[0].options.map((o) => +o.share.toFixed(4))).toEqual([0.6842, 0.3158, 0]);
    expect(r.path).toEqual(['c2-errand', 'p3', 'A']);
    expect(r.layers[2].options.map((o) => [o.id, o.open, o.why ?? null])).toEqual([['A', true, null], ['B', false, 'time'], ['C', false, 'time']]);
    // with 60 the third purpose has no way left: it is out with the reason, and its weight goes to the other two
    const t = choose.draw(s0(), { options: table(), key: 'k', time: 60, draws: [0.9, 0.9] });
    expect(t.layers[1].options.find((o) => o.id === 'p3')).toMatchObject({ open: false, why: 'ways' });
    expect(t.layers[1].options.find((o) => o.id === 'p3')!.ways!.map((w) => w.why)).toEqual(['time', 'time', 'time']);
    expect(t.path).toEqual(['c2-errand', 'p1', 'near']);
    expect(t.layers[1].options.map((o) => [o.id, o.open])).toEqual([['p1', true], ['p2', false], ['p3', false]]);
  });

  it('DR3 a hundred places that do for one purpose in place of one: which kind and which purpose is taken does not change', () => {
    const hundred: Opt[] = Array.from({ length: 100 }, (_, i) => ({ id: `shop-${String(i).padStart(3, '0')}`, takes: 40, place: `shop-${i}` }));
    let same = 0, differentPlace = 0;
    const purposes: Record<string, number> = {};
    for (let i = 0; i < 400; i++) {
      const a = choose.draw(s0(), { options: table(), key: `game|mio|day${i}|afternoon`, time: 180 });
      const b = choose.draw(s0(), { options: table(hundred), key: `game|mio|day${i}|afternoon`, time: 180 });
      expect(b.path.slice(0, 2)).toEqual(a.path.slice(0, 2));
      same++;
      if (a.path[1] === 'p1') { purposes[b.path[2]] = (purposes[b.path[2]] || 0) + 1; differentPlace++; }
    }
    expect(same).toBe(400);
    // and among the hundred she does not always end at the same one
    expect(differentPlace).toBeGreaterThan(10);
    expect(Object.keys(purposes).length).toBeGreaterThan(5);
  });

  it('DR4 the same key gives the same answer in any order of asking and of giving; other keys give the weights their due', () => {
    const key = 'save-7|mio|D12|afternoon';
    const first = choose.draw(s0(), { options: table(), key, time: 180 });
    const shuffled = [...table()].reverse().map((o) => ({ ...o, options: o.options && [...o.options].reverse().map((p) => ({ ...p, options: p.options && [...p.options].reverse() })) }));
    expect(choose.draw(s0(), { options: shuffled, key, time: 180 }).path).toEqual(first.path);
    expect(choose.draw(s0(), { options: table(), key, time: 180 }).layers).toEqual(first.layers);
    const kinds: Record<string, number> = {};
    for (let i = 0; i < 4000; i++) { const k = choose.draw(s0(), { options: table(), key: `save-7|mio|D${i}|afternoon`, time: 180 }).path[0]; kinds[k] = (kinds[k] || 0) + 1; }
    expect(kinds['c1-usual'] / 4000).toBeGreaterThan(0.62); expect(kinds['c1-usual'] / 4000).toBeLessThan(0.68);
    expect(kinds['c2-errand'] / 4000).toBeGreaterThan(0.27); expect(kinds['c2-errand'] / 4000).toBeLessThan(0.33);
    expect(kinds['c3-far'] / 4000).toBeGreaterThan(0.03); expect(kinds['c3-far'] / 4000).toBeLessThan(0.07);
    // another person's day is another draw
    const others = new Set(Array.from({ length: 40 }, (_, i) => choose.draw(s0(), { options: table(), key: `save-7|person${i}|D12|afternoon`, time: 180 }).path.join('/')));
    expect(others.size).toBeGreaterThan(2);
  });

  it('DR5 what an option needs is checked against the world; with nothing open nothing is drawn, and the layer says why', () => {
    const options: Opt[] = [
      { id: 'arcade', needs: { fact: ['arcade', 'open'], is: true }, place: 'arcade' },
      { id: 'never', weight: 0 },
    ];
    const shut = choose.draw(s0(), { options, key: 'k' });
    expect(shut.path).toEqual([]);
    expect(shut.chosen).toEqual([]);
    expect(shut.layers).toHaveLength(1);
    expect(shut.layers[0].chosen).toBeNull();
    expect(shut.layers[0].options.map((o) => [o.id, o.open, o.why])).toEqual([['arcade', false, 'needs'], ['never', false, 'weight']]);
    expect(shut.layers[0].options[0].parts!.some((p) => !p.ok)).toBe(true);
    const opened: Entry[] = [{ type: 'facts', at: 5, changes: [{ entity: 'arcade', predicate: 'open', set: true }] }];
    expect(choose.draw(reduce(world(), opened), { options, key: 'k' }).path).toEqual(['arcade']);
    // the needs are checked at the time given: before it opened it was not open to her
    expect(choose.draw(reduce(world(), opened), { options, key: 'k', at: 3 }).path).toEqual([]);
  });

  it('DR6 what does not fit is refused', () => {
    const s = s0();
    expect(() => choose.draw(s, { options: [], key: 'k' })).toThrow(/options/);
    expect(() => choose.draw(s, { options: [{ id: 'a' }], key: '' })).toThrow(/key/);
    expect(() => choose.draw(s, { options: [{ id: 'a' }, { id: 'a' }], key: 'k' })).toThrow(/twice/);
    expect(() => choose.draw(s, { options: [{ id: 'a', options: [{ id: 'x' }, { id: 'x' }] }], key: 'k' })).toThrow(/twice of "a"/);
    expect(() => choose.draw(s, { options: [{ id: 'a', takes: -1 }], key: 'k' })).toThrow(/takes/);
    expect(() => choose.draw(s, { options: [{ id: 'a' }], key: 'k', draws: [1] })).toThrow(/draws/);
  });
});
