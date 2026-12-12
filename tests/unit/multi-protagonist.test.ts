// MP: several player characters in one game (HostPort.personas): each has its own profile, entity and seed.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick } from './fake';
import { ROOT } from './helpers';
import { fightNow } from '../../src/core/combat';

const demo = readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8');
const VERA = { name: 'Vera', description: 'Vera runs a tea house at the harbor.' };
const OSK = { name: 'Osk', description: 'Osk is a ferryman who works the night crossings.', key: 'osk', controller: 'second' };
const profile = (name: string, summary: string) => ({ player: { name, aliases: [], summary, public_identity: summary }, affiliations: [], places: [], resources: [], goals: [], relationships: [], knowers: [], uncertain: [] });

async function setup(personas: any[]) {
  const x = makeEngine();
  (x.host as any).persona = () => personas[0];
  (x.host as any).personas = () => personas;
  x.model.on('profile', (i) => i.persona.name === 'Vera', profile('Vera', 'owner of a dockside tea house'));
  x.model.on('profile', (i) => i.persona.name === 'Osk', profile('Osk', 'a night ferryman'));
  await x.engine.bind(demo, { startTick: tick(1, 9, 30), mode: 'new' });
  await x.engine.reconcile('test');
  return x;
}
async function turn(x: Awaited<ReturnType<typeof setup>>, user: string, draft: string, evalPatch: any = {}) {
  x.host.addUser(user);
  x.model.draft(draft);
  x.model.on('evaluate', (i) => String(i.candidate).includes(draft.slice(-6)), evalPatch);
  return x.engine.runOperation('normal');
}

describe('several player characters', () => {
  it('MP1 two Personas: two profiles, two entities, the lead first; one Persona is as before', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const ps = x.engine.protagonists();
    expect(ps.map((p) => [p.profile.personaName, p.who])).toEqual([['Vera', undefined], ['Osk', 'osk']]);
    expect(x.engine.playerProfile()!.profile.personaName).toBe('Vera');
    const idx = x.engine.current!.index;
    expect(idx.playerIds).toEqual(ps.map((p) => p.profile.playerId));
    expect(idx.playerId).toBe(ps[0].profile.playerId);
    expect(idx.isPlayer(ps[1].profile.playerId)).toBe(true);
    expect(idx.isPlayer('mira')).toBe(false);
    expect(idx.entityName(ps[1].profile.playerId)).toBe('Osk');
    expect(x.model.tasks('profile')).toHaveLength(2);
    await turn(x, 'I pour the tea.', 'Steam rises.');
    expect(x.model.tasks('profile')).toHaveLength(2); // each read once

    const one = await setup([VERA]);
    await turn(one, 'I open the tea house.', 'The shutters go up.');
    expect(one.engine.protagonists()).toHaveLength(1);
    expect(one.engine.current!.index.playerIds).toHaveLength(1);
  });

  it('MP3 the reviewer and the game master are told of each; one player character changes no prompt', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house. Osk ties up his ferry.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    const ev = x.model.tasks('evaluate').slice(-1)[0];
    expect(ev.input.player_characters).toEqual([`${vera} | Vera | the player`, `${osk} | Osk | second`]);
    expect(ev.input.player_entity).toEqual({ id: vera, name: 'Vera' });
    expect(ev.messages![0].content).toMatch(/SEVERAL PLAYER CHARACTERS/);
    expect(ev.input.registry.entities.join(' ')).toContain(osk);
    const ctx = String(x.model.tasks('draft').slice(-1)[0].input.engineContext);
    expect(ctx).toMatch(/PLAYER CHARACTERS: this game has 2 player characters: Vera \[rt\.player\.[^\]]+\], Osk \[rt\.player\./);
    expect(ctx).toMatch(/PLAYER IN THIS WORLD — Osk \(another player character/);
    expect(ctx).toContain('a night ferryman');

    const one = await setup([VERA]);
    await turn(one, 'I open the tea house.', 'The shutters go up.');
    const ev1 = one.model.tasks('evaluate').slice(-1)[0];
    expect(ev1.input.player_characters).toBeUndefined();
    expect(ev1.messages![0].content).not.toMatch(/SEVERAL PLAYER CHARACTERS/);
    expect(String(one.model.tasks('draft').slice(-1)[0].input.engineContext)).not.toMatch(/PLAYER CHARACTERS:/);
  });

  it('MP4 a grudge is held against one of them, and comes for that one', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    await turn(x, 'Osk refuses to ferry Mira across.', 'Mira glares at Osk. "You will regret this, ferryman."',
      { grudges: [{ who: 'mira', why: 'he refused her the crossing', quote: 'You will regret this, ferryman.', comes: null, target: osk }] });
    const st = x.engine.current!.replay.state;
    expect(st.consequences.map((g) => [g.by[0], g.to[0]])).toEqual([['mira', osk]]);
    // the same holder may hold another against the lead: both stand
    await turn(x, 'I laugh at Mira.', 'Mira turns on Vera. "And you — I will not forget this."',
      { grudges: [{ who: 'mira', why: 'she laughed at her', quote: 'I will not forget this.', comes: null }] });
    const st2 = x.engine.current!.replay.state;
    expect(st2.consequences.map((g) => [g.by[0], g.to[0]])).toEqual([['mira', osk], ['mira', vera]]);
    expect(x.model.tasks('evaluate').slice(-1)[0].input.grudges_now).toEqual([{ who: 'mira | Mira', why: 'he refused her the crossing', target: 'Osk' }]);
  });

  it('MP4b the review names no target: the one player character its words name, else the lead', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    await turn(x, 'Osk throws her satchel into the harbor.', 'Mira stands. "You will pay for that. Tonight."',
      { grudges: [{ who: 'mira', why: 'Osk threw her satchel into the harbor', quote: 'You will pay for that. Tonight.', comes: null }] });
    expect(x.engine.current!.replay.state.consequences.map((g) => [g.by[0], g.to[0]])).toEqual([['mira', osk]]);
    expect(vera).not.toBe(osk);
  });

  it('MP4c the grudge comes for the one it is against: the reply shows the holder at them, the fight is theirs', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    await turn(x, 'Osk throws her satchel into the harbor.', 'Mira stands. "You will pay for that. Tonight."',
      { grudges: [{ who: 'mira', why: 'Osk threw her satchel into the harbor', quote: 'You will pay for that. Tonight.', comes: { day: 1, minute: 570 }, target: osk }] });
    // its time has come: the game master is told whom it is against; the reviewer lists nobody as an attacker, but the
    // reply's event has Mira doing something to Osk
    const draft = 'Mira steps out of the dark by the ferry and blocks the way of Osk. [CAME]';
    x.host.addUser('Osk walks down to his ferry.');
    x.model.draft(draft);
    x.model.on('evaluate', (i) => String(i.candidate).includes('[CAME]'), { attackers: [],
      occurrences: [{ ref: 'o1', title: 'Mira blocks Osk at the ferry', account: 'Mira steps out of the dark and blocks his way.', actors: ['mira'], affected: [osk], locations: [], time: null, causes: [], quote: 'blocks the way of Osk', pack_event_id: null, disposition: null, ref_phrases: [] }] });
    await x.engine.runOperation('normal');
    const ctx = String(x.model.tasks('draft').slice(-1)[0].input.engineContext);
    if (/HOSTILE — REQUIRED/.test(ctx)) {
      expect(ctx).toMatch(/against Osk, the player character meant in this section/);
      expect(x.engine.lastTrace?.outcome).toBe('committed');
      const fight = fightNow(x.engine.current!.replay.state);
      expect(fight.participants.sort()).toEqual(['mira', osk].sort());
      expect(fight.participants).not.toContain(vera);
      expect(x.engine.current!.replay.state.consequences.slice(-1)[0]).toMatchObject({ by: ['mira'], to: [osk], ended: 'avenged' });
    } else throw new Error('the grudge was not due: ' + JSON.stringify(x.engine.current!.replay.state.clock));
  });

  it('MP5 what someone comes to know is about one of them', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    await turn(x, 'Osk shows Mira his smuggling hold.', 'Mira looks into the hold under the ferry deck and nods slowly.',
      { player_knowers: [{ who: 'Mira', existing_id: 'mira', level: 'secrets', about: 'the hold under the ferry deck', basis: 'play', quote: 'Mira looks into the hold under the ferry deck', player: osk }] });
    const st = x.engine.current!.replay.state;
    expect(st.ties.map((t) => [t.who, t.subject])).toEqual([['mira', osk]]);
    await turn(x, 'I wait.', 'Nothing stirs.');
    const ctx = String(x.model.tasks('draft').slice(-1)[0].input.engineContext);
    const [leadPart, oskPart] = ctx.split('PLAYER IN THIS WORLD — Osk');
    expect(oskPart).toContain('the hold under the ferry deck');
    expect(leadPart).not.toContain('the hold under the ferry deck');
    expect(vera).not.toBe(osk);
  });

  it('MP6 a fight one of them is in does not pull the lead in; the judge reads that one from their Persona', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    const msg = 'Osk shoves Mira out of the door.';
    x.model.on('extract_user', (i) => i.message === msg, { fight: { state: 'starts', participants: ['Osk', 'mira'], why: 'he shoves her' } }, true);
    await turn(x, msg, 'Mira stumbles onto the quay.');
    const fight = fightNow(x.engine.current!.replay.state);
    expect(fight.participants.sort()).toEqual(['mira', osk].sort());
    expect(fight.participants).not.toContain(vera);
    const judged = x.model.tasks('combat').slice(-1)[0]?.input;
    if (judged) expect(JSON.stringify(judged)).toContain('"player_character":true');

    // with the lead alone, a fight the message starts has the lead in it, as before
    const one = await setup([VERA]);
    await turn(one, 'I open the tea house.', 'The shutters go up.');
    const m2 = 'A brawl with Mira.';
    one.model.on('extract_user', (i) => i.message === m2, { fight: { state: 'starts', participants: ['mira'], why: 'x' } }, true);
    await turn(one, m2, 'Cups fly.');
    expect(fightNow(one.engine.current!.replay.state).participants).toContain(one.engine.playerProfile()!.profile.playerId);
  });

  it('MP7 one Persona text with two characters the player plays: two player characters, the second read for itself', async () => {
    const x = makeEngine();
    const duo = { name: 'Vera', description: 'I play both Vera, who owns a tea house, and Osk, a night ferryman who owes her money.' };
    (x.host as any).persona = () => duo;
    x.model.on('profile', (i) => !i.read_for, { ...profile('Vera', 'owner of a dockside tea house'), also_controls: [{ name: 'Osk', about: 'a night ferryman' }, { name: 'Vera' }] });
    x.model.on('profile', (i) => i.read_for === 'Osk', { ...profile('Osk', 'a night ferryman'), also_controls: [{ name: 'Vera' }] });
    await x.engine.bind(demo, { startTick: tick(1, 9, 30), mode: 'new' });
    await x.engine.reconcile('test');
    await turn(x as any, 'I open the tea house. Osk ties up his ferry.', 'The shutters go up.');
    const ps = x.engine.protagonists();
    expect(ps.map((p) => [p.profile.personaName, p.who])).toEqual([['Vera', undefined], ['Osk', '#Osk']]);
    expect(x.engine.current!.index.playerIds).toEqual(ps.map((p) => p.profile.playerId));
    const reads = x.model.tasks('profile');
    expect(reads).toHaveLength(2);
    expect(reads[1].input.persona).toEqual({ name: 'Osk', description: duo.description });
    expect(reads[1].messages![0].content).toMatch(/READ FOR ONE OF SEVERAL/);
    expect(reads[0].messages![0].content).not.toMatch(/READ FOR ONE OF SEVERAL/);
    expect(x.model.tasks('world_changes')).toHaveLength(1);   // 本局设定 is the text's, read once
    expect(x.engine.personaChanged()).toBe(false);
    await turn(x as any, 'I pour the tea.', 'Steam rises.');
    expect(x.model.tasks('profile')).toHaveLength(2);
  });

  it('MP9 a game already started: the Persona gains a second played character, 更新本局身份 brings them in from then on', async () => {
    const x = makeEngine();
    let persona = { name: 'Vera', description: 'Vera owns a tea house.' };
    (x.host as any).persona = () => persona;
    x.model.on('profile', (i) => !i.read_for && !/Osk/.test(i.persona.description), profile('Vera', 'owner of a dockside tea house'));
    x.model.on('profile', (i) => !i.read_for && /Osk/.test(i.persona.description), { ...profile('Vera', 'owner of a dockside tea house'), also_controls: [{ name: 'Osk' }] });
    x.model.on('profile', (i) => i.read_for === 'Osk', profile('Osk', 'a night ferryman'));
    await x.engine.bind(demo, { startTick: tick(1, 9, 30), mode: 'new' });
    await x.engine.reconcile('test');
    await turn(x as any, 'I open the tea house.', 'The shutters go up.');
    expect(x.engine.current!.index.playerIds).toHaveLength(1);
    persona = { name: 'Vera', description: 'I play both Vera, who owns a tea house, and Osk, a night ferryman.' };
    expect(x.engine.personaChanged()).toBe(true);
    await x.engine.updateIdentity();
    const ps = x.engine.protagonists();
    expect(ps.map((p) => [p.profile.personaName, p.who, p.afterMessageId !== null])).toEqual([['Vera', undefined, true], ['Osk', '#Osk', true]]);
    expect(x.engine.current!.index.playerIds).toEqual(ps.map((p) => p.profile.playerId));
    await turn(x as any, 'Osk ties up his ferry.', 'The rope creaks.');
    expect(x.model.tasks('evaluate').slice(-1)[0].input.player_characters).toHaveLength(2);
  });

  it('MP8 the host may mark whom a message is written for', async () => {
    const x = await setup([VERA, OSK]);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    const m = x.host.addUser('He ties up the ferry.');
    m.speaksFor = ['osk'];
    x.model.draft('The rope creaks.');
    await x.engine.runOperation('normal');
    expect(x.model.tasks('extract_user').slice(-1)[0].input.message_speaks_for).toEqual([`${osk} | Osk`]);
    expect(x.model.tasks('evaluate').slice(-1)[0].input.message_speaks_for).toEqual([`${osk} | Osk`]);
    expect(String(x.model.tasks('draft').slice(-1)[0].input.engineContext)).toMatch(/THE PLAYER'S LATEST MESSAGE is written for Osk\. For Vera it has nothing/);
    await turn(x, 'I wait.', 'Nothing stirs.');
    expect(x.model.tasks('evaluate').slice(-1)[0].input.message_speaks_for).toBeUndefined();
    expect(vera).not.toBe(osk);
  });

  it('MP10 the world reacts to each of them apart: an analysis, contacts and decisions of their own; one new matter a reply, to the one reached longest ago', async () => {
    const x = await setup([VERA, OSK]);
    const OPP = (over: any = {}) => ({ ref: 'o1', target_event_id: 'medic-ambush', scope_kind: 'event', scope_ref: 'medic-ambush', kind: 'request', direct_impact: false, actors: ['council'], motivation: 'needs a discreet boat', knowledge: 'knows of the tea house', contact: 'a Council clerk leaves a sealed note at the tea house', establishes: [], earliest: null, latest: null, priority: 1, basis_refs: [], ...over });
    x.model.on('integrate', (i) => i.player.name === 'Vera', { assessments: [], opportunities: [OPP()] });
    x.model.on('integrate', (i) => i.player.name === 'Osk', { assessments: [], opportunities: [OPP({ ref: 'n', kind: 'invitation', target_event_id: null, scope_kind: 'faction', scope_ref: 'union', actors: ['union'], contact: 'the Union asks Osk to carry a crate across at night' })] });
    const ctx = () => String(x.model.tasks('draft').slice(-1)[0].input.engineContext);
    const st = () => x.engine.current!.replay.state;
    // both were never reached: the lead first
    await turn(x, 'I open the tea house.', 'A clerk slips a sealed note under the door.', { contacts: [{ quote: 'A clerk slips a sealed note under the door', actors: ['council'], kind: 'request', scope_kind: 'event', scope_ref: 'medic-ambush', scope_label: '', opportunity_id: null }] });
    const [vera, osk] = x.engine.protagonists().map((p) => p.profile.playerId);
    expect(x.model.tasks('integrate').map((t) => t.input.player.name).sort()).toEqual(['Osk', 'Vera']);
    expect(ctx()).toMatch(/WORLD REACTION [(]optional[^]*a Council clerk leaves a sealed note/);
    expect(ctx()).not.toMatch(/this reaches/);
    expect(st().contacts.map((k) => k.who)).toEqual([undefined]);
    const c = x.engine.campaign()!;
    expect(c.integrationCache!.opportunities.map((o) => o.forPlayer)).toEqual([undefined]);
    expect(c.integrationOthers![osk].opportunities.map((o) => [o.forPlayer, o.id.endsWith(`@${osk}`)])).toEqual([[osk, true]]);
    // the lead was reached just now: the next new matter is the other's, and the game master is told whom it reaches
    const oskOpp = c.integrationOthers![osk].opportunities[0].id;
    await turn(x, 'I read the note.', 'A Union runner waits by the ferry with a crate.', { contacts: [{ quote: 'A Union runner waits by the ferry with a crate', actors: ['union'], kind: 'invitation', scope_kind: 'faction', scope_ref: 'union', scope_label: '', opportunity_id: oskOpp }] });
    expect(ctx()).toMatch(/[(]this reaches Osk, the player's character it is for[^]*the Union asks Osk to carry a crate/);
    expect(x.model.tasks('evaluate').slice(-1)[0].input.offered_contact).toMatchObject({ reaches: 'Osk', opportunity_id: oskOpp });
    expect(st().contacts.map((k) => k.who)).toEqual([undefined, osk]);
    const idx = x.engine.current!.index;
    expect(idx.forPlayer(vera).state.contacts.map((k) => k.scopeRef)).toEqual(['medic-ambush']);
    expect(idx.forPlayer(osk).state.contacts.map((k) => k.scopeRef)).toEqual(['union']);
    expect(idx.forPlayer(osk).state.occurrences).toBe(idx.state.occurrences);
    // a decision in a message written for the other is theirs: it stops the Union for Osk, nothing for the lead
    const m = x.host.addUser('He waves the runner off: no crates, not tonight, not ever.');
    m.speaksFor = ['osk'];
    x.model.on('extract_user', (i) => String(i.message).includes('He waves the runner'), { statements: [{ kind: 'engagement', quote: 'no crates, not tonight, not ever', summary: 'declined union', entities: [], facts: [], event_id: null, time: null, ambiguous: false, stance: 'declined', scope_kind: 'faction', scope_ref: 'union', scope_label: null, until: null }], references: [], scene_entities: [] }, true);
    x.model.draft('The runner shrugs and goes.');
    await x.engine.runOperation('normal');
    expect(st().engagements.map((e) => [e.who, e.stance, e.scopeRef])).toEqual([[osk, 'declined', 'union']]);
    const after = x.engine.current!.index;
    expect(after.forPlayer(osk).state.engagements).toHaveLength(1);
    expect(after.forPlayer(vera).state.engagements).toHaveLength(0);
  });

  it('MP10b one player character: the world reaction is as it was (no view, no second analysis, no tag)', async () => {
    const x = await setup([VERA]);
    x.model.on('integrate', null, { assessments: [], opportunities: [{ ref: 'o1', target_event_id: 'medic-ambush', scope_kind: 'event', scope_ref: 'medic-ambush', kind: 'request', direct_impact: false, actors: ['council'], motivation: 'm', knowledge: 'k', contact: 'a Council clerk leaves a sealed note', establishes: [], earliest: null, latest: null, priority: 1, basis_refs: [] }] });
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    const idx = x.engine.current!.index;
    expect(idx.forPlayer(idx.playerId!)).toBe(idx);
    expect(x.model.tasks('integrate')).toHaveLength(1);
    expect(x.engine.campaign()!.integrationOthers).toBeUndefined();
    expect(x.engine.campaign()!.integrationCache!.opportunities[0].id).toMatch(/^opp_[0-9a-f]{10}$/);
  });

  it('MP2 a player character who joins later enters the world from then on', async () => {
    const personas: any[] = [VERA];
    const x = await setup(personas);
    await turn(x, 'I open the tea house.', 'The shutters go up.');
    expect(x.engine.current!.index.playerIds).toHaveLength(1);
    personas.push(OSK);
    await turn(x, 'Osk ties up his ferry outside.', 'The rope creaks.');
    const ps = x.engine.protagonists();
    expect(ps).toHaveLength(2);
    expect(ps[1].afterMessageId).not.toBeNull();
    expect(x.engine.current!.index.playerIds).toEqual(ps.map((p) => p.profile.playerId));
  });
});
