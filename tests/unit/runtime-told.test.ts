// RT: what a scene is written from (src/core/runtime/told.ts). A program that says who is with the player character
// has said who the scene is; every question a model is asked for that turn — reading the player's message, the
// people's plans, the draft, reading the reply, its review, the draft written again — is then asked from the world
// as those people and the player characters have grounds to know it, and what the reply shows is known to them. The
// first test is the one the mechanism stands on: two worlds that differ only in things nobody in the scene has
// grounds to know give the same questions, word for word. Then: what was fixed with it (a downstream game's review
// of 1.94.2, K1–K3), the history of the conversation, who knows what a reply showed, and that a conversation whose
// host says nothing about who is there is told as before.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, tick } from './fake';
import { createGame, type GameOptions, type HostEntry } from '../../src/core/runtime/api';
import { query } from '../../src/core/kernel';

const base = JSON.parse(readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8'));
/** The school of examples/runtime-host, where Sora and Ms. Arai think before they act (their plans are asked for). */
const PACK = (() => {
  const p = structuredClone(base);
  for (const id of ['sora', 'arai']) { const e = p.entities.find((x: any) => x.id === id); e.aspects = { ...e.aspects, mind: { deliberation: 'habitual', sharpness: 'sharp', approach: 'weighs what she is told against what she has seen' } }; }
  return JSON.stringify(p);
})();
const NOW = tick(0, 15, 40);
const NOTICE = 'EARLIER-NOTICE-8135: Arai said she would be in her office.';
const told: HostEntry = { type: 'event', id: 'told', title: NOTICE, actors: ['arai'], affected: ['sora'], knownTo: ['sora'] };

async function game(entries: HostEntry[] = [], o: Partial<GameOptions> = {}) {
  const model = new ScriptedModel();
  const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000, ...o });
  await g.start(PACK, { at: NOW, players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall.' }], seed: 'told' });
  const me = g.players()[0];
  if (entries.length) await g.establish({ id: 'w', entries: entries.map((e) => JSON.parse(JSON.stringify(e).replaceAll('"ME"', JSON.stringify(me)))) });
  model.calls.length = 0;
  return { g, model, me };
}
/** The world's own deliberation: how the world reaches the player (integrate) and the route to an event the story
 *  fixes (plan). They decide what the world does, as the days of its people and the judging of a fight do, and are
 *  asked on the world — they are no part of writing a scene, and are not compared here (TODO.md: what they word for
 *  the narrator is a model's wording over the whole world). */
const WORLD = ['integrate', 'plan'];
/** Every question of a turn's scene as the model got it: the task, and its whole input (the player character's id is
 *  made anew for every game: written the same here). */
const asked = (model: ScriptedModel) => model.calls.filter((c) => !WORLD.includes(c.task)).map((c) => `${c.task}\n${JSON.stringify(c.messages ?? c.input).replace(/rt\.player\.yui-hara\.[0-9a-f]{6}/g, 'rt.player.yui-hara')}`);
const tasks = (model: ScriptedModel) => model.calls.filter((c) => !WORLD.includes(c.task)).map((c) => c.task);
const drafts = (model: ScriptedModel) => model.tasks('draft').map((c) => JSON.stringify(c.input));

// What nobody in a scene of Yui and Sora has grounds to know: things Ms. Arai and Rei did, know, mean and hold.
const HIDDEN: HostEntry[] = [
  { type: 'event', id: 'h1', title: 'HIDDEN-EVENT-7719: Ms. Arai burns a letter', account: 'She burned it in the staff room.', actors: ['arai'], knownTo: [] },
  { type: 'event', id: 'h2', title: 'HIDDEN-TALK-4402: Rei tells Ms. Arai about Sora', actors: ['rei'], affected: ['sora'], causes: ['told'], knownTo: ['arai'] },
  { type: 'learn', who: ['rei'], event: 'told' },
  { type: 'knows', knower: 'arai', subject: 'ME', id: 'a', about: 'ARAI-KNOWS-5512' },
  { type: 'knows', knower: 'rei', subject: 'sora', id: 'r', about: 'REI-KNOWS-3391' },
  { type: 'consequence', id: 'c1', what: 'ERRAND-8830', by: ['arai'], to: ['hall'], comes: NOW + 600, free: ['arai'] },
  { type: 'consequence', id: 'c2', what: 'MEETING-6617', by: ['arai'], to: ['rei'], comes: NOW + 700 },
  { type: 'grudge', holder: 'rei', target: 'sora', why: 'GRUDGE-1203' },
];
const MARKS = ['HIDDEN-EVENT-7719', 'burned it', 'HIDDEN-TALK-4402', 'ARAI-KNOWS-5512', 'REI-KNOWS-3391', 'ERRAND-8830', 'MEETING-6617', 'GRUDGE-1203'];

describe('a scene is written from what its people have grounds to know', () => {
  it('RT1 two worlds that differ only in what nobody in the scene has grounds to know ask every model the same, word for word: the message read, the plans, the draft, the reply read, the review, the draft written again', async () => {
    const run = async (hidden: boolean, scene: boolean) => {
      const { g, model } = await game([told, ...(hidden ? HIDDEN : [])]);
      // the first draft is sent back once, so that the turn has a review whose words go to a second draft
      model.draft('[first] Sora shrugs. "Ms. Arai? Rei? No idea."', '[second] Sora shrugs. "She said she would be in her office."');
      model.on('evaluate', (i) => String(i.candidate).includes('[first]'), { decision: 'repair', violations: [{ code: 'tone', quote: '[first]', detail: 'the tone is wrong' }] });
      await g.say({ id: 'm1', text: 'Sora, what do you know about Ms. Arai and Rei? Where did Ms. Arai go?', ...(scene ? { scene: { place: 'school', with: ['sora'] } } : {}) });
      return { asks: asked(model), tasks: tasks(model), all: model.calls.map((c) => c.task), g };
    };
    const a = await run(false, true), b = await run(true, true);
    // the turn went through every step, twice through the draft and its review
    for (const t of ['extract_user', 'mind', 'draft', 'discover', 'evaluate']) expect(a.tasks, t).toContain(t);
    expect(a.tasks.filter((t) => t === 'draft').length).toBe(2);
    expect(a.tasks.filter((t) => t === 'evaluate').length).toBe(2);
    // the world is not the same: the hidden things are in it, for the program and for a scene they belong to
    expect(query.event(b.g.world()!, 'h1')).not.toBeNull();
    expect(query.event(a.g.world()!, 'h1')).toBeNull();
    // and nothing asked differs
    expect(b.all).toEqual(a.all);
    b.asks.forEach((q, i) => expect(q, `${b.tasks[i]} (${i})`).toBe(a.asks[i]));
    for (const m of MARKS) expect(b.asks.join('\n'), m).not.toContain(m);
    // (what the scene's people do know is told, with who of them knows it)
    expect(b.asks.find((q) => q.startsWith('draft'))).toContain(NOTICE);
    // told nothing about who is there (a conversation), the narrator has the world, each thing with who knows it:
    // as many questions, none more
    const c = await run(true, false);
    expect(c.all).toEqual(a.all);
    const draft = c.asks.find((q) => q.startsWith('draft'))!;
    expect(draft).toContain('HIDDEN-TALK-4402');
    expect(draft).toMatch(/HIDDEN-TALK-4402[^\n]*\\n[^-]*restricted \(known to: Ms\. Arai, Rei Kanzaki\)/);
  });

  it('RT2 what is so is told as it is, and what made it so is not: a gate someone shut unseen is shut', async () => {
    const shut: HostEntry = { type: 'event', id: 'shut', title: 'HIDDEN-SHUT-3120: Ms. Arai bars the school gate', actors: ['arai'], knownTo: [], changes: [{ entity: 'gate', predicate: 'open', set: false }] };
    const { g, model } = await game([shut]);
    model.draft('[first] The school gate stands open.', '[second] The school gate does not move.');
    // the review reads the first draft as taking the gate to be open; the world has it shut
    model.on('evaluate', (i) => String(i.candidate).includes('[first]'), () => ({ state_claims: [{ entity_id: 'gate', predicate: 'open', value: true, quote: 'The school gate stands open.' }] }));
    await g.say({ id: 'm1', text: 'I walk up to the school gate.', scene: { place: 'school', with: ['sora'] } });
    const all = asked(model).join('\n');
    expect(all).toContain('open=false');
    expect(all).not.toContain('HIDDEN-SHUT-3120');
    // the draft written again is told why the first was sent back: by what is so, not by who made it so
    const again = drafts(model)[1];
    expect(again).toContain('the actual state is false');
    expect(again).toContain('something nobody here has grounds to know of');
    // with her in the scene it is hers to know, and told
    const x = await game([shut]);
    await x.g.say({ id: 'm1', text: 'I walk up to the school gate.', scene: { place: 'school', with: ['arai'] } });
    expect(drafts(x.model)[0]).toContain('HIDDEN-SHUT-3120');
  });

  it('RT3 a message that was delivered is told with the one it reached; two things someone knows about the player stand side by side, and forgetting one leaves the other', async () => {
    const msg: HostEntry = { type: 'event', id: 'note', title: 'Ms. Arai sends Sora a message', account: 'Ms. Arai sent Sora the message CONTENT621', actors: ['arai'], affected: ['sora'], knownTo: ['arai'], at: NOW - 2 };
    const a = await game([msg, { type: 'learn', who: ['sora'], event: 'note', at: NOW - 1 }]);
    await a.g.say({ id: 'm', text: 'Sora, have you received a message from Ms. Arai?', scene: { place: 'school', with: ['sora'] } });
    const item = (JSON.parse(drafts(a.model)[0]).messages as { content: string }[]).map((m) => m.content).join('\n').split('\n- [note]')[1]?.split('\n- ')[0] || '';
    expect(item).toContain('CONTENT621');
    expect(item).toMatch(/known to:[^\n]*Sora Minami/);
    const k = { type: 'knows' as const, knower: 'sora', subject: 'ME' };
    const b = await game([{ ...k, id: 'f', about: 'FIRST813', at: NOW - 5 }, { ...k, id: 's', about: 'SECOND944', at: NOW - 4 }]);
    await b.g.say({ id: 'm', text: 'Sora, do you remember me?', scene: { place: 'school', with: ['sora'] } });
    expect(drafts(b.model)[0]).toContain('FIRST813');
    expect(drafts(b.model)[0]).toContain('SECOND944');
    const c = await game([{ ...k, id: 'f', about: 'FIRST813', at: NOW - 5 }, { ...k, id: 's', about: 'SECOND944', at: NOW - 4 }, { ...k, id: 's', forgotten: true, at: NOW - 3 }]);
    await c.g.say({ id: 'm', text: 'Sora, do you remember me?', scene: { place: 'school', with: ['sora'] } });
    expect(drafts(c.model)[0]).toContain('FIRST813');
    expect(drafts(c.model)[0]).not.toContain('SECOND944');
  });

  it('RT4 what someone here knows of another is told as theirs; what someone who is not here knows is not told', async () => {
    const { g, model } = await game([{ type: 'knows', knower: 'sora', subject: 'rei', id: 'k1', about: 'SORA-KNOWS-2210' }, { type: 'knows', knower: 'arai', subject: 'rei', id: 'k2', about: 'ARAI-KNOWS-7781' }]);
    await g.say({ id: 'm1', text: 'Sora, what is Rei like?', scene: { place: 'school', with: ['sora'] } });
    expect(drafts(model)[0]).toContain('Sora Minami knows of Rei Kanzaki: SORA-KNOWS-2210');
    expect(drafts(model)[0]).not.toContain('ARAI-KNOWS-7781');
    model.calls.length = 0;
    await g.say({ id: 'm2', text: 'Ms. Arai, what is Rei like?', scene: { place: 'school', with: ['arai'] } });
    expect(drafts(model)[0]).toContain('Ms. Arai knows of Rei Kanzaki: ARAI-KNOWS-7781');
    expect(drafts(model)[0]).not.toContain('SORA-KNOWS-2210');
  });
});

describe('the conversation so far, as the scene\'s people were there for it', () => {
  it('RT5 the story model is shown the exchanges someone now here was there for, with who was there; alone, all of them; and the plans of those here draw on the last reply only if they were there for it', async () => {
    const { g, model } = await game();
    const turn = async (id: string, text: string, reply: string, who: string[] | undefined) => {
      model.calls.length = 0;
      model.draft(reply);
      await g.say({ id, text, ...(who ? { scene: { place: 'school', with: who } } : {}) });
      return { messages: (JSON.parse(drafts(model)[0]).messages as { role: string; content: string }[]), minds: model.tasks('mind').map((c) => c.input) };
    };
    await turn('m1', 'ASK-ARAI-1: Ms. Arai, may I leave early?', 'REPLY-ARAI-1: Ms. Arai frowns.', ['arai']);
    await turn('m2', 'ASK-BOTH-2: Sora, Ms. Arai, good afternoon.', 'REPLY-BOTH-2: They both nod.', ['sora', 'arai']);
    await turn('m3', 'ASK-ARAI-3: Ms. Arai, one more thing.', 'REPLY-ARAI-3: Ms. Arai sighs.', ['arai']);
    // with Sora: what she was there for, and who else was; not what was said without her
    const sora = await turn('m4', 'ASK-SORA-4: Sora, shall we go?', 'REPLY-SORA-4: Sora grins.', ['sora']);
    const text = sora.messages.map((m) => m.content).join('\n');
    for (const seen of ['ASK-BOTH-2', 'REPLY-BOTH-2', 'ASK-SORA-4']) expect(text, seen).toContain(seen);
    for (const unseen of ['ASK-ARAI-1', 'REPLY-ARAI-1', 'ASK-ARAI-3', 'REPLY-ARAI-3']) expect(text, unseen).not.toContain(unseen);
    expect(sora.messages.filter((m) => m.role === 'system').map((m) => m.content)).toEqual(expect.arrayContaining(['[With the player character from here on: Sora Minami, Ms. Arai.]', '[Later. With the player character from here on: Sora Minami.]']));
    // (the player's message is still the last thing before the reply)
    expect(sora.messages.filter((m) => m.role !== 'system').at(-1)).toMatchObject({ role: 'user', content: 'ASK-SORA-4: Sora, shall we go?' });
    // Sora's plan for this reply is not worked out from a reply she was not there for
    expect(sora.minds.length).toBe(1);
    expect(sora.minds[0].last_reply).toBe('');
    expect(JSON.stringify(sora.minds[0])).not.toContain('REPLY-ARAI-3');
    const next = await turn('m5', 'ASK-SORA-5: And then?', 'REPLY-SORA-5: Sora shrugs.', ['sora']);
    expect(next.minds[0].last_reply).toContain('REPLY-SORA-4');
    // the player character alone: all of it is theirs
    const alone = await turn('m6', 'ASK-ALONE-6: I think it over.', 'REPLY-ALONE-6: The corridor is quiet.', []);
    const all = alone.messages.map((m) => m.content).join('\n');
    for (const seen of ['ASK-ARAI-1', 'REPLY-BOTH-2', 'REPLY-ARAI-3', 'REPLY-SORA-5']) expect(all, seen).toContain(seen);
    // a turn whose scene the program does not tell: as it is, nothing held back and nothing added
    const untold = await turn('m7', 'ASK-UNTOLD-7: I look around.', 'REPLY-UNTOLD-7: Nothing stirs.', undefined);
    expect(untold.messages.map((m) => m.content).join('\n')).toContain('ASK-ARAI-1');
    expect(untold.messages.some((m) => m.role === 'system' && m.content.startsWith('[With the player character'))).toBe(false);
  });
});

describe('who knows what a reply showed', () => {
  const shown = (o: object = {}) => ({ occurrences: [{ ref: 'o1', title: 'SHOWN-5530: Sora admits she broke the window', account: 'Sora tells Yui she broke the window.', actors: ['sora'], affected: [], locations: ['school'], quote: 'I broke it', origin: 'gm', ...o }] });
  const ask = async (scene: object | undefined, review: object, o: { entries?: HostEntry[] } = {}) => {
    const x = await game(o.entries);
    x.model.draft('Sora looks down. "I broke it," she says.');
    x.model.on('evaluate', null, review);
    const r = await x.g.say({ id: 'm1', text: 'Sora, who broke the window?', ...(scene ? { scene } : {}) });
    expect(r.events.length).toBe(1);
    return { ...x, event: r.events[0], world: x.g.world()! };
  };

  it('RT6 told who is there: those there and the player characters, whatever the review reads into it; it can find that fewer know, never more', async () => {
    const scene = { place: 'school', with: ['sora'] };
    // the review says nothing of who knows, says everyone, or names someone who was not there: the same
    for (const review of [shown(), shown({ visibility: 'public' }), shown({ visibility: 'restricted', knowers: ['rei', 'arai'] })]) {
      const { event, world, me } = await ask(scene, review);
      expect(event.title).toContain('SHOWN-5530');
      expect([...(event.knownTo as string[])].sort()).toEqual([me, 'sora'].sort());
      expect(query.knowsOf(world, 'sora', event.id)).toBe(true);
      expect(query.knowsOf(world, me, event.id)).toBe(true);
      for (const other of ['arai', 'rei', 'tobe']) expect(query.knowsOf(world, other, event.id), other).toBe(false);
    }
    // fewer: something one of them does unseen is theirs
    const unseen = await ask(scene, shown({ visibility: 'secret', knowers: ['sora'] }));
    expect(unseen.event.knownTo).toEqual(['sora']);
    expect(query.knowsOf(unseen.world, unseen.me, unseen.event.id)).toBe(false);
  });

  it('RT7 being there is where knowing starts, not all it can be: the program names who else knows, says it is public, or lets someone come to know afterwards', async () => {
    // someone the program says overheard it
    const heard = await ask({ place: 'school', with: ['sora'], knownTo: ['rei'] }, shown());
    expect([...(heard.event.knownTo as string[])].sort()).toEqual([heard.me, 'rei', 'sora'].sort());
    expect(query.knowsOf(heard.world, 'arai', heard.event.id)).toBe(false);
    // said before the whole school
    const open = await ask({ place: 'school', with: ['sora'], knownTo: 'public' }, shown({ visibility: 'secret', knowers: ['sora'] }));
    expect(open.event.knownTo).toBe('public');
    expect(query.knowsOf(open.world, 'tobe', open.event.id)).toBe(true);
    // afterwards: told to one more, then made known to all — from then on, not before
    const later = await ask({ place: 'school', with: ['sora'] }, shown());
    const at = query.now(later.world);
    await later.g.establish({ id: 'e1', entries: [{ type: 'learn', who: ['arai'], event: later.event.id }] });
    expect(query.knowsOf(later.g.world()!, 'arai', later.event.id)).toBe(true);
    expect(query.knowsOf(later.g.world()!, 'rei', later.event.id)).toBe(false);
    await later.g.establish({ id: 'e2', entries: [{ type: 'learn', who: 'public', event: later.event.id }] });
    expect(query.knowsOf(later.g.world()!, 'rei', later.event.id)).toBe(true);
    expect(query.event(later.g.world()!, later.event.id)!.knownTo).toBe('public');
    expect(query.knowsOf(later.g.world()!, 'rei', later.event.id, at - 1)).toBe(false);
    // what the program may not say
    const x = await game();
    await expect(x.g.say({ id: 'm1', text: 'Hello.', scene: { place: 'school', knownTo: ['rei'] } })).rejects.toThrow(/goes with scene\.with/);
    await expect(x.g.say({ id: 'm1', text: 'Hello.', scene: { place: 'school', with: ['sora'], knownTo: ['nobody'] } })).rejects.toThrow(/not a person of this world/);
  });

  it('RT8 a conversation whose host does not say who is there: as the review read it, as before', async () => {
    const open = await ask(undefined, shown());
    expect(open.event.knownTo).toBe('public');
    const some = await ask(undefined, shown({ visibility: 'restricted', knowers: ['rei'] }));
    expect(some.event.knownTo).toEqual(['rei', 'sora']);
  });

  it('RT10 an event of the original story played out in a scene is known as the story has it: public there, it is public, whoever was in the scene', async () => {
    // Tuesday 19:30: Sora slips out to the town (an event of the pack, public in it), shown in a scene of the two of them
    const { g, model } = await game([], { keepsTime: true });
    await g.advance({ id: 'to-tuesday', to: tick(1, 19, 25) });
    model.calls.length = 0;
    model.draft('Sora pulls her coat on. "Cover for me," she whispers, and slips out through the gate toward the town.');
    model.on('evaluate', null, { scene_end: { lo: { day: 1, minute: 1170 }, hi: { day: 1, minute: 1170 }, precision: 'minute' }, occurrences: [{ ref: 'o1', title: 'Sora slips out to the town', account: 'Sora slips through the school gate and goes down to the town.', actors: ['sora'], affected: [], locations: ['school'], quote: 'slips out through the gate', origin: 'gm', pack_event_id: 'sora-slips-out', disposition: 'occurred' }] });
    const r = await g.say({ id: 'm1', text: 'Sora, where are you going?', scene: { place: 'school', with: ['sora'] } });
    expect(r.settled.map((x) => x.event)).toContain('sora-slips-out');
    expect(r.events.map((e) => e.knownTo)).toEqual(['public']);
    expect(query.knowsOf(g.world()!, 'arai', r.events[0].id)).toBe(true);
  });

  it('RT9 what one scene showed is told in the next as what those who were there know: to someone who was not, it is the player character\'s alone, and the words of that exchange are not shown', async () => {
    const x = await ask({ place: 'school', with: ['sora'] }, shown());
    const next = async (id: string, text: string, who: string) => {
      x.model.calls.length = 0;
      x.model.on('evaluate', null, { occurrences: [] });
      await x.g.say({ id, text, scene: { place: 'school', with: [who] } });
      return drafts(x.model)[0];
    };
    // with Ms. Arai: the player character knows it and she does not — it is told so; the exchange itself is not shown
    const arai = await next('m2', 'Ms. Arai, do you know who broke the window? Did Sora say anything?', 'arai');
    expect(arai).toContain('SHOWN-5530');
    expect(arai).toContain('restricted (known to: Yui Hara)');
    expect(arai).not.toContain('Sora looks down');
    expect(arai).not.toContain('Sora, who broke the window?');
    // with Sora again: hers and the player character's, and the exchange is there
    const sora = await next('m3', 'Sora, about the window.', 'sora');
    expect(sora).toContain('restricted (known to: Sora Minami, Yui Hara)');
    expect(sora).toContain('Sora looks down');
    expect(sora).not.toContain('Ms. Arai, do you know who broke the window?');
  });
});
