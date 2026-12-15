// A pack built on a setting pack (src/core/game/compose.ts): the setting of a world is a pack of its own, a story is
// built on it, and the two are composed into the one file a game starts from. A setting pack alone is a world with no
// timeline: a game on it starts when the player says.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { composePack, settingOnlyProblems, STORY_PART_ERROR } from '../../src/core/game/compose';
import { validatePack } from '../../src/core/game/pack';
import type { CanonPack } from '../../src/core/game/types';
import { makeEngine, tick } from './fake';
import { ROOT, demoRaw } from './helpers';

const REF = { pack_id: 'demo-setting', pack_version: '1.0.0', title: 'Demo setting' };
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** The demo pack taken apart: its concepts, rules, precedents and their links as a setting pack, the rest (the
 *  fight of its people among it) as the story's part. */
function parts() {
  const demo = demoRaw();
  const mine = (demo.setting.nodes || []).filter((n) => n.kind !== 'fight'), ids = new Set(mine.map((n) => n.id));
  const setting: CanonPack = {
    schema_version: '3.0.0', ...REF, language: demo.language, description: 'The world of the demo, without its story.',
    calendar: { system: 'relative_day', origin_label: 'Day 0 = the day the story starts', day_length_minutes: 1440, time_zone_label: 'local time', notes: '' },
    coverage: { start: { day: 0, minute: 0 }, end: { day: 0, minute: 0 }, notes: '' },
    sources: clone(demo.sources), predicates: clone(demo.predicates), entities: [], initial_state: { at: { day: 0, minute: 0 }, facts: [] }, arcs: [], events: [], edges: [],
    setting: { basis: demo.setting.basis, nodes: clone(mine), links: (demo.setting.links || []).filter((l) => ids.has(l.from) && ids.has(l.to)) },
  } as CanonPack;
  const story = clone(demo) as unknown as Record<string, any>;
  story.setting = { nodes: (demo.setting.nodes || []).filter((n) => !ids.has(n.id)), links: (demo.setting.links || []).filter((l) => !(ids.has(l.from) && ids.has(l.to))) };
  story.setting_pack = { ...REF, included: false };
  return { demo, setting, story };
}

describe('composing a story with its setting pack', () => {
  it('SP-01 the two parts make the pack: the setting pack\'s nodes and links before the story\'s, and the pack says what it was made with', () => {
    const { demo, setting, story } = parts();
    expect(validatePack(setting).ok).toBe(true);
    const r = composePack(story, setting);
    expect(r.errors).toEqual([]);
    const { setting_pack, ...rest } = r.pack!;
    expect(setting_pack).toEqual({ ...REF, included: true });
    expect(rest).toEqual(demo);
    const v = validatePack(r.pack);
    expect(v.errors).toEqual([]);
    expect(v.ok).toBe(true);
    // neither part was changed
    expect(story.setting_pack.included).toBe(false);
    expect(setting.setting.nodes!.length).toBe(4);
  });

  it('SP-02 the story\'s part alone is not a pack: importing it says what is missing', () => {
    const { story } = parts();
    const v = validatePack(story);
    expect(v.ok).toBe(false);
    expect(v.errors).toEqual([{ level: 'error', path: '/setting_pack', message: STORY_PART_ERROR({ ...REF, included: false }) }]);
    expect(v.errors[0].message).toMatch(/Demo setting.*demo-setting@1\.0\.0.*Import the complete pack/);
  });

  it('SP-03 a story is composed only with the setting pack it names, and a setting pack is only a setting', () => {
    const { demo, setting, story } = parts();
    expect(composePack(story, { ...setting, pack_version: '1.1.0' }).errors[0]).toMatch(/built on demo-setting@1\.0\.0; the setting pack given is demo-setting@1\.1\.0/);
    expect(composePack(story, { ...setting, title: 'Another' }).errors[0]).toMatch(/calls its setting pack "Demo setting"; its title is "Another"/);
    expect(composePack(story, demo).errors.join('\n')).toMatch(/a setting pack has no entities[\s\S]*a setting pack has no events/);
    expect(settingOnlyProblems(setting)).toEqual([]);
    expect(settingOnlyProblems({ ...setting, setting: { none: 'nothing to judge' } })).toEqual(['a setting pack has a setting graph (setting.basis, nodes, links)']);
    expect(composePack(demo, setting).errors[0]).toMatch(/names the setting pack it is built on/);
    // a fight of a story's people is that story's, never the setting pack's
    const fight = { id: 'f', kind: 'fight', name: 'f', gist: 'g', text: 't', who: ['mira'], event_id: 'medic-ambush', source_refs: ['example-source'] };
    expect(composePack(story, { ...setting, setting: { ...setting.setting, nodes: [...setting.setting.nodes!, fight] } }).errors[0]).toMatch(/a fight of a story's people is that story's/);
  });

  it('SP-04 nothing is said twice: a node or a link in both parts, a basis in the story\'s part, a source the two tell differently', () => {
    const { setting, story } = parts();
    const twice = clone(story);
    twice.setting.nodes.push(clone(setting.setting.nodes![0]));
    twice.setting.links.push(clone(setting.setting.links![0]));
    twice.setting.basis = 'another world';
    twice.sources[0].title = 'told otherwise';
    const errs = composePack(twice, setting).errors.join('\n');
    expect(errs).toMatch(/node "cb-ordinary" is in the setting pack and in the story part/);
    expect(errs).toMatch(/link cb-soldier -> cb-firearms is in the setting pack and in the story part/);
    expect(errs).toMatch(/"basis" comes with the setting pack/);
    expect(errs).toMatch(/sources: "example-source" is declared by both and not the same in the two/);
  });

  it('SP-05 what the setting keeps secret, the story says who of its people knows', () => {
    const { setting, story } = parts();
    const rifle = { id: 'cb-rifle', kind: 'ability', name: 'Rifle', gist: 'g', text: 't', source_refs: ['example-source'],
      parts: [{ part: 'effect', text: 'kills at range' }, { part: 'counters', text: 'jams when wet', visibility: { mode: 'secret', knower_ids: [] } }] };
    const base = { ...setting, setting: { ...setting.setting, nodes: [...setting.setting.nodes!, rifle] } } as unknown as CanonPack;
    expect(validatePack(base).ok).toBe(true);     // in the setting pack alone, nobody is named as knowing
    const s = clone(story);
    s.setting.knowers = [{ node: 'cb-rifle', part: 'counters', knower_ids: ['union', 'mira'] }];
    const r = composePack(s, base);
    expect(r.errors).toEqual([]);
    const got = r.pack!.setting.nodes!.find((n) => n.id === 'cb-rifle')!.parts!.find((p) => p.part === 'counters')!;
    expect(got.visibility).toEqual({ mode: 'secret', knower_ids: ['mira', 'union'] });
    expect(validatePack(r.pack).ok).toBe(true);
    expect((base.setting.nodes!.find((n) => n.id === 'cb-rifle')!.parts![1].visibility as any).knower_ids).toEqual([]);
    for (const [k, re] of [[{ node: 'cb-rifle', part: 'effect', knower_ids: ['mira'] }, /does not keep it secret/], [{ node: 'cb-none', knower_ids: ['mira'] }, /no such node in the setting pack/],
      [{ node: 'cb-rifle', part: 'cost', knower_ids: ['mira'] }, /the node has no such part/], [{ node: 'cb-rifle', part: 'counters', knower_ids: [] }, /names those of the story who know/]] as const) {
      const bad = clone(story);
      bad.setting.knowers = [k];
      expect(composePack(bad, base).errors[0]).toMatch(re);
    }
    // someone the story does not have is caught when the composed pack is validated
    const ghost = clone(story);
    ghost.setting.knowers = [{ node: 'cb-rifle', part: 'counters', knower_ids: ['nobody'] }];
    expect(validatePack(composePack(ghost, base).pack).errors[0].message).toMatch(/visibility names an unknown entity "nobody"/);
  });
});

describe('a setting pack alone: a world with no timeline', () => {
  it('SP-06 it is a valid pack with nothing to warn of, and a game on it starts when the player says', async () => {
    const { setting } = parts();
    const v = validatePack(setting);
    expect(v.errors).toEqual([]);
    expect(v.warnings).toEqual([]);
    const x = makeEngine();
    const p = x.engine.previewPack(JSON.stringify(setting));
    expect(p.summary).toMatchObject({ timeline: false, events: 0, entities: 0, nodes: 4, settingPack: null, arcs: [] });
    await x.engine.bind(JSON.stringify(setting), { startTick: tick(4000, 21, 15), originDate: { y: 1994, m: 1, d: 1 }, mode: 'new' });
    await x.engine.reconcile('test');
    expect(x.engine.current!.replay.state.clock.lo).toBe(tick(4000, 21, 15));
    // a turn runs, and nothing tells the GM that a story has run out
    x.host.addUser('I walk into the harbor town at night.');
    x.model.draft('The lamps are lit along the quay. [S1]');
    await x.engine.runOperation('normal');
    expect(x.host.chat.at(-1)!.text).toMatch(/lamps are lit/);
    const ctx = String(x.model.tasks('draft').slice(-1)[0].input.engineContext);
    expect(ctx).not.toMatch(/PACK COVERAGE ENDED/);
    expect(x.host.logs.filter((n) => /coverage ended/i.test(n))).toEqual([]);
  });

  it('SP-07 a pack with a story still starts inside what it covers, and says which setting pack is inside it', async () => {
    const { setting, story } = parts();
    const pack = composePack(story, setting).pack!;
    const x = makeEngine();
    expect(x.engine.previewPack(JSON.stringify(pack)).summary).toMatchObject({ timeline: true, settingPack: { title: 'Demo setting', packId: 'demo-setting', version: '1.0.0' } });
    await expect(x.engine.bind(JSON.stringify(pack), { startTick: tick(4000, 9), mode: 'new' })).rejects.toThrow(/outside the pack coverage/);
  });
});

describe('the example packs', () => {
  // what is published: examples/<pack>.canon.json is examples/story/<pack>.story.json composed with the setting pack
  // it names, from examples/settings/ — exactly, to the byte of the JSON
  const dir = join(ROOT, 'examples');
  const settings = new Map(readdirSync(join(dir, 'settings')).map((f) => { const p = JSON.parse(readFileSync(join(dir, 'settings', f), 'utf8')); return [p.pack_id as string, p]; }));
  const built = readdirSync(dir).filter((f) => f.endsWith('.canon.json'));
  it('SP-08 every example pack is its story part and its setting pack, composed', () => {
    expect(built.length).toBeGreaterThan(0);
    for (const f of built) {
      const pack = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      expect(pack.setting_pack, f).toMatchObject({ included: true });
      const storyFile = join(dir, 'story', f.replace('.canon.json', '.story.json'));
      expect(existsSync(storyFile), storyFile).toBe(true);
      const base = settings.get(pack.setting_pack.pack_id);
      expect(base, `${f}: examples/settings has ${pack.setting_pack.pack_id}`).toBeTruthy();
      const r = composePack(JSON.parse(readFileSync(storyFile, 'utf8')), base);
      expect(r.errors, f).toEqual([]);
      expect(JSON.stringify(r.pack) === JSON.stringify(pack), `${f} is story + setting`).toBe(true);
    }
  }, 120000);
  it('SP-09 every setting pack is a pack of its own: valid, nothing to warn of, only a setting', () => {
    expect(settings.size).toBeGreaterThan(0);
    for (const [id, p] of settings) {
      const v = validatePack(p);
      expect(v.errors, id).toEqual([]);
      expect(v.warnings, id).toEqual([]);
      expect(settingOnlyProblems(p), id).toEqual([]);
    }
  }, 120000);
});
