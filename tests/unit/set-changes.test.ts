// A set of entities changes by who joins and who leaves (add / drop). Each such change stands on the set as it is at
// its time: what held only for a while and is over by then is not part of it, and what was so before it is.
import { describe, expect, it } from 'vitest';
import { createWorld, reduce, query, type Entry, type Change } from '../../src/core/kernel/kernel';

const world = () => createWorld({
  language: 'en',
  predicates: [{ id: 'avoids', value_type: 'entity_set' }],
  entities: [{ id: 'sora', name: 'Sora', kind: 'person' }, ...['dorm', 'hall', 'town', 'pier'].map((id) => ({ id, name: id, kind: 'place' as const }))],
  markers: [{ id: 'exams' }, { id: 'fair', by: 500 }],
});
const ch = (at: number, c: Record<string, unknown>): Entry => ({ type: 'facts', at, changes: [{ entity: 'sora', predicate: 'avoids', ...c } as Change] });
const hour = { ticks: 60 };
const at = (s: ReturnType<typeof reduce>, t?: number) => { const f = query.fact(s, 'sora', 'avoids', t); return f.known ? [...(f.value as string[])].sort() : null; };

describe('kernel: add and drop stand on the set as it is at their time', () => {
  const cases: [string, number, string[] | null, Record<string, unknown>, string[] | null, boolean][] = [
    ['the same member, after the hour', 90, null, { add: ['hall'] }, ['hall'], true],
    ['another member, after the hour', 90, null, { add: ['town'] }, ['town'], true],
    ['a whole list, after the hour', 90, null, { set: ['hall'] }, ['hall'], true],
    ['another member, a minute before the hour is over', 59, null, { add: ['town'] }, ['hall', 'town'], true],
    ['another member, as the hour ends', 60, null, { add: ['town'] }, ['town'], true],
    ['what was so before the hour is so again, and is added to', 90, ['dorm'], { add: ['town'] }, ['dorm', 'town'], true],
    ['a member of what was so before the hour is dropped', 90, ['dorm', 'town'], { drop: ['town'] }, ['dorm'], true],
    ['dropping what the hour had: nothing changes, and it does not come back', 90, ['dorm'], { drop: ['hall'] }, ['dorm'], false],
  ];
  for (const [name, offset, base, op, want, ends] of cases) it(`SC1 ${name}`, () => {
    const entries: Entry[] = [...(base ? [ch(0, { set: base })] : []), ch(100, base ? { set: ['hall'], lasts: hour } : { add: ['hall'], lasts: hour }), ch(100 + offset, { ...op, lasts: hour }), { type: 'time', at: 100 + offset }];
    const s = reduce(world(), entries);
    expect(at(s)).toEqual(want);
    if (ends) expect(query.fact(s, 'sora', 'avoids').until).toBe(160 + offset);
    else expect(query.fact(s, 'sora', 'avoids').until).toBeUndefined();
    // looked back at, the hour is as it was; and after the second hour, what was so before both
    expect(at(s, 130)).toEqual(['hall']);
    expect(at(reduce(world(), [...entries, { type: 'time', at: 400 }]))).toEqual(base);
    // replayed, the same
    expect(at(reduce(world(), entries))).toEqual(want);
  });

  it('SC2 the same member said again a minute before the hour is over holds for the new hour; said again with what is there lasting longer changes nothing', () => {
    let s = reduce(world(), [ch(100, { add: ['hall'], lasts: hour }), ch(159, { add: ['hall'], lasts: hour }), { type: 'time', at: 170 }]);
    expect(at(s)).toEqual(['hall']);
    expect(query.fact(s, 'sora', 'avoids').until).toBe(219);
    s = reduce(world(), [ch(0, { add: ['hall'] }), ch(100, { add: ['hall'], lasts: hour }), { type: 'time', at: 300 }]);
    expect(at(s)).toEqual(['hall']);
    expect(query.history(s, 'sora', 'avoids')).toHaveLength(1);
    s = reduce(world(), [ch(100, { add: ['hall'], lasts: { ticks: 120 } }), ch(110, { add: ['hall'], lasts: hour }), { type: 'time', at: 200 }]);
    expect(at(s)).toEqual(['hall']);
    expect(query.history(s, 'sora', 'avoids')).toHaveLength(1);
  });

  it('SC3 changes at the same time apply in the order they are given', () => {
    const s = reduce(world(), [ch(0, { set: ['dorm'] }), { type: 'facts', at: 100, changes: [
      { entity: 'sora', predicate: 'avoids', set: ['hall'], lasts: hour }, { entity: 'sora', predicate: 'avoids', add: ['town'], lasts: hour }, { entity: 'sora', predicate: 'avoids', drop: ['hall'], lasts: hour }] }, { type: 'time', at: 100 }]);
    expect(at(s)).toEqual(['town']);
    expect(at(reduce(world(), [ch(0, { set: ['dorm'] }), ch(100, { set: ['hall'], lasts: hour }), ch(160, { add: ['town'] }), ch(160, { drop: ['dorm'] }), { type: 'time', at: 160 }]))).toEqual(['town']);
  });

  it('SC4 what lasts until a marker: over once the marker is settled, or by its latest time; a change after that stands on what was before', () => {
    const base = [ch(0, { set: ['dorm'] }), ch(100, { set: ['hall'], lasts: { marker: 'exams' } })];
    expect(at(reduce(world(), [...base, ch(300, { add: ['town'] }), { type: 'time', at: 300 }]))).toEqual(['hall', 'town']);
    const s = reduce(world(), [...base, { type: 'settle', at: 200, marker: 'exams' }, ch(300, { add: ['town'] }), { type: 'time', at: 300 }]);
    expect(at(s)).toEqual(['dorm', 'town']);
    expect(at(s, 150)).toEqual(['hall']);
    expect(at(reduce(world(), [ch(0, { set: ['dorm'] }), ch(100, { set: ['hall'], lasts: { marker: 'fair' } }), ch(600, { drop: ['hall'] }), ch(600, { add: ['pier'] }), { type: 'time', at: 600 }]))).toEqual(['dorm', 'pier']);
  });

  it('SC5 a change that held for a while does not shield a later one from what comes to be known of the time before it', () => {
    // told in this order: avoided the hall for an hour from 100; at 200 the pier is added; and only then, that the dorm was avoided all along
    const s = reduce(world(), [{ type: 'time', at: 0 }, ch(100, { set: ['hall'], lasts: hour }), ch(200, { add: ['pier'] }), { type: 'facts', at: 50, changes: [{ entity: 'sora', predicate: 'avoids', add: ['dorm'] }] }, { type: 'time', at: 300 }]);
    expect(at(s, 60)).toEqual(['dorm']);
    expect(at(s, 130)).toEqual(['hall']);
    expect(at(s)).toEqual(['dorm', 'pier']);
  });

  it('SC4b a marker settled for an earlier time after the change was made: the change is worked out again on what holds', () => {
    const s = reduce(world(), [ch(0, { set: ['dorm'] }), ch(100, { set: ['hall'], lasts: { marker: 'exams' } }), ch(300, { add: ['town'] }), ch(310, { drop: ['hall'] }), { type: 'settle', at: 200, marker: 'exams' }, { type: 'time', at: 400 }]);
    expect(at(s)).toEqual(['dorm', 'town']);
    expect(at(s, 150)).toEqual(['hall']);
    expect(at(s, 250)).toEqual(['dorm']);
    expect(query.history(s, 'sora', 'avoids')).toHaveLength(3);
  });

  it('SC6 a member dropped for a while is back afterwards', () => {
    const s = reduce(world(), [ch(0, { set: ['dorm', 'town'] }), ch(100, { drop: ['town'], lasts: hour }), { type: 'time', at: 120 }]);
    expect(at(s)).toEqual(['dorm']);
    expect(at(reduce(world(), [ch(0, { set: ['dorm', 'town'] }), ch(100, { drop: ['town'], lasts: hour }), { type: 'time', at: 200 }]))).toEqual(['dorm', 'town']);
  });
});
