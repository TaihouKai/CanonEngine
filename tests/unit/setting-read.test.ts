// 设定: the setting graph read by what a text names, in any turn (src/core/setting; kernel namedInText and the
// walk's `inward`).
import { describe, expect, it } from 'vitest';
import { createWorld, query, reduce } from '../../src/core/kernel/api';
import { makeEngine, tick, at } from './fake';
import { demoRaw } from './helpers';
import { settingInPlay } from '../../src/core/setting';

const world = () => createWorld({
  predicates: [],
  setting: { basis: 'Gifts and steel.', nodes: [
    { id: 'gift', kind: 'concept', name: 'Gift (born power)', gist: 'A power one is born with.', text: 'A power one is born with; nobody has two.', source_refs: [] },
    { id: 'gifted', kind: 'concept', name: 'Gifted', gist: 'One who has a gift.', text: 'One who has a gift.', source_refs: [] },
    { id: 'r-two', kind: 'rule', name: 'No second gift', gist: 'A second gift kills.', text: 'Whoever is given a second gift dies of it.', source_refs: [] },
    { id: 'r-metal', kind: 'rule', name: 'Metal carries lightning', gist: 'Lightning passes through metal.', text: 'Lightning passes through any metal.', source_refs: [] },
    { id: 'ox', kind: 'ability', name: 'Ox', gist: 'The strength of an ox.', text: 'The strength of an ox, for an hour.', source_refs: [] },
    { id: 'p1', kind: 'fight', name: 'Gift duel', gist: 'Two gifted fought.', text: 'Two gifted fought.', who: ['rook'], source_refs: [] },
    { id: 'p2', kind: 'precedent', name: 'A second gift given to a healer', gist: 'A healer given a second gift died within the day.', text: 'A healer was given a second gift by force and died within the day; the first gift did not protect her. In the original: the healer of the ford.', source_refs: [] },
    { id: 'storm', kind: 'ability', name: '雷击', gist: '召来雷电。', text: '召来雷电。', source_refs: [] },
    { id: 'storm-big', kind: 'ability', name: '大雷击', gist: '更大的雷电。', text: '更大的雷电。', source_refs: [] },
    { id: 'r-relic', kind: 'rule', name: '宝具与真名解放', aliases: ['宝具', '真名解放', 'relic'], gist: '说出真名才能放出宝具。', text: '宝具要说出真名才能放出全部的力量。', source_refs: [] },
  ], links: [{ from: 'gift', to: 'r-two', label: 'is bound by' }, { from: 'gifted', to: 'gift', label: 'has' }, { from: 'iron-skin', to: 'r-metal', label: 'is subject to' }, { from: 'r-two', to: 'ox', label: 'spares' }, { from: 'p2', to: 'r-two', label: 'a case of' }] },
  entities: [
    { id: 'rook', name: 'Rook', kind: 'person', aspects: { abilities: [{ id: 'iron-skin', name: 'Iron skin', gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', parts: [{ part: 'effect', text: 'Blades do not cut him.' }], source_refs: [] }] } },
    { id: 'guild', name: 'the Tanners', aliases: ['Tanners\' Guild'], kind: 'organization', aspects: { fighting: { gist: 'Forty men with knives.', text: 'Forty men with flensing knives; they fight in a pack.' } } },
  ] } as never);

describe('设定: what a text names of the setting graph', () => {
  it('SR1 query.named: names found in the text, in its order; a form in brackets counts; a short or embedded word does not', () => {
    const s = reduce(world(), []);
    const n = (text: string, owners: string[] = []) => query.named(s, { text, owners }).map((x) => x.node);
    expect(query.named(s, { text: 'She has a born power, they say: no second gift for her.' })).toEqual([
      { node: 'gift', name: 'Gift (born power)', words: 'born power' }, { node: 'r-two', name: 'No second gift', words: 'no second gift' }]);
    // "gift" inside "no second gift" is that rule's name, not the concept; standing by itself elsewhere it is
    expect(n('No second gift.')).toEqual(['r-two']);
    expect(n('No second gift — and what is a gift?')).toEqual(['r-two', 'gift']);
    // a word written in letters stands as a word of its own; two letters are no name
    expect(n('The gifted boy.')).toEqual(['gifted']);
    expect(n('He ran like an ox.')).toEqual([]);
    expect(n('An oxcart; a box.')).toEqual([]);
    // a script written without spaces: the name where it stands, the longer name over the one inside it
    expect(n('他使出了雷击。')).toEqual(['storm']);
    expect(n('他使出了大雷击。')).toEqual(['storm-big']);
    // precedents are not named; nothing named, nothing found
    expect(n('The gift duel of last year.')).toEqual(['gift']);
    expect(n('Bread and rain.')).toEqual([]);
    expect(() => query.named(s, { text: 'x', owners: ['nobody'] })).toThrow();
  });

  it('SR1b a node is named by its other names too (aliases): a name the story never writes whole', () => {
    const s = reduce(world(), []);
    expect(query.named(s, { text: '她解放宝具。' })).toEqual([{ node: 'r-relic', name: '宝具与真名解放', words: '宝具' }]);
    expect(query.named(s, { text: '真名解放之后呢？' }).map((x) => x.words)).toEqual(['真名解放']);
    expect(query.named(s, { text: '宝具与真名解放，一回事。' }).map((x) => x.words)).toEqual(['宝具与真名解放']);
    // an alias in letters stands as a word, like a name
    expect(query.named(s, { text: 'A relic of the old war.' }).map((x) => x.node)).toEqual(['r-relic']);
    expect(query.named(s, { text: 'The derelict hull.' })).toEqual([]);
  });

  it('SR2 what belongs to one entity is named only where that entity is in play', () => {
    const s = reduce(world(), []);
    const n = (text: string, owners: string[] = []) => query.named(s, { text, owners }).map((x) => x.node);
    expect(n('His iron skin held.')).toEqual([]);
    expect(n('His iron skin held.', ['rook'])).toEqual(['iron-skin']);
    // an organization that is a node itself: by its name or an alias
    expect(n('The Tanners\' Guild came.', ['guild'])).toEqual(['guild']);
    expect(n('The Tanners\' Guild came.')).toEqual([]);
  });

  it('SR3 query.reach inward: from a named node, what it links to and what links to it (one step, marked)', () => {
    const s = reduce(world(), []);
    const r = query.reach(s, { from: ['gift'], maxDepth: 2, fullDepth: 1, inward: true });
    expect(r.nodes.map((x) => [x.id, x.depth, x.full, x.inward ?? false, x.through])).toEqual([
      ['gift', 1, true, false, { from: 'gift', label: null }],
      ['r-two', 2, false, false, { from: 'gift', label: 'is bound by' }],
      ['gifted', 2, false, true, { from: 'gift', label: 'has' }],
    ]);
    // without it, the walk as a fight has it; and nothing inward of an entity
    expect(query.reach(s, { from: ['gift'], maxDepth: 2 }).nodes.map((x) => x.id)).toEqual(['gift', 'r-two']);
    expect(query.reach(s, { from: ['rook'], maxDepth: 2, inward: true }).nodes.map((x) => x.id)).toEqual(['iron-skin', 'r-metal', 'p1']);
    // only from the starts listed; and never into what belongs to one entity (Rook's iron skin links to the rule)
    expect(query.reach(s, { from: ['gift', 'r-two'], maxDepth: 2, inward: ['r-two'] }).nodes.map((x) => [x.id, x.inward ?? false])).toEqual([['gift', false], ['r-two', false], ['p2', false], ['ox', false]]);
    // (the precedent of the rule comes with it: whole, since all it is a case of is in play)
    expect(query.reach(s, { from: ['r-two'], maxDepth: 2, fullDepth: 1 }).nodes.map((x) => [x.id, x.full, x.caseOf ?? null, x.through])).toEqual([['r-two', true, null, { from: 'r-two', label: null }], ['p2', true, ['r-two'], { from: 'r-two', label: 'a case of' }], ['ox', false, null, { from: 'r-two', label: 'spares' }]]);
    expect(query.reach(s, { from: ['r-metal'], maxDepth: 2, inward: true }).nodes.map((x) => x.id)).toEqual(['r-metal']);
    // what is reached along the links comes before what is reached against them
    expect(query.reach(s, { from: ['gift', 'r-two'], maxDepth: 2, inward: true, chars: 200 }).left.at(-1)).toBe('gifted');
    // a node reached both ways is told the way the link runs
    expect(query.reach(s, { from: ['r-two', 'gift'], maxDepth: 2, inward: true }).nodes.find((x) => x.id === 'gift')).toMatchObject({ depth: 1 });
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
const review = (x: X) => JSON.stringify(x.model.tasks('evaluate').at(-1)!.input);
const kept = (x: X) => x.engine.current!.replay.applied.filter((a) => a.interp.role === 'gm').at(-1)!.interp.setting;

describe('设定: the whole reading is the kernel\'s (query.inPlay, query.inPlayAfter)', () => {
  const st = () => reduce(world(), [{ type: 'link', at: 0, who: 'rook', node: 'gifted', label: 'is' }] as never);

  it('SK1 inPlay: the named whole, what they are tied to as gists, what those acting are, each with why it is there', () => {
    const s = st();
    const r = query.inPlay(s, { texts: ['Rook asks about the born power.'] });
    expect(r.named).toEqual([{ node: 'gift', name: 'Gift (born power)', words: 'born power' }]);
    const tie = Object.fromEntries(r.nodes.map((n) => [n.id, n.tie]));
    expect(tie.gift).toEqual({ how: 'named', words: 'born power' });
    expect(tie['r-two']).toEqual({ how: 'link', from: 'gift', label: 'is bound by' });
    // Rook is spoken of: what he is comes as a gist (it links to the gift: reached that way first, or as what he is)
    expect(r.nodes.find((n) => n.id === 'gift')).toMatchObject({ full: true, text: 'A power one is born with; nobody has two.' });
    expect(r.nodes.find((n) => n.id === 'gifted')).toMatchObject({ full: false, tie: { how: 'is', who: 'rook', label: 'is' } });
    expect(r.nodes.find((n) => n.id === 'gifted')).not.toHaveProperty('text');
    expect(r.are).toEqual([{ node: 'gifted', who: 'rook' }]);
    // actors: acting whatever the texts say
    expect(query.inPlay(s, { texts: ['What of the born power?'] }).are).toEqual([]);
    expect(query.inPlay(s, { texts: ['What of the born power?'], actors: ['rook'] }).are).toEqual([{ node: 'gifted', who: 'rook' }]);
    // nothing named: nothing, whoever acts
    expect(query.inPlay(s, { texts: ['Bread and rain.'], actors: ['rook'] })).toEqual({ nodes: [], named: [], carried: [], are: [], left: [], chars: 0 });
  });

  it('SK2 inPlay: the budget, and how many things a reading starts from, are the caller\'s', () => {
    const s = st();
    const text = 'A born power, the gifted, 雷击, 宝具.';
    const all = query.inPlay(s, { texts: [text] });
    expect(all.named.map((n) => n.node)).toEqual(['gift', 'gifted', 'storm', 'r-relic']);
    expect(query.inPlay(s, { texts: [text], most: 2 }).named.map((n) => n.node)).toEqual(['gift', 'gifted']);
    // carried things fill what the named leave, the least idle first
    const c = query.inPlay(s, { texts: ['A born power.'], carried: [{ node: 'storm', idle: 2 }, { node: 'ox', idle: 0 }], most: 2 });
    expect(c.carried).toEqual([{ node: 'ox', idle: 0 }]);
    expect(c.nodes.find((n) => n.id === 'ox')!.tie).toEqual({ how: 'carried' });
    expect(query.inPlay(s, { texts: ['Nothing named.'], carried: [{ node: 'storm', idle: 1 }] }).nodes.map((n) => n.id)).toEqual(['storm']);
    const tight = query.inPlay(s, { texts: [text], chars: all.chars - 1 });
    expect(tight.left.length).toBeGreaterThan(0);
    expect(tight.chars).toBeLessThan(all.chars);
    expect(query.inPlay(s, { texts: [text], chars: null }).left).toEqual([]);
    for (const bad of [{ texts: 'x' }, { texts: ['x'], most: 0 }, { texts: ['x'], chars: 0 }, { texts: ['x'], owners: ['nobody'] }, { texts: ['x'], carried: [{ node: 'nothing', idle: 0 }] }]) expect(() => query.inPlay(s, bad as never)).toThrow();
  });

  it('SK3 inPlayAfter: what was named stays; what was carried, until so many replies have not named it; what a reply raises, one turn', () => {
    const s = st();
    expect(query.inPlayAfter(s, { named: ['gift'], turns: 3 })).toEqual([{ node: 'gift', idle: 0 }]);
    expect(query.inPlayAfter(s, { named: [], carried: [{ node: 'gift', idle: 0 }, { node: 'ox', idle: 2 }], turns: 3 })).toEqual([{ node: 'gift', idle: 1 }]);
    expect(query.inPlayAfter(s, { named: [], carried: [{ node: 'ox', idle: 2 }], again: ['ox'], turns: 3 })).toEqual([{ node: 'ox', idle: 0 }]);
    expect(query.inPlayAfter(s, { named: ['gift'], raised: ['storm', 'gift'], turns: 3 })).toEqual([{ node: 'gift', idle: 0 }, { node: 'storm', idle: 2 }]);
    expect(query.inPlayAfter(s, { named: ['gift'], raised: ['storm'], turns: 0 })).toEqual([]);
    // a whole round: read, reply, read again without the name
    const first = query.inPlay(s, { texts: ['A born power.'] });
    const next = query.inPlay(s, { texts: ['And then?'], carried: query.inPlayAfter(s, { named: first.named.map((n) => n.node), turns: 3 }) });
    expect(next.nodes.find((n) => n.id === 'gift')).toMatchObject({ full: true, tie: { how: 'carried' } });
    for (const bad of [{ named: ['nothing'], turns: 3 }, { named: [], turns: -1 }, { named: [] }]) expect(() => query.inPlayAfter(s, bad as never)).toThrow();
  });
});

describe('设定: a turn that names something of the setting gets that part of the graph', () => {
  it('SR4 outside any fight: the game master and the reviewer get the node named, whole, and what it is tied to; the turn keeps what was read', async () => {
    const x = await setup();
    expect(await turn(x, 'I ask the old sailor what firearms the patrols carry.', 'He shrugs: rifles, mostly; firearms are for the Union. [S1]')).toBe(true);
    const c = ctx(x);
    expect(c).toContain('SETTING IN PLAY');
    const node = x.engine.current!.index.pack.setting.nodes.get('cb-firearms')!;
    expect(c).toContain(`- Firearms [cb-firearms] (rule; named: «firearms»): ${node.text}`);
    expect(c).not.toContain('For the review:');
    expect(review(x)).toContain('SETTING IN PLAY');
    expect(review(x)).toContain('For the review:');
    expect(kept(x)).toMatchObject({ named: [{ node: 'cb-firearms', words: 'firearms' }], left: [], used: ['cb-firearms'] });
    expect(kept(x)!.nodes[0]).toEqual({ id: 'cb-firearms', depth: 1, from: 'cb-firearms' });
    // the inspector's view of it: names for the ids, ✓ where the reply names the thing too
    expect(x.engine.settingReads()).toMatchObject([{ named: [{ id: 'cb-firearms', name: 'Firearms', kind: 'rule', words: 'firearms', used: true }], are: [], left: [] }]);
    // no request beyond those of any turn
    expect(x.model.tasks('combat').length + x.model.tasks('combat_fill').length + x.model.tasks('combat_who').length).toBe(0);
  });

  it('SR5 a turn that names nothing gets nothing; what one person has, only where that person is; the option turns it off', async () => {
    const x = await setup();
    await turn(x, 'I look around the harbor.', 'The harbor at dawn. [S2]');
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
    expect(review(x)).not.toContain('SETTING IN PLAY');
    expect(kept(x)).toBeUndefined();
    await turn(x, 'I think about emergency care for a while.', 'You think. [S3]');
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
    await turn(x, 'I ask Mira to show me her emergency care.', 'Mira opens her bag. [S4]');
    expect(ctx(x)).toMatch(/- Emergency care \[[^\]]+\] \(ability of Mira[^;]*; named: «emergency care»\)/);
    expect(kept(x)!.used).toEqual([]);
    const y = await setup({ settingInPlay: false });
    await turn(y, 'I ask the old sailor what firearms the patrols carry.', 'Rifles. [S5]');
    expect(ctx(y)).not.toContain('SETTING IN PLAY');
    expect(JSON.stringify(y.model.tasks('evaluate').at(-1)!.input)).not.toContain('SETTING IN PLAY');
  });

  it('SR5b what was named stays in play for the turns that follow, until a few replies in a row have not named it', async () => {
    const x = await setup();
    await turn(x, 'I ask the old sailor what firearms the patrols carry.', 'Rifles, mostly. [S6]');
    await turn(x, 'I look closer at the one on his shoulder.', 'An old bolt-action. [S7]');
    expect(ctx(x)).toMatch(/- Firearms \[cb-firearms\] \(rule; in play since earlier\)/);
    expect(review(x)).toContain('in play since earlier');
    expect(kept(x)).toMatchObject({ named: [], carried: [{ node: 'cb-firearms', idle: 0 }] });
    expect(x.engine.settingReads()[0]).toMatchObject({ named: [], carried: [{ id: 'cb-firearms' }] });
    // a reply that names it itself keeps it in play
    await turn(x, 'I nod.', 'He pats the stock: firearms like this outlast their owners. [S8]');
    expect(kept(x)).toMatchObject({ carried: [{ node: 'cb-firearms', idle: 1 }], used: ['cb-firearms'] });
    await turn(x, 'I smile.', 'He smiles back. [S9]');
    expect(kept(x)).toMatchObject({ carried: [{ node: 'cb-firearms', idle: 0 }], used: [] });
    // three replies in a row without it: gone
    await turn(x, 'I wait.', 'The tide comes in. [S10]');
    await turn(x, 'I wait more.', 'Gulls. [S11]');
    expect(kept(x)).toMatchObject({ carried: [{ node: 'cb-firearms', idle: 2 }] });
    await turn(x, 'I go on waiting.', 'Nothing. [S12]');
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
    expect(kept(x)).toBeUndefined();
  });

  it('SR5c what the reply itself brings up by name is in play for the next turn, and only that one unless named again', async () => {
    const x = await setup();
    await turn(x, 'I look around the harbor.', 'A patrol passes, firearms slung on their backs. [R1]');
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
    expect(kept(x)).toMatchObject({ named: [], nodes: [], raised: ['cb-firearms'] });
    expect(x.engine.settingReads()[0]).toMatchObject({ named: [], raised: [{ id: 'cb-firearms', name: 'Firearms' }] });
    await turn(x, 'I follow them at a distance.', 'They turn into the customs yard. [R2]');
    expect(ctx(x)).toMatch(/- Firearms \[cb-firearms\] \(rule; in play since earlier\)/);
    await turn(x, 'I wait outside.', 'Nobody comes out. [R3]');
    expect(ctx(x)).not.toContain('SETTING IN PLAY');
  });

  it('SR6 the budget: what does not fit is left out and told', async () => {
    const x = await setup();
    const index = x.engine.current!.index;
    const all = settingInPlay(index, { texts: ['An ordinary person against a Union soldier with firearms.'], owners: [] })!;
    expect(all.read.named.map((n) => n.node)).toEqual(['cb-ordinary', 'cb-soldier', 'cb-firearms']);
    expect(all.read.left).toEqual([]);
    const tight = settingInPlay(index, { texts: ['An ordinary person against a Union soldier with firearms.'], owners: [], settings: { budgetChars: all.read.chars - 1 } })!;
    expect(tight.read.left.length).toBeGreaterThan(0);
    expect(tight.read.nodes.length + tight.read.left.length).toBe(all.read.nodes.length);
    expect(settingInPlay(index, { texts: ['Bread and rain.'], owners: [] })).toBeNull();
  });

  it('SR6b the section says a premise with the entry, whole or as a line', async () => {
    const x = await setup();
    const index = x.engine.current!.index;
    const N = index.pack.setting.nodes;
    N.set('cb-firearms', { ...N.get('cb-firearms')!, premise: 'There is powder to be had.' });
    try {
      const whole = settingInPlay(index, { texts: ['Firearms.'], owners: [] })!;
      expect(whole.section).toMatch(/- Firearms \[cb-firearms\] \(rule; named: «firearms»\): .*\(holds only where: There is powder to be had\.\)/);
      expect(whole.section).toMatch(/An entry with a premise \("holds only where: …"\) does not hold everywhere/);
      const line = settingInPlay(index, { texts: ['A Union soldier.'], owners: [] })!;
      expect(line.section).toMatch(/- Firearms \[cb-firearms\] \(rule; [^)]*→ Firearms\): [^\n]*\(holds only where: There is powder to be had\.\)/);
    } finally { N.set('cb-firearms', (({ premise: _p, ...n }) => n)(N.get('cb-firearms')!)); }
  });

  it('SR7 with what is named goes what those acting are, and the rules that kind comes under — not their abilities, not the rest', async () => {
    const raw = demoRaw() as any;
    raw.setting.nodes.push({ id: 'cb-medic', kind: 'concept', name: 'Field medic', gist: 'Trained to treat wounds.', text: 'Trained to treat wounds under fire.', generated: true, source_refs: [] },
      { id: 'cb-oath', kind: 'rule', name: 'Medic oath', gist: 'A medic carries no weapon.', text: 'A medic who takes up a weapon loses the protection of the mark.', generated: true, source_refs: [] });
    raw.setting.links.push({ from: 'cb-medic', to: 'cb-oath', label: 'is bound by' }, { from: 'cb-medic', to: 'cb-ordinary', label: 'is otherwise' });
    const mira = raw.entities.find((e: any) => e.id === 'mira');
    mira.aspects.setting = [...(mira.aspects.setting || []).filter((l: any) => l.node !== 'cb-medic'), { node: 'cb-medic', label: 'is' }];
    const x = makeEngine();
    (x.host as any).persona = () => ({ name: 'Ash', description: 'Ash, a dock worker.' });
    x.model.on('profile', null, PROFILE);
    await x.engine.bind(JSON.stringify(raw), { startTick: tick(1, 6, 0), mode: 'new' });
    await x.engine.reconcile('test');
    const index = x.engine.current!.index;
    // Mira is spoken of: what she is comes with the firearms named, and the rule a medic is under
    const r = settingInPlay(index, { texts: ['I hand Mira one of the firearms.'], owners: [] })!;
    expect(r.read.named.map((n) => n.node)).toEqual(['cb-firearms']);
    expect(r.read.are).toContainEqual({ node: 'cb-medic', who: 'mira' });
    const ids = r.read.nodes.map((n) => n.id);
    expect(ids).toContain('cb-oath');
    expect(r.section).toContain('(concept; Mira —is→ Field medic)');
    expect(r.section).toContain('(rule; Field medic —is bound by→ Medic oath): A medic carries no weapon.');
    // from what she is, only rules: not the other concept it links to, and not her abilities
    expect(ids.filter((i) => i === 'cb-ordinary' && !r.read.are.some((a) => a.node === i))).toEqual([]);
    expect(r.section).not.toContain('Emergency care');
    // nobody acting whom the text speaks of: only what is named
    expect(settingInPlay(index, { texts: ['I look at the firearms.'], owners: [] })!.read.are).toEqual([]);
    // named nothing: what someone is does not come by itself
    expect(settingInPlay(index, { texts: ['I talk to Mira.'], owners: [], actors: ['mira'] })).toBeNull();
  });
});

describe('设定: a node that holds only under a condition says it (premise)', () => {
  const w = () => createWorld({
    predicates: [],
    setting: { basis: 'Seals and sworn spirits.', nodes: [
      { id: 'seal', kind: 'rule', name: 'Seal', gist: 'Three strokes that bind a spirit.', text: 'Three strokes on the hand; each binds the sworn spirit once.', source_refs: [] },
      { id: 'works', kind: 'concept', name: 'Seal works', gist: 'A workshop that makes seals and renews them.', text: 'A workshop that makes seals for its people and renews one stroke a day.', premise: 'Someone has built such a workshop and it still reaches the one who bears the seal.', source_refs: [] },
    ], links: [{ from: 'works', to: 'seal', label: 'makes' }] },
    entities: [{ id: 'rook', name: 'Rook', kind: 'person' }],
  } as never);

  it('SR9 the premise goes wherever the node goes: with its gist, with its whole text, in the section and in the size', () => {
    const s = reduce(w(), []);
    // tied to the thing named: given as its gist, with what must be so for it to hold
    const r = query.inPlay(s, { texts: ['He spent a stroke of his seal.'] });
    const works = r.nodes.find((n) => n.id === 'works')!;
    expect(works.full).toBe(false);
    expect(works.premise).toMatch(/built such a workshop/);
    expect(r.nodes.find((n) => n.id === 'seal')!.premise).toBeUndefined();
    // named itself: whole, and the premise still
    const whole = query.inPlay(s, { texts: ['The seal works of the north.'] }).nodes.find((n) => n.id === 'works')!;
    expect(whole.full).toBe(true);
    expect(whole.premise).toMatch(/still reaches/);
    expect(query.setting(s).nodes.find((n) => n.id === 'works')!.premise).toMatch(/workshop/);
    expect(query.reach(s, { from: ['works'] }).nodes[0].premise).toMatch(/workshop/);
    // the budget counts it
    const bare = query.inPlay(s, { texts: ['He spent a stroke of his seal.'] }).chars;
    expect(bare).toBeGreaterThan('Three strokes on the hand; each binds the sworn spirit once.'.length + 'A workshop that makes seals and renews them.'.length + 'Someone has built such a workshop and it still reaches the one who bears the seal.'.length);
  });
});
