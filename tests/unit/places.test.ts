// PL: a place within a place (an entity's `within`: a room of a house, a house in a district). The world says it —
// in its definition, a history pack, or the entry that brings a place in — and the kernel answers by it: where a
// place lies (query.place), who is at a place counting its parts (arrange.present), what holds around something
// (a ruined quarter takes what lies in it: reasoning.test RD22, retrieval.test). It is not a map: no distances, no
// ways between places. In a game: who is in the house (present), and a reply that names only what lies around the
// player character has not moved them.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, tick } from './fake';
import { createWorld, reduce, query } from '../../src/core/kernel/kernel';
import { arrange, type Stretch } from '../../src/core/kernel/api';
import type { DrawOption } from '../../src/core/kernel/reasoning';
import { lintPack } from '../../src/core/game/pack';
import { createGame, type GameOptions } from '../../src/core/runtime/api';

const place = (id: string, name: string, within?: string) => ({ id, name, kind: 'place' as const, ...(within ? { within } : {}) });
const TOWN = [place('town', 'the town'), place('street', 'Mill Street', 'town'), place('house', 'the house', 'street'), place('kitchen', 'the kitchen', 'house'), place('attic', 'the attic', 'house'), place('quay', 'the quay', 'town'), place('island', 'the island')];
const world = () => createWorld({ entities: [...TOWN, { id: 'ann', name: 'Ann', kind: 'person' }, { id: 'bo', name: 'Bo', kind: 'person' }, { id: 'cy', name: 'Cy', kind: 'person' }] });

describe('a place within a place: the kernel', () => {
  it('PL1 where a place lies: what it is part of, the nearest first, and what is part of it at any depth', () => {
    const s = reduce(world(), []);
    expect(query.place(s, 'kitchen')).toEqual({ id: 'kitchen', name: 'the kitchen', within: ['house', 'street', 'town'], contains: [] });
    expect(query.place(s, 'house')).toEqual({ id: 'house', name: 'the house', within: ['street', 'town'], contains: ['kitchen', 'attic'] });
    expect(query.place(s, 'town')).toEqual({ id: 'town', name: 'the town', within: [], contains: ['street', 'quay', 'house', 'kitchen', 'attic'] });
    expect(query.place(s, 'island')).toEqual({ id: 'island', name: 'the island', within: [], contains: [] });
    expect(query.place(s, 'ann')).toBeNull();
    expect(query.place(s, 'nowhere')).toBeNull();
  });

  it('PL2 a world is refused when a place is said to lie in what is no place of it, or in itself', () => {
    const bad = (entities: object[]) => () => createWorld({ entities: entities as never });
    expect(bad([{ id: 'ann', name: 'Ann', kind: 'person', within: 'town' }, place('town', 'the town')])).toThrow(/"within" is for places/);
    expect(bad([place('house', 'the house', 'street')])).toThrow(/"street", which is not a place of this world/);
    expect(bad([place('house', 'the house', 'ann'), { id: 'ann', name: 'Ann', kind: 'person' }])).toThrow(/"ann", which is not a place of this world/);
    expect(bad([place('a', 'A', 'b'), place('b', 'B', 'c'), place('c', 'C', 'a')])).toThrow(/goes round in a circle/);
    expect(bad([place('a', 'A', 'a')])).toThrow(/goes round in a circle/);
  });

  it('PL3 a place the story brings in lies where its entry says; a world that says nothing of it is the world it was', () => {
    const s = reduce(world(), [
      { type: 'entity', at: 10, entity: { id: 'cellar', name: 'the cellar', kind: 'place', within: 'house' } },
      { type: 'entity', at: 11, entity: { id: 'vault', name: 'the vault', kind: 'place', within: 'cellar' } },
    ]);
    expect(query.place(s, 'vault')!.within).toEqual(['cellar', 'house', 'street', 'town']);
    expect(query.place(s, 'house')!.contains).toEqual(['kitchen', 'attic', 'cellar', 'vault']);
    expect(() => reduce(world(), [{ type: 'entity', at: 10, entity: { id: 'x', name: 'X', kind: 'place', within: 'ann' } }])).toThrow(/"ann", which is not a place known here/);
    expect(() => reduce(world(), [{ type: 'entity', at: 10, entity: { id: 'x', name: 'X', kind: 'place', within: 'gone' } }])).toThrow(/"gone", which is not a place known here/);
    expect(() => reduce(world(), [{ type: 'entity', at: 10, entity: { id: 'x', name: 'X', kind: 'object', within: 'house' } }])).toThrow(/"within" is for places/);
    // (the identity of a world: a definition without `within` hashes as before; with it, it is another world)
    const flat = createWorld({ entities: TOWN.map(({ within: _w, ...e }) => e) });
    expect(createWorld({ entities: TOWN.map(({ within: _w, ...e }) => ({ ...e })) }).hash).toBe(flat.hash);
    expect(createWorld({ entities: TOWN }).hash).not.toBe(flat.hash);
  });

  it('PL4 who is at a place: someone in a room of the house is at the house, in its street, in the town; not in another room', () => {
    type Opt = DrawOption & { place?: string };
    const at = (where: string): Stretch<Opt>[] => [{ id: 'day', from: 0, to: 1440, options: [{ id: 'there', place: where }] }];
    const s = reduce(world(), [{ type: 'time', at: 600 }]);
    const input = { people: [{ who: 'ann', stretches: at('kitchen') }, { who: 'bo', stretches: at('quay') }, { who: 'cy', stretches: at('market-stall') }], seed: 'g', at: 600 };
    const who = (places: string[]) => arrange.present(s, { ...input, places }).map((w) => w.who);
    expect(who(['kitchen'])).toEqual(['ann']);
    expect(who(['house'])).toEqual(['ann']);
    expect(who(['street'])).toEqual(['ann']);
    expect(who(['town'])).toEqual(['ann', 'bo']);
    expect(who(['attic'])).toEqual([]);
    expect(who(['quay', 'attic'])).toEqual(['bo']);
    // a place of the caller's own that the world does not have is found by its name, as before
    expect(who(['market-stall'])).toEqual(['cy']);
    // where they are is what their day says, not what lies around it
    expect(arrange.present(s, { ...input, places: ['town'] }).map((w) => w.place)).toEqual(['kitchen', 'quay']);
  });
});

describe('a place within a place: a history pack and a game', () => {
  const base = () => JSON.parse(readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8'));
  const withPlaces = () => {
    const p = base();
    p.entities.find((e: any) => e.id === 'hall').within = 'school';
    p.entities.push({ id: 'stage', name: 'the stage', aliases: [], kind: 'place', static_description: 'The stage at the far end of the assembly hall.', source_refs: [], within: 'hall' });
    p.entities.push({ id: 'room', name: 'the room under the eaves', aliases: [], kind: 'place', static_description: 'A room on the top floor of the boarding house.', source_refs: [], within: 'dorm' });
    return p;
  };

  it('PL5 the pack lint: both are places of the pack, and no place lies in itself', () => {
    expect(lintPack(withPlaces()).errors).toEqual([]);
    const errs = (change: (p: any) => void) => { const p = withPlaces(); change(p); return lintPack(p).errors.map((e) => `${e.path}: ${e.message}`); };
    expect(errs((p) => { p.entities.find((e: any) => e.id === 'stage').within = 'nowhere'; })).toEqual([expect.stringMatching(/\/within: unknown entity "nowhere"/)]);
    expect(errs((p) => { p.entities.find((e: any) => e.id === 'stage').within = 'sora'; })).toEqual([expect.stringMatching(/\/within: "sora" is a person, not a place/)]);
    expect(errs((p) => { p.entities.find((e: any) => e.id === 'sora').within = 'school'; })).toEqual([expect.stringMatching(/\/within: within on a person/)]);
    expect(errs((p) => { p.entities.find((e: any) => e.id === 'school').within = 'stage'; }).join(' ')).toMatch(/goes round in a circle/);
  });

  const ME = { name: 'Yui Hara', description: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.' };
  const days = { people: ['sora', 'rei'], of: (who: string, d: { from: number }) => [{ id: 'day', from: d.from, to: d.from + 1440, options: [{ id: 'there', place: who === 'sora' ? 'stage' : 'dorm' }] }] };
  async function begun(o: Partial<GameOptions> = {}) {
    const model = new ScriptedModel();
    const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000, days, ...o });
    await g.start(JSON.stringify(withPlaces()), { at: tick(0, 10, 0), players: [ME], seed: 'seed-1' });
    model.calls.length = 0;
    return { g, model };
  }

  it('PL6 in a game: who is in the school counts who is on the stage of its hall; the world tells where a place lies', async () => {
    const x = await begun();
    expect(x.g.whereabouts({ who: 'sora' }).place).toBe('stage');
    expect(x.g.present({ places: ['stage'] }).map((w) => w.who)).toEqual(['sora']);
    expect(x.g.present({ places: ['hall'] }).map((w) => w.who)).toEqual(['sora']);
    expect(x.g.present({ places: ['school'] }).map((w) => w.who)).toEqual(['sora']);
    expect(x.g.present({ places: ['dorm'] }).map((w) => w.who)).toEqual(['rei']);
    expect(query.place(x.g.world()!, 'stage')).toMatchObject({ within: ['hall', 'school'] });
    expect(x.model.calls).toEqual([]);
  });

  it('PL7 in a game: the reply is told where the scene lies; a reply that names only what lies around the player character has not moved them, one that names another place has', async () => {
    const asked: any[] = [];
    const x = await begun({ rule: (asks) => { asked.push(asks); return asks.map(() => ({ ok: true })); } });
    const says = async (id: string, tag: string, places: string[]) => {
      x.model.draft(`[${tag}] Sora looks up from the footlights.`);
      x.model.on('evaluate', (i) => String(i.candidate).includes(`[${tag}]`), { present: ['sora'], player_places: places });
      return (await x.g.say({ id, text: 'I look at Sora.', scene: { place: 'stage', with: ['sora'] } })).asks;
    };
    expect(await says('m1', 'PL7a', ['hall'])).toEqual([]);
    expect(JSON.stringify(x.model.calls.filter((c) => c.task === 'draft').at(-1)!.input)).toContain('the scene is at the stage, in the assembly hall, in Linden Hall; with the player character: Sora Minami, and nobody else');
    expect(await says('m2', 'PL7b', ['hall', 'school'])).toEqual([]);
    expect(await says('m3', 'PL7c', ['stage', 'hall'])).toEqual([]);
    // elsewhere: the innermost place the reply names comes first
    expect(await says('m4', 'PL7d', ['dorm', 'room'])).toEqual([{ to: ['room', 'dorm'], by: 'reply' }]);
    expect(asked.flat().filter((a) => 'to' in a)).toHaveLength(1);
  });
});
