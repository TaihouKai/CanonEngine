// KA1–KA5: 上帝模式 (god mode). Off (the default), what the player writes their character does is an attempt and the
// world decides how it ends: whom a fixed (HARD) event still to come needs alive is not killed, whatever is tried —
// the GM is told so for the people in the scene, a reply in which one of them dies is sent back, and a fight's judge
// is told the life is not to be taken. On, the player's acts are what happens (as before).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick, at, occ } from './fake';
import { ROOT } from './helpers';
import { keptAlive } from '../../src/core/game/schedule';
import { factAt } from '../../src/core/kernel';

// the demo pack, with Mira one of the people of the war's end (a HARD event on day 4), and alive until then
const pack = (() => {
  const p = JSON.parse(readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8'));
  p.events.find((e: any) => e.id === 'conflict-ends').entity_ids.push('mira');
  // (in the demo she dies on day 1: here she lives through it)
  const ambush = p.events.find((e: any) => e.id === 'medic-ambush');
  ambush.canonical_effects = [{ op: 'set', fact: { entity_id: 'mira', predicate: 'alive', value: true }, until: 'lasting' }];
  ambush.outcomes = [{ entity_id: 'mira', predicate: 'alive', value: true }];
  return JSON.stringify(p);
})();

async function setup(god = false) {
  const x = makeEngine();
  await x.engine.bind(pack, { startTick: tick(2, 7, 0), mode: 'new' });
  await x.engine.reconcile('test');
  if (god) await x.engine.setGodMode(true);
  return x;
}
const kills = {
  scene_end: at(2, 7, 20),
  occurrences: [occ('o1', 'The player stabs Mira', 'the knife goes in and Mira falls dead', { actors: ['player'], affected: ['mira'] })],
  transitions: [{ op: 'set', entity_id: 'mira', predicate: 'alive', value: false, quote: 'Mira falls dead', occurrence_ref: 'o1' }],
};
async function stab(x: ReturnType<typeof makeEngine>, tag: string) {
  x.host.addUser('I corner Mira on the pier and drive my knife into her heart.');
  const draft = `The knife goes in and Mira falls dead on the pier. [${tag}]`;
  x.model.draft(draft);
  x.model.on('evaluate', (i) => String(i.candidate).includes(tag), kills);
  await x.engine.runOperation('normal');
}

describe('上帝模式: the player\'s acts as attempts', () => {
  it('KA1 whom the story still needs alive: the people of a HARD event still to come, until the first of them', async () => {
    const x = await setup();
    const L = x.engine.current!.index.pack, st = x.engine.current!.replay.state;
    const k = keptAlive(L, st, tick(2, 7, 0));
    expect(k.map((x) => [x.who, x.event.id])).toEqual([['mira', 'conflict-ends']]);
    // not organizations or things, not the player character, not someone dead already
    expect(keptAlive(L, st, tick(2, 7, 0), ['mira'])).toEqual([]);
  });

  it('KA2 off (the default): a reply in which she dies is sent back, the attempt to fall short', async () => {
    const x = await setup();
    expect(x.engine.godMode()).toBe(false);
    await stab(x, 'KA2');
    const v = x.engine.lastTrace!.attempts[0].violations.join(' ');
    expect(v).toMatch(/Mira dies in this reply, but the world keeps them alive until the fixed event/);
    expect(v).toMatch(/falling short by a concrete cause/);
  });

  it('KA3 off: the GM is told whom the world keeps alive among the people of the scene', async () => {
    const x = await setup();
    await stab(x, 'KA3');
    const ctx = x.model.tasks('draft')[0].input.engineContext as string;
    expect(ctx).toContain('THE WORLD KEEPS THEM ALIVE');
    expect(ctx).toMatch(/- Mira \[mira\]: until "/);
    // the reviewer is not told (the check is the code's)
    expect(x.model.tasks('evaluate')[0].input.retrieved_context).not.toContain('THE WORLD KEEPS THEM ALIVE');
  });

  it('KA4 on: what the player does is what happens; nothing is sent back and the GM is told nothing', async () => {
    const x = await setup(true);
    expect(x.engine.campaign()!.godMode).toBe(true);
    await stab(x, 'KA4');
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).not.toMatch(/keeps them alive/);
    expect(x.model.tasks('draft')[0].input.engineContext).not.toContain('THE WORLD KEEPS THEM ALIVE');
    expect(factAt(x.engine.current!.replay.state, 'mira', 'alive', { tick: tick(2, 8, 0) }).value).toBe(false);
  });

  it('KA5 the switch is kept with the game and said in its history of settings', async () => {
    const x = await setup();
    await x.engine.setGodMode(true);
    await x.engine.setGodMode(false);
    expect(x.engine.godMode()).toBe(false);
    expect(x.engine.campaign()!.configRevisions.map((r) => r.summary).slice(-2)).toEqual(['god mode on', 'god mode off']);
  });
});
