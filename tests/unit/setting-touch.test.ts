// 设定: what a text brings into play of the setting without naming it (kernel/setting-touch.ts, the touch step;
// src/core/setting/touch.ts in a turn). The model says which entries; the code keeps what was offered, with words that
// stand in the text.
import { describe, expect, it } from 'vitest';
import { createWorld, query, reduce, touch } from '../../src/core/kernel/api';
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
    node('duel', 'precedent', 'The duel at the ford', 'Two of them fought at the ford; the one who hid her gift won.', 'Two fought at the ford in fog; the one who hid her gift until the end won.'),
    node('siege', 'precedent', 'The siege of the mill', 'Forty tanners starved out a miller.', 'Forty tanners starved out a miller for a month.'),
  ], links: [{ from: 'sway', to: 'r-hide', label: 'is bound by' }, { from: 'gifted', to: 'r-two', label: 'is bound by' }, { from: 'duel', to: 'gifted', label: 'was between' }, { from: 'siege', to: 'gifted', label: 'had one of' }] },
  entities: [
    { id: 'rook', name: 'Rook', kind: 'person', aspects: { abilities: [{ id: 'iron-skin', name: 'Iron skin', gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', source_refs: [] }] } },
    { id: 'mara', name: 'Mara', kind: 'person' },
  ] } as never);
const inputOf = (step: { messages: { content: string }[] }) => JSON.parse(step.messages[1].content.slice(step.messages[1].content.indexOf('{')));

describe('设定: the touch step (what a text means of the setting without naming it)', () => {
  it('ST1 the request: every entry that is the world\'s own, then what those in the scene have, then the text; the list is the same for every text', () => {
    const s = reduce(world(), []);
    const a = inputOf(touch.prepare(s, { text: 'She plants a thought in the guard.', fights: 0 })!);
    expect(Object.keys(a)).toEqual(['setting', 'text']);
    expect(a.setting).toEqual(['sway | ability | Suggestion | Planting a thought in another mind.', 'r-hide | rule | Secrecy | A gift shown to the giftless is punished.', 'gifted | concept | Gifted | One who has a gift.', 'r-two | rule | No second gift | A second gift kills.']);
    // what belongs to someone: only where they are (given, or spoken of)
    const b = inputOf(touch.prepare(s, { text: 'Blades break on him.', owners: ['rook'], fights: 0 })!);
    expect(Object.keys(b)).toEqual(['setting', 'theirs', 'text']);
    expect(b.theirs).toEqual(['iron-skin | of Rook | Iron skin | His skin turns to iron.']);
    expect(inputOf(touch.prepare(s, { text: 'Blades break on Rook.' })!).theirs).toEqual(b.theirs);
    // (the fights that may bear on the text stand after them, before the text)
    expect(Object.keys(inputOf(touch.prepare(s, { text: 'Blades break on Rook at the ford.' })!))).toEqual(['setting', 'theirs', 'fights', 'text']);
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

  it('ST4 a fight of the story comes to a reading by what is written only when it is touched, never for linking to a name', () => {
    const s = reduce(world(), []);
    // both fights are a case of "gifted": naming it brings neither (it was the first of the file)
    const named = query.inPlay(s, { texts: ['The gifted gather at dusk.'] });
    expect(named.nodes.map((n) => n.id).sort()).toEqual(['gifted', 'r-two']);
    const r = query.inPlay(s, { texts: ['The gifted gather at dusk.'], touched: [{ node: 'duel', words: 'gather at dusk' }] });
    expect(r.nodes.find((n) => n.id === 'duel')).toMatchObject({ kind: 'precedent', full: true, tie: { how: 'meant', words: 'gather at dusk' } });
    expect(r.nodes.some((n) => n.id === 'siege')).toBe(false);
    // the walk itself still goes inward to them for a caller that asks (query.reach)
    expect(query.reach(s, { from: ['gifted'], inward: true }).nodes.map((n) => n.id)).toEqual(expect.arrayContaining(['duel', 'siege']));
  });

  it('ST5 the fights offered: those most like the text, a case of what it names or told in its words; how many is the caller\'s', () => {
    const s = reduce(world(), []);
    const fights = (text: string, n?: number) => inputOf(touch.prepare(s, { text, ...(n === undefined ? {} : { fights: n }) })!).fights;
    expect(fights('The gifted meet at the ford in the fog.')).toEqual(['duel | The duel at the ford | Two of them fought at the ford; the one who hid her gift won.', 'siege | The siege of the mill | Forty tanners starved out a miller.']);
    expect(fights('The gifted meet at the ford in the fog.', 1)).toEqual(['duel | The duel at the ford | Two of them fought at the ford; the one who hid her gift won.']);
    expect(fights('The gifted meet at the ford in the fog.', 0)).toBeUndefined();
    // told in the text's words, though it names nothing
    expect(fights('A miller, starved for a month.')![0]).toMatch(/^siege /);
    expect(fights('Zzz qqq.')).toBeUndefined();
    expect(() => touch.prepare(s, { text: 'x', fights: -1 })).toThrow(/fights/);
    // a fight is offered, and taken, like an entry
    const step = touch.prepare(s, { text: 'The gifted meet at the ford in the fog.' })!;
    expect(touch.accept(s, step, JSON.stringify({ touched: [{ id: 'duel', quote: 'meet at the ford in the fog' }] }))).toMatchObject({ ok: true, touched: [{ node: 'duel', words: 'meet at the ford in the fog' }], notes: [] });
  });

  it('ST6 a name is also an ordinary word: the names found are shown, and one said to stand there with another meaning is not named', () => {
    const s = reduce(world(), []);
    const text = 'The cook is so quick that the dockers call her gifted; nobody means it.';
    const step = touch.prepare(s, { text, fights: 0 })!;
    expect(inputOf(step).named).toEqual(['gifted | Gifted | gifted']);
    expect(Object.keys(inputOf(step))).toEqual(['setting', 'named', 'text']);
    const r = touch.accept(s, step, JSON.stringify({ touched: [], not_meant: [{ id: 'gifted', quote: 'the dockers call her gifted; nobody means it' }, { id: 'sway', quote: 'The cook' }, { id: 'gifted', quote: 'she is one of the gifted' }] }));
    expect(r).toMatchObject({ ok: true, touched: [], unmeant: ['gifted'], notes: ['Suggestion: said not to be meant, but the text does not name it (ignored)', 'Gifted: the words given for it are not in the text (left out)'] });
    expect(query.inPlay(s, { texts: [text] }).named.map((n) => n.node)).toEqual(['gifted']);
    expect(query.inPlay(s, { texts: [text], unmeant: ['gifted'] })).toMatchObject({ nodes: [], named: [] });
    // a name the model repeats in touched is still the name (named, not meant); said both ways, it is meant
    const both = touch.accept(s, step, JSON.stringify({ touched: [{ id: 'gifted', quote: 'call her gifted' }], not_meant: [{ id: 'gifted', quote: 'nobody means it' }] }));
    expect(both).toMatchObject({ ok: true, touched: [], unmeant: [] });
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

describe('设定: a turn reads what the player\'s message means of the setting (setting_touch)', () => {
  it('SE1 an entry the message does not name reaches the game master and the reviewer whole, is kept with the message, and stays in play', async () => {
    const x = await setup();
    x.model.on('setting_touch', (i) => String(i.text).includes('shoot with'), { touched: [{ id: 'cb-firearms', quote: 'what the patrols shoot with' }] });
    expect(await turn(x, 'I ask the old sailor what the patrols shoot with.', 'He shrugs: rifles, mostly. [T1]')).toBe(true);
    // two requests a turn: the player's message (beside its reading), the reply (beside its review, no fights offered)
    const asked = x.model.tasks('setting_touch');
    expect(asked.map((c) => String(c.input.text).slice(0, 12))).toEqual(['I ask the ol', 'He shrugs: r']);
    expect(Object.keys(asked[0].input)).toEqual(['setting', 'fights', 'text']);
    expect(asked[0].input.fights).toEqual(['cb-ambush | Ambush of Mira | Council gunmen killed Mira on the harbor road.']);
    expect(Object.keys(asked[1].input)).toEqual(['setting', 'text']);
    // both start alike: one cached start for the two
    const start = (c: (typeof asked)[number]) => { const m = c.messages as { content: string }[]; return m[0].content + m[1].content.slice(0, m[1].content.indexOf('"fights"') > 0 ? m[1].content.indexOf('"fights"') : m[1].content.indexOf('"text"')); };
    expect(start(asked[0])).toBe(start(asked[1]));
    expect(asked[0].input.setting).toEqual(['cb-ordinary | concept | Ordinary person | An untrained adult with no weapon.', 'cb-soldier | concept | Union soldier | A trained fighter with a rifle.', 'cb-firearms | rule | Firearms | A bullet that hits can kill; cover stops it.']);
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
  });
});
