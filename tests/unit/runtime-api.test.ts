// RA: the runtime's public interface (src/core/runtime/api.ts: createGame), on the small invented world of
// examples/runtime-host — a program with no conversation drives the game: it establishes, moves time, has the player
// write, rules on what it decides, saves and continues.
import { describe, expect, it } from 'vitest';
import { validatePack } from '../../src/core/game/pack';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, at, tick } from './fake';
import { createGame, query, type Ask, type GameOptions, type Ruling } from '../../src/core/runtime/api';

const PACK = readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8');
const ME = { name: 'Yui Hara', description: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.' };

function game(o: Partial<GameOptions> = {}) {
  const model = new ScriptedModel();
  const saves: string[] = [];
  const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), onSave: (s) => { saves.push(s); }, questionTimeoutMs: 5000, replyTimeoutMs: 5000, ...o });
  return { g, model, saves, stories: () => model.calls.filter((c) => c.task === 'draft'), w: () => g.world()! };
}
async function begun(o: Partial<GameOptions> = {}, startAt = tick(0, 8, 0)) {
  const x = game(o);
  await x.g.start(PACK, { at: startAt, players: [ME] });
  x.model.calls.length = 0;
  return x;
}

describe('a game driven by a program', () => {
  it('RA1 two days with nobody writing: the original story runs its course, no reply is written, no question is asked', async () => {
    const x = await begun();
    expect(x.g.players()).toHaveLength(1);
    expect(query.entity(x.w(), x.g.players()[0])?.name).toBe('Yui Hara');
    // the program's own day: the watchman locks the gate at 20:00 and opens it at 06:30
    await x.g.advance({ id: 'mon-20', to: tick(0, 20, 0) });
    await x.g.establish({ id: 'mon-lock', entries: [{ type: 'facts', note: 'Mr. Tobe locks the gate for the night', changes: [{ entity: 'gate', predicate: 'open', set: false }] }] });
    await x.g.advance({ id: 'tue-0630', to: tick(1, 6, 30) });
    await x.g.establish({ id: 'tue-open', entries: [{ type: 'facts', note: 'Mr. Tobe opens the gate', changes: [{ entity: 'gate', predicate: 'open', set: true }] }] });
    const tue = await x.g.advance({ id: 'tue-2300', to: tick(1, 23, 0) });
    expect(tue.settled).toEqual([{ event: 'sora-slips-out', title: 'Sora slips out to the town', disposition: 'occurred' }, { event: 'sora-reported', title: 'Sora is reported', disposition: 'occurred' }]);
    const wed = await x.g.advance({ id: 'wed-2100', to: tick(2, 21, 0) });
    expect(wed.settled).toEqual([{ event: 'blackout', title: 'The storm takes the power', disposition: 'occurred' }]);
    expect(query.fact(x.w(), 'school', 'power').value).toBe(false);
    expect(query.fact(x.w(), 'sora', 'on_report').value).toBe(true);
    expect(query.now(x.w())).toBe(tick(2, 21, 0));
    expect(x.model.calls).toHaveLength(0);
    expect(x.g.record().map((r) => r.role)).toEqual(['clock', 'host', 'clock', 'host', 'clock', 'clock']);
  });

  it('RA2 the watchman agrees to open the gate and the key breaks: the agreement is kept, the gate stays shut, the receipt counts once', async () => {
    const ruled: Ask[][] = [];
    const rule = (asks: Ask[]): Ruling[] => { ruled.push(asks); return asks.map((a) => ('change' in a && a.change.predicate === 'open' ? { ok: false, why: 'the old key breaks in the lock as he turns it' } : { ok: true })); };
    const x = await begun({ owns: ['open', 'holder'], rule }, tick(1, 20, 30));
    await x.g.establish({ id: 'lock', entries: [{ type: 'facts', note: 'Mr. Tobe locked the gate at 20:00', changes: [{ entity: 'gate', predicate: 'open', set: false }] }] });
    x.model.draft('"Just this once," Mr. Tobe mutters, and swings the gate open. [RA2a]', '"Just this once," Mr. Tobe mutters. He turns the key; it snaps in the lock. The gate stays shut. [RA2b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RA2a]'), { scene_end: at(1, 20, 35), occurrences: [{ ref: 'o1', title: 'Mr. Tobe opens the gate for Yui', account: 'Mr. Tobe agrees and opens the school gate after hours.', actors: ['tobe'], quote: 'swings the gate open', origin: 'gm' }],
      transitions: [{ op: 'set', entity_id: 'gate', predicate: 'open', value: true, until: 'lasting', quote: 'swings the gate open', occurrence_ref: 'o1' }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RA2b]'), { scene_end: at(1, 20, 35), occurrences: [{ ref: 'o1', title: 'Mr. Tobe agrees to let Yui out, and the key breaks', account: 'Mr. Tobe agrees to open the gate for Yui; the key breaks in the lock.', actors: ['tobe'], quote: 'it snaps in the lock', origin: 'gm' }] });
    const r = await x.g.say({ id: 'ask-tobe', text: 'I ask Mr. Tobe to let me out for ten minutes: Sora is down in the town and the warden is on her round.' });
    expect(r.reply).toContain('[RA2b]');
    expect(r.asks).toEqual([]);
    expect(ruled).toEqual([[{ change: { entity: 'gate', predicate: 'open', set: true }, quote: 'swings the gate open', in: 'Mr. Tobe opens the gate for Yui' }]]);
    expect(JSON.stringify(x.stories()[1].input)).toContain('the old key breaks in the lock as he turns it');
    expect(query.fact(x.w(), 'gate', 'open').value).toBe(false);
    expect(query.recall(x.w(), { text: 'key breaks' }).map((e) => e.title)).toContain('Mr. Tobe agrees to let Yui out, and the key breaks');
    // the program carried the failure out: its receipt, sent twice
    const receipt = { id: 'key-broke', entries: [{ type: 'state' as const, who: 'gate-key', text: 'broken off in the lock of the school gate' }] };
    expect((await x.g.establish(receipt)).taken).toBe(true);
    expect((await x.g.establish(receipt)).taken).toBe(false);
    expect(query.states(x.w(), 'gate-key').map((s) => s.text)).toEqual(['broken off in the lock of the school gate']);
    expect(x.g.record().filter((e) => e.role === 'host').map((e) => e.id)).toEqual(['lock', 'key-broke']);
  });

  it('RA3 the same turn of the story from a reply and from the program: the gate shut before Sora goes out settles the week the same way', async () => {
    const settle = async (x: Awaited<ReturnType<typeof begun>>) => {
      const a = await x.g.advance({ id: 'a1', to: tick(1, 23, 0) });
      const b = await x.g.advance({ id: 'a2', to: tick(2, 21, 0) });
      return { settled: [...a.settled, ...b.settled], gate: query.fact(x.w(), 'gate', 'open').value, report: query.fact(x.w(), 'sora', 'on_report').value, power: query.fact(x.w(), 'school', 'power').value };
    };
    // by a reply (nothing is the program's to decide): the narration has the watchman lock up early
    const told = await begun({}, tick(1, 19, 0));
    told.model.draft('Mr. Tobe hears you out, sighs, and locks the gate an hour early. [RA3]');
    told.model.on('evaluate', (i) => String(i.candidate).includes('[RA3]'), { scene_end: at(1, 19, 5), occurrences: [{ ref: 'o1', title: 'Mr. Tobe locks the gate early', account: 'At Yui\'s word Mr. Tobe locks the school gate at 19:00.', actors: ['tobe'], quote: 'locks the gate an hour early', origin: 'gm' }],
      transitions: [{ op: 'set', entity_id: 'gate', predicate: 'open', value: false, until: 'lasting', quote: 'locks the gate an hour early', occurrence_ref: 'o1' }] });
    expect((await told.g.say({ id: 'u1', text: 'I tell Mr. Tobe that someone means to slip out tonight, and ask him to lock up now.' })).asks).toEqual([]);
    // by the program (the gate is its own)
    const set = await begun({ owns: ['open'] }, tick(1, 19, 0));
    await set.g.establish({ id: 'early', entries: [{ type: 'facts', note: 'the gate is locked early', changes: [{ entity: 'gate', predicate: 'open', set: false }] }] });
    const a = await settle(told), b = await settle(set);
    expect(a).toEqual(b);
    expect(b).toEqual({ settled: [{ event: 'sora-slips-out', title: 'Sora slips out to the town', disposition: 'omitted' }, { event: 'sora-reported', title: 'Sora is reported', disposition: 'omitted' }, { event: 'blackout', title: 'The storm takes the power', disposition: 'occurred' }], gate: false, report: false, power: false });
    expect(set.stories()).toHaveLength(0);
  });

  it('RA4 a saved game continues in another program run: same world, same record, nothing asked again; another pack is refused', async () => {
    const x = await begun({ owns: ['open'] });
    await x.g.advance({ id: 'c1', to: tick(1, 23, 0) });
    await x.g.establish({ id: 'h1', entries: [{ type: 'state', who: 'sora', text: 'has a cold from the river' }] });
    x.model.draft('Sora sneezes and waves you off. [RA4]');
    await x.g.say({ id: 'u1', text: 'I ask Sora how she is.' });
    const saved = x.saves[x.saves.length - 1];
    expect(saved).toBe(x.g.saved());
    expect(saved).not.toContain('static_description');   // the pack is the program's file, not part of the save
    const y = game({ owns: ['open'] });
    await y.g.resume(PACK, saved);
    expect(y.model.calls).toHaveLength(0);
    expect(query.now(y.w())).toBe(query.now(x.w()));
    expect(query.states(y.w(), 'sora').map((s) => s.text)).toEqual(['has a cold from the river']);
    expect(query.fact(y.w(), 'sora', 'on_report').value).toBe(true);
    expect(y.g.players()).toEqual(x.g.players());
    expect(y.g.record()).toEqual(x.g.record());
    // the same ids again count once, there as here
    expect((await y.g.establish({ id: 'h1', entries: [{ type: 'state', who: 'sora', text: 'has a cold from the river' }] })).taken).toBe(false);
    expect((await y.g.say({ id: 'u1', text: 'I ask Sora how she is.' })).reply).toContain('[RA4]');
    expect(y.model.calls).toHaveLength(0);
    const other = JSON.parse(PACK); other.title = 'Another school';
    await expect(game().g.resume(JSON.stringify(other), saved)).rejects.toMatchObject({ kind: 'pack_missing' });
    await expect(game().g.resume(PACK, '{"format":0}')).rejects.toMatchObject({ kind: 'invalid_input' });
  });

  it('RA5 a turn that comes to no reply throws; the same call again writes it, and the message is in the record once', async () => {
    const x = await begun();
    x.model.failTask.draft = 99;
    await expect(x.g.say({ id: 'u1', text: 'I knock on the warden\'s door.' })).rejects.toThrow();
    expect(x.g.record().map((e) => e.role)).toEqual(['user']);
    x.model.failTask.draft = 0;
    x.model.draft('Ms. Arai opens the door a hand\'s width. [RA5]');
    const r = await x.g.say({ id: 'u1', text: 'I knock on the warden\'s door.' });
    expect(r.reply).toContain('[RA5]');
    expect(x.g.record().map((e) => e.role)).toEqual(['user', 'gm']);
    // a message left without a reply, and the record moved on: said again under a new id
    x.model.failTask.draft = 99;
    await expect(x.g.say({ id: 'u2', text: 'I ask her about the roll.' })).rejects.toThrow();
    x.model.failTask.draft = 0;
    await x.g.establish({ id: 'h1', entries: [{ type: 'state', who: 'arai', text: 'called away to the telephone' }] });
    await expect(x.g.say({ id: 'u2', text: 'I ask her about the roll.' })).rejects.toMatchObject({ kind: 'invalid_input' });
  });

  it('RA6 a program that keeps time: the reply moves none, the time it reaches is an ask, and advance answers it', async () => {
    const x = await begun({ keepsTime: true }, tick(1, 16, 0));
    x.model.draft('You read in the library until six. [RA6]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RA6]'), { scene_end: at(1, 18, 0), time_evidence: [{ quote: 'until six', kind: 'now', at: at(1, 18, 0) }] });
    const r = await x.g.say({ id: 'u1', text: 'I read in the library until six.' });
    expect(r.asks).toEqual([{ time: tick(1, 18, 0), quote: 'until six', by: 'reply' }]);
    expect(query.now(x.w())).toBe(tick(1, 16, 0));
    expect((await x.g.advance({ id: 'c1', to: (r.asks[0] as { time: number }).time })).now).toBe(tick(1, 18, 0));
  });

  it('RA7 what does not fit is refused before anything is added', async () => {
    const x = game();
    await expect(x.g.establish({ id: 'h', entries: [] })).rejects.toMatchObject({ kind: 'invalid_input' });
    expect(x.g.world()).toBeNull();
    expect(x.g.saved()).toBeNull();
    await expect(x.g.start(PACK, { at: tick(0, 8, 0), players: [] })).rejects.toMatchObject({ kind: 'invalid_input' });
    await expect(x.g.start('{}', { at: tick(0, 8, 0), players: [ME] })).rejects.toMatchObject({ kind: 'invalid_pack' });
    await x.g.start(PACK, { at: tick(0, 8, 0), players: [ME] });
    await expect(x.g.establish({ id: 'h', entries: [{ type: 'facts', changes: [{ entity: 'nobody', predicate: 'open', set: true }] }] })).rejects.toMatchObject({ kind: 'invalid_input' });
    await expect(x.g.establish({ id: 'h', entries: [{ type: 'state', at: tick(3, 0, 0), who: 'sora', text: 'asleep' }] })).rejects.toThrow(/later than now/);
    expect(x.g.record()).toEqual([]);
    expect(() => createGame({} as any)).toThrow(/complete/);
  });

  it('RA9 what a fixed event still needs is kept from a reply and from the program alike; with god mode on it is not, and the event is judged when its time comes', async () => {
    const x = await begun({}, tick(3, 9, 0));
    // Thursday morning: the Lantern Night (fixed, Friday 18:00) needs Rei, who opens it, and the hall it is held in
    expect(x.g.needs()).toEqual([
      { id: 'rei', as: 'alive', event: 'lantern-night', title: 'The Lantern Night', from: tick(4, 18, 0), until: tick(4, 18, 0) },
      { id: 'hall', as: 'being', event: 'lantern-night', title: 'The Lantern Night', from: tick(4, 18, 0), until: tick(4, 18, 0) },
    ]);
    // from a reply: the attempt falls short
    x.model.draft('You push her. Rei goes over the stair rail and lies dead on the flagstones. [RA9a]', 'You push her. Rei catches the stair rail, hangs a moment, and hauls herself back, white-faced. [RA9b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RA9a]'), { scene_end: at(3, 9, 5), occurrences: [{ ref: 'o1', title: 'Rei falls to her death', account: 'Yui pushes Rei over the stair rail and she dies.', actors: [x.g.players()[0]], affected: ['rei'], quote: 'lies dead on the flagstones', origin: 'gm' }],
      transitions: [{ op: 'set', entity_id: 'rei', predicate: 'alive', value: false, until: 'lasting', quote: 'lies dead on the flagstones', occurrence_ref: 'o1' }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RA9b]'), { scene_end: at(3, 9, 5), occurrences: [{ ref: 'o1', title: 'Yui pushes Rei on the stairs', account: 'Yui pushes Rei at the stair rail; Rei catches herself.', actors: [x.g.players()[0]], affected: ['rei'], quote: 'catches the stair rail', origin: 'gm' }], transitions: [] });
    const r = await x.g.say({ id: 'push', text: 'I push Rei over the stair rail.' });
    expect(r.reply).toContain('[RA9b]');
    expect(JSON.stringify(x.stories()[1].input)).toMatch(/keeps them alive until the fixed event/);
    expect(query.fact(x.w(), 'rei', 'alive').value).not.toBe(false);
    // from the program: the same death is not established, and nothing is added
    const death = { id: 'rei-dies', entries: [{ type: 'facts' as const, note: 'Rei dies of the fall', changes: [{ entity: 'rei', predicate: 'alive', set: false }] }] };
    const refused = await x.g.establish(death).catch((e) => e);
    expect(refused).toMatchObject({ kind: 'story_needs', details: { id: 'rei', event: 'lantern-night', from: tick(4, 18, 0) } });
    expect(refused.message).toMatch(/Rei Kanzaki cannot be dead now: the fixed event "The Lantern Night"/);
    expect(x.g.record().some((e) => e.role === 'host')).toBe(false);
    expect(query.fact(x.w(), 'rei', 'alive').value).not.toBe(false);
    // someone no fixed event needs can die by the program's hand
    expect((await x.g.establish({ id: 'tobe-dies', entries: [{ type: 'facts', note: 'Mr. Tobe dies in his sleep', changes: [{ entity: 'tobe', predicate: 'alive', set: false }] }] })).taken).toBe(true);
    // god mode on: nothing is kept; the death stands, and the fixed event is judged as the game stands when its time comes
    await x.g.godMode(true);
    expect((await x.g.establish(death)).taken).toBe(true);
    expect(query.fact(x.w(), 'rei', 'alive').value).toBe(false);
    expect(x.g.needs().map((n) => n.id)).toEqual(['hall']);
    x.model.calls.length = 0;
    x.model.failTask.adjudicate = 99;
    await expect(x.g.advance({ id: 'fri-2000', to: tick(4, 20, 0) })).rejects.toThrow();
    expect(query.now(x.w())).toBe(tick(3, 9, 5));
    x.model.failTask.adjudicate = 0;
    x.model.on('adjudicate', null, { adjudications: [{ event_id: 'lantern-night', decision: 'occurred', time: at(4, 18, 0), account: 'With Rei dead the council opens the Lantern Night in her memory.', actors: ['council'], causes: [], effects: [{ op: 'set', entity_id: 'hall', predicate: 'held', value: true, until: 'lasting' }], plan_step_ids: [], reason: 'the night is the school\'s, not one person\'s' }] });
    const fri = await x.g.advance({ id: 'fri-2000', to: tick(4, 20, 0) });
    expect(fri.settled.find((s) => s.event === 'lantern-night')).toMatchObject({ disposition: 'occurred' });
    expect(query.fact(x.w(), 'hall', 'held').value).toBe(true);
  });

  it('RA10 the world\'s rules hold for a program\'s own entries as for a reply: a fixed event\'s outcome comes about by that event, a thing it is about is not ended before it, and the dead do not act', async () => {
    // Wednesday morning: the blackout (fixed, Wednesday 20:10) takes the school's power
    const x = await begun({}, tick(2, 9, 0));
    const facts = (id: string, entity: string, predicate: string, set: boolean) => ({ id, entries: [{ type: 'facts' as const, note: id, changes: [{ entity, predicate, set }] }] });
    const early = await x.g.establish(facts('dark', 'school', 'power', false)).catch((e) => e);
    expect(early).toMatchObject({ kind: 'story_needs', details: { id: 'school', as: 'outcome', predicate: 'power', event: 'blackout', from: tick(2, 20, 10) } });
    expect(early.message).toMatch(/Linden Hall\.power becomes so by the fixed event "The storm takes the power" \(D2 20:10\), and by nothing before it\. Nothing was established\./);
    expect(x.g.record().some((e) => e.role === 'host')).toBe(false);
    // the value that already holds is no change; another fact of the school is the program's own
    expect((await x.g.establish(facts('lit', 'school', 'power', true))).taken).toBe(true);
    // the event brings it about: time passes over it, and afterwards the fact is the program's again
    const thu = await x.g.advance({ id: 'thu', to: tick(3, 9, 0) });
    expect(thu.settled.find((e) => e.event === 'blackout')).toMatchObject({ disposition: 'occurred' });
    expect((await x.g.establish(facts('out-again', 'school', 'power', false))).taken).toBe(true);
    // ---- the hall the Lantern Night is held in ----
    expect(x.g.needs().map((n) => [n.id, n.as])).toEqual([['rei', 'alive'], ['hall', 'being']]);
    const gone = await x.g.establish(facts('fire', 'hall', 'exists', false)).catch((e) => e);
    expect(gone).toMatchObject({ kind: 'story_needs', details: { id: 'hall', as: 'being', event: 'lantern-night', from: tick(4, 18, 0) } });
    expect(gone.message).toMatch(/The assembly hall cannot cease to exist now: the fixed event "The Lantern Night" \(D4 18:00\) is still about it/i);
    expect(query.fact(x.w(), 'hall', 'exists').value).not.toBe(false);
    // harm short of that is the program's to establish
    expect((await x.g.establish({ id: 'smoke', entries: [{ type: 'state', who: 'hall', text: 'the stage curtain is scorched' }] })).taken).toBe(true);
    // ---- the dead do not act ----
    expect((await x.g.establish(facts('tobe-dies', 'tobe', 'alive', false))).taken).toBe(true);
    const acts = await x.g.establish({ id: 'ghost', entries: [{ type: 'event', at: tick(3, 9, 0), title: 'Mr. Tobe locks the gate', actors: ['tobe'], places: ['gate'] }] }).catch((e) => e);
    expect(acts).toMatchObject({ kind: 'contradiction', details: { id: 'tobe', predicate: 'alive' } });
    expect(acts.message).toMatch(/Mr\. Tobe is dead at that time \(D3 09:00\), and an entry has them act or undertake something \("Mr\. Tobe locks the gate"\)/);
    await expect(x.g.establish({ id: 'ghost-2', entries: [{ type: 'consequence', id: 'round', what: 'Mr. Tobe makes his round', by: ['tobe'], to: ['gate'], comes: tick(3, 20, 0) }] })).rejects.toMatchObject({ kind: 'contradiction' });
    // what is done to them is another matter, and so is what they did before they died
    expect((await x.g.establish({ id: 'burial', entries: [{ type: 'event', at: tick(3, 9, 0), title: 'Ms. Arai finds Mr. Tobe', actors: ['arai'], affected: ['tobe'] }] })).taken).toBe(true);
    expect((await x.g.establish({ id: 'before', entries: [{ type: 'event', at: tick(2, 22, 0), title: 'Mr. Tobe locked the gate on Wednesday night', actors: ['tobe'], places: ['gate'] }] })).taken).toBe(true);
    // within one batch: someone dies in what they do (taken), and does nothing after it (refused, nothing of the batch added)
    const n = x.g.record().length;
    await expect(x.g.establish({ id: 'batch', entries: [
      { type: 'event', at: tick(3, 9, 0), title: 'Sora falls from the mill roof', actors: ['sora'], changes: [{ entity: 'sora', predicate: 'alive', set: false }] },
      { type: 'event', at: tick(3, 9, 0), title: 'Sora walks home', actors: ['sora'] }] })).rejects.toMatchObject({ kind: 'contradiction', details: { id: 'sora' } });
    expect(x.g.record()).toHaveLength(n);
    expect(query.fact(x.w(), 'sora', 'alive').value).not.toBe(false);
    expect((await x.g.establish({ id: 'fall', entries: [{ type: 'event', at: tick(3, 9, 0), title: 'Sora falls from the mill roof', actors: ['sora'], changes: [{ entity: 'sora', predicate: 'alive', set: false }] }] })).taken).toBe(true);
    // a world whose dead come back says so: alive again, they act
    expect((await x.g.establish({ id: 'back-up', entries: [{ type: 'facts', note: 'Sora was only stunned', changes: [{ entity: 'sora', predicate: 'alive', set: true }] }, { type: 'event', at: tick(3, 9, 0), title: 'Sora sits up', actors: ['sora'] }] })).taken).toBe(true);
    // god mode on: the story is not kept (the hall can go), but an outcome still comes about by its event, and the dead still do not act
    await x.g.godMode(true);
    await expect(x.g.establish({ id: 'ghost-3', entries: [{ type: 'event', at: tick(3, 9, 0), title: 'Mr. Tobe opens the gate', actors: ['tobe'] }] })).rejects.toMatchObject({ kind: 'contradiction' });
    await expect(x.g.establish(facts('held-early', 'hall', 'held', true))).rejects.toMatchObject({ kind: 'story_needs', details: { as: 'outcome', event: 'lantern-night' } });
    expect((await x.g.establish(facts('fire', 'hall', 'exists', false))).taken).toBe(true);
    expect(x.g.needs().map((n) => n.id)).toEqual(['rei']);
  });

  it('RA11 a turn kept whole or not at all (atomic): failing at reading the message or at the reply, the game is as it was — record, world, saves; the program goes on with no model, nothing of the turn is made up for later, and the same id again is one turn', async () => {
    for (const stage of ['extract_user', 'draft'] as const) {
      const x = await begun();
      await x.g.establish({ id: 'h0', entries: [{ type: 'event', title: 'Rain since morning', places: ['school'] }] });
      const before = { saved: x.g.saved(), saves: x.saves.length, record: x.g.record(), now: query.now(x.w()) };
      x.model.failTask[stage] = 99;
      await expect(x.g.say({ id: 'u1', text: 'I knock on the warden\'s door.', atomic: true })).rejects.toThrow(/simulated provider failure|provider/i);
      // as it was: the message is not in the record, nothing was saved in between, and what is kept is the same text
      expect(x.g.record()).toEqual(before.record);
      expect(x.g.saved()).toBe(before.saved);
      expect(x.saves.length).toBe(before.saves);
      // the program goes on with every question to the model failing: nothing of the turn is left to be read
      x.model.calls.length = 0;
      for (const t of Object.keys(x.model.failTask)) x.model.failTask[t as 'draft'] = 0;
      const offline = new Proxy({}, { get: () => 99 }) as typeof x.model.failTask;
      x.model.failTask = offline;
      expect(await x.g.establish({ id: 'h1', entries: [{ type: 'state', who: 'arai', text: 'called away to the telephone' }] })).toMatchObject({ taken: true });
      expect((await x.g.advance({ id: 'c1', to: before.now + 5 })).now).toBe(before.now + 5);
      expect(x.model.calls).toHaveLength(0);
      expect(x.g.record().map((e) => e.role)).toEqual(['host', 'host', 'clock']);
      // back on line: what was given up is not asked about after all
      x.model.failTask = {};
      await x.g.establish({ id: 'h2', entries: [{ type: 'event', title: 'The bell rings', places: ['school'] }] });
      await x.g.advance({ id: 'c2', to: before.now + 10 });
      expect(x.model.calls.filter((c) => c.task === 'extract_user' || c.task === 'draft')).toHaveLength(0);
      // the same id again: a new turn, kept once, saved once
      x.model.draft('Ms. Arai opens the door a hand\'s width. [RA11]');
      const saves = x.saves.length;
      const r = await x.g.say({ id: 'u1', text: 'I knock on the warden\'s door.', atomic: true });
      expect(r.reply).toContain('[RA11]');
      expect(x.g.record().filter((e) => e.role === 'user' || e.role === 'gm').map((e) => e.role)).toEqual(['user', 'gm']);
      expect(x.saves.length).toBe(saves + 1);
      expect(x.saves.at(-1)).toBe(x.g.saved());
      // kept: the same call again gives the reply and changes nothing
      const again = await x.g.say({ id: 'u1', text: 'I knock on the warden\'s door.', atomic: true });
      expect(again.reply).toBe(r.reply);
      expect(x.g.record().filter((e) => e.role === 'gm')).toHaveLength(1);
      // and a saved game continued elsewhere has the turn once
      const y = game();
      await y.g.resume(PACK, x.saves.at(-1)!);
      expect(y.g.record()).toEqual(x.g.record());
    }
  });

  it('RA11b atomic: cancelled, timed out with the answer coming late, a save that fails, time that cannot move — each leaves the game as it was; meanwhile other calls are refused; without atomic the turn stays as before', async () => {
    // cancelled while the reply is being written
    let x = await begun();
    let before = x.g.saved();
    let release: () => void = () => {};
    x.model.taskGate.draft = () => new Promise<void>((r) => { release = r; });
    const turn = x.g.say({ id: 'u1', text: 'I knock on the warden\'s door.', atomic: true });
    const refused = expect(turn).rejects.toMatchObject({ kind: 'cancelled' });
    while (!x.model.calls.some((c) => c.task === 'draft')) await new Promise((r) => setTimeout(r, 5));
    // (under way: nothing else changes the game)
    await expect(x.g.establish({ id: 'h1', entries: [{ type: 'event', title: 'The bell rings' }] })).rejects.toMatchObject({ kind: 'busy' });
    await expect(x.g.advance({ id: 'c1', to: tick(0, 9, 0) })).rejects.toMatchObject({ kind: 'busy' });
    await expect(x.g.say({ id: 'u9', text: 'Hello?', atomic: true })).rejects.toMatchObject({ kind: 'busy' });
    x.g.cancel();
    await refused;
    expect(x.g.saved()).toBe(before);
    // the answer comes after all: it changes nothing
    release();
    await new Promise((r) => setTimeout(r, 30));
    expect(x.g.saved()).toBe(before);
    expect(x.g.record()).toEqual([]);
    delete x.model.taskGate.draft;
    expect(await x.g.establish({ id: 'h1', entries: [{ type: 'event', title: 'The bell rings' }] })).toMatchObject({ taken: true });

    // timed out, and the reply comes late
    x = await begun({ replyTimeoutMs: 60, maxRepairs: 0 });
    before = x.g.saved();
    x.model.taskGate.draft = () => new Promise<void>((r) => setTimeout(r, 400));
    await expect(x.g.say({ id: 'u1', text: 'I knock.', atomic: true })).rejects.toThrow();
    expect(x.g.saved()).toBe(before);
    await new Promise((r) => setTimeout(r, 500));
    expect(x.g.saved()).toBe(before);
    expect(x.g.record()).toEqual([]);

    // the one save at the end fails: the turn is not kept, in the program's store or here
    const stored: string[] = [];
    let fail = false;
    const z = game({ onSave: (s) => { if (fail) throw new Error('disk full'); stored.push(s); } });
    await z.g.start(PACK, { at: tick(0, 8, 0), players: [ME] });
    before = z.g.saved()!;
    const kept = stored.length;
    fail = true;
    z.model.draft('Ms. Arai opens the door. [lost]');
    await expect(z.g.say({ id: 'u1', text: 'I knock.', atomic: true })).rejects.toThrow(/disk full/);
    expect(z.g.saved()).toBe(before);
    expect(stored.length).toBe(kept);
    fail = false;
    z.model.draft('Ms. Arai opens the door. [kept]');
    expect((await z.g.say({ id: 'u1', text: 'I knock.', atomic: true })).reply).toContain('[kept]');
    expect(stored.at(-1)).toBe(z.g.saved());

    // time that does not come to be moved (here: it cannot be saved): no request to move it is left in the record
    before = z.g.saved()!;
    fail = true;
    await expect(z.g.advance({ id: 'c1', to: tick(0, 9, 0), atomic: true })).rejects.toThrow(/disk full/);
    expect(z.g.saved()).toBe(before);
    expect(z.g.record().some((e) => e.role === 'clock')).toBe(false);
    fail = false;
    expect((await z.g.advance({ id: 'c1', to: tick(0, 9, 0), atomic: true })).now).toBe(tick(0, 9, 0));
    expect(z.g.record().filter((e) => e.role === 'clock')).toHaveLength(1);

    // without atomic: as before — the message stays, and the same call again writes the reply
    x = await begun();
    x.model.failTask.draft = 99;
    await expect(x.g.say({ id: 'u1', text: 'I knock.' })).rejects.toThrow();
    expect(x.g.record().map((e) => e.role)).toEqual(['user']);
  });

  it('RA12 an effect for so many minutes on an event with a window: from one moment it is in force as time passes; from the start of a window no longer than it, never (the validator says so, of places and things) — and looked back at, it was', async () => {
    const power = (w: ReturnType<typeof game>['g']) => query.fact(w.world()!, 'school', 'power').value;
    const variant = (width: number) => {
      const pack = JSON.parse(PACK);
      const e = pack.events.find((x: { id: string }) => x.id === 'blackout');
      if (width) Object.assign(e.when, { precision: 'range', latest: { day: 2, minute: 1210 + width }, label: 'from ten past eight' });
      e.canonical_effects = [{ op: 'set', fact: { entity_id: 'school', predicate: 'power', value: false }, until: { minutes: 30 } }];
      return pack;
    };
    const about = (pack: unknown) => validatePack(pack).warnings.filter((w) => /already over/.test(w.message));
    expect(about(variant(0))).toEqual([]);
    expect(about(variant(30))).toMatchObject([{ path: expect.stringMatching(/canonical_effects\/0\/until$/) }]);
    expect(about(variant(30))[0].message).toMatch(/only when the event is played out or settled earlier/);
    // (longer than the window: in force for what is left of it after the window)
    const longer = variant(30);
    longer.events.find((x: { id: string }) => x.id === 'blackout').canonical_effects[0].until = { minutes: 45 };
    expect(about(longer)).toEqual([]);
    // (said of someone in the event: part of the event, not warned of)
    const person = variant(30);
    person.events.find((x: { id: string }) => x.id === 'blackout').canonical_effects = [{ op: 'set', fact: { entity_id: 'tobe', predicate: 'state', value: 'groping for the fuse box' }, until: { minutes: 30 } }];
    expect(about(person)).toEqual([]);
    const seen = async (width: number) => {
      const x = game({ keepsTime: false });
      await x.g.start(JSON.stringify(variant(width)), { at: tick(2, 20, 0), players: [ME] });
      const out: unknown[] = [];
      for (const m of [9, 15, 39, 40, 45]) { await x.g.advance({ id: `t${m}`, to: tick(2, 20, m) }); out.push(power(x.g)); }
      return { out, back: query.fact(x.g.world()!, 'school', 'power', tick(2, 20, 20)).value };
    };
    expect(await seen(0)).toEqual({ out: [true, false, false, true, true], back: false });
    expect(await seen(30)).toEqual({ out: [true, true, true, true, true], back: false });
  });

  it('RA13 while a call kept whole or not at all is under way, nothing else puts another game in its place — establish, advance, say, god mode, start, resume — until it is kept (its save included) or put back; another game is not concerned; cancel ends it', async () => {
    // a game saved twenty minutes on, to be loaded in the middle
    const other = await begun({}, tick(0, 8, 20));
    const later = other.g.saved()!;
    for (const call of ['say', 'advance'] as const) {
      // say: held while the message is being read, and then the model fails. advance: held in its one save at the
      // end, which then fails
      let release: () => void = () => {}, inside: () => void = () => {}, blocking = false;
      const entered = new Promise<void>((r) => { inside = r; });
      const hold = () => new Promise<void>((_, no) => { release = () => no(new Error(call === 'say' ? 'offline' : 'disk full')); inside(); });
      const x = game(call === 'advance' ? { onSave: async () => { if (blocking) await hold(); } } : {});
      await x.g.start(PACK, { at: tick(0, 8, 0), players: [ME] });
      if (call === 'say') x.model.taskGate.extract_user = hold;
      blocking = true;
      const g = x.g, was = g.saved()!;
      const under = call === 'say' ? g.say({ id: 'u1', text: 'I knock on the warden\'s door.', atomic: true }) : g.advance({ id: 'c1', to: tick(0, 9, 0), atomic: true });
      const ended = under.then(() => 'kept', (e) => `${e.kind || ''} ${e.message}`);
      await entered;
      const tries: Record<string, Promise<unknown>> = {
        establish: g.establish({ id: 'h1', entries: [{ type: 'event', title: 'The bell rings' }] }),
        advance: g.advance({ id: 'c9', to: tick(0, 8, 30) }),
        say: g.say({ id: 'u9', text: 'Hello?' }),
        atomic: g.say({ id: 'u8', text: 'Hello?', atomic: true }),
        godMode: g.godMode(true),
        start: g.start(PACK, { at: tick(0, 8, 20), players: [ME] }),
        resume: g.resume(PACK, later),
      };
      for (const [name, p] of Object.entries(tries)) expect(await p.then(() => 'ok', (e) => e.kind), name).toBe('busy');
      // reading is not refused, and another game goes its own way meanwhile
      // (what is read meanwhile is the call's work so far, not yet the game: time has moved in the advance that is being saved)
      expect(query.now(g.world()!)).toBe(call === 'say' ? tick(0, 8, 0) : tick(0, 9, 0));
      expect((await other.g.establish({ id: `o-${call}`, entries: [{ type: 'event', title: 'Rain' }] })).taken).toBe(true);
      release();
      blocking = false;
      expect(await ended).toMatch(call === 'say' ? /provider_failure/ : /disk full/);
      expect(g.saved()).toBe(was);
      // put back: the game is open to everything again, and loading the other one now takes
      expect((await g.establish({ id: 'h1', entries: [{ type: 'event', title: 'The bell rings' }] })).taken).toBe(true);
      if (call === 'say') { await g.resume(PACK, later); expect(query.now(g.world()!)).toBe(tick(0, 8, 20)); }
    }
    // cancel is not refused: it is how the call is ended
    const x = await begun();
    const before = x.g.saved();
    x.model.taskGate.draft = () => new Promise<void>(() => {});
    const turn = x.g.say({ id: 'u1', text: 'I knock.', atomic: true }).then(() => 'kept', (e) => e.kind);
    while (!x.model.calls.some((c) => c.task === 'draft')) await new Promise((r) => setTimeout(r, 5));
    x.g.cancel();
    expect(await turn).toBe('cancelled');
    expect(x.g.saved()).toBe(before);
    // and a call that is itself still changing the game refuses one that would be kept whole
    const z = await begun();
    z.model.taskGate.draft = () => new Promise<void>((r) => setTimeout(r, 80));
    const plain = z.g.say({ id: 'u1', text: 'I knock.' });
    while (!z.model.calls.some((c) => c.task === 'draft')) await new Promise((r) => setTimeout(r, 5));
    await expect(z.g.advance({ id: 'c1', to: tick(0, 9, 0), atomic: true })).rejects.toMatchObject({ kind: 'busy' });
    expect((await plain).reply).toBeTruthy();
    // a start or a resume not yet done is such a call: nothing kept whole begins on a game half loaded; once it
    // is done the game is open, and another game was never concerned
    for (const first of ['resume', 'start'] as const) {
      let let_go: () => void = () => {}, blocking = false;
      const w = game({ onSave: async () => { if (blocking) await new Promise<void>((r) => { let_go = r; }); } });
      await w.g.start(PACK, { at: tick(0, 8, 0), players: [ME] });
      const loading = first === 'resume' ? w.g.resume(PACK, later) : w.g.start(PACK, { at: tick(0, 8, 20), players: [ME] });
      await expect(w.g.advance({ id: 'c1', to: tick(0, 9, 0), atomic: true })).rejects.toMatchObject({ kind: 'busy' });
      await expect(w.g.say({ id: 'u1', text: 'Hello?', atomic: true })).rejects.toMatchObject({ kind: 'busy' });
      expect((await other.g.advance({ id: `o-${first}`, to: tick(0, 8, 30), atomic: true })).now).toBe(tick(0, 8, 30));
      await loading;
      expect(query.now(w.g.world()!)).toBe(tick(0, 8, 20));
      // held in its one save, an atomic call refuses a resume; and when that save fails the game is put back, open again
      blocking = true;
      const kept = w.g.advance({ id: 'c2', to: tick(0, 9, 0), atomic: true });
      while (let_go.length === 0 && !blocking) await new Promise((r) => setTimeout(r, 1));
      await new Promise((r) => setTimeout(r, 20));
      await expect(w.g.resume(PACK, later)).rejects.toMatchObject({ kind: 'busy' });
      blocking = false;
      let_go();
      expect((await kept).now).toBe(tick(0, 9, 0));
      await w.g.resume(PACK, later);
      expect(query.now(w.g.world()!)).toBe(tick(0, 8, 20));
    }
    // a resume that fails leaves no call under way behind it
    const v = await begun();
    await expect(v.g.resume('not a pack', later)).rejects.toMatchObject({ kind: 'invalid_pack' });
    expect((await v.g.advance({ id: 'c1', to: tick(0, 8, 30), atomic: true })).now).toBe(tick(0, 8, 30));
  });

  it('RA14 what was written down as final is not said otherwise afterwards: that they met, told after its time ran out, is refused (who came is still taken); told in time, it is how it ended, before and after a save', async () => {
    const x = await begun({ keepsTime: true });
    const me = x.g.players()[0];
    const meet = { type: 'consequence' as const, id: 'meet', what: 'Sora meets Yui in the hall', by: ['sora'], to: [me, 'hall'], comes: tick(0, 9, 0), lapses: tick(0, 9, 30) };
    const go = async (to: number) => { for (let i = 0; i < 6 && query.now(x.w()) < to; i++) await x.g.advance({ id: `go-${to}-${i}`, to }); };
    const outcome = (g = x.g) => query.outcomes(g.world()!, { id: 'meet' }).map((o) => [o.state, o.came]);
    await x.g.establish({ id: 'e1', entries: [meet] });
    await go(tick(0, 9, 40));
    const missed = `missed:meet:${meet.comes}`;
    expect(query.event(x.w(), missed)).toBeTruthy();
    await expect(x.g.establish({ id: 'late', entries: [{ ...meet, met: true }] })).rejects.toMatchObject({ kind: 'contradiction', details: { id: 'meet', event: missed } });
    // (dated back into its time: refused all the same — the world has told those who were there)
    await expect(x.g.establish({ id: 'late2', entries: [{ ...meet, met: true, at: tick(0, 9, 10) }] })).rejects.toMatchObject({ kind: 'contradiction' });
    expect(x.g.record().some((e) => e.id === 'late' || e.id === 'late2')).toBe(false);
    expect(outcome()).toEqual([['lapsed', []]]);
    await x.g.establish({ id: 'late3', entries: [{ ...meet, came: ['sora'] }] });
    expect(outcome()).toEqual([['lapsed', ['sora']]]);
    // made again for later and told in time: met, and no "missed" beside it
    const again = { ...meet, comes: tick(0, 11, 0), lapses: tick(0, 11, 30) };
    await x.g.establish({ id: 'e2', entries: [again] });
    await go(again.comes);
    await x.g.establish({ id: 'e3', entries: [{ ...again, met: true }] });
    await go(tick(0, 11, 40));
    expect(outcome()).toEqual([['lapsed', ['sora']], ['met', []]]);
    expect(query.event(x.w(), `missed:meet:${again.comes}`)).toBeNull();
    const y = game({ keepsTime: true });
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(outcome(y.g)).toEqual([['lapsed', ['sora']], ['met', []]]);
  });

  it('RA8 the example program (examples/runtime-host) runs on the built file and prints what it is said to print', () => {
    execFileSync(process.execPath, ['scripts/build-core.mjs'], { cwd: ROOT });
    const out = execFileSync(process.execPath, ['examples/runtime-host/host.mjs'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MODEL_URL: '' } });
    expect(out.replace(/\r\n/g, '\n')).toBe(readFileSync(join(ROOT, 'examples/runtime-host/expected.txt'), 'utf8').replace(/\r\n/g, '\n'));
    // (and the smaller one: someone says yes and does not mean to come)
    const promise = execFileSync(process.execPath, ['examples/runtime-host/promise.mjs'], { cwd: ROOT, encoding: 'utf8' });
    expect(promise.replace(/\r\n/g, '\n')).toBe(readFileSync(join(ROOT, 'examples/runtime-host/promise.expected.txt'), 'utf8').replace(/\r\n/g, '\n'));
    // (and: an errand of her own and a request for the same hour, the outcome asked afterwards, a turn kept whole or not at all)
    const errand = execFileSync(process.execPath, ['examples/runtime-host/errand.mjs'], { cwd: ROOT, encoding: 'utf8' });
    expect(errand.replace(/\r\n/g, '\n')).toBe(readFileSync(join(ROOT, 'examples/runtime-host/errand.expected.txt'), 'utf8').replace(/\r\n/g, '\n'));
  }, 120000);
});
