// RD1–RD6: reading a text into ledger entries (src/core/kernel/reasoning.ts): the request and the answer are handled by
// pure functions; the model call is the caller's (here: a written answer).
import { describe, expect, it } from 'vitest';
import { createWorld, reduce, query, type Entry } from '../../src/core/kernel/kernel';
import { read, foresee, deliberate, choose, speak, judge, fill, identify } from '../../src/core/kernel/reasoning';

const world = () => createWorld({
  predicates: [{ id: 'condition', value_type: 'string' }, { id: 'holder', value_type: 'entity_ref' }, { id: 'alive', value_type: 'boolean' }],
  entities: [{ id: 'anna', name: 'Anna', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person' }, { id: 'ledger', name: 'the ledger', kind: 'object' }, { id: 'market', name: 'the market', kind: 'place' }],
});
const base: Entry[] = [{ type: 'event', at: 10, id: 'loan', title: 'Kol lends Anna the ledger', actors: ['kol'], affected: ['anna'], changes: [{ entity: 'ledger', predicate: 'holder', set: 'anna' }] }];
const TEXT = 'Two days later Anna burned the ledger behind the market. A stranger called Ives watched from the wall. "You will pay for this," Kol said when he heard.';
const answer = (o: object) => JSON.stringify(o);

describe('reasoning: read', () => {
  it('RD1 the request carries the text, the world and the state; nothing is sent by the engine', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: TEXT, idPrefix: 'm1' });
    expect(step.task).toBe('read');
    expect(step.messages.map((m) => m.role)).toEqual(['system', 'user']);
    const body = JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));
    expect(body.entities).toContain('anna | Anna |  | person | ');
    expect(body.state).toContain('ledger: holder="anna"');
    expect(body.recent_events).toEqual(['loan | 10 | Kol lends Anna the ledger']);
    expect(body.now).toBe(10);
    expect(JSON.stringify(read.prepare(s, { text: TEXT, idPrefix: 'm1' }))).toBe(JSON.stringify(step));
  });

  it('RD2 an answer becomes entries: time, a newcomer, an event with its changes and cause, a grudge', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: TEXT, idPrefix: 'm1' });
    const r = read.accept(s, step, '```json\n' + answer({
      ends: { lo: { day: 2, minute: 10 }, hi: { day: 2, minute: 10 } }, time_evidence: [{ quote: 'Two days later', kind: 'elapsed', minutes: 2880 }],
      new_entities: [{ ref: 'n1', name: 'Ives', kind: 'person', description: 'A stranger who watched.', quote: 'A stranger called Ives' }],
      events: [{ ref: 'v1', title: 'Anna burns the ledger', account: 'Anna burns the ledger behind the market.', actors: ['anna'], affected: ['the ledger'], places: ['market'], caused_by: ['loan'],
        quote: 'Anna burned the ledger', known_to: ['n1'], changes: [{ entity: 'ledger', predicate: 'condition', op: 'set', value: 'burnt', lasts: 'lasting' }, { entity: 'ledger', predicate: 'holder', op: 'clear' }] }],
      grudges: [{ holder: 'Kol', target: 'anna', why: 'she burned his ledger', comes_in: 1440, quote: 'You will pay for this' }],
      learned: [{ who: ['kol'], event: 'v1', quote: 'when he heard' }],
    }) + '\n```');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entries.map((e) => e.type)).toEqual(['time', 'entity', 'event', 'grudge', 'learn']);
    const after = reduce(world(), [...base, ...r.entries]);
    expect(query.now(after)).toBe(2890);
    expect(query.fact(after, 'ledger', 'condition')).toMatchObject({ value: 'burnt', event: 'm1.1' });
    expect(query.fact(after, 'ledger', 'holder').known).toBe(false);
    expect(query.event(after, 'm1.1')).toMatchObject({ causes: ['loan'], actors: ['anna'], affected: ['ledger'] });
    expect(query.due(after, { to: 'anna', at: 2890 + 1440 }).map((g) => g.by)).toEqual([['kol']]);
    const ives = query.who(after, 'Ives')[0];
    // the stranger and Kol know of it; a bystander with no reason to does not
    expect(query.recall(after, { about: ['ledger'], viewer: ives }).map((x) => x.id)).toContain('m1.1');
    expect(query.recall(after, { about: ['ledger'], viewer: 'kol' }).map((x) => x.id)).toContain('m1.1');
    expect(query.recall(after, { about: ['ledger'], viewer: 'market' }).map((x) => x.id)).not.toContain('m1.1');
  });

  it('RD3 what the answer cannot show in the text, or names nobody known, is left out and said', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: TEXT, idPrefix: 'm1' });
    const r = read.accept(s, step, answer({ events: [
      { title: 'Anna flees the city', actors: ['anna'], quote: 'Anna fled at dawn' },
      { title: 'Anna burns the ledger', actors: ['anna', 'the mayor'], quote: 'Anna burned the ledger', changes: [{ entity: 'ledger', predicate: 'holder', op: 'set', value: 'nobody at all' }, { entity: 'anna', predicate: 'alive', value: 'maybe' }] },
    ] }));
    expect(r.ok && r.entries.map((e) => e.type)).toEqual(['event']);
    expect(r.ok && r.entries[0]).toMatchObject({ title: 'Anna burns the ledger', actors: ['anna'] });
    expect(r.ok && (r.entries[0] as any).changes).toBeUndefined();
    const notes = r.ok ? r.notes.join(' | ') : '';
    for (const re of [/quote is not in the text/, /"the mayor" is nobody known/, /"nobody at all" is nobody known/, /not true or false/]) expect(notes).toMatch(re);
  });

  it('RD4 a claim against the ledger is reported with what the ledger has and why', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: 'Kol patted the ledger in his coat pocket.', idPrefix: 'm2' });
    const r = read.accept(s, step, answer({ events: [], claims: [{ entity: 'ledger', predicate: 'holder', value: 'kol', quote: 'the ledger in his coat pocket' }] }));
    expect(r.ok && r.contradictions).toEqual([{ quote: 'the ledger in his coat pocket', entity: 'ledger', predicate: 'holder', claimed: 'kol', actual: 'anna', exact: true, since: 10, entry: 1, event: 'loan' }]);
    // a claim that agrees, or about what the same text changes, is none
    const ok = read.accept(s, step, answer({ events: [{ title: 'Kol takes the ledger back', quote: 'Kol patted the ledger', changes: [{ entity: 'ledger', predicate: 'holder', value: 'kol' }] }],
      claims: [{ entity: 'ledger', predicate: 'holder', value: 'kol', quote: 'the ledger in his coat pocket' }] }));
    expect(ok.ok && ok.contradictions).toEqual([]);
  });

  it('RD25 fixed: an entry that brings about what must not come about is reported in broken; the text is read all the same', () => {
    const s = reduce(world(), base);
    const fixed = [{ ref: 'hearing', entity: 'anna', predicate: 'alive', value: false, only_by: 'nothing before the hearing, which needs her alive' }];
    const text = 'Kol drove the knife in and Anna fell dead behind the market.';
    const step = read.prepare(s, { text, idPrefix: 'm9', fixed });
    // the request to the model is the one without it (code checks it)
    expect(step.messages).toEqual(read.prepare(s, { text, idPrefix: 'm9' }).messages);
    const kill = answer({ events: [{ ref: 'v1', title: 'Kol kills Anna', actors: ['kol'], affected: ['anna'], quote: 'Kol drove the knife in', changes: [{ entity: 'anna', predicate: 'alive', op: 'set', value: false }] }] });
    const r = read.accept(s, step, kill);
    expect(r.ok && r.entries.some((e) => e.type === 'event')).toBe(true);
    expect(r.ok && r.broken).toEqual([{ ref: 'hearing', only_by: 'nothing before the hearing, which needs her alive', entity: 'anna', predicate: 'alive', quote: 'Kol drove the knife in', event: 'm9.1' }]);
    // an attempt that falls short breaks nothing; without fixed there is no broken
    const miss = read.accept(s, step, answer({ events: [{ ref: 'v1', title: 'Kol misses Anna', actors: ['kol'], affected: ['anna'], quote: 'Kol drove the knife in', changes: [] }] }));
    expect(miss.ok && miss.broken).toEqual([]);
    expect(read.accept(s, read.prepare(s, { text, idPrefix: 'm9' }), kill)).not.toHaveProperty('broken');
    // what is so already is not brought about: someone dead is not killed again
    const dead = reduce(world(), [...base, { type: 'facts', at: 11, changes: [{ entity: 'anna', predicate: 'alive', set: false }] }]);
    expect(read.accept(dead, read.prepare(dead, { text, idPrefix: 'm9', fixed }), kill)).toMatchObject({ ok: true, broken: [] });
  });

  it('RD26 foresee takes fixed: the model is told what must not come about, only when it is given', () => {
    const s = reduce(world(), base);
    const fixed = [{ ref: 'hearing', entity: 'anna', predicate: 'alive', value: false, only_by: 'nothing before the hearing, which needs her alive' }];
    const plain = foresee.prepare(s, { idPrefix: 'f9' }), told = foresee.prepare(s, { idPrefix: 'f9', fixed });
    expect(foresee.prepare(s, { idPrefix: 'f9', fixed: [] }).messages).toEqual(plain.messages);
    expect(plain.messages[0].content).not.toMatch(/must_not/);
    expect(told.messages[0].content).toMatch(/- must_not: what must not come about/);
    expect(JSON.parse(told.messages[1].content.slice(told.messages[1].content.indexOf('{'))).must_not).toEqual([`${s.world.entities.get('anna')!.name} [anna]: alive = false | only by: nothing before the hearing, which needs her alive`]);
    expect(() => foresee.prepare(s, { fixed: [{ ...fixed[0], entity: 'nobody' }] })).toThrow(/unknown entity "nobody"/);
  });

  it('RD5 an answer that is not of the shape asked gives the messages for another try', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: TEXT });
    const a = read.accept(s, step, 'I cannot do that.');
    expect(a.ok).toBe(false);
    expect(!a.ok && a.retry.length).toBe(4);
    const b = read.accept(s, step, answer({ events: 'none' }));
    expect(!b.ok && b.problems.join(' ')).toMatch(/events/);
  });

  it('RD6 the same name read in two texts is the same newcomer', () => {
    const s = reduce(world(), base);
    const one = read.accept(s, read.prepare(s, { text: TEXT, idPrefix: 'a' }), answer({ events: [], new_entities: [{ ref: 'n1', name: 'Ives' }] }));
    const s2 = reduce(world(), [...base, ...(one.ok ? one.entries : [])]);
    const two = read.accept(s2, read.prepare(s2, { text: 'Ives came back.', idPrefix: 'b' }), answer({ new_entities: [{ ref: 'n9', name: 'Ives' }], events: [{ title: 'Ives returns', actors: ['n9'], quote: 'Ives came back' }] }));
    expect(two.ok && two.entries.map((e) => e.type)).toEqual(['event']);
    expect(two.ok && (two.entries[0] as any).actors).toEqual(query.who(s2, 'Ives'));
  });
  it('RD24 when a text ends: the estimate is held to what the text itself says of time, by the calendar of the world', () => {
    const s = reduce(world(), base);
    const input = (st: { messages: { content: string }[] }) => JSON.parse(st.messages[1].content.slice(st.messages[1].content.indexOf('{')));
    expect(input(read.prepare(s, { text: TEXT, before: 'I wait.' }))).toMatchObject({ now: 10, clock: 'D0 00:10', today: { day: 0, minute: 10 }, tick: 'one minute', before: 'I wait.' });
    const ends = (day: number, minute: number) => ({ lo: { day, minute }, hi: { day, minute } });
    // an estimate with nothing in the text to carry it is taken back to a short while after now
    const far = read.accept(s, read.prepare(s, { text: 'They talked for a while.' }), answer({ ends: ends(0, 300), events: [] }));
    expect(far).toMatchObject({ ok: true, at: 30 });
    // an expression of time whose words are not in the text lifts nothing; one that is, does
    const made = read.accept(s, read.prepare(s, { text: 'They talked for a while.' }), answer({ ends: ends(0, 130), time_evidence: [{ quote: 'two hours later', kind: 'elapsed', minutes: 120 }], events: [] }));
    expect(made).toMatchObject({ ok: true, at: 30 });
    if (made.ok) expect(made.notes.join(' ')).toMatch(/two hours later.*not in the text/);
    const told = read.accept(s, read.prepare(s, { text: 'Two hours later they were still talking.' }), answer({ ends: ends(0, 130), time_evidence: [{ quote: 'Two hours later', kind: 'elapsed', minutes: 120 }], events: [] }));
    expect(told).toMatchObject({ ok: true, at: 130 });
    // a time or skip in the text before counts
    const skip = read.accept(s, read.prepare(s, { text: 'The square was empty.', before: 'I come back two hours later.' }), answer({ ends: ends(0, 130), time_evidence: [{ quote: 'two hours later', kind: 'elapsed', minutes: 120 }], events: [] }));
    expect(skip).toMatchObject({ ok: true, at: 130 });
    // a time only spoken of moves nothing; a flashback leaves the clock
    const plan = read.accept(s, read.prepare(s, { text: '"See you at eight tomorrow," she said.' }), answer({ ends: ends(1, 480), time_evidence: [{ quote: 'at eight tomorrow', kind: 'mentioned' }], events: [] }));
    expect(plan).toMatchObject({ ok: true, at: 30 });
    const back = read.accept(s, read.prepare(s, { text: 'Years ago, she remembered, it had rained.' }), answer({ ends: ends(5, 0), flashback: true, events: [] }));
    expect(back).toMatchObject({ ok: true, at: 10 });
    // a world with its own calendar: a day of 10 watches, no hours; a time is {day, minute = ticks into the day}
    const w = createWorld({ id: 'w', entities: [{ id: 'anna', name: 'Anna', kind: 'person' }], calendar: { tick: 'one watch', day: 10 }, start: 23 });
    expect(w.calendar).toEqual({ tick: 'one watch', day: 10, hour: null, origin: null, scene: 1 });
    const t = reduce(w, []);
    const p2 = read.prepare(t, { text: 'Three days later Anna came back.' });
    expect(input(p2)).toMatchObject({ now: 23, clock: 'D2 +3', today: { day: 2, minute: 3 }, tick: 'one watch' });
    expect(p2.messages[0].content).toContain('a day is 10 ticks');
    expect(read.accept(t, p2, answer({ ends: ends(5, 3), time_evidence: [{ quote: 'Three days later', kind: 'elapsed', minutes: 30 }], events: [] }))).toMatchObject({ ok: true, at: 53 });
    // a world without days: plain ticks
    const turns = reduce(createWorld({ id: 't', entities: [], calendar: { tick: 'one turn', day: null } }), [{ type: 'time', at: 7 }]);
    const p3 = read.prepare(turns, { text: 'Two turns later the gate fell.' });
    expect(input(p3).clock).toBeUndefined();
    expect(p3.messages[0].content).toContain('"ends": {"lo":0,"hi":0}');
    expect(read.accept(turns, p3, answer({ ends: { lo: 9, hi: 9 }, time_evidence: [{ quote: 'Two turns later', kind: 'elapsed', minutes: 2 }], events: [] }))).toMatchObject({ ok: true, at: 9 });
    expect(() => createWorld({ id: 'x', entities: [], calendar: { day: 10, hour: 3 } })).toThrow(/a day is a whole number of hours/);
    expect(() => createWorld({ id: 'x', entities: [], calendar: { day: 10, origin: { y: 2020, m: 1, d: 1 } } })).toThrow(/needs the standard day/);
  });
});

describe('reasoning: read, what a stranger host ran into', () => {
  it('RD7 free text is a contradiction when its reader says the two cannot both be true', () => {
    const s = reduce(world(), [...base, { type: 'facts', at: 11, changes: [{ entity: 'market', predicate: 'condition', set: 'the well is poisoned' }] }]);
    const step = read.prepare(s, { text: 'Anna drank the clean water of the market well.', idPrefix: 'm3' });
    expect(step.messages[0].content).toMatch(/conflicts/);
    const claim = (o: object) => read.accept(s, step, answer({ events: [], claims: [{ entity: 'market', predicate: 'condition', quote: 'clean water', ...o }] }));
    const r = claim({ value: 'the well is clean', conflicts: true });
    expect(r.ok && r.contradictions).toEqual([{ quote: 'clean water', entity: 'market', predicate: 'condition', claimed: 'the well is clean', actual: 'the well is poisoned', exact: false, since: 11, entry: 2 }]);
    // other words for the same thing, or no word of the reader: none
    const same = claim({ value: 'there is poison in the well', conflicts: false }), silent = claim({ value: 'the well is clean' }), equal = claim({ value: 'The well is poisoned', conflicts: true });
    expect([same, silent, equal].map((x) => x.ok && x.contradictions.length)).toEqual([0, 0, 0]);
  });

  it('RD8 whatever of an answer is left out is said in the notes', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: 'Kol struck Anna in the market. The tall one laughed.', idPrefix: 'm4' });
    const r = read.accept(s, step, answer({ events: [{ title: 'Kol strikes Anna', quote: 'Kol struck Anna', actors: ['kol'], affected: ['anna'], caused_by: ['loan', 'e99'] }],
      names: [{ words: 'The tall one', entity: 'ghost' }, { words: 'the fat one', entity: 'kol' }], learned: [{ who: ['anna'], event: 'e98', quote: 'Kol struck Anna' }],
      claims: [{ entity: 'ghost', predicate: 'alive', value: true, quote: 'Kol struck Anna' }, { entity: 'kol', predicate: 'alive', value: true, quote: 'not in the text' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries.find((e) => e.type === 'event')).toMatchObject({ causes: ['loan'] });
    expect(r.notes).toEqual(['event "Kol strikes Anna": cause "e99" is no known event, left out', 'name "The tall one": "ghost" is nobody known, left out', 'name "the fat one" left out: the words are not in the text',
      'learned: "e98" is no known event, left out', 'claim ghost.alive: no such entity, left out', 'claim kol.alive left out: its quote is not in the text']);
    expect(() => read.prepare(s, { text: 'x', by: 'ghost' })).toThrow(/unknown entity "ghost" in "by"/);
  });
});

// RD10–RD14: what a host that keeps its own time and its own cast ran into
describe('reasoning: read, a host with its own clock and cast', () => {
  const body = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));

  it('RD10 a host that keeps the time says when the text is: every entry is then, whatever the model says of time', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: TEXT, at: 500, idPrefix: 'm1' });
    expect(body(step).now).toBe(500);
    expect(step.messages[0].content).toContain('The host keeps the time');
    expect(step.messages[0].content).not.toContain('NOW_RULE');
    expect(read.prepare(s, { text: TEXT }).messages[0].content).toContain('every expression of time in before and the text');
    const r = read.accept(s, step, answer({ ends: { lo: { day: 60, minute: 0 }, hi: { day: 60, minute: 0 } }, events: [{ title: 'Anna burns the ledger', quote: 'Anna burned the ledger', actors: ['anna'] }],
      grudges: [{ holder: 'kol', target: 'anna', why: 'the ledger', comes_in: 30, quote: 'You will pay for this' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.at).toBe(500);
    expect(r.entries.map((e) => [e.type, e.at])).toEqual([['time', 500], ['event', 500], ['grudge', 500]]);
    expect(r.entries[2]).toMatchObject({ comes: 530 });
    // at the clock itself: no time entry
    const same = read.accept(s, read.prepare(s, { text: TEXT, at: 10 }), answer({ ends: { lo: { day: 3, minute: 0 }, hi: { day: 3, minute: 0 } }, events: [] }));
    expect(same).toMatchObject({ ok: true, at: 10, entries: [] });
    expect(() => read.prepare(s, { text: TEXT, at: 5 })).toThrow(/"at" is a whole number of ticks, not before the clock \(10\)/);
    expect(() => read.prepare(s, { text: TEXT, at: 10.5 })).toThrow(/"at" is a whole number/);
  });

  it('RD11 nobody the text does not speak of takes part in what it establishes', () => {
    const s = reduce(world(), base);
    const text = 'She set fire to the ledger and laughed. A boy ran off to fetch the watch.';
    const step = read.prepare(s, { text, idPrefix: 'm2' });
    const out = { events: [{ ref: 'v1', title: 'The ledger burns', quote: 'She set fire to the ledger', actors: ['anna'], affected: ['kol', 'ledger'], known_to: ['kol'],
      changes: [{ entity: 'ledger', predicate: 'condition', op: 'set', value: 'burnt' }, { entity: 'kol', predicate: 'condition', op: 'set', value: 'ruined' }] }],
      learned: [{ who: ['kol'], event: 'loan', quote: 'laughed' }], grudges: [{ holder: 'kol', target: 'anna', why: 'the ledger', quote: 'laughed' }],
      new_entities: [{ ref: 'n1', name: 'the watch', kind: 'organization', quote: 'fetch the watch' }, { ref: 'n2', name: 'Ives', kind: 'person', quote: 'A boy' }, { ref: 'n3', name: 'Mara', kind: 'person', quote: 'not there' }] };
    // without a word of the text for her, Anna is not spoken of either: "She" is nobody until the answer says who
    const bare = read.accept(s, step, answer(out));
    if (!bare.ok) throw new Error('not ok');
    expect(bare.entries.find((e) => e.type === 'event')).toMatchObject({ actors: [], affected: ['ledger'], knownTo: [], changes: [{ entity: 'ledger', predicate: 'condition', set: 'burnt', lasts: 'lasting' }] });
    expect(bare.entries.filter((e) => e.type === 'learn' || e.type === 'grudge')).toEqual([]);
    expect(bare.entries.filter((e) => e.type === 'entity').map((e) => e.type === 'entity' && [e.entity.name, e.quote])).toEqual([['the watch', 'the watch'], ['Ives', 'A boy']]);
    expect(bare.notes).toEqual(['new entity "Mara" left out: neither its name nor its quote is in the text', 'event "The ledger burns", change kol.condition: kol is not spoken of in the text, left out',
      'event "The ledger burns": anna is not spoken of in the text, left out', 'event "The ledger burns": kol is not spoken of in the text, left out', 'event "The ledger burns": kol is not spoken of in the text, left out',
      'grudge: kol is not spoken of in the text, left out', 'learning of loan: kol is not spoken of in the text, left out']);
    // with the words that mean her
    const told = read.accept(s, step, answer({ ...out, mentions: [{ entity: 'anna', words: 'She' }, { entity: 'kol', words: 'the lender' }] }));
    if (!told.ok) throw new Error('not ok');
    expect(told.entries.find((e) => e.type === 'event')).toMatchObject({ actors: ['anna'], affected: ['ledger'] });
    // the one who says it is spoken of by saying it
    const said = read.accept(s, read.prepare(s, { text: 'I burned it, the ledger.', by: 'anna', kind: 'speech' }), answer({ events: [{ title: 'Anna burns the ledger', quote: 'I burned it', actors: ['anna'], affected: ['ledger', 'kol'] }] }));
    expect(said.ok && said.entries[0]).toMatchObject({ actors: ['anna'], affected: ['ledger'] });
    // a pronoun of one letter
    const zh = read.accept(s, read.prepare(s, { text: '他把账本烧了。' }), answer({ events: [{ title: 'burnt', quote: '他把账本烧了', actors: ['kol'] }], mentions: [{ entity: 'kol', words: '他' }, { entity: 'anna', words: '她' }] }));
    expect(zh.ok && zh.entries[0]).toMatchObject({ actors: ['kol'] });
    // someone who knew of an event already learns nothing
    const known = read.accept(s, read.prepare(s, { text: 'Kol told Anna again about the loan.' }), answer({ events: [], learned: [{ who: ['anna', 'kol'], event: 'loan', quote: 'told Anna again' }] }));
    expect(known).toMatchObject({ ok: true, entries: [], notes: [] });
  });

  it('RD12 every entry carries the words of the text it rests on, and the ledger takes them as they are', () => {
    const s = reduce(world(), base);
    const r = read.accept(s, read.prepare(s, { text: TEXT, idPrefix: 'm3' }), answer({ ends: { lo: { day: 2, minute: 10 }, hi: { day: 2, minute: 10 } }, time_evidence: [{ quote: 'Two days later', kind: 'elapsed', minutes: 2880 }], new_entities: [{ ref: 'n1', name: 'Ives', kind: 'person', quote: 'A stranger called Ives' }],
      events: [{ ref: 'v1', title: 'Anna burns the ledger', quote: 'Anna burned the ledger behind the market', actors: ['anna'], affected: ['ledger'], known_to: ['n1'] }],
      names: [{ words: 'A stranger', entity: 'n1' }], grudges: [{ holder: 'kol', target: 'anna', why: 'the ledger', quote: 'You will pay for this' }],
      learned: [{ who: ['kol'], event: 'v1', quote: 'Kol said when he heard' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries.map((e) => [e.type, e.quote])).toEqual([['time', undefined], ['entity', 'Ives'], ['event', 'Anna burned the ledger behind the market'], ['name', 'A stranger'], ['grudge', 'You will pay for this'], ['learn', 'Kol said when he heard']]);
    expect(query.now(reduce(world(), [...base, ...r.entries]))).toBe(2890);
  });

  it('RD13 an answer that ended before it was whole is said to be cut, with the same request to send again', () => {
    const s = reduce(world(), base);
    const step = read.prepare(s, { text: TEXT });
    for (const [a, how] of [['', {}], ['  \n', {}], ['{"now": null, "events": [{"title": "Anna burns the led', {}], ['```json\n{"events": [{"title": "a {b}", "quote": "x"}', {}], ['{"events": [', { cut: true }]] as const) {
      const r = read.accept(s, step, a, how);
      expect(r).toMatchObject({ ok: false, cut: true });
      expect(!r.ok && r.retry).toEqual(step.messages);
      expect(!r.ok && r.problems[0]).toMatch(/ran out of its limit of tokens/);
    }
    expect(read.accept(s, step, '{"events": []}', { cut: true }).ok).toBe(true);      // an object that closed is whole
    const not = read.accept(s, step, 'I cannot do that.');
    expect(not).toMatchObject({ ok: false, problems: ['it is not JSON'] });
    expect(!not.ok && not.cut).toBeUndefined();
    const f = foresee.prepare(s, {});
    expect(f.maxTokens).toBe(4096);
    expect(foresee.accept(s, f, '')).toMatchObject({ ok: false, cut: true, retry: f.messages });
    expect(foresee.accept(s, f, '{"consequences": [{"what": "Kol com')).toMatchObject({ ok: false, cut: true });
    expect(foresee.accept(s, f, '{"consequences": []}')).toEqual({ ok: true, entries: [], notes: [] });
  });

  it('RD14 what someone comes to know about someone, that is no event, is a knows entry', () => {
    const s = reduce(world(), [...base, { type: 'knows', at: 10, knower: 'kol', subject: 'anna', about: 'She cannot read' }]);
    const text = 'Anna saw the brand on his arm: Kol had been a galley slave. She knew now that he could not read either.';
    const step = read.prepare(s, { text, idPrefix: 'm4' });
    expect(body(step).knowledge).toEqual(['kol about anna: She cannot read']);
    const r = read.accept(s, step, answer({ events: [{ ref: 'v1', title: 'Anna sees the brand', quote: 'Anna saw the brand on his arm', actors: ['anna'], affected: ['kol'] }],
      knows: [{ knower: 'anna', subject: 'kol', about: 'He was a galley slave', events: ['v1', 'loan', 'e404'], quote: 'Kol had been a galley slave' },
        { knower: 'kol', subject: 'anna', about: 'she cannot read', quote: 'She knew now' }, { knower: 'anna', subject: 'ledger', about: 'x', quote: 'She knew now' }, { knower: 'anna', subject: 'kol', quote: 'She knew now' },
        { knower: 'anna', subject: 'kol', about: 'He hides gold', quote: 'not in the text' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries.filter((e) => e.type === 'knows')).toEqual([{ type: 'knows', at: 10, knower: 'anna', subject: 'kol', about: 'He was a galley slave', events: ['m4.1', 'loan'], quote: 'Kol had been a galley slave' }]);
    expect(r.notes).toEqual(['knowledge of anna about kol: "e404" is no known event, left out', 'knowledge of anna about ledger: ledger is not spoken of in the text, left out',
      'knowledge of anna about kol: it does not say what is known, left out', 'knowledge of anna about kol left out: its quote is not in the text']);
    expect(query.knowledge(reduce(world(), [...base, ...r.entries]), { knower: 'anna' })).toMatchObject([{ subject: 'kol', about: 'He was a galley slave', events: ['m4.1', 'loan'] }]);
  });
});

// RD15: a name is one person's
describe('reasoning: read, names', () => {
  it('RD15 words that mean someone else already, or are given for two, name nobody; they still show whom the text speaks of', () => {
    const s = reduce(world(), [...base, { type: 'name', at: 10, words: 'the lender', entity: 'kol' }]);
    const text = 'The registrar looked at the lender. The Grey Fox smiled back at the registrar.';
    const r = read.accept(s, read.prepare(s, { text, idPrefix: 'm' }), answer({ events: [{ title: 'A look', quote: 'The registrar looked at the lender', actors: ['anna'], affected: ['kol'] }],
      names: [{ words: 'the registrar', entity: 'anna' }, { words: 'The registrar', entity: 'kol' }, { words: 'the lender', entity: 'anna' }, { words: 'The Grey Fox', entity: 'kol' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries.filter((e) => e.type === 'name')).toEqual([{ type: 'name', at: 10, words: 'The Grey Fox', entity: 'kol', quote: 'The Grey Fox' }]);
    expect(r.entries.find((e) => e.type === 'event')).toMatchObject({ actors: ['anna'], affected: ['kol'] });
    expect(r.notes).toEqual(['name "the registrar" left out: given for several (anna, kol); a name is one person\'s', 'name "The registrar" left out: given for several (anna, kol); a name is one person\'s',
      'name "the lender" for anna left out: these words mean kol already']);
    expect(read.prepare(s, { text }).messages[0].content).toContain('those go in mentions and nowhere else');
  });
});

// RD9, FS1–FS3: what was expected and a text settles; thinking ahead from events
describe('reasoning: what comes of what happened', () => {
  const w = () => createWorld({ predicates: [{ id: 'alive', value_type: 'boolean' }],
    entities: [{ id: 'kol', name: 'Kol', kind: 'person' }, { id: 'bell', name: 'Bell', kind: 'person' }, { id: 'reeve', name: 'the reeve', kind: 'person' }, { id: 'ida', name: 'Ida', kind: 'person' },
      { id: 'well', name: 'the well', kind: 'place' }, { id: 'village', name: 'the village', kind: 'organization' }] });
  const led: Entry[] = [
    { type: 'event', at: 10, id: 'poison', title: 'Kol poisons the well', actors: ['kol'], places: ['well'], knownTo: ['ida'] },
    { type: 'event', at: 20, id: 'drink', title: 'Bell drinks from the well', actors: ['bell'], places: ['well'], causes: ['poison'] },
  ];

  it('RD9 a text in which an expected thing happens settles it; the event comes of what it came of', () => {
    const s = reduce(w(), [...led, { type: 'consequence', at: 20, id: 'sick', what: 'the poison takes hold of Bell', because: ['drink', 'poison'], to: ['bell'], comes: 60 }]);
    const step = read.prepare(s, { text: 'By noon Bell lay shaking on the floor.', idPrefix: 'm5' });
    expect(JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{'))).coming).toEqual(['sick | (nobody) | bell | the poison takes hold of Bell']);
    const r = read.accept(s, step, answer({ events: [{ ref: 'v1', title: 'Bell falls ill', quote: 'Bell lay shaking', affected: ['bell'] }],
      settled: [{ id: 'sick', event: 'v1', quote: 'Bell lay shaking on the floor' }, { id: 'other', event: null, quote: 'By noon' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries).toEqual([{ type: 'event', at: 20, id: 'm5.1', title: 'Bell falls ill', account: 'Bell falls ill', actors: [], affected: ['bell'], places: [], causes: ['drink', 'poison'], quote: 'Bell lay shaking' }, { type: 'consequence', at: 20, id: 'sick', over: true, quote: 'Bell lay shaking on the floor' }]);
    expect(r.at).toBe(20);
    expect(r.notes).toEqual(['settled: "other" is nothing expected, left out']);
    expect(query.consequences(reduce(w(), [...led, { type: 'consequence', at: 20, id: 'sick', what: 'x', to: ['bell'] }, ...r.entries]))).toEqual([]);
  });

  it('FS1 the request gives the events with who knows of them, what led to them and what is expected already', () => {
    const s = reduce(w(), [...led, { type: 'consequence', at: 20, what: 'Ida tells the village', because: ['poison'], by: ['ida'], to: ['village'] }]);
    const step = foresee.prepare(s, { events: ['drink'], tick: 'one second', idPrefix: 'f1', guidance: 'a quiet village' });
    expect(step.task).toBe('foresee');
    const body = JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));
    expect(body.events).toEqual(['drink | 20 | Bell drinks from the well — Bell drinks from the well | by: bell | to: - | at: well | known to: everyone']);
    expect(body.earlier_events).toEqual(['poison | 10 | Kol poisons the well — Kol poisons the well | by: kol | to: - | at: well | known to: kol, ida']);
    expect(body.coming).toEqual(['ida | village | Ida tells the village']);
    expect(body).toMatchObject({ now: 20, tick: 'one second', limit: 5, guidance: 'a quiet village' });
    expect(JSON.stringify(foresee.prepare(s, { events: ['drink'], tick: 'one second', idPrefix: 'f1', guidance: 'a quiet village' }))).toBe(JSON.stringify(step));
    expect(() => foresee.prepare(s, { events: ['nothing'] })).toThrow(/unknown event "nothing"/);
    expect(() => foresee.prepare(reduce(w(), []))).toThrow(/no event to think from/);
  });

  it('FS7 leave: what a played person does is not foreseen for them; what happens to them is', () => {
    const s = reduce(w(), led);
    const plain = foresee.prepare(s, { idPrefix: 'f7' });
    const step = foresee.prepare(s, { idPrefix: 'f7', leave: ['kol'] });
    expect(step.messages[0].content).toContain('- leave: what the people in leave do is decided by someone else');
    expect(plain.messages[0].content).not.toContain('- leave:');
    expect(JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{'))).leave).toEqual(['Kol [kol]']);
    expect(JSON.parse(plain.messages[1].content.slice(plain.messages[1].content.indexOf('{')))).not.toHaveProperty('leave');
    const r = foresee.accept(s, step, answer({ consequences: [
      { what: 'Kol flees the village', because: ['poison'], by: ['kol'], to: [] },
      { what: 'Ida tells the reeve who fouled the well', because: ['poison'], by: ['ida'], to: ['kol'], hostile: true },
    ] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries.map((e) => (e as { what: string }).what)).toEqual(['Ida tells the reeve who fouled the well']);
    expect(r.notes).toEqual(['"Kol flees the village" left out: what kol does is decided by someone else (leave)']);
    expect(() => foresee.prepare(s, { leave: ['nobody'] })).toThrow(/unknown entity "nobody"/);
  });

  it('FS2 an answer becomes consequence entries: something nobody does, something someone who knows does', () => {
    const s = reduce(w(), led);
    const step = foresee.prepare(s, { idPrefix: 'f2' });
    const r = foresee.accept(s, step, answer({ consequences: [
      { what: 'The poison takes hold of Bell', because: ['drink', 'poison'], by: [], to: ['bell'], comes_in: 40, lapses_in: null, hostile: false },
      { what: 'Ida tells the reeve who fouled the well', because: ['poison'], by: ['Ida'], to: ['reeve'], comes_in: 0, lapses_in: 500 },
    ] }));
    expect(r).toEqual({ ok: true, notes: [], entries: [
      { type: 'consequence', at: 20, id: 'f2.1', what: 'The poison takes hold of Bell', because: ['drink', 'poison'], by: [], to: ['bell'], comes: 60 },
      { type: 'consequence', at: 20, id: 'f2.2', what: 'Ida tells the reeve who fouled the well', because: ['poison'], by: ['ida'], to: ['reeve'], comes: 20, lapses: 520 }] });
    const after = reduce(w(), [...led, ...(r.ok ? r.entries : [])]);
    expect(query.due(after).map((c) => c.id)).toEqual(['f2.2']);
    expect(query.due(after, { at: 60 }).map((c) => c.id)).toEqual(['f2.2', 'f2.1']);
  });

  it('FS3 nobody acts on what they do not know; what cannot be checked is left out and said', () => {
    const s = reduce(w(), [...led, { type: 'consequence', at: 20, what: 'Ida tells the village', because: ['poison'], by: ['ida'], to: ['village'] }]);
    const step = foresee.prepare(s, { idPrefix: 'f3', limit: 2 });
    const r = foresee.accept(s, step, answer({ consequences: [
      { what: 'The reeve sends men to seize Kol', because: ['poison'], by: ['reeve'], to: ['kol'], hostile: true },
      { what: 'Ida tells the village', because: ['poison'], by: ['ida'], to: ['village'] },
      { what: 'A stranger avenges Bell', because: ['drink'], by: ['the stranger'], to: ['kol'] },
      { what: 'Rain comes', because: ['e404'] },
      { what: 'Bell warns the village off the well', because: ['drink', 'e404'], by: ['bell'], to: ['village', 'nowhere'], hostile: true },
      { what: 'Kol flees', because: ['poison'], by: ['kol'] }, { what: 'One too many', because: ['poison'], by: ['kol'] },
    ] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries.map((e) => e.type === 'consequence' && [e.id, e.what, e.to, e.hostile])).toEqual([['f3.1', 'Bell warns the village off the well', ['village'], true], ['f3.2', 'Kol flees', [], undefined]]);
    expect(r.notes).toEqual(['"The reeve sends men to seize Kol" left out: reeve has no reason to know of poison', '"Ida tells the village" left out: it is expected already', '"A stranger avenges Bell" left out: "the stranger" is nobody known',
      '"Rain comes": cause "e404" is no known event, left out', '"Rain comes" left out: it comes of no known event', '"Bell warns the village off the well": cause "e404" is no known event, left out',
      '"Bell warns the village off the well": "nowhere" is nobody known, left out of those it reaches', '"One too many" left out: more than 2 were given']);
    const bad = foresee.accept(s, step, 'no');
    expect(bad.ok).toBe(false);
    expect(!bad.ok && bad.retry.length).toBe(4);
  });

  it('FS6 knowledge of an event passes only through one who knows of it; what informed someone is learned when it happens', () => {
    const s = reduce(w(), led);
    const r = foresee.accept(s, foresee.prepare(s, { idPrefix: 'f6' }), answer({ new_entities: [{ ref: 'n1', name: 'the reeve\'s raven', kind: 'other' }], consequences: [
      { what: 'Word of who fouled the well reaches the reeve', because: ['poison'], by: [], to: ['reeve'], informs: ['reeve'] },
      { what: 'The raven saw it from the roof and shows its master', because: ['poison'], by: [], informs: ['n1', 'ida'] },
      { what: 'The village hears that Bell drank', because: ['drink'], by: [], informs: ['village', 'nobody'] },
      { what: 'Ida tells the reeve who fouled the well', because: ['poison'], by: ['ida'], to: ['reeve'], informs: ['reeve', 'ida'] },
      { what: 'The poison takes hold of Bell', because: ['drink', 'poison'], by: [], to: ['bell'], informs: [] }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries).toMatchObject([{ id: 'f6.1', what: 'The village hears that Bell drank', by: [], informs: ['village'] }, { id: 'f6.2', by: ['ida'], to: ['reeve'], informs: ['reeve'] }, { id: 'f6.3', by: [], to: ['bell'] }]);
    expect('informs' in r.entries[2]).toBe(false);
    expect(r.notes.map((n) => n.replace(/x\.[^ ]+/, 'RAVEN'))).toEqual(['"Word of who fouled the well reaches the reeve" left out: nobody does it, yet it would make reeve know of poison: knowledge of an event passes only through someone who knows of it',
      '"The raven saw it from the roof and shows its master" left out: nobody does it, yet it would make RAVEN know of poison: knowledge of an event passes only through someone who knows of it',
      '"The village hears that Bell drank": "nobody" is nobody known, left out of those it informs']);
    const after = reduce(w(), [...led, ...r.entries]);
    expect(query.consequences(after, { by: 'ida' })[0]).toMatchObject({ id: 'f6.2', informs: ['reeve'] });
    // the text in which it happens: the reeve knows of the poisoning from then on
    const text = 'Ida went to the reeve and told him everything.';
    const rd = read.accept(after, read.prepare(after, { text, idPrefix: 'm8' }), answer({ events: [{ ref: 'v1', title: 'Ida tells the reeve', quote: 'Ida went to the reeve', actors: ['ida'], affected: ['reeve'] }],
      settled: [{ id: 'f6.2', event: 'v1', quote: 'told him everything' }], learned: [] }));
    if (!rd.ok) throw new Error('not ok');
    expect(rd.entries.filter((e) => e.type === 'learn')).toEqual([{ type: 'learn', at: 20, who: ['reeve'], event: 'poison', quote: 'told him everything' }]);
    expect(query.knowsOf(reduce(w(), [...led, ...r.entries, ...rd.entries]), 'reeve', 'poison')).toBe(true);
  });

  it('FS4 the request carries the world as the host describes it, and what each one is', () => {
    const wd = createWorld({ entities: [{ id: 'kol', name: 'Kol', kind: 'person', description: 'A tanner in debt to the guild' }, { id: 'well', name: 'the well', kind: 'place' }] });
    const s = reduce(wd, [{ type: 'event', at: 10, id: 'poison', title: 'Kol poisons the well', actors: ['kol'], places: ['well'] }]);
    const background = 'The Salt Guild owns every well and hangs whoever fouls one. '.repeat(40);
    const step = foresee.prepare(s, { background, guidance: 'g'.repeat(1500) });
    const b = JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));
    expect(b.background).toBe(background);
    expect(b.guidance.length).toBe(1500);
    expect(b.entities).toEqual(['kol | Kol |  | person | A tanner in debt to the guild', 'well | the well |  | place | ']);
    expect('background' in JSON.parse(foresee.prepare(s, {}).messages[1].content.slice(foresee.prepare(s, {}).messages[1].content.indexOf('{')))).toBe(false);
  });

  it('FS5 someone the ledger does not have yet can do it or be reached by it; one who is new knows what everyone knows', () => {
    const s = reduce(w(), led);
    const step = foresee.prepare(s, { idPrefix: 'f5' });
    const r = foresee.accept(s, step, answer({ new_entities: [{ ref: 'n1', name: 'the Salt Guild', kind: 'organization', description: 'Owns the wells' }, { ref: 'n2', name: 'a healer', kind: 'person' },
      { ref: 'n3', name: 'the reeve', kind: 'person' }, { ref: 'n4', name: 'nobody needed', kind: 'person' }],
      consequences: [{ what: 'The Salt Guild hangs Kol', because: ['poison'], by: ['n1'], to: ['kol'], hostile: true },
        { what: 'A healer is sent for', because: ['drink'], by: ['n2'], to: ['bell'], comes_in: 30 },
        { what: 'Ida tells the Salt Guild who fouled the well', because: ['poison'], by: ['ida'], to: ['n1', 'n3'] },
        { what: 'The healer blames the well', because: ['drink'], by: ['n2'], to: ['well'] }] }));
    if (!r.ok) throw new Error('not ok');
    const guild = r.entries.find((e) => e.type === 'entity' && e.entity.name === 'the Salt Guild');
    const gid = guild && guild.type === 'entity' ? guild.entity.id : '';
    const hid = r.entries.map((e) => (e.type === 'entity' && e.entity.name === 'a healer' ? e.entity.id : '')).find(Boolean)!;
    expect(r.entries.map((e) => (e.type === 'entity' ? ['entity', e.entity.name, e.entity.kind] : e.type === 'consequence' ? [e.id, e.by, e.to] : []))).toEqual([
      ['entity', 'a healer', 'person'], ['f5.1', [hid], ['bell']], ['entity', 'the Salt Guild', 'organization'], ['f5.2', ['ida'], [gid, 'reeve']], ['f5.3', [hid], ['well']]]);
    expect(r.notes).toEqual([`"The Salt Guild hangs Kol" left out: ${gid} is new to the story and poison is not known to everyone (someone who knows must tell them first)`]);
    const after = reduce(w(), [...led, ...r.entries]);
    expect(query.consequences(after, { by: [hid, 'ida'] }).map((c) => c.id)).toEqual(['f5.2', 'f5.3', 'f5.1']);
    expect(query.entity(after, gid)).toMatchObject({ name: 'the Salt Guild', kind: 'organization' });
    // the same answer on the ledger that has them now brings nobody in twice
    const again = foresee.accept(after, foresee.prepare(after, { idPrefix: 'f6' }), answer({ new_entities: [{ ref: 'n1', name: 'the Salt Guild' }], consequences: [{ what: 'The Salt Guild sends a clerk', because: ['drink'], by: ['n1'] }] }));
    expect(again.ok && again.entries.map((e) => e.type)).toEqual(['consequence']);
  });
});

describe('reasoning: deliberate (what people who think make of a moment)', () => {
  const w = () => createWorld({
    entities: [
      { id: 'anna', name: 'Anna', kind: 'person', description: 'a weaver', aspects: { mind: { deliberation: 'habitual', sharpness: 'sharp', approach: 'counts what each person owes', speaks: 'says little' } } },
      { id: 'kol', name: 'Kol', kind: 'person', description: 'a fishmonger' }, { id: 'bela', name: 'Bela', kind: 'person' },
    ],
    relations: [{ people: ['anna', 'kol'], stages: [{ from_event: null, bond: 'neighbours', views: [{ who: 'anna', sees: 'a debtor' }] }] }],
  });
  const st = () => reduce(w(), [
    { type: 'event', at: 100, id: 'theft', title: "Kol takes Anna's loom weights", actors: ['kol'], affected: ['anna'], knownTo: ['bela'] },
    { type: 'event', at: 120, id: 'fair', title: 'The fair opens' },
    { type: 'knows', at: 130, knower: 'anna', subject: 'kol', about: 'he owes the guild money' },
    { type: 'consequence', at: 140, id: 'ask', what: 'Anna asks Kol for the debt', because: ['fair'], by: ['anna'], to: ['kol'] },
  ]);
  const body = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('\n') + 1));
  it('DL1 each person gets how they think and only what they know; nothing is decided for those left to others', () => {
    const s = st();
    const step = deliberate.prepare(s, { people: ['anna', 'kol'], text: 'Kol sets a basket of loom weights on his stall at the fair.', leave: ['bela'], prompt: { add: ['- No magic.'] } });
    expect(step.task).toBe('deliberate');
    const b = body(step);
    const anna = b.people.find((p: { id: string }) => p.id === 'anna'), kol = b.people.find((p: { id: string }) => p.id === 'kol');
    expect(anna.mind).toMatchObject({ deliberation: expect.stringContaining('always thinking'), sharpness: 'sharp', 'in speech': 'says little' });
    expect(kol.mind).toBeUndefined();
    // Anna does not know of the theft (done to her, known to Bela alone); Kol did it
    expect(JSON.stringify(anna.known_events || [])).not.toContain('loom weights');
    expect(JSON.stringify(kol.known_events)).toContain('loom weights');
    expect(anna.knows_about).toEqual(['Kol [kol]: he owes the guild money']);
    expect(anna.relations).toEqual(['Kol [kol]: neighbours (sees them as: a debtor)']);
    expect(anna.means_to).toEqual(['Anna asks Kol for the debt (to: Kol [kol])']);
    expect(b.leave).toEqual(['Bela [bela]']);
    expect(step.messages[0].content).toContain('- No magic.');
    // the caller that wrote what each knows itself: nothing is added
    const bare = body(deliberate.prepare(s, { people: ['anna'], text: 'x', known: false, background: 'Anna knows everything.' }));
    expect(Object.keys(bare.people[0]).sort()).toEqual(['description', 'id', 'mind', 'name']);
    expect(() => deliberate.prepare(s, { people: ['ghost'], text: 'x' })).toThrow(/unknown entity "ghost"/);
    expect(() => deliberate.prepare(s, { people: ['anna'], text: ' ' })).toThrow(/"text" is the moment/);
  });
  it('DL3 no fixed number of people or of consequences: one request for all, and room for the answer grows with them', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}`, kind: 'person' as const, description: 'a villager' }));
    const s = reduce(createWorld({ entities: many }), [{ type: 'event', at: 10, id: 'bell', title: 'The bell rings', knownTo: 'public' }]);
    const ids = many.map((p) => p.id);
    const step = deliberate.prepare(s, { people: [...ids, 'p0'], text: 'The bell rings over the square.' });
    expect(body(step).people.map((p: { id: string }) => p.id)).toEqual(ids);          // each once
    expect(step.maxTokens).toBe(20000);
    expect(deliberate.prepare(s, { people: ['p0'], text: 'x' }).maxTokens).toBe(6000);
    expect(() => deliberate.prepare(s, { people: [], text: 'x' })).toThrow(/at least one/);
    const r = deliberate.accept(s, step, JSON.stringify({ minds: ids.map((id) => ({ id, reads: [], wants: 'to see', move: 'looks up' })) }));
    expect(r.ok && r.minds.map((m) => m.who)).toEqual(ids);
    const f = foresee.prepare(s, { limit: 30 });
    expect(body(f).limit).toBe(30);
    expect(f.maxTokens).toBe(9000);
    expect(foresee.prepare(s).maxTokens).toBe(4096);
  });
  it('DL4 an answer that was cut: what arrived whole is kept, the next request asks only for the rest, and the two are one answer', () => {
    const many = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}`, kind: 'person' as const, description: 'a villager' }));
    const s = reduce(createWorld({ entities: many }), [{ type: 'event', at: 10, id: 'bell', title: 'The bell rings', knownTo: 'public' }]);
    const step = deliberate.prepare(s, { people: many.map((p) => p.id), text: 'The bell rings over the square.' });
    const mind = (id: string) => ({ id, reads: [{ what: `${id} hears a "bell" {odd}`, surface: 'keep' }], wants: 'to see', move: `${id} looks up` });
    const whole = JSON.stringify({ minds: many.map((p) => mind(p.id)) });
    // cut inside the third person: two are kept
    const first = deliberate.accept(s, step, whole.slice(0, whole.indexOf('p2 looks') + 4), { cut: true });
    expect(first).toMatchObject({ ok: false, cut: true });
    if (first.ok || !first.rest) throw new Error('no rest');
    expect(first.retry).toEqual(step.messages);
    expect(first.rest.messages.slice(0, 2)).toEqual(step.messages);
    expect(JSON.parse(first.rest.messages[2].content).minds.map((m: { id: string }) => m.id)).toEqual(['p0', 'p1']);
    expect(first.rest.messages[2].role).toBe('assistant');
    expect(first.rest.messages[3].content).toMatch(/only what is still missing/);
    expect(first.rest.maxTokens).toBe(step.maxTokens);
    // the rest is cut again, without being told (the JSON does not close): one more is kept, three in all
    const second = deliberate.accept(s, first.rest, '```json\n' + JSON.stringify({ minds: [mind('p2'), mind('p3')] }).slice(0, -30));
    if (second.ok || !second.rest) throw new Error('no second rest');
    expect(JSON.parse(second.rest.messages[2].content).minds.map((m: { id: string }) => m.id)).toEqual(['p0', 'p1', 'p2']);
    expect(second.rest.messages).toHaveLength(4);                       // the request does not grow by a turn each time
    // nothing new arrived: no rest, the same request with a larger limit
    const none = deliberate.accept(s, second.rest, '{"minds": [{"id": "p3", "rea', { cut: true });
    expect(none).toMatchObject({ ok: false, cut: true, retry: second.rest.messages });
    expect(!none.ok && none.rest).toBeUndefined();
    expect(!none.ok && none.problems[0]).toMatch(/larger limit/);
    // the last part, with one person given again: one answer of five
    const done = deliberate.accept(s, second.rest, JSON.stringify({ minds: [mind('p2'), mind('p3'), mind('p4')] }));
    expect(done.ok && done.minds.map((m) => m.who)).toEqual(['p0', 'p1', 'p2', 'p3', 'p4']);
    expect(done.ok && done.minds[0].reads[0].what).toBe('p0 hears a "bell" {odd}');
    expect(done.ok && done.notes).toEqual([]);
    // an answer that closed is whole, whatever was said of how it ended
    expect(deliberate.accept(s, step, whole, { cut: true }).ok).toBe(true);
    // the same for a step that writes entries
    const f = foresee.prepare(s, { events: ['bell'], idPrefix: 'f' });
    const cons = (what: string) => ({ what, because: ['bell'], by: ['p0'], to: ['p1'], comes_in: 60, lapses_in: null, hostile: false });
    const cutF = foresee.accept(s, f, JSON.stringify({ consequences: [cons('Person 0 goes to the square'), cons('Person 0 asks who rang it')] }).slice(0, -40));
    if (cutF.ok || !cutF.rest) throw new Error('no rest');
    const all = foresee.accept(s, cutF.rest, JSON.stringify({ consequences: [cons('Person 0 asks who rang it')] }));
    expect(all.ok && all.entries.map((e) => e.type === 'consequence' && e.what)).toEqual(['Person 0 goes to the square', 'Person 0 asks who rang it']);
  });
  it('DL2 the answer: one mind per person asked, others left out; an unusable answer says why', () => {
    const s = st();
    const step = deliberate.prepare(s, { people: ['anna'], text: 'Kol sets a basket of loom weights on his stall.' });
    const r = deliberate.accept(s, step, JSON.stringify({ minds: [
      { id: 'anna', reads: [{ what: 'those are my weights', basis: 'the notch on one', sure: 'high', surface: 'keep' }], wants: 'her weights back', move: 'buys a fish and looks closer', next: '' },
      { id: 'kol', reads: [], wants: 'x', move: 'y' }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.minds).toEqual([{ who: 'anna', reads: [{ what: 'those are my weights', basis: 'the notch on one', sure: 'high', surface: 'keep' }], wants: 'her weights back', move: 'buys a fish and looks closer' }]);
    expect(r.notes).toEqual(['minds: "kol" was not asked about, left out']);
    const bad = deliberate.accept(s, step, '{"minds":[{"id":"anna","reads":[{"what":"x","surface":"shout"}],"wants":"","move":""}]}');
    expect(bad.ok).toBe(false);
    expect(deliberate.accept(s, step, '', {}).ok).toBe(false);
  });
});

describe('reasoning: choose (what someone does, of what the host offers)', () => {
  const w = () => createWorld({
    entities: [
      { id: 'anna', name: 'Anna', kind: 'person', description: 'a weaver', aspects: { mind: { deliberation: 'habitual', sharpness: 'sharp', approach: 'counts what each person owes' } } },
      { id: 'kol', name: 'Kol', kind: 'person', description: 'a fishmonger' },
    ],
  });
  const st = () => reduce(w(), [
    { type: 'event', at: 100, id: 'theft', title: "Kol takes Anna's loom weights", actors: ['kol'], affected: ['anna'], knownTo: [] },
    { type: 'event', at: 120, id: 'fair', title: 'The fair opens' },
  ]);
  const options = [
    { id: 'greet', text: 'Anna greets Kol' },
    { id: 'accuse', text: 'Anna accuses Kol of the theft', needs: { knows: 'anna', of: 'theft' } },
    { id: 'buy', text: 'Anna buys fish from Kol' },
  ];
  const body = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('\n') + 1));
  it('CH1 code decides what is open; the model is asked only between open options, and only for one of them', () => {
    const s = st();
    const offer = choose.offer(s, { options });
    expect(offer.open.map((o) => o.id)).toEqual(['greet', 'buy']);
    expect(offer.held).toMatchObject([{ id: 'accuse', parts: [{ holds: false, test: { knows: 'anna', of: 'theft' } }] }]);
    const step = choose.prepare(s, { who: 'anna', options, text: 'Kol waves from his stall.' });
    expect(step.task).toBe('choose');
    const b = body(step);
    expect(b.options).toEqual([{ id: 'greet', text: 'Anna greets Kol' }, { id: 'buy', text: 'Anna buys fish from Kol' }]);
    expect(b.person.mind).toMatchObject({ sharpness: 'sharp' });
    expect(JSON.stringify(b)).not.toContain('loom weights');   // she does not know of it
    expect(choose.accept(s, step, '{"choice":"buy","why":"She needs fish."}')).toEqual({ ok: true, choice: 'buy', why: 'She needs fish.', notes: [] });
    const wrong = choose.accept(s, step, '{"choice":"accuse","why":"x"}');
    expect(wrong.ok).toBe(false);
    expect(!wrong.ok && wrong.retry.at(-1)!.content).toMatch(/"greet", "buy"/);
    expect(choose.accept(s, step, '{"choice":"greet"}').ok).toBe(false);   // why is part of the shape
  });
  it('CH2 one open option or none: nothing to ask; bad options say why', () => {
    const s = reduce(w(), [{ type: 'event', at: 100, id: 'theft', title: "Kol takes Anna's loom weights", actors: ['kol'], affected: ['anna'], knownTo: ['anna'] }]);
    expect(choose.offer(s, { options }).open.map((o) => o.id)).toEqual(['greet', 'accuse', 'buy']);
    expect(choose.offer(s, { options, at: 50 }).open.map((o) => o.id)).toEqual(['greet', 'buy']);
    expect(() => choose.prepare(s, { who: 'anna', options: [options[1]] })).toThrow(/one option is open/);
    expect(() => choose.prepare(s, { who: 'ghost', options })).toThrow(/unknown entity "ghost"/);
    expect(() => choose.offer(s, { options: [] })).toThrow(/at least one/);
    expect(() => choose.offer(s, { options: [options[0], options[0]] })).toThrow(/given twice/);
    expect(() => choose.offer(s, { options: [{ id: 'x', text: 'y', needs: { weather: 1 } as never }] })).toThrow(/unknown condition/);
  });
});

describe('reasoning: speak (the words someone says now)', () => {
  const w = () => createWorld({
    entities: [
      { id: 'anna', name: 'Anna', kind: 'person', description: 'a weaver', aspects: { mind: { deliberation: 'habitual', sharpness: 'sharp', approach: 'counts what each person owes', speaks: 'short, dry sentences' } } },
      { id: 'kol', name: 'Kol', kind: 'person', description: 'a fishmonger' },
      { id: 'ida', name: 'Ida', kind: 'person', description: 'a traveller' },
    ],
    relations: [{ people: ['anna', 'kol'], stages: [{ from_event: null, bond: 'neighbours', views: [{ who: 'anna', sees: 'a debtor', address: [{ term: 'fish-man', use: 'usually' }] }, { who: 'kol', sees: 'a hard woman', address: [{ term: 'Mistress Anna', use: 'always' }] }] }] }],
  });
  const st = () => reduce(w(), [
    { type: 'event', at: 100, id: 'theft', title: "Kol takes Anna's loom weights", actors: ['kol'], affected: ['anna'], knownTo: [] },
    { type: 'event', at: 120, id: 'fair', title: 'The fair opens' },
  ]);
  const body = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('\n') + 1));
  it('SP1 the request gives who speaks, to whom and by what form of address, what the line is to do, and the ways it can be said', () => {
    const s = st();
    const step = speak.prepare(s, { who: 'anna', to: ['kol', 'ida', 'anna'], act: 'Anna agrees to buy two herrings, and no more.', text: 'Kol waves from his stall.', manners: [{ id: 'flat', text: 'without warmth' }, { id: 'smile', text: 'with a smile' }], leave: ['ida'] });
    expect(step.task).toBe('speak');
    const b = body(step);
    expect(b.person).toMatchObject({ id: 'anna', mind: { 'in speech': 'short, dry sentences' } });
    // her own form for him, not his for her; someone she has no form for is given by name; she is not spoken to by herself
    expect(b.to).toEqual([{ id: 'kol', name: 'Kol', description: 'a fishmonger', calls: '「fish-man」 (usually)' }, { id: 'ida', name: 'Ida', description: 'a traveller' }]);
    expect(b.act).toBe('Anna agrees to buy two herrings, and no more.');
    expect(b.moment).toBe('Kol waves from his stall.');
    expect(b.manners).toEqual([{ id: 'flat', text: 'without warmth' }, { id: 'smile', text: 'with a smile' }]);
    expect(b.leave).toEqual(['Ida [ida]']);
    expect(JSON.stringify(b)).not.toContain('loom weights');   // she does not know of it
    expect(step.messages[0].content).toContain('Length: what one says in one breath: a sentence or two.');
    // the length is the caller's to say
    expect(speak.prepare(s, { who: 'anna', act: 'x', length: 'one short sentence' }).messages[0].content).toContain('Length: one short sentence.');
    expect(prompts.speak().parts.map((p) => p.id)).toEqual(['head', 'task', 'line', 'act', 'address', 'knowledge', 'leave', 'manner', 'shape']);
  });
  it('SP2 the answer is the words alone, with one of the manners given; nothing else is taken', () => {
    const s = st();
    const step = speak.prepare(s, { who: 'anna', to: ['kol'], act: 'Anna agrees to buy two herrings.', manners: [{ id: 'flat', text: 'without warmth' }, { id: 'smile', text: 'with a smile' }] });
    expect(speak.accept(s, step, '{"line":"Two herrings, fish-man. No more.","manner":"flat"}')).toEqual({ ok: true, line: 'Two herrings, fish-man. No more.', manner: 'flat', notes: [] });
    // marks around the line are taken off; marks inside it stay
    expect(speak.accept(s, step, '{"line":"\u201cTwo herrings.\u201d","manner":"flat"}')).toMatchObject({ ok: true, line: 'Two herrings.', notes: ['line: the marks around it were taken off'] });
    expect(speak.accept(s, step, '{"line":"\u300cTwo herrings.\u300d","manner":"flat"}')).toMatchObject({ ok: true, line: 'Two herrings.' });
    expect(speak.accept(s, step, '{"line":"\\"Two,\\" she says, \\"and no more.\\"","manner":"flat"}')).toMatchObject({ ok: true, line: '"Two," she says, "and no more."' });
    // a manner that was not offered, or none where some were: asked again
    const wrong = speak.accept(s, step, '{"line":"Two herrings.","manner":"angry"}');
    expect(wrong.ok).toBe(false);
    expect(!wrong.ok && wrong.retry.at(-1)!.content).toMatch(/"manner" must be one of "flat", "smile"/);
    expect(speak.accept(s, step, '{"line":"Two herrings.","manner":null}').ok).toBe(false);
    expect(speak.accept(s, step, '{"line":"  ","manner":"flat"}').ok).toBe(false);
    expect(speak.accept(s, step, '{"line":"Two herrings.","manner":"flat","mood":"dry"}').ok).toBe(false);   // not in the shape
    // no manners given: none comes back
    const plain = speak.prepare(s, { who: 'anna', text: 'Kol waves from his stall.' });
    expect(body(plain).manners).toBeUndefined();
    expect(speak.accept(s, plain, '{"line":"Morning.","manner":null}')).toEqual({ ok: true, line: 'Morning.', manner: null, notes: [] });
    expect(speak.accept(s, plain, '{"line":"Morning."}')).toEqual({ ok: true, line: 'Morning.', manner: null, notes: [] });
    expect(speak.accept(s, plain, '{"line":"Morning.","manner":"warm"}')).toMatchObject({ ok: true, manner: null, notes: ['manner: none were given to choose from, left out'] });
  });
  it('SP3 what cannot be asked says why', () => {
    const s = st();
    expect(() => speak.prepare(s, { who: 'ghost', act: 'x' })).toThrow(/unknown entity "ghost"/);
    expect(() => speak.prepare(s, { who: 'anna', to: ['ghost'], act: 'x' })).toThrow(/unknown entity "ghost"/);
    expect(() => speak.prepare(s, { who: 'anna' })).toThrow(/"act"\) or the moment it answers \("text"\)/);
    expect(() => speak.prepare(s, { who: 'anna', act: 'x', manners: [{ id: 'a', text: 'b' }, { id: 'a', text: 'c' }] })).toThrow(/given twice/);
    expect(() => speak.prepare(s, { who: 'anna', act: 'x', manners: [{ id: '', text: 'b' }] })).toThrow(/list of \{ id, text \}/);
  });
});

describe('reasoning: read reports how relations change', () => {
  const w = () => createWorld({
    entities: [{ id: 'anna', name: 'Anna', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person' }, { id: 'market', name: 'the market', kind: 'place' }],
    relations: [{ people: ['anna', 'kol'], stages: [{ from_event: null, bond: 'neighbours', views: [{ who: 'anna', sees: 'a decent man', address: [{ term: 'Kol', use: 'always' }] }] }] }],
  });
  const T = 'Anna spat at his feet. "Thief," she called Kol from then on, and never his name.';
  it('RD20 the request shows how the two stand now; a change becomes a relation entry merged into it', () => {
    const s = reduce(w(), []);
    const step = read.prepare(s, { text: T });
    const b = JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('\n') + 1));
    expect(b.relations_now).toEqual(['anna & kol: neighbours | anna: a decent man; calls the other: Kol (always)']);
    const r = read.accept(s, step, JSON.stringify({ events: [{ ref: 'v1', title: 'Anna breaks with Kol', quote: 'Anna spat at his feet', actors: ['anna'], affected: ['kol'] }],
      relations: [{ people: ['anna', 'kol'], bond: 'enemies', views: [{ who: 'anna', sees: 'a thief' }], address: [{ by: 'anna', to: 'kol', term: 'Thief', use: 'always', quote: '"Thief," she called Kol' }, { by: 'anna', term: 'Rat', use: 'usually', quote: 'she called Kol' }], quote: '"Thief," she called Kol from then on' },
        { people: ['anna', 'ghost'], bond: 'x', quote: 'Anna spat' }, { people: ['anna', 'kol'], quote: 'Anna spat' }, { people: ['anna', 'kol'], bond: 'friends', quote: 'they embraced' }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rel = r.entries.filter((e) => e.type === 'relation');
    expect(rel).toEqual([{ type: 'relation', at: 0, people: ['anna', 'kol'], bond: 'enemies', views: [{ who: 'anna', sees: 'a thief', address: [{ term: 'Thief', use: 'always' }] }], quote: '"Thief," she called Kol from then on' }]);
    // the same check as a game's review of a reply: a form's quote has the term, a form is one side's, two known people, evidence
    expect(r.notes.filter((n) => n.startsWith('relation'))).toEqual([
      'relation "anna / kol": form of address 「Rat」 (Anna → Kol, usually) ignored: its quote does not have the term',
      'relation "anna / ghost" ignored: not two known people',
      'relation "anna / kol" ignored: evidence not found in text']);
    const after = reduce(w(), r.entries);
    expect(query.relation(after, 'anna', 'kol')).toMatchObject({ bond: 'enemies', views: [{ who: 'anna', sees: 'a thief', address: [{ term: 'Thief', use: 'always' }] }] });
  });
  it('RD21 the open turning points of the world are shown; a text settles one, and a change may hold until one', () => {
    const mw = () => createWorld({ predicates: [{ id: 'condition', value_type: 'string' }],
      entities: [{ id: 'anna', name: 'Anna', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person' }],
      markers: [{ id: 'trial', title: "Kol's trial" }, { id: 'discharge', title: 'Anna leaves the infirmary' }, { id: 'fair' }] });
    const first: Entry[] = [{ type: 'settle', at: 5, marker: 'fair' }];
    const s = reduce(mw(), first);
    const text = 'The court found Kol guilty that morning. Anna, hurt in the crush, was carried to the infirmary.';
    const step = read.prepare(s, { text });
    expect(JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{'))).markers).toEqual(["trial | Kol's trial", 'discharge | Anna leaves the infirmary']);
    const r = read.accept(s, step, answer({ events: [{ ref: 'v1', title: 'The verdict', quote: 'found Kol guilty', actors: ['kol'], affected: ['anna'],
      changes: [{ entity: 'anna', predicate: 'condition', op: 'set', value: 'in the infirmary', lasts: { marker: 'discharge' } }, { entity: 'kol', predicate: 'condition', op: 'set', value: 'condemned', lasts: { marker: 'fair' } }] }],
      turning_points: [{ marker: 'trial', happened: true, quote: 'found Kol guilty' }, { marker: 'fair', quote: 'that morning' }, { marker: 'discharge', quote: 'she walked out' }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entries.filter((e) => e.type === 'settle')).toEqual([{ type: 'settle', at: 5, marker: 'trial', happened: true }]);
    const after = reduce(mw(), [...first, ...r.entries]);
    expect(query.marker(after, 'trial')).toMatchObject({ settled: true, happened: true });
    expect(query.fact(after, 'anna', 'condition').value).toBe('in the infirmary');
    expect(query.fact(reduce(mw(), [...first, ...r.entries, { type: 'settle', at: 900, marker: 'discharge' }]), 'anna', 'condition').known).toBe(false);
    expect(r.notes.filter((n) => /marker|turning/.test(n)).length).toBe(3);
    // a world without markers is asked nothing about them
    expect(read.prepare(reduce(createWorld({ entities: [{ id: 'a', name: 'A', kind: 'person' }] }), []), { text: 'x y z' }).messages[1].content).not.toContain('"markers"');
  });

  it('RD22 a claim is held against the ledger with the same check as a game review: misfiled ones are left out, a ruined place takes what lies in it', () => {
    const cw = () => createWorld({ predicates: [{ id: 'condition', value_type: 'string', allowed_values: ['intact', 'destroyed'] }, { id: 'holder', value_type: 'entity_ref' }, { id: 'members', value_type: 'entity_set' }],
      entities: [{ id: 'anna', name: 'Anna', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person' }, { id: 'quarter', name: 'Weavers Quarter', kind: 'place' }, { id: 'hall', name: 'the guild hall', kind: 'place', within: 'quarter' },
        { id: 'box', name: 'the silver box', kind: 'object' }, { id: 'guild', name: 'the guild', kind: 'organization' }] });
    const s = reduce(cw(), [{ type: 'event', at: 5, id: 'fire', title: 'The quarter burns', changes: [
      { entity: 'quarter', predicate: 'condition', set: 'destroyed' },
      { entity: 'box', predicate: 'holder', set: 'kol' }, { entity: 'guild', predicate: 'members', add: ['anna', 'kol'] }] }]);
    const text = 'The door of a dyer shop stood open and whole. The silver box stood by the loom. Anna swept the floor of the guild hall, its roof sound as ever. Anna and Kol of the guild nodded.';
    const step = read.prepare(s, { text });
    const r = read.accept(s, step, answer({ events: [], claims: [
      { entity: 'quarter', predicate: 'condition', value: 'intact', quote: 'stood open and whole' },
      { entity: 'box', predicate: 'holder', value: 'anna', quote: 'The silver box stood by the loom' },
      { entity: 'hall', predicate: 'condition', value: 'intact', quote: 'its roof sound as ever' },
      { entity: 'guild', predicate: 'members', value: ['Anna', 'Kol'], quote: 'Anna and Kol of the guild' }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.contradictions.map((c) => [c.entity, c.predicate, c.claimed, c.actual, c.inside])).toEqual([['hall', 'condition', 'intact', 'destroyed', 'quarter']]);
    expect(r.notes).toEqual(['claim quarter.condition left out: the text does not mention that place', 'claim box.holder left out: the sentence does not speak of that holder']);
  });

  it('RD23 someone the reader calls new who is known already is that one: said so by the reader, or holding what one person holds', () => {
    const nw = () => createWorld({ predicates: [{ id: 'holder', value_type: 'entity_ref' }],
      entities: [{ id: 'boy', name: 'the errand boy', kind: 'person' }, { id: 'kol', name: 'Kol', kind: 'person' }, { id: 'knife', name: 'the bone knife', kind: 'object' }] });
    const s = reduce(nw(), [{ type: 'event', at: 5, id: 'e', title: 'Kol takes the knife', actors: ['kol'], changes: [{ entity: 'knife', predicate: 'holder', set: 'kol' }] }]);
    const text = 'The lad gave his name at last: Tam. Behind him a hooded man turned the bone knife in his fingers. A pedlar came by.';
    const step = read.prepare(s, { text });
    const r = read.accept(s, step, answer({ new_entities: [
      { ref: 'n1', name: 'Tam', kind: 'person', quote: 'his name at last: Tam', same_as: 'boy' },
      { ref: 'n2', name: 'a hooded man', kind: 'person', description: 'turns the bone knife in his fingers', quote: 'a hooded man turned the bone knife' },
      { ref: 'n3', name: 'a pedlar', kind: 'person', quote: 'A pedlar came by' }],
      events: [{ ref: 'v1', title: 'A meeting', quote: 'gave his name at last', actors: ['n1', 'n2', 'n3'] }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.entries.filter((e) => e.type === 'entity').map((e) => e.type === 'entity' && e.entity.name)).toEqual(['a pedlar']);
    const ev = r.entries.find((e) => e.type === 'event');
    expect(ev && ev.type === 'event' && ev.actors!.slice(0, 2)).toEqual(['boy', 'kol']);
  });

});

describe('reasoning: judge rules a turn of a confrontation by the setting graph', () => {
  const jw = () => createWorld({
    predicates: [{ id: 'holder', value_type: 'entity_ref' }],
    setting: { basis: 'A low-magic world: steel and a few born gifts.', nodes: [{ id: 'r-metal', kind: 'rule', name: 'Metal carries lightning', gist: 'Lightning passes through metal.', text: 'Lightning passes through any metal and into whoever touches it.', source_refs: [] }],
      links: [{ from: 'iron-skin', to: 'r-metal', label: 'is subject to' }] },
    entities: [
      { id: 'rook', name: 'Rook', kind: 'person', description: 'a mercenary', aspects: { abilities: [{ id: 'iron-skin', name: 'Iron skin', gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', visibility: { mode: 'restricted', knower_ids: [] }, parts: [{ part: 'effect', text: 'Blades do not cut him.' }, { part: 'counters', text: 'Lightning passes through.' }], source_refs: [] }],
        combat_style: [{ from_event: null, start: 'when paid', force: 'never kills', response: 'stands and takes it', limit: 'his crew', stop: 'when the job is done' }] } },
      { id: 'vey', name: 'Vey', kind: 'person', description: 'a storm-caller', aspects: { abilities: [{ id: 'storm-call', name: 'Storm call', gist: 'She calls lightning.', text: 'She calls lightning down on what she points at.', parts: [{ part: 'effect', text: 'Lightning strikes what she points at.' }], source_refs: [] }] } },
      { id: 'bel', name: 'Bel', kind: 'person', description: "Vey's sister" },
      { id: 'spear', name: 'the ash spear', kind: 'object' },
    ] } as never);
  const before: Entry[] = [
    { type: 'facts', at: 5, changes: [{ entity: 'spear', predicate: 'holder', set: 'vey' }] },
    { type: 'confrontation', at: 10, participants: ['rook', 'vey'] },
    { type: 'state', at: 10, who: 'rook', text: 'winded', lasts: { ticks: 30 } },
    { type: 'saw', at: 10, who: ['vey'], node: 'iron-skin', part: 'effect' },
  ];
  const ruling = (o: object) => answer({ reasoning: 'r', exchanges: [{ actor: 'rook', text: 'Rook swings.', basis: [{ ref: 'iron-skin' }] }, { actor: 'vey', text: 'Vey calls lightning.', basis: [{ ref: 'nowhere' }] }], statuses: [], over: false, ...o });

  it('J0b what the message itself names of the setting is shown to the judge, whoever it is linked to', () => {
    const s = reduce(jw(), [{ type: 'confrontation', at: 10, participants: ['vey', 'bel'] }]);
    const shown = (message: string) => JSON.parse(judge.prepare(s, { message })!.messages[1].content.replace(/^[^\n]*\n/, '')).nodes.map((n: { id: string }) => n.id);
    expect(shown('Vey points at the gate.')).toEqual(['storm-call']);
    expect(shown('Vey points at the iron gate: metal carries lightning, and Bel is leaning on it.')).toEqual(['storm-call', 'r-metal']);
    // what belongs to someone who is not there is not named
    expect(shown('Vey remembers a man with iron skin.')).toEqual(['storm-call']);
  });

  it('J0 query.reach: the part of the setting some people reach, by depth and within a budget — the walk the judge is shown', () => {
    const s = reduce(jw(), [...before, { type: 'link', at: 10, who: 'bel', node: 'r-metal', label: 'may know', filled: true }]);
    const r = query.reach(s, { from: ['rook', 'vey'] });
    expect(r.nodes.map((n) => [n.id, n.depth, n.from, n.through])).toEqual([
      ['iron-skin', 1, ['rook'], { from: 'rook', label: expect.any(String) }],
      ['storm-call', 1, ['vey'], { from: 'vey', label: expect.any(String) }],
      ['r-metal', 2, ['rook'], { from: 'iron-skin', label: 'is subject to' }],
    ]);
    expect(r.nodes[0]).toMatchObject({ kind: 'ability', name: 'Iron skin', owner: 'rook', full: true, gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', parts: [{ part: 'effect', text: 'Blades do not cut him.' }, { part: 'counters', text: 'Lightning passes through.' }] });
    expect(r.left).toEqual([]);
    expect(r.chars).toBeGreaterThan(0);
    // the same nodes, in the same order, as the judge's request holds for the same people
    const shown = JSON.parse(judge.prepare(s, { message: 'Rook swings.' })!.messages[1].content.replace(/^[^\n]*\n/, '')).nodes.map((n: { id: string }) => n.id);
    expect(r.nodes.map((n) => n.id)).toEqual(shown);
    // how far, how much of it whole, how much in all
    expect(query.reach(s, { from: ['rook'], maxDepth: 1 }).nodes.map((n) => n.id)).toEqual(['iron-skin']);
    const far = query.reach(s, { from: ['rook'], fullDepth: 1 }).nodes[1];
    expect(far).toMatchObject({ id: 'r-metal', full: false, gist: 'Lightning passes through metal.' });
    expect(far.text).toBeUndefined();
    const tight = query.reach(s, { from: ['rook', 'vey'], chars: 150 });
    expect(tight.nodes.map((n) => n.id)).toEqual(['iron-skin']);
    expect(tight.left).toEqual(['storm-call', 'r-metal']);
    expect(query.reach(s, { from: ['rook', 'vey'], chars: null }).left).toEqual([]);
    // from a node of the graph itself; and a link that is a guess, with it and without
    expect(query.reach(s, { from: ['iron-skin'] }).nodes.map((n) => [n.id, n.depth])).toEqual([['iron-skin', 1], ['r-metal', 2]]);
    expect(query.reach(s, { from: ['bel'] }).nodes.map((n) => n.id)).toEqual(['r-metal']);
    expect(query.reach(s, { from: ['bel'], filled: false }).nodes).toEqual([]);
    expect(query.reach(s, { from: ['spear'] }).nodes).toEqual([]);
    expect(() => query.reach(s, { from: [] })).toThrow(/at least one/);
    expect(() => query.reach(s, { from: ['ghost'] })).toThrow(/unknown entity or node "ghost"/);
    expect(() => query.reach(s, { from: ['rook'], maxDepth: 0 })).toThrow(/"maxDepth" is a whole number/);
    expect(() => query.reach(s, { from: ['rook'], chars: 0 })).toThrow(/"chars"/);
  });
  it('J1 the confrontation state is written and asked like any other: under way, states, links, the setting', () => {
    const s = reduce(jw(), before);
    expect(query.confrontation(s)).toEqual({ under_way: true, participants: ['rook', 'vey'], since: 10, things: [] });
    expect(query.states(s, 'rook')).toEqual([{ text: 'winded', since: 10, until: 40 }]);
    expect(query.states(reduce(jw(), [...before, { type: 'time', at: 50 }]), 'rook')).toEqual([]);
    expect(query.links(s, 'rook').map((l) => l.node)).toEqual(['iron-skin']);
    expect(query.setting(s).nodes.map((n) => n.id).sort()).toEqual(['iron-skin', 'r-metal', 'storm-call']);
    expect(() => reduce(jw(), [{ type: 'link', at: 1, who: 'rook', node: 'ghost', label: 'has' }])).toThrow(/no node of the setting/);
    expect(query.links(reduce(jw(), [...before, { type: 'link', at: 11, who: 'bel', node: 'storm-call', label: 'learned' }]), 'bel').map((l) => [l.node, l.label])).toEqual([['storm-call', 'learned']]);
  });

  it('J2 the judge is shown those in it, what they reach of the setting and what each knows; nothing under way: no step', () => {
    const s = reduce(jw(), before);
    const step = judge.prepare(s, { message: 'Rook swings his axe and splits her shield.', played: ['rook'], present: ['bel'] });
    const body = JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));
    expect(body.fighters.map((f: { id: string; played?: boolean; states: string[] }) => [f.id, !!f.played, f.states])).toEqual([['rook', true, ['winded']], ['vey', false, []]]);
    expect(body.nodes.map((n: { id: string }) => n.id).sort()).toEqual(['iron-skin', 'r-metal', 'storm-call']);
    // (an ability nobody is said to know is known by who has it and who saw it used, part by part; one not marked is known to all)
    expect(body.knows).toEqual([{ who: 'rook', of: ['storm-call:effect'] }, { who: 'vey', of: ['iron-skin:effect'] }]);
    expect(body.present.map((p: { id: string }) => p.id)).toEqual(['bel']);
    expect(body.message).toBe('Rook swings his axe and splits her shield.');
    expect(step.messages[0].content).not.toMatch(/player|Persona|game master|canon/);
    expect(() => judge.prepare(reduce(jw(), []), { message: 'x' })).toThrow(/no confrontation is under way/);
  });

  it('J3 an outcome the message states is stopped only by a mechanism: else the judge is asked again and it stands', () => {
    const s = reduce(jw(), before);
    const input = { message: 'Rook swings his axe and splits her shield.', played: ['rook'] };
    const step = judge.prepare(s, input);
    const first = judge.accept(s, step, ruling({ stated_outcomes: [{ quote: 'splits her shield', stands: false, basis: [{ ref: 'judgement' }], why: 'she is quick' }] }));
    expect(first.ok).toBe('again');
    if (first.ok !== 'again') return;
    expect(JSON.parse(first.step.messages[1].content.slice(first.step.messages[1].content.indexOf('{'))).outcomes_that_stand).toEqual(['splits her shield']);
    const r = judge.accept(s, first.step, ruling({ stated_outcomes: [{ quote: 'splits her shield', stands: true }], over: true, over_why: 'Vey yields',
      statuses: [{ who: 'vey', text: 'shield arm numb', until: { minutes: 20 }, quote: '' }, { who: 'rook', text: 'winded', removed: true, quote: '' }],
      handovers: [{ object: 'spear', to: 'rook', quote: '' }], witnessed: [{ node: 'storm-call', part: 'effect', who: ['rook'] }] }));
    expect(r.ok).toBe(true);
    if (r.ok !== true) return;
    expect(r.ruling.outcomes).toEqual([{ quote: 'splits her shield', stands: true, why: '', basis: [] }]);
    expect(r.ruling.exchanges.map((x) => [x.actor, x.basis.map((b) => b.ref), !!x.unsupported])).toEqual([['rook', ['iron-skin'], false], ['vey', ['judgement'], true]]);
    expect(r.entries.map((e) => e.type)).toEqual(['state', 'state', 'facts', 'saw', 'confrontation']);
    const after = reduce(jw(), [...before, ...r.entries]);
    expect(query.confrontation(after).under_way).toBe(false);
    expect(query.states(after, 'vey').map((x) => x.text)).toEqual(['shield arm numb']);
    expect(query.states(after, 'rook')).toEqual([]);
    expect(query.fact(after, 'spear', 'holder').value).toBe('rook');
    // a mechanism of the setting stops it at once
    const stopped = judge.accept(s, step, ruling({ stated_outcomes: [{ quote: 'splits her shield', stands: false, basis: [{ ref: 'r-metal' }], why: 'the rule' }] }));
    expect(stopped.ok === true && stopped.ruling.outcomes[0].stands).toBe(false);
  });
});

describe('reasoning: fill and identify (what the setting does not say; who a text brings in)', () => {
  const fw = () => createWorld({
    predicates: [{ id: 'holder', value_type: 'entity_ref' }],
    setting: { basis: 'Steel and a few born gifts.', nodes: [
      { id: 'c-soldier', kind: 'concept', name: 'Trained soldier', gist: 'Drilled with spear and shield.', text: 'Drilled with spear and shield; fights in line.', source_refs: [] },
      { id: 'c-ordinary', kind: 'concept', name: 'Ordinary person', gist: 'No training, no gift.', text: 'No training and no gift.', source_refs: [] },
      { id: 'd-bell', kind: 'danger', name: 'The drowning bell', gist: 'A bronze bell whose toll makes the gifted dizzy.', text: 'A bronze bell: while it tolls, the gifted grow dizzy and lose their gift.', source_refs: [] },
      { id: 'r-metal', kind: 'rule', name: 'Metal carries lightning', gist: 'Lightning passes through metal.', text: 'Lightning passes through metal.', source_refs: [] }], links: [] },
    entities: [
      { id: 'vey', name: 'Vey', kind: 'person', description: 'a storm-caller with a braid of white hair and a scar across her left hand', aspects: { abilities: [{ id: 'storm-call', name: 'Storm call', gist: 'She calls lightning.', text: 'She calls lightning down on what she points at.', parts: [{ part: 'effect', text: 'Lightning strikes what she points at.' }], source_refs: [] }],
        combat_style: [{ from_event: null, start: 'when cornered', force: 'does not kill', response: 'strikes back at once', limit: 'her sister', stop: 'when they run' }] } },
      { id: 'dorn', name: 'Dorn', kind: 'person', description: 'a gate guard of the lower city' },
      { id: 'ilse', name: 'Ilse', kind: 'person', description: 'a baker' },
    ] } as never);
  const st = () => reduce(fw(), [{ type: 'confrontation', at: 10, participants: ['vey', 'dorn', 'ilse'] }]);
  const input = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));

  it('FL1 those in a confrontation the setting says nothing about are filled in from its concepts, marked as filled', () => {
    const s = st();
    const step = fill.prepare(s, { played: ['ilse'], sources: [{ about: 'dorn', ref: 'notes:dorn', text: 'Dorn served six years in the wall guard.' }], recent: 'The gate.' })!;
    const body = input(step);
    // Vey has an ability and a way of acting: nothing to fill. Dorn lacks both; Ilse is played (no way of acting is filled in for her)
    expect(body.people.map((p: any) => [p.who, p.needs_style, p.has_links])).toEqual([['dorn', true, false], ['ilse', false, false]]);
    expect(body.people[0].sources).toEqual([{ ref: 'notes:dorn', text: 'Dorn served six years in the wall guard.' }]);
    expect(body.concepts).toEqual(['c-soldier | Trained soldier | Drilled with spear and shield.', 'c-ordinary | Ordinary person | No training, no gift.']);
    const r = fill.accept(s, step, answer({ people: [
      { who: 'dorn', links: [{ node: 'c-soldier', label: 'is' }, { node: 'r-metal', label: 'is' }], style: { start: 'when ordered', force: 'to disarm', response: 'holds the line', limit: 'the gate', stop: 'when relieved' } },
      { who: 'ilse', links: [{ node: 'c-ordinary', label: 'is' }], style: { start: 'a', force: 'b', response: 'c', limit: 'd', stop: 'e' } },
      { who: 'vey', links: [{ node: 'c-ordinary', label: 'is' }] }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.entries).toEqual([
      { type: 'link', at: 10, who: 'dorn', node: 'c-soldier', label: 'is', filled: true },
      { type: 'link', at: 10, who: 'ilse', node: 'c-ordinary', label: 'is', filled: true },
      { type: 'style', at: 10, who: 'dorn', style: { start: 'when ordered', force: 'to disarm', response: 'holds the line', limit: 'the gate', stop: 'when relieved' }, filled: true },
    ]);
    expect(r.notes).toEqual(['fill: "r-metal" is not a concept of the setting (left out)']);
    const after = reduce(fw(), [{ type: 'confrontation', at: 10, participants: ['vey', 'dorn', 'ilse'] }, ...r.entries]);
    expect(query.links(after, 'dorn').map((l) => [l.node, l.label])).toEqual([['c-soldier', 'is']]);
    expect(query.written(after, 'dorn').style).toMatchObject({ start: 'when ordered', stop: 'when relieved' });
    // nothing is lacking any more
    expect(fill.prepare(after, { played: ['ilse'] })).toBeNull();
    // a style written by the caller, not filled in
    const own = reduce(fw(), [{ type: 'style', at: 3, who: 'ilse', style: { start: 'never', force: 'none', response: 'runs', limit: 'her children', stop: 'at once' } }]);
    expect(query.written(own, 'ilse').style).toMatchObject({ response: 'runs' });
    expect(() => reduce(fw(), [{ type: 'style', at: 3, who: 'ilse', style: { start: 'never' } } as never])).toThrow(/a style has start, force, response, limit and stop/);
  });

  it('ID1 someone a text shows without a name may be a person of the world; something at work may be a thing of the setting', () => {
    const s = reduce(fw(), [{ type: 'confrontation', at: 10, participants: ['dorn'] }]);
    const text = 'A woman with a braid of white hair steps out of the rain, a scar across her left hand. Somewhere a bronze bell begins to toll, and the air swims.';
    const step = identify.prepare(s, { text, people: [{ name: 'the white-haired woman', description: 'a woman with a white braid and a scarred hand', words: 'A woman with a braid of white hair' }, { name: 'a ghost', words: 'not in the text at all' }],
      things: [{ words: 'a bronze bell begins to toll', what: 'a bell tolling' }], sources: [{ about: 'vey', text: 'Vey never goes out without her grey cloak.' }] })!;
    const body = input(step);
    expect(body.text).toBe(text);
    expect(body.time).toBe('D0 00:10');
    expect(body.fighters).toEqual(['dorn | Dorn']);
    expect(body.new_people).toEqual([{ name: 'the white-haired woman', description: 'a woman with a white braid and a scarred hand', words: 'A woman with a braid of white hair' }]);
    expect(body.candidates.map((c: any) => c.id)).toContain('vey');
    expect(body.candidates.map((c: any) => c.id)).not.toContain('dorn');
    expect(body.candidates.find((c: any) => c.id === 'vey')).toMatchObject({ abilities: ['Storm call: She calls lightning.'], source: 'Vey never goes out without her grey cloak.' });
    expect(body.things).toContain('d-bell | The drowning bell | A bronze bell whose toll makes the gifted dizzy.');
    expect(step.messages[0].content).toContain('The text brings people into the scene');
    expect(step.messages[0].content).not.toMatch(/player|lorebook/);
    const r = identify.accept(s, step, answer({ people: [{ name: 'the white-haired woman', id: 'vey', why: 'the white braid and the scar' }, { name: 'the white-haired woman', id: 'ilse', why: 'x' }], things: [{ seen: 1, id: 'd-bell', why: 'a bronze bell tolling' }, { seen: 1, id: 'r-metal', why: 'x' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.people).toEqual([{ name: 'the white-haired woman', entity: 'vey', why: 'the white braid and the scar' }]);
    expect(r.things).toEqual([{ node: 'd-bell', why: 'a bronze bell tolling' }]);
    expect(r.entries).toEqual([{ type: 'name', at: 10, words: 'the white-haired woman', entity: 'vey', passing: true }]);
    // words of the scene: over a scene's length later; a stated name holds, and can be taken away
    const base = [{ type: 'confrontation', at: 10, participants: ['dorn'] }, ...r.entries] as Entry[];
    expect(query.who(reduce(fw(), [...base, { type: 'time', at: 10 + 181 }]), 'the white-haired woman')).toEqual([]);
    const stated = [...base, { type: 'name', at: 20, words: 'the Grey Lady', entity: 'vey' }, { type: 'time', at: 5000 }] as Entry[];
    expect(query.who(reduce(fw(), stated), 'the Grey Lady')).toEqual(['vey']);
    expect(query.who(reduce(fw(), [...stated, { type: 'name', at: 5000, words: 'the Grey Lady', entity: 'vey', removed: true }]), 'the Grey Lady')).toEqual([]);
    expect(r.notes).toEqual(['"the white-haired woman" said to be "ilse", which was not offered (left as someone new)', '"r-metal" is not one of the things offered (left out)']);
    // from then on the words mean her
    expect(query.who(reduce(fw(), [{ type: 'confrontation', at: 10, participants: ['dorn'] }, ...r.entries]), 'the white-haired woman')).toEqual(['vey']);
    // nothing of the world is like what the text shows: no request
    expect(identify.prepare(s, { text: 'Zzz qqq.', people: [{ name: 'xqz', words: 'Zzz qqq' }] })).toBeNull();
    expect(() => identify.prepare(s, { text: '' })).toThrow(/"text" is the text/);
  });
});

import { prompts, touch } from '../../src/core/kernel/reasoning';
describe('reasoning: prompts (what each step tells the model, in parts a caller can change)', () => {
  const w = () => createWorld({
    entities: [
      { id: 'anna', name: 'Anna', kind: 'person', description: 'a weaver' },
      { id: 'kol', name: 'Kol', kind: 'person', description: 'a fishmonger' },
      { id: 'vey', name: 'Vey', kind: 'person', description: 'a woman with a white braid', aspects: { abilities: [{ id: 'ab-hide', name: 'Hide presence', gist: 'Hides her presence.', text: 'She hides her presence from anyone.', parts: [], source_refs: [] }] } },
    ],
    setting: { basis: 'A town with one hidden art.', links: [], nodes: [{ id: 'c-ord', kind: 'concept', name: 'Ordinary', gist: 'No training.', text: 'No training.', source_refs: [] }] },
  });
  const st = () => reduce(w(), [{ type: 'event', at: 4, id: 'e1', title: 'Kol robs Anna', actors: ['kol'], affected: ['anna'] }, { type: 'confrontation', at: 5, participants: ['anna', 'kol'] }]);
  const sys = (step: { messages: { content: string }[] } | null) => step!.messages[0].content;
  it('PR1 a step without changes sends exactly its prompt; every prompt starts with a fixed head and ends with a fixed shape', () => {
    const s = st();
    const sent = {
      read: sys(read.prepare(s, { text: 'Anna waits.' })), foresee: sys(foresee.prepare(s, {})), deliberate: sys(deliberate.prepare(s, { people: ['anna'], text: 'Kol lies.' })),
      choose: sys(choose.prepare(s, { who: 'anna', options: [{ id: 'x', text: 'run' }, { id: 'y', text: 'shout' }] })), judge: sys(judge.prepare(s, { message: 'Anna swings.' })),
      fill: sys(fill.prepare(s, {})), identify: sys(identify.prepare(s, { text: 'A woman with a braid of white hair steps in.', people: [{ name: 'the white-haired woman', words: 'A woman with a braid of white hair' }] })),
      touch: sys(touch.prepare(s, { text: 'Anna hides her presence.' })),
    };
    for (const [name, text] of Object.entries(sent)) {
      const p = (prompts as Record<string, () => { text: string; parts: { id: string; fixed?: true }[] }>)[name]();
      expect(text, name).toBe(p.text);
      expect(p.parts[0], name).toMatchObject({ id: 'head', fixed: true });
      expect(p.parts.some((x) => x.id === 'shape' || x.id === 'output'), name).toBe(true);   // the shape of the answer
      expect(p.parts.find((x) => x.id === 'shape' || x.id === 'output'), name).toMatchObject({ fixed: true });
      expect(new Set(p.parts.map((x) => x.id)).size, name).toBe(p.parts.length);
    }
    expect(prompts.judge().parts.map((p) => p.id)).toEqual(['head', 'task', 'input', 'authority', 'basis', 'present', 'turn', 'statuses', 'witnessed', 'over', 'reasoning', 'shape']);
  });
  it('PR2 words, parts and sentences of your own change the request; what the input and answer depend on does not', () => {
    const s = st();
    const step = judge.prepare(s, { message: 'Anna swings.', prompt: { words: { msg: 'the card played', author: 'the player of the card' }, parts: { present: null, reasoning: '8. reasoning (write it first): one sentence.' }, add: ['No magic in this town.'] } })!;
    const text = sys(step), parts = text.split('\n');
    expect(text).toContain('the card played');
    expect(text).not.toContain('3. present:');
    expect(parts.at(-2)).toBe('No magic in this town.');                 // before the shape
    expect(parts.at(-3)).toBe('8. reasoning (write it first): one sentence.');
    expect(parts.at(-1)).toMatch(/^SHAPE:/);
    expect(() => judge.prepare(s, { message: 'x', prompt: { parts: { shape: 'SHAPE: {}' } } })).toThrow(/part "shape" is fixed/);
    expect(() => judge.prepare(s, { message: 'x', prompt: { words: { kOutcomes: 'outcomes' } } })).toThrow(/word "kOutcomes" is fixed/);
    expect(() => judge.prepare(s, { message: 'x', prompt: { parts: { rules: 'x' } } })).toThrow(/unknown part "rules"/);
    expect(() => judge.prepare(s, { message: 'x', prompt: { words: { tone: 'x' } as never } })).toThrow(/unknown word "tone"/);
    expect(() => judge.prepare(s, { message: 'x', prompt: { words: { msg: 'two\nlines' } } })).toThrow(/one line/);
    expect(() => judge.prepare(s, { message: 'x', prompt: { rules: [] } as never })).toThrow(/unknown field "rules"/);
    // alone, anything may change: a host that sends its own requests takes the text with its own words
    const own = prompts.judge({ words: { kOutcomes: 'player_outcomes' }, parts: { head: null } });
    expect(own.text.startsWith('TASK:')).toBe(true);
    expect(own.text).toContain('"player_outcomes":[');
    expect(own.words.kOutcomes).toBe('player_outcomes');
    // the language comes from the input
    expect(prompts.choose({ words: { language: 'Chinese' } }).text).toContain('in Chinese');
    expect(() => choose.prepare(s, { who: 'anna', options: [{ id: 'x', text: 'run' }, { id: 'y', text: 'shout' }], prompt: { words: { language: 'Chinese' } } })).toThrow(/word "language" is fixed/);
  });
  it('PR3 the checks a reading carries are worded by checkPrompts', () => {
    const s = st();
    const step = touch.prepare(s, { text: 'Anna waits; the ordinary folk see nothing.', checkPrompts: { meant: { add: ['Folk are always people.'] } } })!;
    const r = touch.accept(s, step, JSON.stringify({ touched: [], not_meant: [{ id: 'c-ord', quote: 'the ordinary folk' }] }));
    if (!r.ok) throw new Error('not ok');
    expect(r.checks!.length).toBe(1);
    expect(sys(r.checks![0])).toBe(prompts.meant({ add: ['Folk are always people.'] }).text);
    expect(sys(r.checks![0]).split('\n').at(-2)).toBe('Folk are always people.');
  });
});
