// KN: who has grounds to know what is one rule (kernel/knowing.ts), and the world shown to someone is the ledger
// projected for them and reduced the ordinary way (project). The first cases come from a downstream game's review of
// 1.94.2 (its K1–K4 failed there, its C1–C3 held and still hold); the rest are the mechanism's own: what a projection
// holds for every kind of thing a record carries, that nothing someone has no grounds for can change what they are
// shown (two worlds that differ only in such things project to the same state), and that a record field with no
// policy cannot be written.
import { describe, expect, it } from 'vitest';
import { createWorld, project, reduce, query, type Entry, type State } from '../../src/core/kernel/kernel';
import { KERNEL_GRANTS, KERNEL_POLICY, UNTOLD, confine, projectRecords, type Reach } from '../../src/core/kernel/knowing';
import type { LedgerRecord } from '../../src/core/kernel';

const world = () => createWorld({
  language: 'en',
  predicates: [{ id: 'locked', value_type: 'boolean' }, { id: 'holder', value_type: 'entity_ref' }, { id: 'mood', value_type: 'string' }],
  entities: [
    { id: 'sora', name: 'Sora', kind: 'person' }, { id: 'arai', name: 'Ms. Arai', kind: 'person' }, { id: 'rei', name: 'Rei', kind: 'person' }, { id: 'yui', name: 'Yui', kind: 'person' },
    { id: 'door', name: 'the store room door', kind: 'object' }, { id: 'key', name: 'the store room key', kind: 'object' }, { id: 'hall', name: 'the hall', kind: 'place' },
  ],
});
const base: Entry[] = [
  { type: 'facts', at: 0, changes: [{ entity: 'door', predicate: 'locked', set: false }, { entity: 'key', predicate: 'holder', set: 'arai' }] },
  { type: 'event', at: 100, id: 'fair', title: 'The spring fair opens', places: ['hall'] },
  { type: 'event', at: 200, id: 'note', title: 'Ms. Arai sends Sora a message', account: 'Ms. Arai sent Sora the message CONTENT621', actors: ['arai'], affected: ['sora'], knownTo: ['arai'] },
  { type: 'learn', at: 210, who: ['sora'], event: 'note' },
];
const secret: Entry[] = [
  { type: 'event', at: 300, id: 'lock', title: 'Ms. Arai locks the store room', actors: ['arai'], causes: ['note'], changes: [{ entity: 'door', predicate: 'locked', set: true }], knownTo: [] },
  { type: 'event', at: 310, id: 'found', title: 'Sora finds the store room locked', actors: ['sora'], causes: ['lock'], knownTo: ['sora'] },
];
const s0 = (more: Entry[] = []) => reduce(world(), [...base, ...more]);
/** Everything a state answers, as text: two states that answer alike are the same to whoever reads them. */
const answers = (s: State) => JSON.stringify({
  events: ['fair', 'note', 'lock', 'found', 'x1', 'x2'].map((id) => query.event(s, id)),
  recall: query.recall(s, { about: ['sora', 'arai', 'rei', 'yui', 'door', 'key', 'hall'], text: 'store room message fair', limit: 50 }),
  facts: ['door', 'key', 'sora', 'arai', 'rei'].map((e) => query.entity(s, e)),
  history: [query.history(s, 'door', 'locked'), query.history(s, 'key', 'holder'), query.history(s, 'rei', 'mood')],
  knowledge: query.knowledge(s), consequences: query.consequences(s), outcomes: query.outcomes(s), grudges: query.grudges(s), now: query.now(s),
});

describe('who has grounds to know: one rule', () => {
  it('KN1 public, the one who did it, those named, those told since — and from when; the one it was done to has none by that', () => {
    const s = s0(secret);
    expect(query.knowsOf(s, 'rei', 'fair')).toBe(true);
    expect(query.knowsOf(s, 'arai', 'note')).toBe(true);
    expect(query.knowsOf(s, 'sora', 'note', 209)).toBe(false);
    expect(query.knowsOf(s, 'sora', 'note', 210)).toBe(true);
    expect(query.knowsOf(s, 'rei', 'note')).toBe(false);
    expect(query.knowsOf(s, 'sora', 'lock')).toBe(false);
    // every way of asking gives the same: the event's own list, what is recalled, what a projection holds
    expect(query.event(s, 'note')!.knownTo).toEqual(['arai', 'sora']);
    expect(query.event(s, 'lock')!.knownTo).toEqual(['arai']);
    expect(query.event(s, 'fair')!.knownTo).toBe('public');
    expect(query.recall(s, { events: ['note'], viewer: 'sora', at: 209 })).toEqual([]);
    expect(query.recall(s, { events: ['note'], viewer: 'sora', at: 210 }).map((e) => e.id)).toEqual(['note']);
    for (const who of ['sora', 'arai', 'rei']) for (const ev of ['fair', 'note', 'lock', 'found']) {
      expect(!!query.event(project(s, { as: who }), ev), `${who} ${ev}`).toBe(query.knowsOf(s, who, ev));
    }
  });

  it('KN2 what matches the words is looked for among what the viewer has grounds to know: nothing else can crowd it out', () => {
    const phrase = 'amberbridge quartzcastle';
    for (const n of [0, 7, 8, 30]) for (const at of [920, 2000]) {
      const s = s0([{ type: 'event', id: 'one', title: phrase, actors: ['sora'], knownTo: ['sora'], at: 920 },
        ...Array.from({ length: n }, (_, i): Entry => ({ type: 'event', id: `hidden${i}`, title: `${phrase} cloudhouse`, actors: ['arai'], knownTo: ['arai'], at: 921 + i })), { type: 'time', at: 2000 }]);
      expect(query.recall(s, { viewer: 'sora', at, text: `${phrase} cloudhouse`, limit: 50 }).map((e) => e.id), `${n} hidden at ${at}`).toEqual(['one']);
    }
  });

  it('KN3 an event is made public later: everyone has grounds from then on, and nobody new before', () => {
    const s = s0([...secret, { type: 'learn', at: 400, who: 'public', event: 'lock' }]);
    expect(query.knowsOf(s, 'rei', 'lock', 399)).toBe(false);
    expect(query.knowsOf(s, 'rei', 'lock')).toBe(true);
    expect(query.event(s, 'lock')!.knownTo).toBe('public');
    expect(query.event(project(s, { as: 'rei', at: 399 }), 'lock')).toBeNull();
    expect(query.event(project(s, { as: 'rei' }), 'lock')).toMatchObject({ id: 'lock', knownTo: 'public' });
  });
});

describe('the world as someone has grounds to know it', () => {
  it('KN4 the same queries, on a state that holds what they have grounds for: events, what they came of, who knows', () => {
    const s = s0(secret);
    const sora = project(s, { as: 'sora' }), arai = project(s, { as: 'arai' }), rei = project(s, { as: 'rei' });
    expect(['fair', 'note', 'lock', 'found'].filter((e) => query.event(sora, e))).toEqual(['fair', 'note', 'found']);
    expect(['fair', 'note', 'lock', 'found'].filter((e) => query.event(arai, e))).toEqual(['fair', 'note', 'lock']);
    expect(['fair', 'note', 'lock', 'found'].filter((e) => query.event(rei, e))).toEqual(['fair']);
    // what an event came of is told to someone who knows of that too
    expect(query.event(sora, 'found')!.causes).toEqual([]);
    expect(query.event(s, 'found')!.causes).toEqual(['lock']);
    expect(query.event(arai, 'lock')!.causes).toEqual(['note']);
    // who knows, in a projection: those of the people it is for
    expect(query.event(sora, 'note')!.knownTo).toEqual(['sora']);
    expect(query.event(project(s, { as: ['sora', 'arai'] }), 'note')!.knownTo).toEqual(['arai', 'sora']);
    // nothing is stored: the same people and time give the same state, and the world is as it was
    expect(project(s, { as: 'sora' })).toBe(sora);
    expect(query.event(s, 'lock')).not.toBeNull();
    expect(() => project(s, { as: 'nobody' })).toThrow(/unknown/);
  });

  it('KN5 a fact: as they last had grounds to know it (known), or as it is with what made it so left unsaid (world)', () => {
    const s = s0(secret);
    expect(query.fact(s, 'door', 'locked')).toMatchObject({ value: true, event: 'lock' });
    // Sora has no grounds for the locking: her door is as she last knew it
    expect(query.fact(project(s, { as: 'sora' }), 'door', 'locked')).toMatchObject({ value: false, since: 0 });
    expect(query.fact(project(s, { as: 'arai' }), 'door', 'locked')).toMatchObject({ value: true, event: 'lock' });
    // for whoever tells a scene to Sora: the door is locked, and nothing says by what
    const told = query.fact(project(s, { as: 'sora', facts: 'world' }), 'door', 'locked');
    expect(told).toMatchObject({ known: true, value: true, since: 300 });
    expect(told.event).toBeUndefined();
    expect(JSON.stringify(told)).not.toContain('Arai');
    expect(JSON.stringify(query.history(project(s, { as: 'sora', facts: 'world' }), 'door', 'locked'))).not.toContain('Arai');
    // (a position among the entries would say how many there are that are not shown)
    expect(query.fact(project(s, { as: 'arai' }), 'door', 'locked').entry).toBeUndefined();
    expect(() => project(s, { as: 'sora', facts: 'all' as never })).toThrow(/known.*world/);
  });

  it('KN6 as of a time: what happened later is not there, and neither is what was learned later', () => {
    const s = s0(secret);
    // (the time itself is the world's: as of 250 it is 250, whatever was last written down by then)
    expect(query.now(project(s, { at: 250 }))).toBe(250);
    expect(query.now(project(s, { as: 'rei', at: 305 }))).toBe(305);
    expect(query.now(project(s, { as: 'rei' }))).toBe(query.now(s));
    expect(['fair', 'note', 'lock', 'found'].filter((e) => query.event(project(s, { at: 250 }), e))).toEqual(['fair', 'note']);
    expect(query.event(project(s, { as: 'sora', at: 205 }), 'note')).toBeNull();
    expect(query.event(project(s, { as: 'sora', at: 210 }), 'note')).not.toBeNull();
    expect(query.fact(project(s, { at: 250 }), 'door', 'locked').value).toBe(false);
    // with nobody named, everything is there, each thing with all who know it
    expect(query.event(project(s), 'note')!.knownTo).toEqual(['arai', 'sora']);
  });

  it('KN7 what someone knows about someone is theirs; forgetting one thing leaves the other', () => {
    const k = { type: 'knows' as const, knower: 'sora', subject: 'yui' };
    const s = s0([{ ...k, id: 'f', about: 'FIRST813', at: 935 }, { ...k, id: 's', about: 'SECOND944', at: 936 }, { ...k, id: 's', forgotten: true, at: 937 },
      { type: 'knows', knower: 'rei', subject: 'yui', about: 'REI-ONLY', at: 938 }]);
    expect(query.knowledge(s, { knower: 'sora', subject: 'yui', at: 936 }).map((x) => x.about)).toEqual(['FIRST813', 'SECOND944']);
    expect(query.knowledge(s, { knower: 'sora', subject: 'yui' }).map((x) => x.about)).toEqual(['FIRST813']);
    expect(query.knowledge(project(s, { as: 'sora' })).map((x) => x.about)).toEqual(['FIRST813']);
    expect(query.knowledge(project(s, { as: 'rei' })).map((x) => x.about)).toEqual(['REI-ONLY']);
    // (what is known about someone is not theirs to know by that)
    expect(query.knowledge(project(s, { as: 'yui' }))).toEqual([]);
  });

  it('KN8 something to come is its parties\': who is to do it and, where nobody means harm, whom it is with; what one of them means privately is that one\'s', () => {
    const s = s0([
      { type: 'consequence', at: 500, id: 'meet', what: 'Arai meets Sora in the hall', by: ['arai'], to: ['sora', 'hall'], comes: 900, free: ['arai'] },
      { type: 'consequence', at: 500, id: 'errand', what: 'Arai fetches the ledgers', by: ['arai'], to: ['hall'], comes: 800 },
      { type: 'consequence', at: 500, id: 'ambush', what: 'Rei waits for Sora at the gate', by: ['rei'], to: ['sora'], comes: 900, hostile: true },
      { type: 'grudge', at: 500, holder: 'rei', target: 'yui', why: 'the lost match' },
    ]);
    const ids = (who: string) => query.consequences(project(s, { as: who })).map((c) => c.id).sort();
    expect(ids('arai')).toEqual(['errand', 'meet']);
    expect(ids('sora')).toEqual(['meet']);
    expect(ids('rei').filter((id) => id !== query.grudges(s)[0].id)).toEqual(['ambush']);
    expect(ids('yui')).toEqual([]);
    expect(query.grudges(project(s, { as: 'rei' })).length).toBe(1);
    expect(query.grudges(project(s, { as: 'yui' }))).toEqual([]);
    // she said yes and does not mean to come: hers alone to know
    expect(query.consequences(project(s, { as: 'arai' })).find((c) => c.id === 'meet')!.free).toEqual(['arai']);
    expect(query.consequences(project(s, { as: 'sora' })).find((c) => c.id === 'meet')!.free ?? []).toEqual([]);
    // moved by its doer alone: the one it was with still has it, as it stands now
    const moved = reduce(world(), [...base, { type: 'consequence', at: 500, id: 'meet', what: 'Arai meets Sora in the hall', by: ['arai'], to: ['sora', 'hall'], comes: 900 }, { type: 'consequence', at: 600, id: 'meet', over: true }]);
    expect(query.consequences(project(moved, { as: 'sora', at: 550 })).map((c) => c.id)).toEqual(['meet']);
    expect(query.consequences(project(moved, { as: 'sora' }))).toEqual(query.consequences(moved));
  });

  it('KN9 nothing someone has no grounds to know changes what they are shown: two worlds that differ only so project alike', () => {
    const hidden: Entry[] = [
      ...secret.slice(0, 1),
      { type: 'event', at: 320, id: 'x1', title: 'Ms. Arai burns the store room message', actors: ['arai'], causes: ['lock'], knownTo: ['arai'], changes: [{ entity: 'rei', predicate: 'mood', set: 'uneasy' }] },
      { type: 'event', at: 330, id: 'x2', title: 'Rei sees smoke over the store room', actors: ['rei'], knownTo: ['arai'] },
      { type: 'knows', at: 340, knower: 'arai', subject: 'sora', about: 'Sora was sent the message' },
      { type: 'knows', at: 341, knower: 'rei', subject: 'arai', id: 'k', about: 'Ms. Arai keeps the key' },
      { type: 'learn', at: 345, who: ['rei'], event: 'lock' },
      { type: 'consequence', at: 350, id: 'c1', what: 'Arai fetches the ledgers', by: ['arai'], to: ['hall'], comes: 800, free: ['arai'] },
      { type: 'consequence', at: 351, id: 'c2', what: 'Rei waits for Sora', by: ['rei'], to: ['sora'], comes: 900, hostile: true },
      { type: 'grudge', at: 352, holder: 'rei', target: 'sora', why: 'the message' },
    ];
    // (the clock is the world's: both worlds are at the same time)
    const a = s0([{ type: 'time', at: 1000 }]), b = s0([...hidden, { type: 'time', at: 1000 }]);
    expect(answers(a)).not.toBe(answers(b));
    for (const at of [undefined, 335, 1000]) {
      expect(answers(project(b, { as: 'sora', at })), `sora at ${at}`).toBe(answers(project(a, { as: 'sora', at })));
      expect(answers(project(b, { as: ['sora', 'yui'], at })), `sora and yui at ${at}`).toBe(answers(project(a, { as: ['sora', 'yui'], at })));
    }
    // told as it is (facts: world), what differs is what is so — Rei's mood — and nothing of how it came to be
    const told = answers(project(b, { as: 'sora', facts: 'world' }));
    expect(told).toContain('uneasy');
    for (const word of ['burns', 'smoke', 'ledgers', 'waits for Sora', 'keeps the key', 'was sent the message', 'locks the store room']) expect(told, word).not.toContain(word);
  });

  it('KN11 an event, what can be seen of it afterwards and what it came of each have their own knowers: a result everyone knows does not make its cause known', () => {
    // someone shut the store room unseen (hers alone); that it is shut is seen by all the next morning, as its own event
    const s = s0([...secret, { type: 'event', at: 400, id: 'seen', title: 'The store room is found shut in the morning', places: ['hall'], causes: ['lock'] }]);
    const rei = project(s, { as: 'rei' });
    expect(query.event(rei, 'seen')!.knownTo).toBe('public');
    expect(query.event(rei, 'seen')!.causes).toEqual([]);
    expect(query.event(rei, 'lock')).toBeNull();
    expect(JSON.stringify(query.recall(rei, { about: ['door', 'hall', 'arai'], text: 'store room shut' }))).not.toContain('locks the store room');
    // the one who did it has both, and the tie between them
    expect(query.event(project(s, { as: 'arai' }), 'seen')!.causes).toEqual(['lock']);
    // making the result public a second time, or to more people, still says nothing of the cause; the cause is come to know of by itself
    const told = reduce(world(), [...base, ...secret, { type: 'event', at: 400, id: 'seen', title: 'The store room is found shut in the morning', places: ['hall'], causes: ['lock'] }, { type: 'learn', at: 410, who: 'public', event: 'seen' }, { type: 'learn', at: 420, who: ['rei'], event: 'lock' }]);
    expect(query.event(project(told, { as: 'rei', at: 415 }), 'seen')!.causes).toEqual([]);
    expect(query.event(project(told, { as: 'rei' }), 'seen')!.causes).toEqual(['lock']);
    expect(query.knowsOf(told, 'yui', 'lock')).toBe(false);
  });

  it('KN10 a record has no field without a policy: what a projection is made of is decided for every kind of content', () => {
    const s = s0(secret);
    // every field the entries above wrote is one the table knows
    for (const r of s._state.records) for (const k of Object.keys(r)) expect(Object.keys(KERNEL_POLICY), k).toContain(k);
    const odd = { ...s._state, records: [...s._state.records, { ...s._state.records[0], recordId: 'odd', whispered: ['sora'] } as never] };
    expect(() => projectRecords(odd, { as: ['sora'], at: Infinity, facts: 'known' })).toThrow(/no knowledge policy: "whispered"/);
    // a record of which nothing is theirs is not there; one that still says what is so says nothing of what made it
    const recs = projectRecords(s._state, { as: ['sora'], at: Infinity, facts: 'world' });
    const lock = recs.find((r) => (r.factsSetOrUnset || []).some((d) => d.entity_id === 'door' && d.op === 'set' && d.value === true))!;
    expect(lock.summary).toBe(UNTOLD);
    expect(lock.occurrences || []).toEqual([]);
    expect(projectRecords(s._state, { as: ['sora'], at: Infinity, facts: 'known' }).some((r) => r.recordId === lock.recordId)).toBe(false);
  });
});

// From a review of 1.95.0 (a downstream game's): what several people know is not what one of them knows; when
// something happened and when someone came to know of it are two times; and a projection is made from the world.
describe('several people together, times, and a projection of a projection', () => {
  const two: Entry[] = [
    { type: 'event', at: 300, id: 'hid', title: 'Sora hides the key', actors: ['sora'], knownTo: [] },
    { type: 'event', at: 310, id: 'lost', title: 'Ms. Arai finds her key gone', actors: ['arai'], causes: ['hid'], knownTo: [] },
    { type: 'event', at: 320, id: 'search', title: 'Ms. Arai searches the hall', actors: ['arai'], knownTo: [] },
  ];

  it('KN12 two people who each know one end of something do not have what ties the ends together: together they have both events, and no cause between them', () => {
    const s = s0(two);
    expect(query.event(s, 'lost')!.causes).toEqual(['hid']);
    for (const as of ['sora', 'arai']) expect(query.event(project(s, { as }), 'lost')?.causes ?? []).toEqual([]);
    const both = project(s, { as: ['sora', 'arai'] });
    // each event is there, with who of them knows it — and the tie between them is nobody's
    expect(query.event(both, 'hid')!.knownTo).toEqual(['sora']);
    expect(query.event(both, 'lost')!.knownTo).toEqual(['arai']);
    expect(query.event(both, 'lost')!.causes).toEqual([]);
    expect(JSON.stringify(query.recall(both, { about: ['arai'] }).find((e) => e.id === 'lost'))).not.toContain('hid');
    // one of them comes to know of the other end: the tie is there, for the two of them — and still not for a third
    const told = s0([...two, { type: 'learn', at: 330, who: ['arai'], event: 'hid' }]);
    expect(query.event(project(told, { as: ['sora', 'arai'] }), 'lost')!.causes).toEqual(['hid']);
    // (the same for a beat that goes on from another: the runtime's `continues`)
    const goesOn = (st: State) => ({ ...st._state, records: st._state.records.map((r) => (r.occurrences?.some((o) => o.occurrenceId === 'search') ? { ...r, occurrences: r.occurrences.map((o) => ({ ...o, continues: 'hid' })) } : r)) });
    const beat = (st: State) => projectRecords(goesOn(st), { as: ['sora', 'arai'], at: Infinity, facts: 'known' }).flatMap((r) => r.occurrences || []).find((o) => o.occurrenceId === 'search')!;
    expect([beat(s).continues, beat(told).continues]).toEqual([undefined, 'hid']);
    expect(query.event(project(told, { as: ['sora', 'arai'], at: 325 }), 'lost')!.causes).toEqual([]);
    expect(query.event(project(told, { as: ['sora', 'rei'] }), 'lost')).toBeNull();
    // a public end is everyone's: whoever knows the other end has both
    const open = s0([...two, { type: 'learn', at: 330, who: 'public', event: 'hid' }]);
    expect(query.event(project(open, { as: ['arai'] }), 'lost')!.causes).toEqual(['hid']);
    // everyone (nobody in particular): as the ledger has it
    expect(query.event(project(s, {}), 'lost')!.causes).toEqual(['hid']);
  });

  it('KN12b what someone knows about another, and what is to come, say which events they are from only as their own holder knows them', () => {
    const s = s0([...two,
      { type: 'knows', at: 340, knower: 'arai', subject: 'sora', id: 'k', about: 'Sora was near the staff room', events: ['hid', 'lost'] },
      { type: 'consequence', at: 340, id: 'ask', what: 'Ms. Arai asks Sora about the key', by: ['arai'], to: ['sora'], because: ['hid', 'lost'], comes: 500 },
    ]);
    // Ms. Arai holds the knowledge and knows of `lost` only; Sora, beside her, knows of `hid`: it is not Ms. Arai's
    const both = project(s, { as: ['sora', 'arai'] });
    expect(query.knowledge(both, { knower: 'arai' })[0].events).toEqual(['lost']);
    // the arrangement is theirs both: each event it came of is there as one of them knows it
    expect(query.consequences(both).find((c) => c.id === 'ask')!.because.sort()).toEqual(['hid', 'lost']);
    expect(query.consequences(project(s, { as: 'arai' })).find((c) => c.id === 'ask')!.because).toEqual(['lost']);
    // someone beside them who is no party to it and knows an event it came of adds nothing to it
    const pub = s0([...two, { type: 'learn', at: 335, who: ['rei'], event: 'hid' }, { type: 'consequence', at: 340, id: 'own', what: 'Ms. Arai looks for the key', by: ['arai'], to: [], because: ['hid', 'lost'], comes: 500 }]);
    expect(query.consequences(project(pub, { as: ['arai', 'rei'] })).find((c) => c.id === 'own')!.because).toEqual(['lost']);
  });

  it('KN13 made public: from the earliest time any entry gives, in whatever order the entries were written — for one person as for everyone, and the same when reduced again', () => {
    const pub = (at: number): Entry => ({ type: 'learn', at, who: 'public', event: 'lock' });
    for (const order of [[430, 420], [420, 430]]) {
      const s = s0([...secret, ...order.map(pub)]);
      expect([419, 420, 425, 430].map((t) => query.knowsOf(s, 'rei', 'lock', t)), String(order)).toEqual([false, true, true, true]);
      expect(query.event(project(s, { at: 425 }), 'lock')!.knownTo).toBe('public');
      expect(query.event(project(s, { as: 'rei', at: 425 }), 'lock')?.id).toBe('lock');
      expect(query.event(project(s, { as: 'rei', at: 419 }), 'lock')).toBeNull();
      expect(answers(reduce(world(), [...base, ...secret, ...order.map(pub)]))).toBe(answers(s));
    }
    // the two orders are one world
    const plain = (x: string) => x.replace(/"entry":\d+,?/g, '');
    expect(plain(answers(s0([...secret, pub(430), pub(420)])))).toBe(plain(answers(s0([...secret, pub(420), pub(430)]))));
    // an ordinary learn keeps its own time, written late or not; and nobody knows of an event before it happened
    const late = s0([...secret, { type: 'learn', at: 430, who: ['rei'], event: 'lock' }, { type: 'learn', at: 420, who: ['yui'], event: 'lock' }, { type: 'learn', at: 250, who: 'public', event: 'found' }]);
    expect([query.knowsOf(late, 'rei', 'lock', 425), query.knowsOf(late, 'yui', 'lock', 425), query.knowsOf(late, 'yui', 'lock', 419)]).toEqual([false, true, false]);
    expect([query.knowsOf(late, 'rei', 'found', 300), query.knowsOf(late, 'rei', 'found', 310)]).toEqual([false, true]);
  });

  it('KN14 what someone knows now of an earlier time, and what they knew then, are two questions: the second is a projection as of then', () => {
    const s = s0([...secret, { type: 'learn', at: 500, who: ['rei'], event: 'lock' }]);
    // today Rei knows the door was locked at 350 (she learned of it at 500)
    expect(query.fact(project(s, { as: 'rei' }), 'door', 'locked', 350)).toMatchObject({ value: true, event: 'lock' });
    // at 350 she had no grounds for it: what she would have decided on then
    expect(query.fact(project(s, { as: 'rei', at: 350 }), 'door', 'locked').value).toBe(false);
    expect(query.recall(s, { viewer: 'rei', at: 350, about: ['arai'] }).map((e) => e.id)).not.toContain('lock');
  });

  it('KN15 a projection is made from the world: given one, a narrower one is made from the world it came of, and a wider one is refused', () => {
    const s = s0([...secret, { type: 'learn', at: 500, who: ['rei'], event: 'lock' }]);
    const scene = project(s, { as: ['sora', 'rei'], facts: 'world' });
    // narrower: some of its people, an earlier time, the facts as they know them — the same as asked of the world
    expect(project(scene, { as: 'rei' })).toBe(project(s, { as: 'rei' }));
    expect(project(scene, { as: 'sora', at: 305 })).toBe(project(s, { as: 'sora', at: 305 }));
    expect(project(scene, { facts: 'world' })).toBe(scene);
    expect(project(scene, {})).toBe(project(s, { as: ['sora', 'rei'] }));
    // what the scene's telling left unsaid (who locked the door) does not come back as something nobody did: Sora,
    // asked through the scene's state, has the door as she knows it — not locked; told as a scene to her alone, it is
    expect(query.fact(project(scene, { as: 'sora' }), 'door', 'locked').value).toBe(false);
    expect(query.fact(project(scene, { as: 'sora', facts: 'world' }), 'door', 'locked').value).toBe(true);
    expect(query.fact(scene, 'door', 'locked').value).toBe(true);
    // wider: someone it is not for, a later time, the facts as they are where it has them as known
    expect(() => project(scene, { as: 'arai' })).toThrow(/arai is not among them/);
    expect(() => project(project(s, { as: 'rei', at: 400 }), { at: 600 })).toThrow(/a later time is not in it/);
    expect(() => project(project(s, { as: 'rei' }), { facts: 'world' })).toThrow(/facts as they are are not in it/);
    expect(() => project(project(s, { as: 'rei' }), { as: ['rei', 'arai'] })).toThrow(/arai is not among them/);
    // the same for a query that looks through a viewer's eyes
    expect(query.recall(scene, { viewer: 'rei', about: ['arai'] }).map((e) => e.id)).toContain('lock');
    expect(() => query.recall(scene, { viewer: 'arai', about: ['arai'] })).toThrow(/arai is not among them/);
    // a projection of everyone as of a time can be narrowed to anyone, as of no later
    expect(project(project(s, { at: 400 }), { as: 'rei' })).toBe(project(s, { as: 'rei', at: 400 }));
  });

  it('KN16 an answer is the asker\'s to keep: changing what a query gave changes neither the world nor a projection of it', () => {
    const s = s0([...secret,
      { type: 'knows', at: 340, knower: 'arai', subject: 'sora', id: 'k', about: 'Sora was near the staff room', events: ['lock'] },
      { type: 'consequence', at: 340, id: 'ask', what: 'Ms. Arai asks Sora about the key', by: ['arai'], to: ['sora'], because: ['lock'], comes: 500, came: ['arai'] },
      { type: 'grudge', at: 341, holder: 'rei', target: 'sora', why: 'the fair' } as Entry,
      { type: 'relation', at: 342, people: ['arai', 'sora'], bond: 'teacher and pupil', views: [{ who: 'arai', sees: 'careless', address: [{ term: 'Minami', use: 'always' }] }, { who: 'sora', sees: 'strict' }], together: 'the fair' },
    ]);
    const wreck = (v: any, seen = new Set<any>()): void => {
      if (!v || typeof v !== 'object' || seen.has(v)) return;
      seen.add(v);
      if (Array.isArray(v)) { v.forEach((x) => wreck(x, seen)); try { v.push('phantom'); } catch { /* frozen: as good */ } return; }
      for (const k of Object.keys(v)) { wreck(v[k], seen); try { v[k] = typeof v[k] === 'number' ? -1 : 'phantom'; } catch { /* frozen */ } }
    };
    const asks: Record<string, (t: State) => unknown> = {
      now: (t) => query.now(t), fact: (t) => query.fact(t, 'door', 'locked'), history: (t) => query.history(t, 'door', 'locked'), entity: (t) => query.entity(t, 'arai'),
      event: (t) => query.event(t, 'found'), recall: (t) => query.recall(t, { about: ['arai', 'sora'], text: 'store room' }), knowledge: (t) => query.knowledge(t), knowsOf: (t) => query.knowsOf(t, 'arai', 'lock'),
      consequences: (t) => query.consequences(t), outcomes: (t) => query.outcomes(t), due: (t) => query.due(t, { until: 900 } as never), grudges: (t) => query.grudges(t), relations: (t) => query.relations(t, 'arai'), relation: (t) => query.relation(t, 'arai', 'sora'),
      ties: (t) => query.ties(t, 'arai'), states: (t) => query.states(t, 'arai'), place: (t) => query.place(t, 'hall'), who: (t) => query.who(t, 'Sora'), written: (t) => query.written(t, 'arai'),
    };
    // (every query there is has a line above, or says here why not)
    const elsewhere = ['time', 'frames', 'confrontation', 'links', 'setting', 'named', 'reach', 'inPlay', 'inPlayAfter', 'marker', 'check'];
    expect(Object.keys(query).filter((k) => !(k in asks) && !elsewhere.includes(k))).toEqual([]);
    for (const t of [s, project(s, { as: ['arai', 'sora'] })]) for (const [name, ask] of Object.entries(asks)) {
      let before: string;
      try { before = JSON.stringify(ask(t)); } catch (e) { throw new Error(`${name}: ${(e as Error).message}`); }
      wreck(ask(t));
      expect(JSON.stringify(ask(t)), `${name}${t === s ? '' : ' (projection)'}`).toBe(before);
    }
  });

  it('KN17 who was there for something arranged is known as it was reported: one report of several says they were there together, reports apart say it of each', () => {
    const meet = { type: 'consequence', id: 'm', at: 300, what: 'meet in the hall', by: ['sora'], to: ['arai'], comes: 400, lapses: 460 } as Entry;
    const came = (who: string[]): Entry => ({ ...(meet as any), at: 410, came: who });
    const seen = (s: State, as?: string) => (query.outcomes(as ? project(s, { as }) : s)[0].came || []).slice().sort();
    const apart = s0([meet, came(['sora']), came(['arai'])]), one = s0([meet, came(['sora', 'arai'])]);
    // the world has both of them there, either way
    expect(seen(apart)).toEqual(['arai', 'sora']);
    expect(seen(one)).toEqual(['arai', 'sora']);
    // reported apart, each knows of themselves: that both were at the place within its time is not that they met
    expect([seen(apart, 'sora'), seen(apart, 'arai')]).toEqual([['sora'], ['arai']]);
    // reported as one, they were there together, and each knows it of the other
    expect([seen(one, 'sora'), seen(one, 'arai')]).toEqual([['arai', 'sora'], ['arai', 'sora']]);
  });
});

// The other side of the table: what a record read from something only some people were in reach of may say.
describe('what a source that reaches only some people may write', () => {
  const rec = (more: Partial<LedgerRecord>): Partial<LedgerRecord> => ({ recordId: 'r', kind: 'world_event', storyTime: { lo: 500, hi: 500, precision: 'minute' }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [], visibility: { mode: 'public', knower_ids: [] }, summary: 'x', evidenceKind: 'direct', ...more });
  const occ = (more: object = {}) => ({ occurrenceId: 'o', title: 'T', account: '', actors: ['sora', 'arai'], affected: ['rei'], locations: ['hall'], time: { lo: 500, hi: 500, precision: 'minute' as const }, outcome: [], causes: [], refPhrases: [], origin: 'gm' as const, visibility: { mode: 'restricted' as const, knower_ids: ['sora', 'arai', 'yui'] }, ...more });
  const left: string[] = [];
  const reach = (more: Partial<Reach> = {}): Reach => ({ people: new Set(['sora', 'yui']), someone: (id) => ['sora', 'arai', 'rei', 'yui'].includes(id), left: (w) => left.push(w), ...more });

  it('KN18 every field of a record has a write policy too, and one with none cannot be written from such a source', () => {
    expect(Object.keys(KERNEL_GRANTS).sort()).toEqual(Object.keys(KERNEL_POLICY).sort());
    expect(() => confine({ ...rec({}), whispered: ['arai'] } as never, reach())).toThrow(/no write policy: "whispered"/);
    // a record within the reach comes back as it is
    const fine = rec({ occurrences: [occ({ actors: ['sora'], visibility: { mode: 'restricted', knower_ids: ['sora', 'yui'] } })], learned: [{ occurrenceId: 'o', who: ['yui'] }], tie: { who: 'sora', name: 'Sora', level: 'secrets', about: 'a', quote: '', source: 'play' } });
    expect(confine(fine, reach())).toBe(fine);
  });

  it('KN19 someone out of reach did nothing in it, was not shown it, came to know nothing by it, undertook nothing and thinks nothing new; what is theirs by what it is stays', () => {
    left.length = 0;
    // an event: who did it and who knows of it are held to the reach; whom it was done to and where are the world's
    const e = confine(rec({ occurrences: [occ()] }), reach())!.occurrences![0];
    expect([e.actors, e.visibility.knower_ids, e.affected, e.locations]).toEqual([['sora'], ['sora', 'yui'], ['rei'], ['hall']]);
    expect(left.join(' | ')).toContain('arai not in reach of it');
    // said to be everyone's by a source that is not: its people's
    expect(confine(rec({ occurrences: [occ({ actors: ['sora'], visibility: { mode: 'public', knower_ids: [] } })] }), reach())!.occurrences![0].visibility).toEqual({ mode: 'restricted', knower_ids: ['sora', 'yui'] });
    // …unless whoever told the reach said it is (open): then who knows is free, and who did it still is not
    const open = confine(rec({ occurrences: [occ({ visibility: { mode: 'public', knower_ids: [] } })], learned: [{ occurrenceId: 'o', who: [], public: true }] }), reach({ open: true }))!;
    expect([open.occurrences![0].actors, open.occurrences![0].visibility.mode, open.learned![0].public]).toEqual([['sora'], 'public', true]);
    // theirs by what it is: an event of the past (anyone), the people a story gives an event
    expect(confine(rec({ occurrences: [occ()] }), reach({ beyond: () => 'anyone' }))!.occurrences![0].actors).toEqual(['sora', 'arai']);
    expect(confine(rec({ occurrences: [occ()] }), reach({ beyond: () => new Set(['arai']) }))!.occurrences![0]).toMatchObject({ actors: ['sora', 'arai'], visibility: { knower_ids: ['sora', 'arai', 'yui'] } });
    // a body that acts and a place are nobody who comes to know anything: not held
    expect(confine(rec({ occurrences: [occ({ actors: ['council', 'arai'] })] }), reach())!.occurrences![0].actors).toEqual(['council']);
    // what someone knows about someone: theirs — out of reach, not written; known by a name only, as it is
    expect(confine(rec({ tie: { who: 'arai', name: 'Ms. Arai', level: 'secrets', about: 'a', quote: '', source: 'play' } }), reach())).toBeNull();
    expect(confine(rec({ tie: { who: null, name: 'the town', level: 'exists', about: 'a', quote: '', source: 'play' } }), reach())).not.toBeNull();
    // coming to know, seeing an ability used; making public is not such a source's to do
    expect(confine(rec({ learned: [{ occurrenceId: 'o', who: ['arai', 'yui'] }, { occurrenceId: 'p', who: ['arai'] }, { occurrenceId: 'q', who: [], public: true }] }), reach())!.learned).toEqual([{ occurrenceId: 'o', who: ['yui'] }]);
    expect(confine(rec({ witnessed: [{ who: ['arai'], node: 'n' } as never] }), reach())).toBeNull();
    // how one sees the other is theirs; how the two stand is the world's
    const rel = { people: ['arai', 'yui'] as [string, string], bond: 'teacher and pupil', views: [{ who: 'arai', sees: 'a troublemaker' }, { who: 'yui', sees: 'strict' }], quote: '', source: 'play' as const };
    expect(confine(rec({ relations: [rel] }), reach())!.relations![0]).toMatchObject({ bond: 'teacher and pupil', views: [{ who: 'yui', sees: 'strict' }] });
    expect(confine(rec({ relations: [{ ...rel, bond: '', views: [rel.views[0]] }] }), reach())).toBeNull();
    // something to come: who is to do it and whom it is with are of the reach, or had it before; nobody left to do it: not undertaken
    const c = { id: 'c', what: 'meet', by: ['sora', 'arai'], to: ['rei', 'hall'], comes: 600 };
    expect(confine(rec({ consequences: [c] }), reach())!.consequences![0]).toMatchObject({ by: ['sora'], to: ['hall'] });
    expect(confine(rec({ consequences: [c] }), reach({ standing: () => ['arai', 'rei'] }))!.consequences![0]).toMatchObject({ by: ['sora', 'arai'], to: ['rei', 'hall'] });
    expect(confine(rec({ consequences: [{ ...c, by: ['arai'] }] }), reach())).toBeNull();
    // (a grudge, or what is meant against someone: whom it is against is not party to it, and stays)
    expect(confine(rec({ consequences: [{ id: 'g', kind: 'grudge' as const, what: 'w', by: ['sora'], to: ['arai'], comes: 600 }] }), reach())!.consequences![0].to).toEqual(['arai']);
    expect(confine(rec({ consequences: [{ id: 'g', kind: 'grudge' as const, what: 'w', by: ['arai'], to: ['yui'], comes: 600 }] }), reach())).toBeNull();
    // a record that still says what is so keeps saying it
    expect(confine(rec({ tie: { who: 'arai', name: 'Ms. Arai', level: 'secrets', about: 'a', quote: '', source: 'play' }, factsSetOrUnset: [{ op: 'set', entity_id: 'door', predicate: 'locked', value: true } as never] }), reach())).toMatchObject({ factsSetOrUnset: [{ entity_id: 'door' }] });
  });
});
