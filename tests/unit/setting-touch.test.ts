// 设定: what a text brings into play of the setting without naming it (kernel/setting-touch.ts, the touch step;
// src/core/setting/touch.ts in a turn). The model says which entries; the code keeps what was offered, with words that
// stand in the text.
import { describe, expect, it } from 'vitest';
import { createWorld, query, reduce, touch } from '../../src/core/kernel/api';
import { holderVerdict, joinTouched, settleHolders, settleMeant, touchPassages, touchRoom } from '../../src/core/kernel';
import { makeEngine, tick, at } from './fake';
import { demoRaw } from './helpers';

const node = (id: string, kind: string, name: string, gist: string, text = gist) => ({ id, kind, name, gist, text, source_refs: [] });
const world = () => createWorld({
  predicates: [],
  setting: { basis: 'Gifts and steel.', nodes: [
    node('sway', 'ability', 'Suggestion', 'Planting a thought in another mind.', 'Planting a thought in another mind; it fades in a day.'),
    node('r-hide', 'rule', 'Secrecy', 'A gift shown to the giftless is punished.', 'Whoever shows a gift where the giftless can see is hunted by the Wardens.'),
    node('gifted', 'concept', 'Gifted', 'One who has a gift.'),
    node('r-two', 'rule', 'No second gift', 'A second gift kills.'),
    node('duel', 'precedent', 'A gift kept hidden in a duel', 'Between two gifted, the one whose gift the other has not seen wins.', 'Between two gifted, the one who hides her gift until the end wins: the other cannot prepare for it. In the original: the duel at the ford.'),
    node('shown', 'precedent', 'A gift shown in the market', 'One who used a gift before a crowd was taken by the Wardens that night.', 'One who used a gift before a crowd of the giftless was taken by the Wardens the same night. In the original: the juggler of the market.'),
    { ...node('fordfight', 'fight', 'Rook at the ford', 'Rook held the ford alone.'), who: ['rook'] },
  ], links: [{ from: 'sway', to: 'r-hide', label: 'is bound by' }, { from: 'gifted', to: 'r-two', label: 'is bound by' }, { from: 'duel', to: 'gifted', label: 'a case of' }, { from: 'shown', to: 'r-hide', label: 'a case of' }] },
  entities: [
    { id: 'rook', name: 'Rook', kind: 'person', aspects: { abilities: [{ id: 'iron-skin', name: 'Iron skin', gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', source_refs: [] }] } },
    { id: 'mara', name: 'Mara', kind: 'person' },
  ] } as never);
const inputOf = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));

describe('设定: the touch step (what a text means of the setting without naming it)', () => {
  it('ST1 the request: every entry that is the world\'s own, then what those in the scene have, then the text; the list is the same for every text', () => {
    const s = reduce(world(), []);
    const a = inputOf(touch.prepare(s, { text: 'She plants a thought in the guard.' })!);
    expect(Object.keys(a)).toEqual(['setting', 'text']);
    expect(a.setting).toEqual(['sway | ability | Suggestion | Planting a thought in another mind.', 'r-hide | rule | Secrecy | A gift shown to the giftless is punished.', 'gifted | concept | Gifted | One who has a gift.', 'r-two | rule | No second gift | A second gift kills.',
      'duel | precedent | A gift kept hidden in a duel | Between two gifted, the one whose gift the other has not seen wins.',
      'shown | precedent | A gift shown in the market | One who used a gift before a crowd was taken by the Wardens that night.',
    ]);
    // what belongs to someone: only where they are (given, or spoken of)
    const b = inputOf(touch.prepare(s, { text: 'Blades break on him.', owners: ['rook'] })!);
    expect(Object.keys(b)).toEqual(['setting', 'theirs', 'text']);
    expect(b.theirs).toEqual(['iron-skin | of Rook | Iron skin | His skin turns to iron.']);
    expect(inputOf(touch.prepare(s, { text: 'Blades break on Rook.' })!).theirs).toEqual(b.theirs);
    // (a fight of the story's people is no entry: it is theirs, and comes with them in a fight)
    expect(JSON.stringify(inputOf(touch.prepare(s, { text: 'Blades break on Rook at the ford.', owners: ['rook'] })!))).not.toContain('fordfight');
    expect(b.setting).toEqual(a.setting);
    // the same start for every text: a provider's cache reads the list once
    const start = (text: string) => { const c = touch.prepare(s, { text })!.messages; return c[0].content + c[1].content.slice(0, c[1].content.indexOf('"text"')); };
    expect(start('She plants a thought in the guard.')).toBe(start('Bread and rain.'));
    // nothing to ask: no text, or a world without a setting
    expect(touch.prepare(s, { text: '  ' })).toBeNull();
    expect(touch.prepare(reduce(createWorld({ entities: [{ id: 'a', name: 'A', kind: 'person' }] } as never), []), { text: 'She plants a thought.' })).toBeNull();
    expect(() => touch.prepare(s, { text: 'x', owners: ['nobody'] })).toThrow(/unknown entity/);
  });

  it('ST2 the answer is held to what was offered and to the words of the text', () => {
    const s = reduce(world(), []);
    const step = touch.prepare(s, { text: 'She plants a thought in the guard, in front of the whole market.' })!;
    const r = touch.accept(s, step, JSON.stringify({ touched: [
      { id: 'sway', quote: 'plants a thought in the guard' }, { id: 'r-hide', quote: 'in front of the whole market' },
      { id: 'mind-control', quote: 'plants a thought' }, { id: 'r-two', quote: 'she takes a second gift' }, { id: 'iron-skin', quote: 'the guard' }, { id: 'sway', quote: 'plants a thought' }] }));
    expect(r).toMatchObject({ ok: true, touched: [{ node: 'sway', words: 'plants a thought in the guard' }, { node: 'r-hide', words: 'in front of the whole market' }] });
    expect((r as { notes: string[] }).notes).toEqual(['"mind-control" is not an entry that was offered (left out)', 'No second gift: the words given for it are not in the text (left out)', '"iron-skin" is not an entry that was offered (left out)']);
    expect(touch.accept(s, step, 'not json')).toMatchObject({ ok: false });
  });

  it('ST3 query.inPlay takes it as touched: the node comes whole like a named one, and says so', () => {
    const s = reduce(world(), []);
    const text = 'She plants a thought in the guard, gifted or not.';
    expect(query.inPlay(s, { texts: [text] }).named.map((n) => n.node)).toEqual(['gifted']);
    const r = query.inPlay(s, { texts: [text], touched: [{ node: 'sway', words: 'plants a thought' }, { node: 'gifted', words: 'gifted or not' }] });
    // in the order of the text; what the text names outright is named, whatever the model said of it
    expect(r.named).toEqual([{ node: 'sway', name: 'Suggestion', words: 'plants a thought', meant: true }, { node: 'gifted', name: 'Gifted', words: 'gifted' }]);
    const of = Object.fromEntries(r.nodes.map((n) => [n.id, n]));
    expect(of.sway).toMatchObject({ full: true, text: 'Planting a thought in another mind; it fades in a day.', tie: { how: 'meant', words: 'plants a thought' } });
    expect(of['r-hide']).toMatchObject({ full: false, tie: { how: 'link', from: 'sway', label: 'is bound by' } });
    expect(of.gifted.tie).toEqual({ how: 'named', words: 'gifted' });
    expect(query.inPlay(s, { texts: [text], touched: [{ node: 'sway', words: 'plants a thought' }], most: 1 }).named.map((n) => n.node)).toEqual(['sway']);
    // it stays in play like anything named
    expect(query.inPlayAfter(s, { named: r.named.map((n) => n.node), turns: 2 })).toEqual([{ node: 'sway', idle: 0 }, { node: 'gifted', idle: 0 }]);
    expect(() => query.inPlay(s, { texts: [text], touched: [{ node: 'nope', words: 'x' }] })).toThrow(/touched/);
  });

  it('ST4 a precedent comes to a reading with what it is a case of, as its gist; whole when the text means it', () => {
    const s = reduce(world(), []);
    // "gifted" is named: the precedent of the gifted comes with it, as a gist; the one of the rule of secrecy does not
    const named = query.inPlay(s, { texts: ['The gifted gather at dusk.'] });
    expect(named.nodes.map((n) => [n.id, n.full])).toEqual([['gifted', true], ['duel', false], ['r-two', false]]);
    expect(named.nodes.find((n) => n.id === 'duel')!.tie).toEqual({ how: 'link', from: 'gifted', label: 'a case of', inward: true });
    // the text shows the very situation: the model takes the precedent from the list, and it comes whole, with what it is a case of
    const step = touch.prepare(s, { text: 'She let them see her gift in the middle of the market.' })!;
    const got = touch.accept(s, step, JSON.stringify({ touched: [{ id: 'shown', quote: 'let them see her gift in the middle of the market' }] }));
    expect(got).toMatchObject({ ok: true, touched: [{ node: 'shown', words: 'let them see her gift in the middle of the market' }] });
    const r = query.inPlay(s, { texts: ['She let them see her gift in the middle of the market.'], touched: (got as { touched: { node: string; words: string }[] }).touched });
    expect(r.nodes.map((n) => [n.id, n.full])).toEqual([['shown', true], ['r-hide', false]]);
    expect(r.nodes[0]).toMatchObject({ kind: 'precedent', tie: { how: 'meant', words: 'let them see her gift in the middle of the market' } });
    // a precedent is not named by its title, and a fight of the story's people is no part of a reading
    expect(query.named(s, { text: 'A gift kept hidden in a duel. Rook at the ford.', owners: ['rook'] })).toEqual([]);
    expect(() => query.inPlay(s, { texts: ['x'], touched: [{ node: 'fordfight', words: 'x' }] })).not.toThrow();
  });

  it('ST6 a name is also an ordinary word: the names found are shown, and one said to stand there with another meaning is not named', () => {
    const s = reduce(world(), []);
    const text = 'The cook is so quick that the dockers call her gifted; nobody means it.';
    const step = touch.prepare(s, { text })!;
    expect(inputOf(step).named).toEqual(['gifted | Gifted | gifted']);
    expect(Object.keys(inputOf(step))).toEqual(['setting', 'named', 'text']);
    const r = touch.accept(s, step, JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote: 'the dockers call her gifted; nobody means it' }, { id: 'sway', quote: 'The cook' }, { id: 'gifted', quote: 'she is one of the gifted' }] }));
    expect(r).toMatchObject({ ok: true, touched: [], unmeant: ['gifted'], notes: ['Suggestion: said not to be meant, but the text does not name it (ignored)', 'Gifted: the words given for it are not in the text (left out)'] });
    expect(query.inPlay(s, { texts: [text] }).named.map((n) => n.node)).toEqual(['gifted']);
    expect(query.inPlay(s, { texts: [text], unmeant: ['gifted'] })).toMatchObject({ nodes: [], named: [] });
    // a name the model repeats in touched is still the name (named, not meant); said both ways, it is meant
    const both = touch.accept(s, step, JSON.stringify({ touched: [{ id: 'gifted', quote: 'call her gifted' }], not_meant: [{ id: 'gifted', quote: 'nobody means it' }] }));
    expect(both).toMatchObject({ ok: true, touched: [], unmeant: [] });
    // the quote is to show the other sense: nothing but the name itself says nothing against the entry (reported: a model
    // put every name of a long text into not_meant, each quoted by the name alone)
    for (const quote of ['gifted', 'Gifted', 'gift']) expect(touch.accept(s, step, JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote }] }))).toMatchObject({ ok: true, unmeant: [], notes: ['Gifted: said not to be meant, with nothing but the name itself for it (ignored)'] });
    expect((touch.accept(s, step, JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote: 'gifted' }] })) as { checks?: unknown }).checks).toBeUndefined();
    // an answer without not_meant is whole
    expect(touch.accept(s, step, JSON.stringify({ touched: [] }))).toMatchObject({ ok: true, touched: [], unmeant: [] });
    expect(() => query.inPlay(s, { texts: [text], unmeant: ['nope'] })).toThrow(/unmeant/);
  });
});

const PROFILE = { player: { name: 'Ash', aliases: [], summary: 'a dock worker', public_identity: 'works the piers' }, affiliations: [], places: [], resources: [], goals: [], relationships: [], knowers: [], uncertain: [] };
type X = ReturnType<typeof makeEngine>;
async function setup(settings: Record<string, unknown> = {}) {
  const x = makeEngine();
  Object.assign(x.engine.settings, settings);
  (x.host as any).persona = () => ({ name: 'Ash', description: 'Ash, a dock worker.' });
  x.model.on('profile', null, PROFILE);
  await x.engine.bind(JSON.stringify(demoRaw()), { startTick: tick(1, 6, 0), mode: 'new' });
  await x.engine.reconcile('test');
  return x;
}
async function turn(x: X, user: string, draft: string) {
  x.host.addUser(user);
  x.model.draft(draft);
  x.model.on('evaluate', (i) => String(i.candidate).includes(draft.slice(-6)), { scene_end: at(1, 7, 0) });
  return x.engine.runOperation('normal');
}
const ctx = (x: X) => String(x.model.tasks('draft').at(-1)!.input.engineContext);
const applied = (x: X, role: string) => x.engine.current!.replay.applied.filter((a) => a.interp.role === role).at(-1)!.interp;

describe('设定: how much the model may write, and a long text in passages', () => {
  it('ST7 the limit of tokens goes with the length of the text; the task tells the model how to work and whose an ability is', () => {
    const s = reduce(world(), []);
    const short = touch.prepare(s, { text: 'She plants a thought in the guard.' })!, long = touch.prepare(s, { text: 'She plants a thought in the guard. '.repeat(30) })!;
    expect(short.maxTokens).toBe(touchRoom('She plants a thought in the guard.'));
    expect(short.maxTokens).toBeLessThan(1100);
    expect(long.maxTokens).toBeGreaterThan(short.maxTokens * 2);
    const task = short.messages[0].content;
    expect(task).toContain('An ability, a skill or a power belongs to those who have it');
    expect(task).toContain('not the wider ones it is a part or a kind of');
    expect(task).toContain('Decide each case once');
  });

  it('ST8 a text is cut where it pauses: paragraphs, then sentences, then clauses; every passage is a span of the text, in order, nothing lost', () => {
    expect(touchPassages('', 100)).toEqual([]);
    expect(touchPassages('One short text.', 100)).toEqual(['One short text.']);
    const paras = ['First paragraph, about the market. It is long enough.', 'Second paragraph. Two sentences here.', 'Third.', 'Fourth one closes the text.'];
    const text = paras.join('\n\n');
    const got = touchPassages(text, 60);
    expect(got.join('')).toBe(text);
    expect(got.every((p) => p.length <= 60)).toBe(true);
    expect(got.map((p) => p.trim())).toEqual([paras[0], paras[1] + '\n\n' + paras[2], paras[3]]);   // short neighbours go together
    // a paragraph longer than a passage is cut between its sentences, a sentence longer than one at a clause, then anywhere
    const one = '她走进市场。她在所有人面前用了天赋！守卫看见了，转身就跑，一路跑到城门口才停下来喘气。';
    const cut = touchPassages(one, 20);
    expect(cut.join('')).toBe(one);
    expect(cut.every((p) => p.length <= 20)).toBe(true);
    expect(cut).toEqual(['她走进市场。她在所有人面前用了天赋！', '守卫看见了，转身就跑，', '一路跑到城门口才停下来喘气。']);
    expect(touchPassages('x'.repeat(95), 40).map((p) => p.length)).toEqual([40, 40, 15]);
  });

  it('ST9 prepareAll gives a request for each passage, acceptAll one reading of the text', () => {
    const s = reduce(world(), []);
    const a = 'She plants a thought in the guard, and he lets her pass.', b = 'Later the Gifted woman juggles fire in front of the whole market.', c = 'The gifted little acrobat of the fair takes her bow. Nobody there has a gift.';
    const text = [a, b, c].join('\n\n');
    const steps = touch.prepareAll(s, { text, chars: 80 });
    expect(steps.map((x) => inputOf(x).text.trim())).toEqual([a, b, c]);
    expect(steps.map((x) => x.maxTokens)).toEqual(steps.map((x) => touchRoom(inputOf(x).text)));
    // (the list of entries is the same in every request: one cached start)
    expect(new Set(steps.map((x) => JSON.stringify(inputOf(x).setting))).size).toBe(1);
    expect(Object.keys(inputOf(steps[0]))[0]).toBe('setting');
    expect(touch.prepareAll(s, { text: a }).length).toBe(1);
    expect(touch.prepareAll(s, { text: '  ' })).toEqual([]);
    expect(() => touch.prepareAll(s, { text, chars: 0 })).toThrow(/chars/);
    const r = touch.acceptAll(s, steps, [
      JSON.stringify({ touched: [{ id: 'sway', quote: 'plants a thought in the guard' }] }),
      JSON.stringify({ touched: [{ id: 'r-hide', quote: 'in front of the whole market' }, { id: 'sway', quote: 'juggles fire' }] }),
      JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote: 'gifted little acrobat' }] })]);
    // "Gifted" is named and meant in the second passage: the third saying its word means something else there does not unname it
    expect(r).toMatchObject({ ok: true, touched: [{ node: 'sway', words: 'plants a thought in the guard' }, { node: 'r-hide', words: 'in front of the whole market' }], unmeant: [] });
    expect((r as { unread?: number[] }).unread).toBeUndefined();
    // a name no passage means is not meant
    const only = touch.prepareAll(s, { text: [a, c].join('\n\n'), chars: 80 });
    expect(touch.acceptAll(s, only, [JSON.stringify({ touched: [] }), JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote: 'gifted little acrobat' }] })])).toMatchObject({ ok: true, touched: [], unmeant: ['gifted'] });
    // a passage without a usable answer is left out and named; with none usable the result is unusable
    const part = touch.acceptAll(s, steps, [JSON.stringify({ touched: [{ id: 'sway', quote: 'plants a thought in the guard' }] }), null, '{"touched":[{"id":"r-h'], [undefined, undefined, { cut: true }]);
    expect(part).toMatchObject({ ok: true, touched: [{ node: 'sway' }], unread: [1, 2] });
    expect((part as { notes: string[] }).notes).toEqual(['passage 2 of 3 was not read (no answer)', 'passage 3 of 3 was not read (its answer was cut)']);
    expect(touch.acceptAll(s, steps, ['no', 'no', 'no'])).toMatchObject({ ok: false });
  });

  it('ST10 joinTouched: what one passage names and means is not added as touched by another', () => {
    expect(joinTouched([{ named: [{ node: 'a', words: 'A' }], touched: [{ node: 'b', words: 'x' }], unmeant: [] }, { named: [], touched: [{ node: 'a', words: 'the thing' }, { node: 'b', words: 'y' }], unmeant: [] }]))
      .toEqual({ touched: [{ node: 'b', words: 'x' }], unmeant: [] });
  });
});

describe('设定: an ability is the doer\'s, or it is not in play', () => {
  const hidden = () => createWorld({ predicates: [], setting: { basis: 'Spirits and people.', nodes: [
    node('veil', 'ability', 'Veil', 'A skill of the Shade spirits: their presence cannot be felt.'),
    node('shade', 'concept', 'Shade', 'A spirit of the night.'),
    node('r-night', 'rule', 'Night law', 'Spirits walk only at night.'),
  ], links: [{ from: 'veil', to: 'shade', label: 'a skill of' }] },
    entities: [{ id: 'nyx', name: 'Nyx', kind: 'person', aspects: { setting: [{ node: 'shade', label: 'is' }], abilities: [{ id: 'cold', name: 'Cold hand', gist: 'Her touch chills.', text: 'Her touch chills.', source_refs: [] }] } }, { id: 'mara', name: 'Mara', kind: 'person' }] } as never);

  it('ST11 each ability a text is said to show is asked about by itself; one that is not the doer\'s is left out', () => {
    const s = reduce(hidden(), []);
    const text = 'Mara, a farm girl, holds her breath and keeps her presence down. Nyx is nowhere to be seen. It is night.';
    const step = touch.prepare(s, { text, owners: ['nyx'] })!;
    const read = touch.accept(s, step, JSON.stringify({ touched: [{ id: 'veil', quote: 'keeps her presence down' }, { id: 'r-night', quote: 'It is night' }, { id: 'cold', quote: 'Nyx is nowhere to be seen' }] })) as Extract<ReturnType<typeof touch.accept>, { ok: true }>;
    expect(read.touched.map((t) => t.node)).toEqual(['veil', 'r-night', 'cold']);
    // one check: the ability of the world's own; a rule is no ability, and what is someone's own was offered as theirs
    expect(read.checks!.map((c) => [c.task, (c.context as { node: string }).node, c.maxTokens])).toEqual([['touch_check', 'veil', 800]]);
    const input = inputOf(read.checks![0]);
    expect(input).toEqual({ ability: { name: 'Veil', what: 'A skill of the Shade spirits: their presence cannot be felt.' }, people: ['Nyx: Shade, Cold hand'], text, words: 'keeps her presence down' });
    expect(read.checks![0].messages[0].content).toContain('a person could do in the ordinary way');
    const no = touch.settle(s, read, [JSON.stringify({ who: 'Mara', is: 'a farm girl', has: 'Shade spirits', ordinary: true, theirs: false })]);
    expect(no).toMatchObject({ ok: true, touched: [{ node: 'r-night' }, { node: 'cold' }], unmeant: [] });
    expect((no as { notes: string[]; checks?: unknown }).notes).toEqual(['Veil: the one who does it in the text is not one who has it (left out)']);
    expect((no as { checks?: unknown }).checks).toBeUndefined();
    expect(touch.settle(s, read, [JSON.stringify({ theirs: true })])).toMatchObject({ touched: [{ node: 'veil' }, { node: 'r-night' }, { node: 'cold' }], notes: [] });
    // the verdict is made in code from what the check read, its fields held to each other (reported: "is": "not said"
    // beside "theirs": true for a magus of the scene pressing her presence down, against a spirit class's skill):
    // someone the records know (a line in people) and do not show as one of those an ability is bound to has it not
    const known = (who: string) => JSON.stringify({ who, is: 'not said', has: 'Shade spirits', bound: true, such: 'not said', ordinary: false, theirs: true });
    expect(touch.settle(s, read, [known('Nyx')])).toMatchObject({ touched: [{ node: 'r-night' }, { node: 'cold' }] });
    // (Mara has no line: nothing is on record of her, and what she does is more than anyone could: it stays)
    expect(touch.settle(s, read, [known('Mara')])).toMatchObject({ touched: [{ node: 'veil' }, { node: 'r-night' }, { node: 'cold' }] });
    expect(touch.settle(s, read, [known('a shadow')])).toMatchObject({ touched: [{ node: 'veil' }, { node: 'r-night' }, { node: 'cold' }] });
    expect(holderVerdict({ such: 'no', theirs: true }, false)).toBe(false);
    expect(holderVerdict({ such: 'not said', ordinary: true, theirs: true }, false)).toBe(false);
    expect(holderVerdict({ such: 'yes', ordinary: true, bound: true, theirs: true }, true)).toBe(true);
    // an art that can be learned, by someone on record whose line does not list it: as the answer says
    expect(holderVerdict({ such: 'not said', bound: false, ordinary: false, theirs: true }, true)).toBe(true);
    expect(holderVerdict({ such: 'yes', theirs: false }, true)).toBe(false);
    // a check without a usable answer leaves the ability in, and says so
    for (const bad of [null, 'not json', '{"theirs":"yes"}']) expect(touch.settle(s, read, [bad])).toMatchObject({ touched: [{ node: 'veil' }, { node: 'r-night' }, { node: 'cold' }], notes: ['Veil: whether it is the doer\'s was not checked (kept)'] });
    // a reading with nothing to check has no checks, and settles to itself
    const plain = touch.accept(s, step, JSON.stringify({ touched: [{ id: 'r-night', quote: 'It is night' }] }));
    expect((plain as { checks?: unknown }).checks).toBeUndefined();
    expect(touch.settle(s, plain, [])).toEqual(plain);
  });

  it('ST12 in passages: an ability is left out only when every passage that shows it says it is not the doer\'s', () => {
    const s = reduce(hidden(), []);
    const a = 'Mara, a farm girl, holds her breath and keeps her presence down by the barn.', b = 'Nyx the Shade lets her presence fade until nobody in the yard can feel her.';
    const steps = touch.prepareAll(s, { text: a + '\n\n' + b, chars: 90 });
    const read = touch.acceptAll(s, steps, [JSON.stringify({ touched: [{ id: 'veil', quote: 'keeps her presence down' }] }), JSON.stringify({ touched: [{ id: 'veil', quote: 'lets her presence fade' }] })]) as Extract<ReturnType<typeof touch.accept>, { ok: true }>;
    expect(read.touched).toEqual([{ node: 'veil', words: 'keeps her presence down' }]);
    expect(read.checks!.map((c) => inputOf(c).words)).toEqual(['keeps her presence down', 'lets her presence fade']);
    expect(touch.settle(s, read, [JSON.stringify({ theirs: false }), JSON.stringify({ theirs: true })])).toMatchObject({ touched: [{ node: 'veil' }], notes: [] });
    expect(touch.settle(s, read, [JSON.stringify({ theirs: false }), JSON.stringify({ theirs: false })])).toMatchObject({ touched: [] });
    expect(settleHolders([{ node: 'x' }, { node: 'y' }], [{ node: 'x' }, { node: 'x' }, { node: 'y' }], [false, null, false])).toEqual({ touched: [{ node: 'x' }], dropped: ['y'], unasked: ['x'] });
  });
});

describe('设定: a name said not to be meant is asked about by itself', () => {
  it('ST13 one check for each name the reading says is not meant; it stays out only when the check says so too', () => {
    const s = reduce(world(), []);
    const text = 'The cook is so quick that the dockers call her gifted; nobody means it.';
    const step = touch.prepare(s, { text })!;
    // the steps of the reading are made to be answered without thinking first
    expect(step.thinking).toBe('off');
    const read = touch.accept(s, step, JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote: 'call her gifted' }] })) as Extract<ReturnType<typeof touch.accept>, { ok: true }>;
    expect(read.unmeant).toEqual(['gifted']);
    expect(read.checks!.map((c) => [c.task, c.context, c.maxTokens, c.thinking])).toEqual([['touch_check', { node: 'gifted', about: 'meant' }, 400, 'off']]);
    expect(inputOf(read.checks![0])).toEqual({ entry: { name: 'Gifted', what: 'One who has a gift.' }, text, words: 'gifted' });
    expect(touch.settle(s, read, [JSON.stringify({ says: 'a compliment', meant: false })])).toMatchObject({ unmeant: ['gifted'], notes: [] });
    // the check says the text does mean it, or has no usable answer: the name counts
    for (const a of [JSON.stringify({ says: 'she has a gift', meant: true }), null, 'not json']) {
      const r = touch.settle(s, read, [a]) as Extract<ReturnType<typeof touch.accept>, { ok: true }>;
      expect(r.unmeant).toEqual([]);
      expect(r.notes).toEqual(['Gifted: said not to be meant, but asked by itself the text does mean it, or the check gave no answer (it counts)']);
    }
    expect(settleMeant(['a', 'b', 'c'], [{ node: 'a' }, { node: 'a' }, { node: 'b' }], [false, true, false])).toEqual({ unmeant: ['b'], restored: ['a', 'c'] });
  });

  it('ST14 both kinds of check on one reading, each answer read as its own kind; an id written as its whole line is that entry', () => {
    const s = reduce(world(), []);
    const text = 'She plants a thought in the guard, and the dockers call her gifted for it.';
    const step = touch.prepare(s, { text })!;
    const read = touch.accept(s, step, JSON.stringify({ touched: [{ id: 'sway | ability | Suggestion', quote: 'plants a thought in the guard' }], not_meant: [{ id: 'gifted | Gifted | gifted', quote: 'call her gifted' }] })) as Extract<ReturnType<typeof touch.accept>, { ok: true }>;
    expect(read).toMatchObject({ touched: [{ node: 'sway' }], unmeant: ['gifted'], notes: [] });
    expect(read.checks!.map((c) => { const x = c.context as { node: string; about: string }; return { node: x.node, about: x.about }; })).toEqual([{ node: 'sway', about: 'holder' }, { node: 'gifted', about: 'meant' }]);
    expect(touch.settle(s, read, [JSON.stringify({ theirs: false }), JSON.stringify({ meant: true })])).toMatchObject({ touched: [], unmeant: [] });
    expect(touch.settle(s, read, [JSON.stringify({ theirs: true }), JSON.stringify({ meant: false })])).toMatchObject({ touched: [{ node: 'sway' }], unmeant: ['gifted'], notes: [] });
    // an answer of the other kind is no answer
    expect(touch.settle(s, read, [JSON.stringify({ meant: false }), JSON.stringify({ theirs: false })])).toMatchObject({ touched: [{ node: 'sway' }], unmeant: [] });
  });
});

describe('设定: a turn reads what the player\'s message means of the setting (setting_touch)', () => {
  it('SE1 an entry the message does not name reaches the game master and the reviewer whole, is kept with the message, and stays in play', async () => {
    const x = await setup();
    x.model.on('setting_touch', (i) => String(i.text).includes('shoot with'), { touched: [{ id: 'cb-firearms', quote: 'what the patrols shoot with' }] });
    expect(await turn(x, 'I ask the old sailor what the patrols shoot with.', 'He shrugs: rifles, mostly. [T1]')).toBe(true);
    // two requests a turn: the player's message (beside its reading), the reply (beside its review)
    const asked = x.model.tasks('setting_touch');
    expect(asked.map((c) => String(c.input.text).slice(0, 12))).toEqual(['I ask the ol', 'He shrugs: r']);
    expect(Object.keys(asked[0].input)).toEqual(['setting', 'text']);
    expect(JSON.stringify(asked[0].input)).not.toContain('cb-ambush');   // a fight of the story's people is no entry
    expect(Object.keys(asked[1].input)).toEqual(['setting', 'text']);
    // both start alike: one cached start for the two
    const start = (c: (typeof asked)[number]) => { const m = c.messages as { content: string }[]; return m[0].content + m[1].content.slice(0, m[1].content.indexOf('"text"')); };
    expect(start(asked[0])).toBe(start(asked[1]));
    expect(asked[0].input.setting).toEqual(['cb-ordinary | concept | Ordinary person | An untrained adult with no weapon.', 'cb-soldier | concept | Union soldier | A trained fighter with a rifle.', 'cb-firearms | rule | Firearms | A bullet that hits can kill; cover stops it.', 'cb-open-ground | precedent | Gunmen against one unarmed person in the open | An unarmed person alone, caught in the open by gunmen who chose the place, dies.']);
    const n = x.engine.current!.index.pack.setting.nodes.get('cb-firearms')!;
    expect(ctx(x)).toContain(`- Firearms [cb-firearms] (rule; meant by: «what the patrols shoot with»): ${n.text}`);
    expect(JSON.stringify(x.model.tasks('evaluate').at(-1)!.input)).toContain('meant by: «what the patrols shoot with»');
    expect(applied(x, 'user').touched).toEqual([{ node: 'cb-firearms', words: 'what the patrols shoot with' }]);
    expect(applied(x, 'gm').setting).toMatchObject({ named: [{ node: 'cb-firearms', words: 'what the patrols shoot with', meant: true }] });
    // the next message says nothing of it: still in play, and the message is read once
    expect(await turn(x, 'I nod and wait.', 'The sailor lights his pipe. [T2]')).toBe(true);
    expect(ctx(x)).toContain('- Firearms [cb-firearms] (rule; in play since earlier)');
    expect(x.model.tasks('setting_touch').length).toBe(4);
    // writing the reply again reads the new reply, not the message again
    x.model.draft('The sailor says nothing. [T2b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[T2b]'), { scene_end: at(1, 7, 0) });
    expect(await x.engine.runOperation('regenerate')).toBe(true);
    expect(x.model.tasks('setting_touch').slice(4).map((c) => String(c.input.text).slice(0, 10))).toEqual(['The sailor']);
  });

  it('SE1b a long message is read a passage at a time, the passages beside each other, each with a limit that fits it; the readings are one', async () => {
    const x = await setup();
    const p1 = 'I walk the harbour for an hour. ' + 'The gulls wheel over the masts and the nets dry on the quay. '.repeat(18);
    const p2 = 'Then I ask the old sailor what the patrols shoot with. ' + 'He takes his time, as old sailors do, and looks at the water. '.repeat(18);
    x.model.on('setting_touch', (i) => String(i.text).includes('shoot with'), { touched: [{ id: 'cb-firearms', quote: 'what the patrols shoot with' }] });
    expect(await turn(x, p1 + '\n\n' + p2, 'He shrugs: rifles, mostly. [T1]')).toBe(true);
    const asked = x.model.tasks('setting_touch').filter((c) => !String(c.input.text).startsWith('He shrugs'));
    expect(asked.map((c) => String(c.input.text).trim().slice(0, 12))).toEqual(['I walk the h', 'Then I ask t']);
    expect(asked.every((c) => String(c.input.text).length <= 1200)).toBe(true);
    expect(applied(x, 'user').touched).toEqual([{ node: 'cb-firearms', words: 'what the patrols shoot with' }]);
  });

  it('SE1c an ability the message is said to show is checked by a request of its own; one that is not the doer\'s does not come', async () => {
    const mk = async () => {
      const x = makeEngine();
      (x.host as any).persona = () => ({ name: 'Ash', description: 'Ash, a dock worker.' });
      x.model.on('profile', null, PROFILE);
      const raw = demoRaw();
      raw.setting!.nodes!.push({ id: 'cb-veil', kind: 'ability', name: 'Veil', gist: 'A skill of the night spirits: their presence cannot be felt.', text: 'A skill of the night spirits: their presence cannot be felt.', parts: [{ part: 'effect', text: 'Their presence cannot be felt.' }], source_refs: ['example-source'] } as never);
      await x.engine.bind(JSON.stringify(raw), { startTick: tick(1, 6, 0), mode: 'new' });
      await x.engine.reconcile('test');
      x.model.on('setting_touch', (i) => String(i.text).includes('presence down'), { touched: [{ id: 'cb-veil', quote: 'keep my presence down' }] });
      return x;
    };
    const x = await mk();
    x.model.on('setting_holder', null, { who: 'I', is: 'a dock worker', has: 'night spirits', ordinary: true, theirs: false });
    expect(await turn(x, 'I hold my breath and keep my presence down behind the crates.', 'Nobody looks your way. [T1]')).toBe(true);
    const asked = x.model.tasks('setting_holder');
    expect(asked.map((c) => [c.input.ability, c.input.words])).toEqual([[{ name: 'Veil', what: 'A skill of the night spirits: their presence cannot be felt.' }, 'keep my presence down']]);
    expect(applied(x, 'user').touched).toBeUndefined();
    expect(ctx(x)).not.toContain('Veil');
    // the doer's: it comes, as before
    const y = await mk();
    y.model.on('setting_holder', null, { theirs: true });
    expect(await turn(y, 'I hold my breath and keep my presence down behind the crates.', 'Nobody looks your way. [T1]')).toBe(true);
    expect(applied(y, 'user').touched).toEqual([{ node: 'cb-veil', words: 'keep my presence down' }]);
    expect(ctx(y)).toContain('Veil');
    // a check that fails costs nothing: the ability stays
    const z = await mk();
    z.model.failTask.setting_holder = 99;
    expect(await turn(z, 'I hold my breath and keep my presence down behind the crates.', 'Nobody looks your way. [T1]')).toBe(true);
    expect(applied(z, 'user').touched).toEqual([{ node: 'cb-veil', words: 'keep my presence down' }]);
  });

  it('SE2 what the model gives that was not offered, or with words the message does not have, is left out and noted', async () => {
    const x = await setup();
    x.model.on('setting_touch', null, { touched: [{ id: 'cb-firearms', quote: 'the patrols fire their rifles' }, { id: 'cb-cannon', quote: 'the harbor' }] });
    expect(await turn(x, 'I look around the harbor.', 'The harbor at dawn. [T3]')).toBe(true);
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
    expect(applied(x, 'user').touched).toBeUndefined();
    expect(applied(x, 'user').warnings).toEqual(expect.arrayContaining(['setting: "cb-firearms" left out (words not in the text)', 'setting: "cb-cannon" left out (not offered)']));
    // (an id that is in no list is asked about once, in the same conversation: the message's request, its follow-up, the reply's request and its follow-up)
    expect(x.model.tasks('setting_touch').map((c) => (c.messages as unknown[]).length)).toEqual([2, 4, 2, 4]);
  });

  it('SE2b an id written from the name of the entry instead of copied is asked about once, and the entry it meant is taken', async () => {
    const x = await setup();
    x.model.on('setting_touch', (i) => String(i.text).includes('shoot with'), { touched: [{ id: 'cb-firearms', quote: 'what the patrols shoot with' }] });
    x.model.on('setting_touch', (i) => String(i.text).includes('shoot with'), { touched: [{ id: 'firearms-rule', quote: 'what the patrols shoot with' }] }, true);
    expect(await turn(x, 'I ask the old sailor what the patrols shoot with.', 'He shrugs: rifles, mostly. [T3b]')).toBe(true);
    const asked = x.model.tasks('setting_touch').filter((c) => String(c.input.text).includes('shoot with'));
    expect(asked.length).toBe(2);
    expect((asked[1].messages as { role: string; content: string }[]).slice(2).map((m) => m.role)).toEqual(['assistant', 'user']);
    expect((asked[1].messages as { content: string }[])[3].content).toContain('"firearms-rule"');
    expect(applied(x, 'user').touched).toEqual([{ node: 'cb-firearms', words: 'what the patrols shoot with' }]);
    expect(applied(x, 'user').warnings.filter((w) => w.startsWith('setting:'))).toEqual([]);
  });

  it('SE3 a failed request costs the turn nothing but what it would have added; the option that turns the setting off sends none', async () => {
    const x = await setup();
    x.model.failTask.setting_touch = 99;
    expect(await turn(x, 'I ask the old sailor what firearms the patrols carry.', 'Rifles, mostly; firearms are for the Union. [T4]')).toBe(true);
    // what the message names outright is there all the same
    expect(ctx(x)).toContain('(rule; named: «firearms»)');
    expect(applied(x, 'user').warnings.some((w) => w.startsWith('setting: what the text means of the setting without naming it was not read'))).toBe(true);
    const y = await setup({ settingInPlay: false });
    await turn(y, 'I ask the old sailor what the patrols shoot with.', 'Rifles. [T5]');
    expect(y.model.tasks('setting_touch').length).toBe(0);
  });

  it('SE4 the reply is read the same way: what it shows without the name is in play for the next turn; a name that is only a word there is not', async () => {
    const x = await setup();
    // the reply shows firearms at work and never writes the word
    x.model.on('setting_touch', (i) => String(i.text).includes('levels its rifles'), { touched: [{ id: 'cb-firearms', quote: 'levels its rifles and shoots' }] });
    expect(await turn(x, 'I look around the harbor.', 'A patrol levels its rifles and shoots into the air. [T6]')).toBe(true);
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
    expect(applied(x, 'gm').setting).toMatchObject({ named: [], raised: ['cb-firearms'] });
    expect(await turn(x, 'I duck behind a crate.', 'Splinters fly. [T7]')).toBe(true);
    expect(ctx(x)).toContain('- Firearms [cb-firearms] (rule; in play since earlier)');
    // the reply writes the word, as a nickname: nothing is raised by it
    const y = await setup();
    y.model.on('setting_touch', (i) => String(i.text).includes('the cook'), { touched: [], not_meant: [{ id: 'cb-firearms', quote: 'is what they call the cook' }] });
    expect(await turn(y, 'I look around the harbor.', 'He laughs: "Firearms" is what they call the cook. [T8]')).toBe(true);
    expect(applied(y, 'gm').setting).toBeUndefined();
    expect(await turn(y, 'I nod.', 'The cook waves. [T9]')).toBe(true);
    expect(ctx(y)).not.toContain('SETTING IN PLAY');
    // and in the player's message: the name written as a word of another meaning brings nothing
    const z = await setup();
    z.model.on('setting_touch', (i) => String(i.text).includes('nickname'), { touched: [], not_meant: [{ id: 'cb-firearms', quote: 'the nickname of the cook' }] });
    expect(await turn(z, 'I ask why "Firearms" is the nickname of the cook.', 'He laughs. [T10]')).toBe(true);
    expect(ctx(z)).not.toContain('SETTING IN PLAY');
    expect(applied(z, 'user').unmeant).toEqual(['cb-firearms']);
    expect(z.model.tasks('setting_meant').map((c) => c.input)).toEqual([{ entry: { name: 'Firearms', what: expect.any(String) }, text: 'I ask why "Firearms" is the nickname of the cook.', words: 'firearms' }]);
  });

  it('SE1d a name the reading calls not meant counts when, asked by itself, the text does mean it, and when the check fails', async () => {
    for (const how of ['meant', 'fails']) {
      const x = await setup();
      x.model.on('setting_touch', (i) => String(i.text).includes('Firearms'), { touched: [], not_meant: [{ id: 'cb-firearms', quote: 'ask about Firearms' }] });
      if (how === 'meant') x.model.on('setting_meant', null, { says: 'the guns of the patrols', meant: true }); else x.model.failTask.setting_meant = 99;
      expect(await turn(x, 'I ask about Firearms on this coast.', 'He shrugs. [T1]')).toBe(true);
      expect(applied(x, 'user').unmeant || []).toEqual([]);
      expect(ctx(x)).toContain('Firearms [cb-firearms]');
    }
  });
});
