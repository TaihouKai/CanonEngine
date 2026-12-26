// K1–K8: the kernel by its public entry alone (src/core/kernel/kernel.ts): a world without a history pack, entries in,
// state and answers out.
import { describe, expect, it } from 'vitest';
import { createWorld, reduce, query, type Entry } from '../../src/core/kernel/kernel';

const world = () => createWorld({
  language: 'en',
  predicates: [{ id: 'condition', value_type: 'string' }, { id: 'holder', value_type: 'entity_ref' }, { id: 'members', value_type: 'entity_set' }],
  entities: [
    { id: 'anna', name: 'Anna', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person', aliases: ['the fishmonger'] }, { id: 'bela', name: 'Bela', kind: 'person' },
    { id: 'stall', name: "Kol's stall", kind: 'object' }, { id: 'market', name: 'the market', kind: 'place' }, { id: 'guild', name: 'the Guild', kind: 'organization' },
  ],
});
const DAY = 1440;
const story: Entry[] = [
  { type: 'event', at: 100, id: 'debt', title: 'Kol refuses to pay Anna what he owes', actors: ['kol'], affected: ['anna'], places: ['market'], knownTo: ['anna', 'bela'] },
  { type: 'event', at: 130, id: 'smash', title: "Anna smashes Kol's stall", account: 'Anna overturns the stall and breaks its awning.', actors: ['anna'], affected: ['kol'], places: ['market'],
    causes: ['debt'], phrases: ['the day of the stall'], changes: [{ entity: 'stall', predicate: 'condition', set: 'wrecked' }], knownTo: [] },
  { type: 'facts', at: 140, changes: [{ entity: 'guild', predicate: 'members', add: ['kol', 'bela'] }] },
  { type: 'event', at: 3 * DAY, id: 'fair', title: 'The autumn fair opens', places: ['market'] },
];

describe('kernel: a world of its own', () => {
  it('K1 an empty definition is a world; entities and facts can come with the entries', () => {
    const s = reduce(createWorld(), [
      { type: 'entity', at: 0, entity: { id: 'ren', name: 'Ren', kind: 'person', aliases: ['the courier'] } },
      { type: 'facts', at: 5, changes: [{ entity: 'ren', predicate: 'mood', set: 'wary' }] },
    ]);
    expect(query.entity(s, 'ren')).toEqual({ id: 'ren', name: 'Ren', kind: 'person', facts: [{ predicate: 'mood', value: 'wary', since: 5 }] });
    expect(query.who(s, 'the courier')).toEqual(['ren']);
    expect(query.now(s)).toBe(5);
    expect(query.entity(s, 'nobody')).toBeNull();
  });

  it('K2 a fact has a value, a time it holds from and the event that made it so', () => {
    const s = reduce(world(), story);
    expect(query.fact(s, 'stall', 'condition')).toEqual({ known: true, value: 'wrecked', since: 130, entry: 2, event: 'smash' });
    expect(query.fact(s, 'guild', 'members')).toMatchObject({ entry: 3 });   // a facts entry without a note: no note
    expect(query.fact(s, 'guild', 'members').note).toBeUndefined();
    expect(query.fact(s, 'stall', 'condition', 120)).toEqual({ known: false });
    expect(query.fact(s, 'guild', 'members').value).toEqual(['bela', 'kol']);
    expect(query.now(s)).toBe(3 * DAY);
  });

  it('K3 a value that lasts so many ticks is over afterwards, and the fact is what it was before', () => {
    const s = reduce(world(), [
      { type: 'facts', at: 0, changes: [{ entity: 'kol', predicate: 'condition', set: 'well' }] },
      { type: 'facts', at: 10, changes: [{ entity: 'kol', predicate: 'condition', set: 'stunned', lasts: { ticks: 30 } }] },
      { type: 'time', at: 100 },
    ]);
    expect(query.fact(s, 'kol', 'condition', 20).value).toBe('stunned');
    expect(query.fact(s, 'kol', 'condition').value).toBe('well');
    expect(query.history(s, 'kol', 'condition').map((h) => h.value)).toEqual(['well', 'stunned']);
  });

  it('K4 what is recalled: the events about someone, with what caused them', () => {
    const s = reduce(world(), story);
    const r = query.recall(s, { about: ['stall'] });
    expect(r.map((x) => [x.id, x.why])).toEqual([['smash', ['about']], ['debt', ['cause']]]);
    // by the words of the story as well
    expect(query.recall(s, { text: 'the day of the stall' }).map((x) => x.id)).toContain('smash');
    // and only what had happened by then
    expect(query.recall(s, { about: ['market'], at: 120 }).map((x) => x.id)).toEqual(['debt']);
  });

  it('K5 a viewer recalls only what they have reason to know of', () => {
    const s = reduce(world(), story);
    const ids = (viewer?: string) => query.recall(s, { about: ['market'], viewer }).map((x) => x.id).sort();
    expect(ids()).toEqual(['debt', 'fair', 'smash']);
    expect(ids('anna')).toEqual(['debt', 'fair', 'smash']); // told to her face, and her own deed
    expect(ids('kol')).toEqual(['debt', 'fair']);            // his own deed; the stall was wrecked behind his back
    expect(ids('bela')).toEqual(['debt', 'fair']);          // told of the debt, not there for the stall
    expect(ids('guild')).toEqual(['fair']);
  });

  it('K6 the same entries always give the same state', () => {
    const a = reduce(world(), story), b = reduce(world(), story);
    expect(JSON.stringify(query.recall(a, { about: ['anna', 'kol'] }))).toBe(JSON.stringify(query.recall(b, { about: ['anna', 'kol'] })));
    expect(a.world.hash).toBe(b.world.hash);
    expect(query.event(a, 'smash')).toEqual(query.event(b, 'smash'));
  });

  it('K7 entries that contradict themselves are refused with the reason', () => {
    expect(() => reduce(world(), [{ type: 'event', at: 5, id: 'x', title: 'X', causes: ['later'] }])).toThrow(/not an earlier event/);
    expect(() => reduce(world(), [{ type: 'event', at: 5, id: 'x', title: 'X' }, { type: 'event', at: 6, id: 'x', title: 'Y' }])).toThrow(/used twice/);
    expect(() => reduce(world(), [{ type: 'time', at: 1.5 }])).toThrow(/whole number/);
    expect(() => createWorld({ entities: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] })).toThrow(/used twice/);
    expect(() => createWorld({ predicates: [{ id: 'p', value_type: 'colour' as any }] })).toThrow(/unknown value type/);
  });

  it('K8 an entry about an earlier time does not turn the clock back', () => {
    const s = reduce(world(), [{ type: 'time', at: 500 }, { type: 'event', at: 200, id: 'old', title: 'Something remembered', actors: ['anna'] }]);
    expect(query.now(s)).toBe(500);
    expect(query.event(s, 'old')!.at).toEqual({ from: 200, to: 200 });
  });
});

describe('kernel: grudges and who knows what', () => {
  const s0 = (extra: Entry[] = []) => reduce(world(), [...story,
    { type: 'grudge', at: 130, holder: 'kol', target: 'anna', why: 'she wrecked his stall', comes: 130 + 2 * DAY },
    ...extra]);

  it('K9 a grudge is held by someone against someone, and comes when its time has come', () => {
    const s = s0();
    expect(query.grudges(s, { target: 'anna' })).toEqual([{ id: 'g5', holder: 'kol', target: 'anna', why: 'she wrecked his stall', because: [], since: 130, comes: 130 + 2 * DAY }]);
    expect(query.grudges(s, { target: 'bela' })).toEqual([]);
    expect(query.due(s, { to: 'anna', at: DAY })).toEqual([]);
    expect(query.due(s, { to: 'anna' })).toEqual([{ id: 'g5', kind: 'grudge', what: 'she wrecked his stall', by: ['kol'], to: ['anna'], informs: [], because: [], since: 130, comes: 130 + 2 * DAY, hostile: true, unaware: [] }]);   // the clock is at day 3
    expect(query.due(s, { to: 'bela' })).toEqual([]);
  });

  it('K10 several grudges at once, each against its own target; one that is over is gone', () => {
    const s = s0([{ type: 'grudge', at: 200, holder: 'kol', target: 'bela', why: 'she laughed' }, { type: 'grudge', at: 300, holder: 'bela', target: 'anna', why: 'an old slight' }]);
    expect(query.grudges(s, { holder: 'kol' }).map((g) => g.target).sort()).toEqual(['anna', 'bela']);
    expect(query.grudges(s, { target: 'anna' }).map((g) => g.holder).sort()).toEqual(['bela', 'kol']);
    const over = s0([{ type: 'grudge', at: 4 * DAY, holder: 'kol', target: 'anna', over: true }]);
    expect(query.grudges(over, { target: 'anna' })).toEqual([]);
    expect(query.grudges(over, { target: 'anna', at: 3 * DAY }).length).toBe(1);
  });

  it('K11 someone told of an event later knows of it from then on', () => {
    const s = s0([{ type: 'learn', at: 3 * DAY + 60, who: ['bela'], event: 'smash' }]);
    const ids = (at?: number) => query.recall(s, { about: ['stall'], viewer: 'bela', at }).map((x) => x.id);
    expect(ids()).toEqual(['smash', 'debt']);
    expect(ids(3 * DAY)).toEqual([]);   // not before she was told
    // (who has grounds to know of it now: the one who did it, and the one told since)
    expect(query.event(s, 'smash')!.knownTo).toEqual(['anna', 'bela']);
    expect(() => s0([{ type: 'learn', at: 9, who: ['bela'], event: 'nothing' }])).toThrow(/not an earlier event/);
  });

  it('K12 what one knows about another: each thing known stands; one with the id of an earlier one replaces it', () => {
    const s = s0([
      { type: 'knows', at: 150, knower: 'bela', subject: 'anna', id: 'seen', about: 'Anna was at the market that morning' },
      { type: 'knows', at: 160, knower: 'kol', subject: 'bela', about: 'Bela owes the Guild' },
      { type: 'knows', at: 400, knower: 'bela', subject: 'anna', id: 'seen', about: 'Anna wrecked the stall', events: ['smash'] },
      { type: 'knows', at: 410, knower: 'bela', subject: 'anna', about: 'the hammer was hers' },
    ]);
    expect(query.knowledge(s, { knower: 'bela' })).toEqual([{ id: 'seen', knower: 'bela', subject: 'anna', about: 'Anna wrecked the stall', events: ['smash'], since: 400 },
      { id: 'k9', knower: 'bela', subject: 'anna', about: 'the hammer was hers', events: [], since: 410 }]);
    expect(query.knowledge(s, { knower: 'bela', at: 405 }).length).toBe(1);
    // forgotten: the one named, or without an id everything about the subject
    const one = s0([{ type: 'knows', at: 150, knower: 'bela', subject: 'anna', id: 'a', about: 'x' }, { type: 'knows', at: 151, knower: 'bela', subject: 'anna', id: 'b', about: 'y' }, { type: 'knows', at: 152, knower: 'bela', subject: 'anna', id: 'a', forgotten: true }]);
    expect(query.knowledge(one, { knower: 'bela' }).map((k) => k.about)).toEqual(['y']);
    const none = s0([{ type: 'knows', at: 150, knower: 'bela', subject: 'anna', about: 'x' }, { type: 'knows', at: 151, knower: 'bela', subject: 'anna', about: 'y' }, { type: 'knows', at: 152, knower: 'bela', subject: 'anna', forgotten: true }]);
    expect(query.knowledge(none, { knower: 'bela' })).toEqual([]);
    expect(query.knowledge(none, { knower: 'bela', at: 151 }).length).toBe(2);
    expect(query.knowledge(s, { subject: 'bela' }).map((k) => k.knower)).toEqual(['kol']);
    expect(query.knowledge(s, { knower: 'bela', at: 200 })[0].about).toMatch(/that morning/);
  });
});

// K13: an entry that names what is not there is refused, and the message says which entry
import { it as itK } from 'vitest';
itK('K13 entries are checked against the world', () => {
  const w = createWorld({ predicates: [{ id: 'holder', value_type: 'entity_ref' }, { id: 'members', value_type: 'entity_set' }, { id: 'mood', value_type: 'string', allowed_values: ['calm', 'angry'] }],
    entities: [{ id: 'a', name: 'A', kind: 'person' }, { id: 'box', name: 'Box', kind: 'object' }] });
  const no = (entries: Entry[], re: RegExp) => { let m = ''; try { reduce(w, entries); } catch (e) { m = `${(e as { kind?: string }).kind}: ${(e as Error).message}`; } expect(m).toMatch(re); };
  no([{ type: 'facts', at: 0, changes: [{ entity: 'nobody', predicate: 'holder', set: 'a' }] }], /invalid_input: entry 1 \(facts\): unknown entity "nobody"/);
  no([{ type: 'facts', at: 0, changes: [{ entity: 'box', predicate: 'holder', set: 'ghost' }] }], /box\.holder takes the id of an entity/);
  no([{ type: 'facts', at: 0, changes: [{ entity: 'a', predicate: 'mood', set: 'sad' }] }], /a\.mood takes one of calm, angry/);
  no([{ type: 'facts', at: 0, changes: [{ entity: 'box', predicate: 'holder', add: ['a'] }] }], /add and drop take a list of entity ids/);
  no([{ type: 'time', at: 1 }, { type: 'event', at: 2, title: 'x', actors: ['b'] }], /entry 2 \(event\): unknown entity "b" in actors/);
  no([{ type: 'grudge', at: 0, holder: 'a', target: 'z' }], /a holder and a target that are known/);
  no([{ type: 'entity', at: 0, entity: { id: 'a', name: 'Again' } }], /entity id "a" is used already/);
  // someone an entry brought in is known from then on
  const s = reduce(w, [{ type: 'entity', at: 0, entity: { id: 'b', name: 'B', kind: 'person' } }, { type: 'facts', at: 1, changes: [{ entity: 'box', predicate: 'holder', set: 'b' }, { entity: 'a', predicate: 'members', add: ['b'] }] }]);
  expect(query.fact(s, 'box', 'holder').value).toBe('b');
});

// K14–K19: what a host that knows only the documentation ran into (2026-12-10)
describe('kernel: a stranger host', () => {
  const s0 = (extra: Entry[] = []) => reduce(world(), [...story, ...extra]);
  const no = (f: () => unknown, re: RegExp) => { let m = ''; try { f(); } catch (e) { m = `${(e as { kind?: string }).kind}: ${(e as Error).message}`; } expect(m).toMatch(re); };

  it('K14 a question that names what is not there is refused, not answered with nothing', () => {
    const s = s0();
    no(() => query.recall(s, { about: ['anna', 'nobody'] }), /invalid_input: recall \(about\): unknown entity "nobody"/);
    no(() => query.recall(s, { about: ['anna'], viewer: 'ghost' }), /recall \(viewer\): unknown entity "ghost"/);
    no(() => query.recall(s, { events: ['nothing'] }), /recall \(events\): unknown event "nothing"/);
    no(() => query.fact(s, 'nobody', 'condition'), /fact: unknown entity "nobody"/);
    no(() => query.fact(s, 'stall', 'condition', 1.5), /fact: "at" is a whole number/);
    no(() => query.history(s, 'nobody', 'condition'), /history: unknown entity/);
    no(() => query.grudges(s, { holder: 'nobody' }), /grudges \(holder\)/);
    no(() => query.due(s, { to: 'nobody' }), /consequences \(to\): unknown entity/);
    no(() => query.due(s, { target: 'anna' } as never), /the filters are "by" and "to"/);
    no(() => query.knowledge(s, { subject: 'nobody' }), /knowledge \(subject\)/);
    // asking whether something is there is a question of its own
    expect(query.entity(s, 'nobody')).toBe(null);
    expect(query.event(s, 'nothing')).toBe(null);
    // a predicate nobody set is simply not known (predicates need not be declared)
    expect(query.fact(s, 'stall', 'colour')).toEqual({ known: false });
  });

  it('K15 a second grudge of the same holder against the same target stands beside the first', () => {
    const s = s0([
      { type: 'grudge', at: 200, holder: 'kol', target: 'anna', why: 'the stall', because: ['smash'], comes: 210 },
      { type: 'grudge', at: 205, holder: 'kol', target: 'anna', id: 'laugh', why: 'she laughed at him', comes: 220 },
    ]);
    expect(query.grudges(s, { target: 'anna', at: 225 })).toEqual([
      { id: 'g5', holder: 'kol', target: 'anna', why: 'the stall', because: ['smash'], since: 200, comes: 210 },
      { id: 'laugh', holder: 'kol', target: 'anna', why: 'she laughed at him', because: [], since: 205, comes: 220 }]);
    expect(query.due(s, { to: 'anna', at: 215 }).map((g) => g.id)).toEqual(['g5']);
    expect(query.recall(s, { events: query.grudges(s, { target: 'anna' })[0].because }).map((e) => [e.id, e.why])).toEqual([['smash', ['event']], ['debt', ['cause']]]);
    // the same id again changes that grudge; since stays
    const later = s0([{ type: 'grudge', at: 200, holder: 'kol', target: 'anna', id: 'g', why: 'the stall', comes: 210 }, { type: 'grudge', at: 300, holder: 'kol', target: 'anna', id: 'g', why: 'the stall, and the awning', comes: 900 }]);
    expect(query.grudges(later, { target: 'anna' })).toEqual([{ id: 'g', holder: 'kol', target: 'anna', why: 'the stall, and the awning', because: [], since: 200, comes: 900 }]);
    // over: the one named, or all of the pair
    const two: Entry[] = [{ type: 'grudge', at: 200, holder: 'kol', target: 'anna', id: 'a', why: '1' }, { type: 'grudge', at: 201, holder: 'kol', target: 'anna', id: 'b', why: '2' }];
    expect(query.grudges(s0([...two, { type: 'grudge', at: 202, holder: 'kol', target: 'anna', id: 'a', over: true }])).map((g) => g.id)).toEqual(['b']);
    expect(query.grudges(s0([...two, { type: 'grudge', at: 202, holder: 'kol', target: 'anna', over: true }]))).toEqual([]);
    no(() => s0([...two, { type: 'grudge', at: 202, holder: 'kol', target: 'bela', id: 'a', why: '3' }]), /entry 7 \(grudge\): id "a" is used already \(for kol against anna\)/);
    no(() => s0([...two, { type: 'grudge', at: 202, holder: 'kol', target: 'anna', id: 'c', over: true }]), /no earlier grudge "c" of this pair/);
    no(() => s0([{ type: 'grudge', at: 202, holder: 'kol', target: 'anna', because: ['nothing'] }]), /"nothing" in because is not an earlier event/);
  });

  it('K16 a facts entry without a note has none; every answer says which entry made it so', () => {
    const s = s0([{ type: 'facts', at: 5000, changes: [{ entity: 'stall', predicate: 'condition', set: 'mended' }] }, { type: 'facts', at: 5001, note: 'repainted', changes: [{ entity: 'stall', predicate: 'colour', set: 'red' }] }]);
    expect(query.fact(s, 'stall', 'condition')).toEqual({ known: true, value: 'mended', since: 5000, entry: 5 });
    expect(query.fact(s, 'stall', 'colour')).toEqual({ known: true, value: 'red', since: 5001, entry: 6, note: 'repainted' });
  });

  it('K17 a value that lasts only so long: the history says when it was over, and the fact is then what it was', () => {
    const s = s0([{ type: 'facts', at: 5000, changes: [{ entity: 'kol', predicate: 'mood', set: 'calm' }] },
      { type: 'event', at: 5100, id: 'blow', title: 'Kol is knocked down', affected: ['kol'], changes: [{ entity: 'kol', predicate: 'mood', set: 'stunned', lasts: { ticks: 60 } }] }, { type: 'time', at: 5200 }]);
    expect(query.history(s, 'kol', 'mood')).toEqual([{ at: 5000, value: 'calm', cleared: false, entry: 5 }, { at: 5100, value: 'stunned', cleared: false, until: 5160, entry: 6, event: 'blow' }]);
    expect(query.fact(s, 'kol', 'mood', 5150)).toEqual({ known: true, value: 'stunned', since: 5100, until: 5160, entry: 6, event: 'blow' });
    expect(query.fact(s, 'kol', 'mood')).toEqual({ known: true, value: 'calm', since: 5000, entry: 5 });
  });

  it('K18 recalling brings what came of an event as well as what caused it', () => {
    const s = s0([{ type: 'event', at: 5000, id: 'found', title: 'The reeve finds the wreck', actors: ['bela'], causes: ['smash'] }, { type: 'event', at: 5100, id: 'fine', title: 'The Guild fines the market', causes: ['found'] },
      { type: 'event', at: 5200, id: 'secret', title: 'A quiet word', actors: ['kol'], causes: ['smash'], knownTo: [] }]);
    const got = (q: Parameters<typeof query.recall>[1]) => query.recall(s, q).map((e) => `${e.id}:${e.why.join('+')}`);
    expect(got({ about: ['stall'] })).toEqual(['smash:about', 'secret:effect', 'fine:effect', 'found:effect', 'debt:cause']);
    expect(got({ about: ['stall'], at: 5050 })).toEqual(['smash:about', 'found:effect', 'debt:cause']);      // only what had happened by then
    expect(got({ about: ['stall'], viewer: 'anna' })).toEqual(['smash:about', 'fine:effect', 'found:effect', 'debt:cause']);   // not what she has no reason to know
  });

  it('K19 an event over a span of time: what it changes holds from its start', () => {
    const s = s0([{ type: 'event', at: { from: 5000, to: 5600 }, id: 'mend', title: 'The stall is mended', changes: [{ entity: 'stall', predicate: 'condition', set: 'mended' }] }]);
    expect(query.fact(s, 'stall', 'condition', 4999).value).toBe('wrecked');
    expect(query.fact(s, 'stall', 'condition', 5000)).toMatchObject({ value: 'mended', since: 5000 });
    expect(query.now(s)).toBe(5600);
  });
});

// K20–K22: what comes of what happened, whoever does it or nobody, to whomever or wherever
describe('kernel: consequences', () => {
  const well: Entry[] = [...story,
    { type: 'event', at: 200, id: 'poison', title: 'Kol poisons the market well', actors: ['kol'], places: ['market'], knownTo: ['bela'] },
    { type: 'event', at: 210, id: 'drink', title: 'Anna drinks from the well', actors: ['anna'], places: ['market'], causes: ['poison'] },
    { type: 'consequence', at: 210, id: 'sick', what: 'the poison takes hold of Anna', because: ['drink', 'poison'], to: ['anna'], comes: 400 },
    { type: 'consequence', at: 220, id: 'talk', what: 'Bela tells the Guild what she saw at the well', because: ['poison'], by: ['bela'], to: ['guild'], comes: 300, lapses: 900 },
    { type: 'consequence', at: 230, what: 'Anna goes after whoever fouled the well', because: ['poison'], by: ['anna'], to: ['kol'], hostile: true },
  ];
  const s0 = (extra: Entry[] = []) => reduce(world(), [...well, ...extra]);
  const no = (f: () => unknown, re: RegExp) => { let m = ''; try { f(); } catch (e) { m = `${(e as { kind?: string }).kind}: ${(e as Error).message}`; } expect(m).toMatch(re); };

  it('K20 something nobody does, something done to a group, each due when its time has come', () => {
    const s = s0();
    expect(query.due(s, { at: 250 }).map((c) => c.id)).toEqual(['c9']);
    expect(query.due(s, { at: 350 }).map((c) => c.id)).toEqual(['c9', 'talk']);
    expect(query.due(s, { to: ['anna', 'market'], at: 450 })).toEqual([{ id: 'sick', kind: 'consequence', what: 'the poison takes hold of Anna', by: [], to: ['anna'], informs: [], because: ['drink', 'poison'], since: 210, comes: 400, hostile: false, unaware: [] }]);
    expect(query.consequences(s, { by: 'bela', at: 250 })).toEqual([{ id: 'talk', kind: 'consequence', what: 'Bela tells the Guild what she saw at the well', by: ['bela'], to: ['guild'], informs: [], because: ['poison'], since: 220, comes: 300, lapses: 900, hostile: false, unaware: [] }]);
    expect(query.consequences(s, { to: 'guild', at: 900 })).toEqual([]);          // missed: it no longer comes
    expect(query.consequences(s, { at: 215 }).map((c) => c.id)).toEqual(['sick']);   // as it stood then
    // why it comes: the events behind it
    expect(query.recall(s, { events: query.due(s, { to: 'anna', at: 450 })[0].because }).map((e) => e.id)).toEqual(['drink', 'poison']);
  });

  it('K21 whoever is to act and has no reason to know why is said; grudges are consequences among the others', () => {
    const s = s0([{ type: 'grudge', at: 240, holder: 'kol', target: 'anna', why: 'the stall', because: ['smash'] }]);
    expect(query.consequences(s, { by: 'anna' })[0]).toMatchObject({ id: 'c9', hostile: true, unaware: ['anna'] });   // the poisoning was seen by Bela alone
    expect(query.knowsOf(s, 'anna', 'poison')).toBe(false);
    expect(query.knowsOf(s, 'bela', 'poison')).toBe(true);
    expect(query.knowsOf(s, 'bela', 'poison', 150)).toBe(false);   // it had not happened
    const told = s0([{ type: 'learn', at: 260, who: ['anna'], event: 'poison' }]);
    expect(query.consequences(told, { by: 'anna' })[0].unaware).toEqual([]);
    expect(query.due(s, { to: 'anna' }).map((c) => [c.kind, c.id])).toEqual([['grudge', 'g10'], ['consequence', 'sick']]);
    expect(query.grudges(s, { target: 'anna' }).length).toBe(1);
  });

  it('K22 a consequence is changed by its id, settled by its id, and gone when those who would do it are dead', () => {
    const later = s0([{ type: 'consequence', at: 300, id: 'sick', what: 'the poison takes hold of Anna, slowly', because: ['drink'], to: ['anna'], comes: 2000 }]);
    expect(query.consequences(later, { to: 'anna' })[0]).toMatchObject({ what: 'the poison takes hold of Anna, slowly', since: 210, comes: 2000 });
    const done = s0([{ type: 'event', at: 420, id: 'falls', title: 'Anna falls ill', affected: ['anna'], causes: ['drink'] }, { type: 'consequence', at: 420, id: 'sick', over: true }]);
    expect(query.consequences(done, { to: 'anna' })).toEqual([]);
    expect(query.consequences(done, { to: 'anna', at: 410 }).length).toBe(1);
    const dead = s0([{ type: 'facts', at: 250, changes: [{ entity: 'bela', predicate: 'alive', set: false }] }]);
    expect(query.consequences(dead, { by: 'bela' })).toEqual([]);
    no(() => s0([{ type: 'consequence', at: 300, id: 'nothing', over: true }]), /entry 10 \(consequence\): no earlier consequence "nothing"/);
    no(() => s0([{ type: 'consequence', at: 300, because: ['poison'] }]), /says what will happen/);
    no(() => s0([{ type: 'consequence', at: 300, what: 'x', by: ['ghost'] }]), /unknown entity "ghost" in by/);
    no(() => s0([{ type: 'consequence', at: 300, what: 'x', because: ['e77'] }]), /"e77" in because is not an earlier event/);
    no(() => s0([{ type: 'consequence', at: 300, what: 'x', comes: 500, lapses: 400 }]), /"lapses" is a whole number of ticks after "comes"/);
  });

  it('K23 what is asked by several doers at once; a question that names an entity by something else than its id says so', () => {
    const s = s0([{ type: 'consequence', at: 240, id: 'tell', what: 'Bela tells the market', because: ['poison'], by: ['bela'], quote: 'she would tell them all' }]);
    expect(query.consequences(s, { by: ['bela', 'kol'] }).map((c) => c.id)).toEqual(['tell']);
    expect(query.consequences(s, { by: ['kol'] })).toEqual([]);
    expect(query.due(s, { by: ['bela'], to: undefined }).map((c) => c.id)).toEqual(['tell']);
    no(() => query.consequences(s, { by: ['bela', 'ghost'] }), /consequences \(by\): unknown entity "ghost"/);
    no(() => query.grudges(s, { holder: ['bela'] as never }), /grudges \(holder\): an entity is named by its id \(a text\), not by a list/);
    no(() => query.fact(s, 7 as never, 'alive'), /fact: an entity is named by its id \(a text\), not by a number/);
    no(() => s0([{ type: 'time', at: 300, quote: 5 as never }]), /"quote" is a text/);
    const told = s0([{ type: 'consequence', at: 240, id: 'tell', what: 'Bela tells Anna', because: ['poison'], by: ['bela'], informs: ['anna'] }]);
    expect(query.consequences(told, { by: 'bela' })[0].informs).toEqual(['anna']);
    no(() => s0([{ type: 'consequence', at: 240, what: 'x', informs: ['ghost'] }]), /unknown entity "ghost" in informs/);
  });
});

describe('kernel: markers and relations', () => {
  const w = () => createWorld({
    predicates: [{ id: 'where', value_type: 'string' }],
    entities: [{ id: 'anna', name: 'Anna', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person' }],
    markers: [{ id: 'discharge' }, { id: 'trial', by: 5000 }],
    relations: [{ people: ['anna', 'kol'], stages: [
      { from_event: null, bond: 'neighbours', views: [{ who: 'anna', sees: 'a debtor', address: [{ term: 'Kol', use: 'always' }] }] },
      { from_event: 'trial', bond: 'enemies', views: [{ who: 'anna', sees: 'a thief' }] }] }],
  });
  const no = (f: () => unknown, re: RegExp) => expect(f).toThrow(re);
  it('K20 a value lasts until a marker is settled; a marker with a latest time is over by then', () => {
    const base: Entry[] = [{ type: 'facts', at: 10, changes: [{ entity: 'kol', predicate: 'where', set: 'home' }] },
      { type: 'facts', at: 100, changes: [{ entity: 'kol', predicate: 'where', set: 'hospital', lasts: { marker: 'discharge' } }] }];
    let s = reduce(w(), [...base, { type: 'time', at: 900 }]);
    expect(query.fact(s, 'kol', 'where').value).toBe('hospital');
    expect(query.marker(s, 'discharge')).toEqual({ settled: false });
    s = reduce(w(), [...base, { type: 'settle', at: 400, marker: 'discharge' }, { type: 'time', at: 900 }]);
    expect(query.fact(s, 'kol', 'where').value).toBe('home');
    expect(query.fact(s, 'kol', 'where', 300).value).toBe('hospital');
    expect(query.marker(s, 'discharge')).toEqual({ settled: true, happened: true, at: 400 });
    const t = reduce(w(), [{ type: 'facts', at: 100, changes: [{ entity: 'kol', predicate: 'where', set: 'gaol', lasts: { marker: 'trial' } }] }, { type: 'time', at: 6000 }]);
    expect(query.fact(t, 'kol', 'where').known).toBe(false);
    expect(query.marker(t, 'trial')).toEqual({ settled: false, by: 5000 });
    no(() => reduce(w(), [{ type: 'facts', at: 1, changes: [{ entity: 'kol', predicate: 'where', set: 'x', lasts: { marker: 'nope' } }] }]), /no marker of the world/);
    no(() => reduce(w(), [{ type: 'settle', at: 1, marker: 'nope' }]), /no marker of the world/);
    no(() => query.marker(s, 'nope'), /unknown marker/);
    no(() => createWorld({ entities: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], relations: [{ people: ['a', 'b'], stages: [{ from_event: 'x', bond: '', views: [] }] }] }), /no marker of the world/);
  });
  it('K21 a relation follows the stages its markers reach, and the changes entries make', () => {
    let s = reduce(w(), []);
    expect(query.relation(s, 'anna', 'kol')).toMatchObject({ bond: 'neighbours', since: null });
    s = reduce(w(), [{ type: 'settle', at: 300, marker: 'trial' }]);
    expect(query.relation(s, 'kol', 'anna')).toMatchObject({ bond: 'enemies', since: 300 });
    // ruled out: the later stage never comes
    s = reduce(w(), [{ type: 'settle', at: 300, marker: 'trial', happened: false }]);
    expect(query.relation(s, 'anna', 'kol')!.bond).toBe('neighbours');
    s = reduce(w(), [{ type: 'relation', at: 50, people: ['kol', 'anna'], bond: 'partners', views: [{ who: 'anna', address: [{ term: 'old Kol', use: 'sometimes', when: 'teasing' }] }] }]);
    const r = query.relation(s, 'anna', 'kol')!;
    expect(r.bond).toBe('partners');
    expect(r.since).toBe(50);
    expect(r.views.find((v) => v.who === 'anna')).toMatchObject({ sees: 'a debtor', address: [{ term: 'Kol', use: 'usually' }, { term: 'old Kol', use: 'sometimes', when: 'teasing' }] });
    expect(query.relations(s, 'kol').map((x) => x.bond)).toEqual(['partners']);
    expect(query.relation(reduce(createWorld({ entities: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] }), []), 'a', 'b')).toBeNull();
    no(() => reduce(w(), [{ type: 'relation', at: 1, people: ['anna', 'anna'] }]), /two different entities/);
    no(() => query.relation(s, 'anna', 'ghost'), /unknown entity "ghost"/);
  });
  it('K22 what the world writes of someone is asked as it holds now; what they hold and belong to; local time of a place', () => {
    const w = () => createWorld({
      predicates: [{ id: 'holder', value_type: 'entity_ref' }, { id: 'members', value_type: 'entity_set' }],
      markers: [{ id: 'oath' }],
      frames: [{ id: 'isle', name: 'the Isle', description: 'time runs twice as fast', clock: { kind: 'linked', at: { day: 0, minute: 0 }, local: '0300-01-01 00:00', rate: 2 } }],
      entities: [
        { id: 'anna', name: 'Anna', kind: 'person', aspects: { nature: [{ from_event: null, habits: 'keeps to herself', uses: 'u', others: 'o', limits: 'l' }, { from_event: 'oath', habits: 'speaks for the guild', uses: 'u', others: 'o', limits: 'l' }],
          mind: { deliberation: 'habitual', sharpness: 'sharp', approach: 'weighs debts', speaks: 'little' },
          abilities: [{ id: 'loom-sight', name: 'Loom sight', gist: 'Reads a cloth.', text: 'Reads where a cloth was woven.', parts: [{ part: 'effect', text: 'Knows the loom.' }], source_refs: [] }] } },
        { id: 'guild', name: 'the guild', kind: 'organization' }, { id: 'league', name: 'the league', kind: 'organization' },
        { id: 'ring', name: 'the seal ring', kind: 'object' }, { id: 'port', name: 'the port', kind: 'place', frame: 'isle' },
      ] } as never);
    const led: Entry[] = [{ type: 'facts', at: 10, changes: [{ entity: 'ring', predicate: 'holder', set: 'anna' }, { entity: 'guild', predicate: 'members', add: ['anna'] }, { entity: 'league', predicate: 'members', add: ['guild'] }] }];
    const s = reduce(w(), led);
    expect(query.written(s, 'anna')).toMatchObject({ nature: { habits: 'keeps to herself' }, mind: { sharpness: 'sharp' }, abilities: [{ id: 'loom-sight', parts: [{ part: 'effect', text: 'Knows the loom.' }] }] });
    expect(query.written(reduce(w(), [...led, { type: 'settle', at: 20, marker: 'oath' }]), 'anna').nature!.habits).toBe('speaks for the guild');
    expect(query.written(s, 'ring')).toEqual({ abilities: [] });
    expect(query.ties(s, 'anna')).toEqual({ holds: ['ring'], memberOf: ['guild', 'league'] });
    expect(query.ties(s, 'anna', 5)).toEqual({ holds: [], memberOf: [] });
    expect(query.frames(s, 60)).toEqual([{ id: 'isle', name: 'the Isle', local: '0300-01-01 02:00', linked: true, places: ['port'] }]);
    expect(() => query.written(s, 'nobody')).toThrow();
  });

});

describe('kernel: check (a condition as data)', () => {
  const st = () => reduce(world(), [...story,
    { type: 'knows', at: 200, knower: 'bela', subject: 'kol', about: 'he sells short weight' },
    { type: 'consequence', at: 210, id: 'repay', what: 'Kol pays Anna back', because: ['debt'], by: ['kol'], to: ['anna'], comes: 2 * DAY },
    { type: 'state', at: 220, who: 'kol', text: 'limping', lasts: { ticks: 60 } },
  ]);
  it('K23 each part says whether it holds and what it rests on; all, any and not combine them', () => {
    const s = st();
    const r = query.check(s, { all: [{ happened: 'smash' }, { knows: 'anna', of: 'smash' }, { not: { knows: 'kol', of: 'smash' } }] });
    expect(r.ok).toBe(true);   // Anna did it; Kol, to whom it was done, was not told (knownTo [])
    expect(r.parts.map((p) => [p.holds, p.wanted, p.ok])).toEqual([[true, true, true], [true, true, true], [false, false, true]]);
    expect(r.parts[0].event).toBe('smash');
    const f = query.check(s, { fact: ['stall', 'condition'], is: 'wrecked' });
    expect(f).toEqual({ ok: true, parts: [{ test: { fact: ['stall', 'condition'], is: 'wrecked' }, holds: true, wanted: true, ok: true, entry: 2, event: 'smash' }] });
    expect(query.check(s, { fact: ['guild', 'members'], has: 'bela' }).ok).toBe(true);
    expect(query.check(s, { fact: ['guild', 'members'], is: ['bela', 'kol'] }).ok).toBe(true);   // a set, in any order
    expect(query.check(s, { any: [{ happened: 'flood' }, { knows: 'bela', about: 'kol' }] })).toMatchObject({ ok: true, parts: [{ holds: false, why: expect.stringMatching(/not in the ledger/) }, { holds: true, note: 'he sells short weight' }] });
  });
  it('K24 an event not (yet) in the ledger is a part that does not hold, not an error; asked at a time, it is as it stood', () => {
    const s = st();
    expect(query.check(s, { knows: 'anna', of: 'flood' })).toMatchObject({ ok: false, parts: [{ holds: false }] });
    expect(query.check(s, { happened: 'smash' }, 120).ok).toBe(false);
    expect(query.check(s, { fact: ['stall', 'condition'], is: 'wrecked' }, 120).ok).toBe(false);
    expect(query.check(s, { coming: 'repay' }, 300).ok).toBe(true);
    expect(query.check(s, { coming: 'repay', due: true }, 300).ok).toBe(false);
    expect(query.check(s, { coming: 'repay', due: true }, 2 * DAY).ok).toBe(true);
    expect(query.check(s, { state: 'Limping', of: 'kol' }, 230).ok).toBe(true);
    expect(query.check(s, { state: 'limping', of: 'kol' }, 400).ok).toBe(false);   // it lasted an hour
  });
  it('K25 what cannot be a condition says why', () => {
    const s = st();
    expect(() => query.check(s, { knows: 'ghost', of: 'smash' })).toThrow(/unknown entity "ghost"/);
    expect(() => query.check(s, { fact: ['stall', 'colour'] })).toThrow(/unknown predicate "colour"/);
    expect(() => query.check(s, { fact: ['stall', 'condition'], atLeast: 2 })).toThrow(/need a number fact/);
    expect(() => query.check(s, { weather: 'rain' } as never)).toThrow(/unknown condition/);
    expect(() => query.check(s, { all: 'x' } as never)).toThrow(/a list of conditions/);
    expect(() => query.check(s, { happened: 'smash' }, 1.5)).toThrow();
  });
});
