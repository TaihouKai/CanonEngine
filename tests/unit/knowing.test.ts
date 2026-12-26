// KN: who has grounds to know what is one rule (kernel/knowing.ts), and the world shown to someone is the ledger
// projected for them and reduced the ordinary way (project). The first cases come from a downstream game's review of
// 1.94.2 (its K1–K4 failed there, its C1–C3 held and still hold); the rest are the mechanism's own: what a projection
// holds for every kind of thing a record carries, that nothing someone has no grounds for can change what they are
// shown (two worlds that differ only in such things project to the same state), and that a record field with no
// policy cannot be written.
import { describe, expect, it } from 'vitest';
import { createWorld, project, reduce, query, type Entry, type State } from '../../src/core/kernel/kernel';
import { KERNEL_POLICY, UNTOLD, projectRecords } from '../../src/core/kernel/knowing';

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
