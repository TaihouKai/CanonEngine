// HD: a game driven by its host, with no conversation: what the host establishes (the kernel's entries, read by
// code), time it moves (the original story in between settled as in any stretch of time), and the kernel's queries
// on the game's world.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick } from './fake';
import { ROOT } from './helpers';
import { query } from '../../src/core/kernel/api';

const demo = readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8');

async function setup() {
  const x = makeEngine();
  x.host.chat = [];
  await x.engine.bind(demo, { startTick: tick(0, 8, 0), mode: 'new' });
  await x.engine.reconcile('test');
  // the player character is read from the Persona when time is first asked to move (here: to now, which moves nothing)
  await x.engine.advance({ id: 'c0', to: tick(0, 8, 0) });
  expect(x.host.chat).toHaveLength(0);
  x.model.calls.length = 0;
  return x;
}
const disp = (x: Awaited<ReturnType<typeof setup>>, id: string) => x.engine.current!.replay.state.settled.get(id)?.disposition;

describe('a game driven by its host', () => {
  it('HD1 what the host establishes is in the world at once, with no model call and no message', async () => {
    const x = await setup();
    const r = await x.engine.establish({ id: 'h1', entries: [
      { type: 'entity', entity: { id: 'ledger', name: 'the harbor ledger', kind: 'object' } },
      { type: 'event', id: 'theft', title: 'The ledger is taken from the harbor office', actors: ['mira'], places: ['harbor'], changes: [{ entity: 'ledger', predicate: 'holder', set: 'mira' }], knownTo: [] },
    ] });
    expect(r).toEqual({ taken: true, now: tick(0, 8, 0) });
    expect(x.model.calls).toHaveLength(0);
    const w = x.engine.world()!;
    expect(query.fact(w, 'ledger', 'holder')).toMatchObject({ known: true, value: 'mira', event: 'theft' });
    expect(query.recall(w, { about: ['mira'] }).map((e) => e.id)).toContain('theft');
    // nobody was told: the one who did it knows, the harbor's people do not
    expect(query.event(w, 'theft')).toMatchObject({ knownTo: [], actors: ['mira'] });
    expect(query.knowsOf(w, 'mira', 'theft')).toBe(true);
    expect(query.ties(w, 'mira').holds).toEqual(['ledger']);
  });

  it('HD2 the same id again is the same thing said twice: it counts once', async () => {
    const x = await setup();
    const e = { id: 'h1', entries: [{ type: 'event' as const, title: 'The key breaks in the lock', actors: ['mira'], places: ['harbor'] }] };
    expect((await x.engine.establish(e)).taken).toBe(true);
    const n = x.engine.current!.replay.state.occurrences.size;
    expect((await x.engine.establish(e)).taken).toBe(false);
    // a host that writes the receipt into its record twice by itself: still once
    x.host.append({ role: 'host', ...e });
    await x.engine.reconcile('test');
    expect(x.engine.current!.replay.issue).toBeNull();
    expect(x.engine.current!.replay.state.occurrences.size).toBe(n);
  });

  it('HD3 an entry that does not fit is refused and nothing is added', async () => {
    const x = await setup();
    await expect(x.engine.establish({ id: 'h1', entries: [{ type: 'facts', changes: [{ entity: 'nobody', predicate: 'alive', set: false }] }] })).rejects.toThrow(/unknown entity "nobody"/);
    await expect(x.engine.establish({ id: 'h2', entries: [{ type: 'facts', at: tick(0, 9, 0), changes: [{ entity: 'mira', predicate: 'alive', set: false }] }] })).rejects.toThrow(/later than now/);
    expect(x.host.chat).toHaveLength(0);
  });

  it('HD4 time moved by the host settles the original story in between, along its own route when nothing disturbed it', async () => {
    const x = await setup();
    const r = await x.engine.advance({ id: 'c1', to: tick(1, 13, 0) });
    expect(r).toMatchObject({ asked: tick(1, 13, 0), reached: tick(1, 13, 0), now: tick(1, 13, 0) });
    expect(r.settled.map((s) => [s.event, s.disposition])).toEqual([['medic-ambush', 'occurred'], ['council-broadcast', 'occurred']]);
    expect(x.model.calls).toHaveLength(0);
    expect(query.now(x.engine.world()!)).toBe(tick(1, 13, 0));
    expect(query.fact(x.engine.world()!, 'mira', 'alive').value).toBe(false);
  });

  it('HD5 what the host established changes how the original story is settled when time moves on', async () => {
    const x = await setup();
    // the host's own simulation has Mira die before the ambush on the road: its precondition no longer holds, and the
    // event is settled as not happening without any model
    await x.engine.advance({ id: 'c1', to: tick(1, 9, 0) });
    await x.engine.establish({ id: 'h1', entries: [{ type: 'facts', note: 'Mira died of a fever in the night', changes: [{ entity: 'mira', predicate: 'alive', set: false }] }] });
    const r = await x.engine.advance({ id: 'c2', to: tick(1, 11, 0) });
    expect(r.settled).toEqual([{ event: 'medic-ambush', title: 'Ambush of Mira', disposition: 'omitted' }]);
    expect(x.model.calls).toHaveLength(0);
  });

  it('HD6 a save and a reload give the same world; an advance with the same id is not done twice', async () => {
    const x = await setup();
    await x.engine.establish({ id: 'h1', entries: [{ type: 'event', id: 'storm', title: 'A storm closes the harbor', places: ['harbor'] }] });
    await x.engine.advance({ id: 'c1', to: tick(1, 13, 0) });
    const before = { now: query.now(x.engine.world()!), ambush: disp(x, 'medic-ambush'), n: x.engine.current!.replay.state.records.length };
    x.host.reload();
    await x.engine.onChatLoaded();
    expect({ now: query.now(x.engine.world()!), ambush: disp(x, 'medic-ambush'), n: x.engine.current!.replay.state.records.length }).toEqual(before);
    const again = await x.engine.advance({ id: 'c1', to: tick(1, 13, 0) });
    expect(again.now).toBe(before.now);
    expect(x.host.chat.filter((m) => m.role === 'clock')).toHaveLength(1);
    expect(x.model.calls).toHaveLength(0);
  });

  it('HD7 time stops at what the world has for the player character: something that comes for them, an event they took up', async () => {
    const x = await setup();
    const me = x.engine.current!.index.playerIds[0];
    expect(me).toBeTruthy();
    await x.engine.establish({ id: 'h1', entries: [
      { type: 'event', id: 'insult', title: 'The traveler insults Mira before the whole quay', actors: [me], affected: ['mira'], places: ['harbor'] },
      { type: 'grudge', holder: 'mira', target: me, why: 'the insult on the quay', because: ['insult'], comes: tick(0, 20, 0) },
    ] });
    const r = await x.engine.advance({ id: 'c1', to: tick(1, 13, 0) });
    expect(r).toMatchObject({ asked: tick(1, 13, 0), reached: tick(0, 20, 0), now: tick(0, 20, 0), stopped: { why: 'coming', at: tick(0, 20, 0), by: ['mira'], to: [me], hostile: true, what: 'the insult on the quay' } });
    expect(r.settled).toEqual([]);
    // moving on from the stop is the host's answer: the same thing does not stop time twice
    const r2 = await x.engine.advance({ id: 'c2', to: tick(1, 13, 0) });
    expect(r2.stopped).toBeUndefined();
    expect(r2.now).toBe(tick(1, 13, 0));
    expect(x.model.calls.filter((c) => c.task === 'draft')).toHaveLength(0);
  });

  it('HD8 a judgement that fails leaves time where it was; the same call again goes through', async () => {
    const x = await setup();
    await x.engine.advance({ id: 'c1', to: tick(1, 9, 0) });
    // Mira is elsewhere: the ambush cannot simply take its own course, the model has to judge it
    await x.engine.establish({ id: 'h1', entries: [{ type: 'facts', note: 'Mira sails at dawn', changes: [{ entity: 'mira', predicate: 'alive', clear: true }] }] });
    x.model.failTask.adjudicate = 99;
    await expect(x.engine.advance({ id: 'c2', to: tick(1, 11, 0) })).rejects.toThrow();
    expect(query.now(x.engine.world()!)).toBe(tick(1, 9, 0));
    expect(disp(x, 'medic-ambush')).toBeUndefined();
    x.model.failTask.adjudicate = 0;
    x.model.on('adjudicate', null, { adjudications: [{ event_id: 'medic-ambush', decision: 'omitted', time: null, account: '', actors: [], causes: [], effects: [], plan_step_ids: [], reason: 'Mira had sailed' }] });
    const r = await x.engine.advance({ id: 'c2', to: tick(1, 11, 0) });
    expect(r.now).toBe(tick(1, 11, 0));
    expect(r.settled).toEqual([{ event: 'medic-ambush', title: 'Ambush of Mira', disposition: 'omitted' }]);
    expect(x.host.chat.filter((m) => m.role === 'clock' && m.mid === 'c2')).toHaveLength(1);
  });
});

// HO: facts the host decides (settings.hostOwns). A reply cannot establish a change of one: it is an ask the host
// rules on before the reply is kept, and the fact changes when the host establishes it.
import { demoRaw } from './helpers';
import { at } from './fake';

function gated() {
  const raw = demoRaw();
  raw.predicates.push({ id: 'open', description: 'Whether a gate or a door stands open.', value_type: 'boolean' } as any);
  raw.entities.push({ id: 'gate', name: 'the harbor gate', aliases: [], kind: 'object', static_description: 'The iron gate of the harbor.', source_refs: [] } as any);
  (raw.initial_state as any).facts.push({ fact: { entity_id: 'gate', predicate: 'open', value: false }, source_refs: ['example-source'], note: 'Baseline fact.' });
  return JSON.stringify(raw);
}
async function gatedGame(rule?: (asks: any[]) => { ok: boolean; why?: string }[]) {
  const x = makeEngine({ hostOwns: ['open'] });
  x.host.chat = [];
  if (rule) (x.host as any).rule = rule;
  await x.engine.bind(gated(), { startTick: tick(0, 8, 0), mode: 'new' });
  await x.engine.reconcile('test');
  return x;
}
const opens = { scene_end: at(0, 8, 5), occurrences: [{ ref: 'o1', title: 'The watchman opens the gate', account: 'The watchman agrees and opens the harbor gate.', actors: [], quote: 'swings the gate open', origin: 'gm' }],
  transitions: [{ op: 'set', entity_id: 'gate', predicate: 'open', value: true, until: 'lasting', quote: 'swings the gate open', occurrence_ref: 'o1' }] };
const breaks = { scene_end: at(0, 8, 5), occurrences: [{ ref: 'o1', title: 'The key breaks in the lock', account: 'The watchman agrees to open the gate, but the key breaks in the lock.', actors: [], quote: 'the key snaps', origin: 'gm' }] };

describe('facts the host decides', () => {
  it('HO1 a reply that opens the gate is kept with the ask; the gate is open only once the host establishes it', async () => {
    const seen: any[] = [];
    const x = await gatedGame((asks) => { seen.push(asks); return asks.map(() => ({ ok: true })); });
    x.model.draft('The watchman shrugs and swings the gate open. [HO1]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO1]'), opens);
    const r = await x.engine.say({ id: 'u1', text: 'I talk the watchman into opening the gate.' });
    expect(r.reply).toContain('[HO1]');
    expect(r.asks).toEqual([{ change: { entity: 'gate', predicate: 'open', set: true }, quote: 'swings the gate open', in: 'The watchman opens the gate' }]);
    expect(seen).toHaveLength(1);
    expect(query.fact(x.engine.world()!, 'gate', 'open').value).toBe(false);
    // the host carried it out: it establishes the ask's change as it stands
    await x.engine.establish({ id: 'r1', entries: [{ type: 'facts', changes: r.asks.flatMap((a) => ('change' in a ? [a.change] : [])) }] });
    expect(query.fact(x.engine.world()!, 'gate', 'open').value).toBe(true);
  });

  it('HO2 the host rules it cannot be: the reply is written again with the reason, what was agreed stays, the gate stays shut, the receipt counts once', async () => {
    const x = await gatedGame((asks) => asks.map(() => ({ ok: false, why: 'the key breaks in the lock' })));
    x.model.draft('The watchman shrugs and swings the gate open. [HO2a]');
    x.model.draft('The watchman shrugs and turns the key; the key snaps. The gate stays shut. [HO2b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO2a]'), opens);
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO2b]'), breaks);
    const r = await x.engine.say({ id: 'u1', text: 'I talk the watchman into opening the gate.' });
    expect(r.reply).toContain('[HO2b]');
    expect(r.asks).toEqual([]);
    const repair = x.model.calls.filter((c) => c.task === 'draft')[1];
    expect(JSON.stringify(repair.input)).toMatch(/swings the gate open[^]*cannot: the key breaks in the lock/);
    const w = () => x.engine.world()!;
    expect(query.fact(w(), 'gate', 'open').value).toBe(false);
    expect(query.recall(w(), { text: 'key breaks' }).map((e) => e.title)).toContain('The key breaks in the lock');
    const receipt = { id: 'r1', entries: [{ type: 'entity' as const, entity: { id: 'key', name: 'the gate key', kind: 'object' as const } }, { type: 'state' as const, who: 'key', text: 'broken in the lock' }] };
    expect((await x.engine.establish(receipt)).taken).toBe(true);
    expect((await x.engine.establish(receipt)).taken).toBe(false);
    expect(query.states(w(), 'key').map((s) => s.text)).toEqual(['broken in the lock']);
  });

  it('HO3 without hostOwns the same reply establishes the fact itself', async () => {
    const x = makeEngine();
    x.host.chat = [];
    await x.engine.bind(gated(), { startTick: tick(0, 8, 0), mode: 'new' });
    await x.engine.reconcile('test');
    x.model.draft('The watchman shrugs and swings the gate open. [HO3]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO3]'), opens);
    const r = await x.engine.say({ id: 'u1', text: 'I talk the watchman into opening the gate.' });
    expect(r.asks).toEqual([]);
    expect(query.fact(x.engine.world()!, 'gate', 'open').value).toBe(true);
  });

  it('HO4 the host keeps time: a reply moves none; the time its text reaches is an ask, answered by advance', async () => {
    const x = makeEngine({ hostClock: true });
    x.host.chat = [];
    await x.engine.bind(gated(), { startTick: tick(0, 8, 0), mode: 'new' });
    await x.engine.reconcile('test');
    x.model.draft('You wait on the quay until nine. [HO4]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO4]'), { scene_end: at(0, 9, 0), time_evidence: [{ quote: 'until nine', kind: 'now', at: at(0, 9, 0) }] });
    const r = await x.engine.say({ id: 'u1', text: 'I wait on the quay until nine.' });
    expect(r.reply).toContain('[HO4]');
    expect(r.asks).toEqual([{ time: tick(0, 9, 0), quote: 'until nine' }]);
    expect(query.now(x.engine.world()!)).toBe(tick(0, 8, 0));
    const adv = await x.engine.advance({ id: 'c1', to: tick(0, 9, 0) });
    expect(adv.now).toBe(tick(0, 9, 0));
    // a reply with no word of time: nothing asked, and the minutes it would take by estimate are not counted
    x.model.draft('The gulls wheel over the quay. [HO4b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO4b]'), { scene_end: at(0, 9, 10), time_evidence: [] });
    const r2 = await x.engine.say({ id: 'u2', text: 'I look around.' });
    expect(r2.asks).toEqual([]);
    expect(query.now(x.engine.world()!)).toBe(tick(0, 9, 0));
  });

  it('HO5 a host that lets no talk move time: the reply is written again and stays in the present', async () => {
    const x = makeEngine({ hostClock: true });
    x.host.chat = [];
    (x.host as any).rule = (asks: any[]) => asks.map((a) => ('time' in a ? { ok: false, why: 'time moves on the map, not in talk' } : { ok: true }));
    await x.engine.bind(gated(), { startTick: tick(0, 8, 0), mode: 'new' });
    await x.engine.reconcile('test');
    x.model.draft('You wait on the quay until nine. [HO5a]', 'You lean on a bollard and settle in to wait. [HO5b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO5a]'), { scene_end: at(0, 9, 0), time_evidence: [{ quote: 'until nine', kind: 'now', at: at(0, 9, 0) }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[HO5b]'), { scene_end: at(0, 8, 2), time_evidence: [] });
    const r = await x.engine.say({ id: 'u1', text: 'I wait on the quay until nine.' });
    expect(r.reply).toContain('[HO5b]');
    expect(r.asks).toEqual([]);
    expect(query.now(x.engine.world()!)).toBe(tick(0, 8, 0));
  });
});
