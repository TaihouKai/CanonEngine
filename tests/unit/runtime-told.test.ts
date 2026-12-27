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
import { project, query, type State } from '../../src/core/kernel';
import { historyWindow } from '../../src/core/runtime/told';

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

// From a review of 1.95.0 (a downstream game's): which readings may add someone who knows; when something happened
// and when someone came to know of it; and what is given of a conversation when it is cut to a window.
describe('what a scene may write: its reach', () => {
  const REPLY = 'Sora leans close. "Your locker code is VAULT-9917," she whispers. "I will get you for this. Nine, at the hall."';
  const said = { ref: 'o1', title: 'Sora tells Yui the locker code', account: 'Sora whispers the code VAULT-9917 to Yui.', actors: ['sora'], affected: [], locations: ['school'], quote: 'Your locker code is VAULT-9917', origin: 'gm' };
  /** One turn alone with Sora, read as `review` says (a function of what the reviewer was given). */
  const turn = async (review: (i: any) => object, o: { scene?: object; entries?: HostEntry[]; opts?: Partial<GameOptions> } = {}) => {
    const x = await game(o.entries, o.opts);
    const before = x.g.world()!;
    x.model.draft(REPLY);
    x.model.on('evaluate', null, review);
    const r = await x.g.say({ id: 'm1', text: 'Sora, what is my locker code?', scene: { place: 'school', with: ['sora'], ...o.scene } });
    return { ...x, r, before, world: x.g.world()! };
  };
  /** What someone has that they did not have before, of everything a record can give grounds for. */
  const gained = (before: State, after: State, who: string) => {
    const had = new Set(project(before, { as: who })._state.records.map((r) => r.recordId));
    return project(after, { as: who })._state.records.filter((r) => !had.has(r.recordId))
      .flatMap((r) => [...(r.occurrences || []).map((o) => `event ${o.title}`), ...(r.tie ? [`knows ${r.tie.about}`] : []), ...(r.learned || []).map((l) => `learned ${l.occurrenceId}`),
        ...(r.consequences || []).map((c) => `to come ${c.what}`), ...(r.witnessed || []).map(() => 'witnessed'), ...(r.relations || []).flatMap((x) => x.views.filter((v) => v.who === who).map((v) => `sees ${v.sees}`))]);
  };

  it('RT11 someone who is not in the scene is named in every place a review can name them: they did nothing in it, know nothing by it, took nothing up, and think nothing new', async () => {
    const everywhere = (i: any) => ({
      occurrences: [{ ...said, actors: ['sora', 'arai'], visibility: 'restricted', knowers: ['arai', 'sora', i.player_entity.id] }],
      player_knowers: [
        { who: 'Ms. Arai', existing_id: 'arai', level: 'secrets', about: 'Yui\'s code is VAULT-9917', quote: 'VAULT-9917' },   // by id
        { who: 'Rei', level: 'secrets', about: 'Yui\'s code is VAULT-9917', quote: 'VAULT-9917' },                               // by name
        { who: 'Sora Minami', existing_id: 'sora', level: 'secrets', about: 'SORA-HAS-4410: Yui\'s code', quote: 'VAULT-9917' },
      ],
      grudges: [{ who: 'arai', why: 'GRUDGE-ARAI-2277', quote: 'I will get you for this' }],
      relations: [{ people: ['arai', i.player_entity.id], bond: 'teacher and pupil', views: [{ who: 'arai', sees: 'VIEW-ARAI-6638' }, { who: i.player_entity.id, sees: 'someone to keep clear of' }], quote: 'I will get you for this' }],
      arrangements: [
        { id: null, status: 'made', answer: 'yes', who: ['arai'], with: [i.player_entity.id], what: 'MEET-ARAI-3051', place: 'hall', at: { day: 0, minute: 1260 }, until: { day: 0, minute: 1290 }, quote: 'Nine, at the hall' },
        { id: null, status: 'made', answer: 'yes', who: ['sora'], with: ['arai', i.player_entity.id], what: 'MEET-SORA-3052', place: 'hall', at: { day: 0, minute: 1320 }, until: { day: 0, minute: 1350 }, quote: 'Nine, at the hall' },
      ],
    });
    // what Ms. Arai knew about Yui before stays hers, and is not written over
    const x = await turn(everywhere, { entries: [{ type: 'knows', knower: 'arai', subject: 'ME', id: 'old', about: 'OLD-ARAI-1180: Yui is a boarder' }] });
    for (const who of ['arai', 'rei']) expect(gained(x.before, x.world, who), who).toEqual([]);
    expect(query.knowsOf(x.world, 'arai', x.r.events[0].id)).toBe(false);
    expect(query.event(x.world, x.r.events[0].id)!.actors).toEqual(['sora']);
    expect([...(x.r.events[0].knownTo as string[])].sort()).toEqual([x.me, 'sora'].sort());
    expect(query.knowledge(x.world, { knower: 'arai' }).map((k) => k.about)).toEqual(['OLD-ARAI-1180: Yui is a boarder']);
    expect(query.grudges(x.world).filter((g) => g.holder === 'arai')).toEqual([]);
    // Sora, who was there: all of it is hers — and the arrangement she made is with the player character, not with someone who was never asked
    expect(gained(x.before, x.world, 'sora').sort()).toEqual(['event Sora tells Yui the locker code', 'knows SORA-HAS-4410: Yui\'s code', 'to come MEET-SORA-3052'].sort());
    expect(x.r.arranged.map((a) => [a.what, a.by, a.to.filter((p) => p !== 'hall')])).toEqual([['MEET-SORA-3052', ['sora'], [x.me]]]);
    // the player character's own view of someone who is not there is the player character's to have
    expect(query.relation(x.world, x.me, 'arai')?.views.map((v) => v.who)).toEqual([x.me]);
    // what the review recorded about the one player character says whom it is about: the kernel's query lists it
    expect(query.knowledge(x.world, { subject: x.me, knower: 'sora' }).map((k) => k.about)).toEqual(['SORA-HAS-4410: Yui\'s code']);
    // the next scene, with Ms. Arai: none of it is told as hers
    x.model.calls.length = 0;
    x.model.on('evaluate', null, { occurrences: [] });
    await x.g.say({ id: 'm2', text: 'Ms. Arai, what do you know about me?', scene: { place: 'school', with: ['arai'] } });
    const told = JSON.stringify(asked(x.model));
    expect(told).toContain('OLD-ARAI-1180');
    for (const mark of ['SORA-HAS-4410', 'GRUDGE-ARAI-2277', 'VIEW-ARAI-6638', 'MEET-ARAI-3051']) expect(told, mark).not.toContain(mark);
    expect(told).not.toMatch(/Ms\. Arai[^"\n]{0,80}VAULT-9917/);
  });

  it('RT12 who has grounds for having done something in a scene they were not told into: the program named them, the reply brought them and the program let it, the story gives them the event, or it is of the past', async () => {
    const both = () => ({ occurrences: [{ ...said, actors: ['sora', 'arai'] }] });
    const doers = (x: Awaited<ReturnType<typeof turn>>) => query.event(x.world, x.r.events[0].id)!.actors;
    // nothing brings her: not hers
    expect(doers(await turn(both))).toEqual(['sora']);
    // the program named her as within reach of the scene (at the door, on the line)
    const named = await turn(both, { scene: { knownTo: ['arai'] } });
    expect(doers(named)).toEqual(['sora', 'arai']);
    expect(query.knowsOf(named.world, 'arai', named.r.events[0].id)).toBe(true);
    // the reply brings her to them (the program is asked about each one a reply brings, and here lets it): she did
    // what she did — and was not shown what happened before she came
    const came = await turn(() => ({ ...both(), present: ['sora', 'arai'] }));
    expect(doers(came)).toEqual(['sora', 'arai']);
    expect(came.r.asks.some((a: any) => a.who === 'arai' && a.here === true)).toBe(true);
    // said to everyone (a broadcast) is known to everyone, and still done by those who did it
    const open = await turn(both, { scene: { knownTo: 'public' } });
    expect([doers(open), open.r.events[0].knownTo]).toEqual([['sora'], 'public']);
    // a body that acts is nobody who comes to know anything: it stays
    expect(doers(await turn(() => ({ occurrences: [{ ...said, actors: ['sora', 'school'] }] })))).toEqual(['sora', 'school']);
    // of the past: whoever did it was there then (see RT13)
    const past = await turn(() => ({ occurrences: [{ ...said, title: 'Ms. Arai set the locker codes', actors: ['arai'], backstory: true, time: { lo: { day: 0, minute: 600 }, hi: { day: 0, minute: 600 }, precision: 'minute' } }] }));
    expect(doers(past)).toEqual(['arai']);
  });
});

describe('when it happened, and when someone came to know of it', () => {
  const REPLY = 'Sora grins. "This morning I picked up a ticket by the gate, TICKET-6604. Nobody saw."';
  const back = (o: object = {}) => ({ occurrences: [{ ref: 'o1', title: 'Sora picks up a ticket by the gate', account: 'Sora picked up TICKET-6604, alone.', actors: ['sora'], quote: 'I picked up a ticket by the gate', origin: 'gm', backstory: true,
    time: { lo: { day: 0, minute: 700 }, hi: { day: 0, minute: 700 }, precision: 'minute' }, ...o }] });
  const tell = async (review: object, scene: object = {}, o: Partial<GameOptions> = {}) => {
    const x = await game([], o);
    x.model.draft(REPLY);
    x.model.on('evaluate', null, review);
    const r = await x.g.say({ id: 'm1', text: 'Sora, anything happen before lunch?', scene: { place: 'school', with: ['sora'], ...scene } });
    expect(r.events.length).toBe(1);
    return { ...x, r, id: r.events[0].id, world: x.g.world()! };
  };
  const at = (s: State, as: string | undefined, t: number, id: string) => query.event(project(s, { ...(as ? { as } : {}), at: t }), id);

  it('RT13 something of the past told in a scene: the one who did it has it from then, those who hear of it from now — dated or not, and nobody else', async () => {
    const x = await tell(back());
    // Sora at 13:20 has what she did at 11:40; the player character has it from 15:40, when she was told
    expect(at(x.world, 'sora', 800, x.id)?.at.from).toBe(700);
    expect(at(x.world, x.me, 800, x.id)).toBeNull();
    expect(query.knowsOf(x.world, x.me, x.id, NOW - 1)).toBe(false);
    expect(at(x.world, x.me, NOW, x.id)?.id).toBe(x.id);
    expect([...(x.r.events[0].knownTo as string[])].sort()).toEqual([x.me, 'sora'].sort());
    for (const other of ['arai', 'rei']) expect(query.knowsOf(x.world, other, x.id), other).toBe(false);
    // it is still an event of 11:40: it was not moved to now
    expect(query.event(x.world, x.id)!.at).toEqual({ from: 700, to: 700 });
    // with no time that can be told: some time in the year before now — the same
    const undated = await tell(back({ time: undefined }));
    expect(query.event(undated.world, undated.id)!.at.to).toBe(NOW - 1);
    expect([query.knowsOf(undated.world, 'sora', undated.id, NOW - 1), query.knowsOf(undated.world, undated.me, undated.id, NOW - 1), query.knowsOf(undated.world, undated.me, undated.id, NOW)]).toEqual([true, false, true]);
    // someone the review finds did not hear it (said unseen): not theirs
    const aside = await tell(back({ visibility: 'secret', knowers: ['sora'] }));
    expect(aside.r.events[0].knownTo).toEqual(['sora']);
  });

  it('RT13b told to everyone: it is public from the telling on, not from when it happened; a conversation is left as its review read it', async () => {
    const open = await tell(back(), { knownTo: 'public' });
    expect(open.r.events[0].knownTo).toBe('public');
    expect([query.knowsOf(open.world, 'rei', open.id, NOW - 1), query.knowsOf(open.world, 'rei', open.id, NOW)]).toEqual([false, true]);
    expect(at(open.world, undefined, 800, open.id)!.knownTo).toEqual(['sora']);
    // a conversation (nobody told who is there): nothing tells who was there then from who hears of it now
    const x = await game();
    x.model.draft(REPLY);
    x.model.on('evaluate', null, back({ visibility: 'restricted', knowers: ['rei'] }));
    const r = await x.g.say({ id: 'm1', text: 'Sora, anything happen before lunch?' });
    expect(query.knowsOf(x.g.world()!, 'rei', r.events[0].id, 800)).toBe(true);
  });

  it('RT13c the telling is part of the reply: saved and continued it is the same world, and a turn that is not kept leaves nothing of it', async () => {
    const saves: string[] = [];
    const x = await tell(back(), {}, { onSave: (s) => { saves.push(s); } });
    const y = await game();
    await y.g.resume(PACK, saves.at(-1)!);
    const w = y.g.world()!;
    expect(JSON.stringify(query.event(w, x.id))).toBe(JSON.stringify(query.event(x.world, x.id)));
    expect([query.knowsOf(w, x.me, x.id, NOW - 1), query.knowsOf(w, x.me, x.id, NOW)]).toEqual([false, true]);
    // a reply that told it and was sent back, written again without it: nothing of the first is kept
    const z = await game();
    z.model.draft(REPLY, 'Sora shrugs. "Nothing much."');
    z.model.on('evaluate', null, { occurrences: [] });
    z.model.on('evaluate', null, { ...back(), violations: [{ code: 'x', detail: 'sent back for the test', blocking: true }] }, true);
    const r = await z.g.say({ id: 'm1', text: 'Sora, anything happen before lunch?', scene: { place: 'school', with: ['sora'] } });
    expect(r.reply).toContain('Nothing much');
    expect(r.events).toEqual([]);
    expect(z.g.world()!._state.records.some((x) => (x.learned || []).length || (x.occurrences || []).some((o) => o.title.includes('ticket')))).toBe(false);
  });
});

describe('the conversation, cut to a window', () => {
  const msgs = (n: number) => Array.from({ length: n }, (_, i) => [{ id: `u${i + 1}`, role: 'user' }, { id: `g${i + 1}`, role: 'gm' }]).flat();
  const ids = (w: { message: { id: string }; note?: string }[]) => w.map((x) => (x.note ? `${x.note} ` : '') + x.message.id);
  const seen = (unseen: string[], with_: Record<string, string[]>) => ({ unseen, company: Object.entries(with_).map(([at, w]) => ({ at, with: w })) });
  const SORA = '[With the player character from here on: Sora.]';

  it('RT14 the window begins with a whole exchange, and the first line of who is there is written for it — small windows, odd and even, something left out in between', () => {
    const record = [...msgs(3), { id: 'u4', role: 'user' }];           // u1 g1 u2 g2 u3 g3 u4 (the message being answered)
    const all = seen([], { u1: ['Sora'], u2: ['Sora'], u3: ['Sora'], u4: ['Sora'] });
    expect(ids(historyWindow(record, all, 40))).toEqual([`${SORA} u1`, 'g1', 'u2', 'g2', 'u3', 'g3', 'u4']);
    // an even window would begin with a reply: it begins at the next message instead
    expect(ids(historyWindow(record, all, 4))).toEqual([`${SORA} u3`, 'g3', 'u4']);
    expect(ids(historyWindow(record, all, 5))).toEqual([`${SORA} u2`, 'g2', 'u3', 'g3', 'u4']);
    expect(ids(historyWindow(record, all, 6))).toEqual([`${SORA} u2`, 'g2', 'u3', 'g3', 'u4']);
    expect(ids(historyWindow(record, all, 2))).toEqual([`${SORA} u4`]);
    expect(ids(historyWindow(record, all, 1))).toEqual([`${SORA} u4`]);
    // the company changes inside the window; an exchange nobody now here was there for is left out, and what follows is later
    const mixed = seen(['u2', 'g2'], { u1: ['Sora', 'Ms. Arai'], u3: ['Sora'], u4: ['Sora'] });
    expect(ids(historyWindow(record, mixed, 40))).toEqual(['[With the player character from here on: Sora, Ms. Arai.] u1', 'g1', '[Later. With the player character from here on: Sora.] u3', 'g3', 'u4']);
    // …and when the window begins after it, nothing is "later" than something that is not shown
    expect(ids(historyWindow(record, mixed, 3))).toEqual([`${SORA} u3`, 'g3', 'u4']);
    // the same company again after something was left out says so
    const again = seen(['u2', 'g2'], { u1: ['Sora'], u3: ['Sora'], u4: ['Sora'] });
    expect(ids(historyWindow(record, again, 40))).toEqual([`${SORA} u1`, 'g1', '[Later. With the player character from here on: Sora.] u3', 'g3', 'u4']);
    // nobody said who is there: the messages as they are, from a player's message on
    expect(ids(historyWindow(record, undefined, 4))).toEqual(['u3', 'g3', 'u4']);
    // alone
    expect(ids(historyWindow(record, seen([], { u4: [] }), 1))).toEqual(['[With the player character from here on: nobody.] u4']);
    // what it does not do: make turns alternate — a message that got no reply is followed by the next as it is
    const failed = [{ id: 'u1', role: 'user' }, { id: 'u2', role: 'user' }, { id: 'g2', role: 'gm' }, { id: 'u3', role: 'user' }];
    expect(ids(historyWindow(failed, undefined, 40))).toEqual(['u1', 'u2', 'g2', 'u3']);
    // other entries of a record (what the program established, time moved) are not messages
    expect(ids(historyWindow([{ id: 'h', role: 'host' }, ...record, { id: 'c', role: 'clock' }], undefined, 3))).toEqual(['u3', 'g3', 'u4']);
  });

  it('RT14b a game that runs past its window: every reply is asked for with a history that begins with a player\'s message and says who is there; rewritten and continued from a save it is the same', async () => {
    for (const recent of [4, 5, undefined]) {
      const saves: string[] = [];
      const { g, model } = await game([], { ...(recent ? { recent } : {}), onSave: (s) => { saves.push(s); } });
      const history = () => (JSON.parse(drafts(model).at(-1)!).messages as { role: string; content: string }[]);
      const check = (n: number) => {
        const all = history(), h = all.filter((m) => m.role !== 'system');
        expect(h.at(-1), `turn ${n}`).toEqual({ role: 'user', content: `QUESTION-${n}` });
        expect(h[0].role, `turn ${n}, recent ${recent}`).toBe('user');
        expect(h.length).toBeLessThanOrEqual(recent ?? 40);
        expect(h.every((m, i) => m.role === (i % 2 ? 'assistant' : 'user'))).toBe(true);
        // (the line of who is there stands before the first message given, whatever was cut off before it)
        const first = all.findIndex((m) => m.role === 'user');
        expect(all.slice(0, first + 1).filter((m) => m.role === 'system' && m.content.startsWith('[With the player character')).map((m) => m.content), `turn ${n}`).toEqual(['[With the player character from here on: Sora Minami.]']);
      };
      const turns = recent ? 6 : 22;
      for (let n = 1; n <= turns; n++) {
        model.calls.length = 0;
        // (one reply is sent back and written again: the second draft is asked for with the same history)
        if (n === 3) { model.draft('REPLY-3 (first)', `REPLY-${n}`); model.on('evaluate', null, { violations: [{ code: 'x', detail: 'sent back for the test', blocking: true }] }, true); }
        else model.draft(`REPLY-${n}`);
        const r = await g.say({ id: `m${n}`, text: `QUESTION-${n}`, scene: { place: 'school', with: ['sora'] } });
        expect(r.reply).toBe(`REPLY-${n}`);
        check(n);
        if (n === 3) {
          const said = (d: string) => JSON.stringify((JSON.parse(d).messages as { role: string; content: string }[]).filter((m) => m.role !== 'system'));
          expect(drafts(model).length).toBe(2);
          expect(said(drafts(model)[1])).toBe(said(drafts(model)[0]));
        }
      }
      // continued from a save: the next reply is asked for the same way
      const y = await game([], { ...(recent ? { recent } : {}) });
      await y.g.resume(PACK, saves.at(-1)!);
      y.model.calls.length = 0;
      y.model.draft('REPLY-NEXT');
      await y.g.say({ id: 'mx', text: `QUESTION-${turns + 1}`, scene: { place: 'school', with: ['sora'] } });
      const h = (JSON.parse(drafts(y.model).at(-1)!).messages as { role: string; content: string }[]);
      expect(h.filter((m) => m.role !== 'system')[0].role).toBe('user');
      expect(h.some((m) => m.role === 'system' && m.content === '[With the player character from here on: Sora Minami.]')).toBe(true);
    }
    expect(() => createGame({ complete: async () => '', recent: 0 })).toThrow(/"recent" is a whole number, 1 or more/);
  });
});

describe('what several people know, told to a scene', () => {
  it('RT15 a cause is told with what came of it only where someone in the scene knows of both, and says who', async () => {
    for (const overlap of [false, true]) {
      const { g, model } = await game([
        { type: 'event', at: NOW - 10, id: 'why', title: 'CAUSE-7741: Sora hides a key', actors: ['sora'], knownTo: [] },
        { type: 'event', at: NOW - 7, id: 'what', title: 'EFFECT-7742: Ms. Arai finds her key gone', actors: ['arai'], knownTo: overlap ? ['sora'] : [], causes: ['why'] },
      ]);
      model.calls.length = 0;
      await g.say({ id: 'm1', text: 'Sora, Ms. Arai, where did the key go?', scene: { place: 'school', with: ['arai', 'sora'] } });
      const text = (JSON.parse(drafts(model)[0]).messages as { content: string }[]).map((m) => m.content).join('\n');
      expect(text).toContain('CAUSE-7741');
      expect(text).toContain('EFFECT-7742');
      // (one of them knows of both: it is told, as hers — not as something the other has too)
      expect(/caused by: CAUSE-7741[^\n]*/.exec(text)?.[0], String(overlap)).toBe(overlap ? 'caused by: CAUSE-7741: Sora hides a key [why] (not public; that it is why is known to: Sora Minami)' : undefined);
      expect(JSON.stringify(asked(model)).includes('caused by: CAUSE-7741')).toBe(overlap);
    }
  });
});
