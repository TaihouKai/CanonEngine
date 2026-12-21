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
    // the host's own simulation has Mira leave the harbor by sea before the ambush on the road
    await x.engine.advance({ id: 'c1', to: tick(1, 9, 0) });
    await x.engine.establish({ id: 'h1', entries: [{ type: 'facts', note: 'Mira died of a fever in the night', changes: [{ entity: 'mira', predicate: 'alive', set: false }] }] });
    x.model.rules.push({ task: 'adjudicate', respond: (input: any) => ({ decisions: (input.events || input.candidates || []).map((e: any) => ({ event_id: e.id || e.event_id, decision: 'omitted', account: '', effects: [], reason: 'Mira was already dead' })) }) });
    const r = await x.engine.advance({ id: 'c2', to: tick(1, 11, 0) });
    expect(r.settled.find((s) => s.event === 'medic-ambush')?.disposition).not.toBe('occurred');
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
});
