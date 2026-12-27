// CT1–CT3: the public interface's contract. The golden request (tests/fixtures/kernel) must give the same answer, and
// the names the interface exports must be the ones listed here: changing either is a change of the public interface
// and goes with a new API_VERSION (semantic versioning: an answer that changes or a name that goes is breaking).
import { describe, expect, it, beforeAll } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import * as api from '../../src/core/kernel/api';
import * as runtime from '../../src/core/runtime/api';

const golden = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/kernel/contract-0.23.json'), 'utf8'));

describe('the public interface holds', () => {
  beforeAll(() => { execFileSync(process.execPath, ['scripts/build-cli.mjs'], { cwd: ROOT }); }, 120000);

  it('CT1 the golden request gives the golden answer (through the command line: JSON in, JSON out)', () => {
    const out = JSON.parse(execFileSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify(golden.request), encoding: 'utf8' }));
    expect(out).toEqual(golden.answer);
    expect(out.api).toBe(api.API_VERSION);
  });

  it('CT2 the exported names are these', () => {
    expect(Object.keys(api).sort()).toEqual(['API_VERSION', 'EngineError', 'arrange', 'choose', 'createWorld', 'deliberate', 'fill', 'foresee', 'identify', 'judge', 'project', 'prompts', 'query', 'read', 'reduce', 'speak', 'touch']);
    expect(Object.keys(api.prompts).sort()).toEqual(['choose', 'deliberate', 'fill', 'foresee', 'holder', 'identify', 'judge', 'meant', 'read', 'speak', 'touch']);
    expect(Object.keys(api.query).sort()).toEqual(['check', 'confrontation', 'consequences', 'due', 'entity', 'event', 'fact', 'frames', 'grudges', 'history', 'inPlay', 'inPlayAfter', 'knowledge', 'knowsOf', 'links', 'marker', 'named', 'now', 'outcomes', 'place', 'reach', 'recall', 'relation', 'relations', 'setting', 'states', 'ties', 'time', 'who', 'written']);
    expect(Object.keys(api.read).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.foresee).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.deliberate).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.choose).sort()).toEqual(['accept', 'draw', 'offer', 'prepare']);
    expect(Object.keys(api.speak).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.arrange).sort()).toEqual(['at', 'held', 'present']);
    expect(Object.keys(api.judge).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.fill).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.identify).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.touch).sort()).toEqual(['accept', 'acceptAll', 'prepare', 'prepareAll', 'settle']);
    expect(api.API_VERSION).toMatch(/^0[.]23[.]\d+$/);   // the fixture is contract-0.23: a new minor (0.x) or major brings a new fixture
  });

  it('CT2b every reasoning step is reachable through the command line', () => {
    const world = { entities: [{ id: 'a', name: 'Anna', kind: 'person' }, { id: 'b', name: 'Bo', kind: 'person' }], setting: { basis: 'x', nodes: [{ id: 'c', kind: 'concept', name: 'Ordinary', gist: 'No training.', text: 'No training.', source_refs: [] }], links: [] } };
    const entries = [{ type: 'event', at: 4, id: 'e1', title: 'Bo robs Anna', actors: ['b'], affected: ['a'] }, { type: 'confrontation', at: 5, participants: ['a', 'b'] }];
    const ask = [{ op: 'read.prepare', args: [{ text: 'Anna waits.' }] }, { op: 'foresee.prepare', args: [{}] }, { op: 'deliberate.prepare', args: [{ people: ['a'], text: 'Bo lies to Anna.' }] }, { op: 'choose.prepare', args: [{ who: 'a', options: [{ id: 'x', text: 'Anna runs' }, { id: 'y', text: 'Anna shouts', needs: { knows: 'a', of: 'e1' } }] }] }, { op: 'speak.prepare', args: [{ who: 'a', to: ['b'], act: 'Anna tells Bo to give it back.' }] }, { op: 'judge.prepare', args: [{ message: 'Anna swings.' }] }, { op: 'fill.prepare', args: [{}] }, { op: 'identify.prepare', args: [{ text: 'Zzz.' }] }, { op: 'touch.prepare', args: [{ text: 'Anna has had no training.' }] }];
    const out = JSON.parse(execFileSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify({ world, entries, ask }), encoding: 'utf8' }));
    expect(out.ok).toBe(true);
    expect(out.answers.map((x: any) => x && x.task)).toEqual(['read', 'foresee', 'deliberate', 'choose', 'speak', 'judge', 'fill', null, 'touch']);
    const back = JSON.parse(execFileSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify({ world, entries, ask: [{ op: 'fill.accept', args: [out.answers[6], JSON.stringify({ people: [{ who: 'a', links: [{ node: 'c', label: 'is' }], style: null }] })] }] }), encoding: 'utf8' }));
    expect(back.answers[0]).toMatchObject({ ok: true, entries: [{ type: 'link', who: 'a', node: 'c', filled: true }] });
  });

  it('CT2c an ask can be answered on the ledger as someone has grounds to know it (project), with nothing kept between asks', () => {
    const world = { predicates: [{ id: 'holder', value_type: 'entity_ref' }], entities: [{ id: 'a', name: 'Anna', kind: 'person' }, { id: 'b', name: 'Bo', kind: 'person' }, { id: 'k', name: 'the key', kind: 'object' }] };
    const entries = [{ type: 'facts', at: 0, changes: [{ entity: 'k', predicate: 'holder', set: 'a' }] }, { type: 'event', at: 4, id: 'e1', title: 'Bo takes the key', actors: ['b'], knownTo: [], changes: [{ entity: 'k', predicate: 'holder', set: 'b' }] }];
    const ask = [{ op: 'fact', args: ['k', 'holder'] }, { op: 'fact', args: ['k', 'holder'], project: { as: 'a' } }, { op: 'fact', args: ['k', 'holder'], project: { as: ['a'], facts: 'world' } }, { op: 'event', args: ['e1'], project: { as: 'a' } }, { op: 'event', args: ['e1'] }];
    const out = JSON.parse(execFileSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify({ world, entries, ask }), encoding: 'utf8' }));
    expect(out.ok).toBe(true);
    expect(out.answers.slice(0, 3).map((x: any) => x.value)).toEqual(['b', 'a', 'b']);
    expect(out.answers[2].event).toBeUndefined();
    expect(out.answers[3]).toBeNull();
    expect(out.answers[4].knownTo).toEqual(['b']);
    const bad = spawnSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify({ world, entries, ask: [{ op: 'now', project: { as: 'nobody' } }] }), encoding: 'utf8' });
    expect(JSON.parse(bad.stdout)).toMatchObject({ ok: false, error: { code: 'invalid_input' } });
  });

  it('CT3 a request that cannot be answered says why, as JSON, with a failing exit code', () => {
    const r = spawnSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify({ world: { entities: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] } }), encoding: 'utf8' });
    expect(r.status).toBe(1);
    const out = JSON.parse(r.stdout);
    expect(out).toMatchObject({ ok: false, api: api.API_VERSION, error: { code: 'invalid_input' } });
    expect(out.error.message).toMatch(/a/);
  });
});

// CT3b: an answer is the asker's
describe('what the interface gives is the caller\'s to keep', () => {
  it('CT3b every ask of the golden request, on the world and on a projection of it: changing the answer changes no later answer', () => {
    const s = api.reduce(api.createWorld(golden.request.world), golden.request.entries);
    const wreck = (v: any, seen = new Set<any>()): void => {
      if (!v || typeof v !== 'object' || seen.has(v)) return;
      seen.add(v);
      if (Array.isArray(v)) { v.forEach((x) => wreck(x, seen)); try { v.push('phantom'); } catch { /* frozen: as good */ } return; }
      for (const k of Object.keys(v)) { wreck(v[k], seen); try { v[k] = typeof v[k] === 'number' ? -1 : 'phantom'; } catch { /* frozen */ } }
    };
    let asked = 0;
    for (const q of golden.request.ask as { op: string; args?: unknown[]; project?: object }[]) {
      const at = q.op.split('.');
      if (at[0] === 'prompts') continue;
      const f = (at[1] ? (api as any)[at[0]][at[1]] : (api.query as any)[q.op]) as (...a: unknown[]) => unknown;
      for (const on of [s, api.project(s, q.project || {}), api.project(s, { as: golden.request.world.entities.filter((e: any) => e.kind === 'person').slice(0, 2).map((e: any) => e.id) })]) {
        const ask = () => JSON.stringify(f(on, ...(JSON.parse(JSON.stringify(q.args || [])) as unknown[])));
        let before: string;
        try { before = ask(); } catch { continue; }   // (an ask that is refused on this state gives nothing to keep)
        wreck(f(on, ...(JSON.parse(JSON.stringify(q.args || [])) as unknown[])));
        expect(ask(), `${q.op} ${JSON.stringify(q.args || []).slice(0, 80)}`).toBe(before);
        asked++;
      }
    }
    expect(asked).toBeGreaterThan(150);
  });
});

// CT4–CT5: the kernel asks nothing of where it runs but the language itself
import { createContext, runInContext } from 'node:vm';
import { utf8 } from '../../src/core/kernel/util';
describe('the kernel runs in a bare engine', () => {
  it('CT4 the plain script, in a context with no host objects at all, gives the golden answers', () => {
    execFileSync(process.execPath, ['scripts/build-core.mjs'], { cwd: ROOT });
    const ctx = createContext({});   // only what the language has: no TextEncoder, console, process, timers
    runInContext('delete globalThis.console', ctx);
    expect(runInContext('typeof TextEncoder + typeof console + typeof process + typeof setTimeout', ctx)).toBe('undefined'.repeat(4));
    runInContext(readFileSync(join(ROOT, 'dist/canon-kernel.js'), 'utf8'), ctx);
    const out = runInContext(`(function (req) { var K = CanonKernel, s = K.reduce(K.createWorld(req.world), req.entries);
      var step = K.read.prepare(s, { text: 'Old Wen sat down on 石头.', idPrefix: 'm' });
      var r = K.read.accept(s, step, JSON.stringify({ events: [{ title: 'Wen sits', quote: 'Old Wen sat down', actors: ['wen'] }], new_entities: [{ ref: 'n1', name: '石头', kind: 'object' }] }));
      return JSON.stringify({ api: K.API_VERSION, answers: req.ask.map(function (q) { var at = q.op.split('.'), on = q.project ? K.project(s, q.project) : s; return at[0] === 'prompts' ? K.prompts[at[1]].apply(null, q.args) : (at[1] ? K[at[0]][at[1]] : K.query[q.op]).apply(null, [on].concat(q.args || [])); }), read: r.ok && r.entries.length });
    })(${JSON.stringify(golden.request)})`, ctx);
    expect(JSON.parse(out)).toEqual({ api: api.API_VERSION, answers: golden.answer.answers, read: 2 });
  }, 120000);

  it('CT5 text is turned into bytes as the standard has it', () => {
    for (const t of ['', 'plain', 'é ñ ß', '贝尔从村口的井里打水', '日本語 한국어', '😀 𝒳 👨‍👩‍👧', 'a\ud800b', '\udc00', 'end\ud83d']) expect([...utf8(t)]).toEqual([...new TextEncoder().encode(t)]);
  });
});

// CT6–CT7: what a caller in another language, or with a type checker, reads
import Ajv2020 from 'ajv/dist/2020';
import Ajv from 'ajv';
describe('the schemas and the types of the public interface', () => {
  it('CT6 the JSON Schemas take what the engine takes: the golden world and entries, the example host, every kind of entry', () => {
    const ajv = new Ajv({ strict: false, allErrors: true });
    const entry = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schemas/kernel/entry.schema.json'), 'utf8')));
    const world = ajv.compile(JSON.parse(readFileSync(join(ROOT, 'schemas/kernel/world.schema.json'), 'utf8')));
    expect(world(golden.request.world), JSON.stringify(world.errors)).toBe(true);
    for (const e of golden.request.entries) expect(entry(e), JSON.stringify([e, entry.errors])).toBe(true);
    const more = [
      { type: 'time', at: 3 }, { type: 'style', at: 3, who: 'a', style: { start: 'a', force: 'b', response: 'c', limit: 'd', stop: 'e' }, filled: true },
      { type: 'link', at: 3, who: 'a', node: 'n', label: 'is', filled: true }, { type: 'confrontation', at: 3, participants: ['a'] },
      { type: 'state', at: 3, who: 'a', text: 'winded', lasts: { ticks: 30 } }, { type: 'name', at: 3, words: 'the tall one', entity: 'a' },
    ];
    for (const e of more) expect(entry(e), JSON.stringify([e, entry.errors])).toBe(true);
    expect(entry({ type: 'nothing', at: 3 })).toBe(false);
    expect(entry({ type: 'time' })).toBe(false);
    expect(world({ entities: [{ id: 'a', name: 'A', kind: 'person' }], calendar: { tick: 'one turn', day: null } })).toBe(true);
    expect(world({ entities: 'x' })).toBe(false);
    expect(Ajv2020).toBeDefined();
  });

  it('CT7 the declaration file names what the interface exports', () => {
    const dts = readFileSync(join(ROOT, 'dist/canon-kernel.d.ts'), 'utf8');
    for (const n of Object.keys(api)) expect(dts).toMatch(new RegExp(`export declare (const|function|class) ${n}\\b`));
    for (const t of ['Entry', 'WorldDef', 'State', 'Step', 'ReadInput', 'JudgeInput', 'FillInput', 'IdentifyInput', 'DrawOption', 'Drawn', 'Stretch', 'Commitment', 'Whereabouts', 'ArrangeInput']) expect(dts).toMatch(new RegExp(`export (interface|type) ${t}\\b`));
    // the engine's own form (records, the index, a history pack's and a game's words) is not in what is published
    expect(dts).not.toMatch(/_state|_index|RecordKind|canon_occurrence|invalid_pack|Persona\b|lorebook/);
    expect(readFileSync(join(ROOT, 'dist/canon-kernel.d.mts'), 'utf8')).toBe(dts);
  });

  it('CT8 the runtime: its exported names and what a game has are these (its golden run is the example program: RA8)', () => {
    expect(Object.keys(runtime).filter((n) => !(n in api)).sort()).toEqual(['GM_PROMPT_EN', 'GM_PROMPT_ZH', 'chatCompletions', 'createGame']);
    for (const n of Object.keys(api)) expect((runtime as Record<string, unknown>)[n], n).toBe((api as Record<string, unknown>)[n]);
    const game = runtime.createGame({ complete: async () => '' });
    expect(Object.keys(game).sort()).toEqual(['advance', 'cancel', 'doing', 'establish', 'godMode', 'held', 'needs', 'onChange', 'players', 'present', 'record', 'resume', 'saved', 'say', 'start', 'whereabouts', 'world']);
    expect(runtime.API_VERSION).toBe(api.API_VERSION);
  });

  it('CT9 the runtime\'s declaration file names what it exports, and not the engine\'s own record of a game', () => {
    const dts = readFileSync(join(ROOT, 'dist/canon-runtime.d.mts'), 'utf8');
    for (const name of [...Object.keys(runtime), 'Game', 'GameOptions', 'Player', 'Ask', 'Ruling', 'Advanced', 'Stop', 'Need', 'HostEntry', 'RecordItem', 'Complete', 'Completion', 'Connection', 'Days', 'DayOf', 'Scene', 'Whereabouts', 'Stretch']) expect(dts, name).toMatch(new RegExp(`export (declare )?(const|function|class|type|interface) ${name}\\b`));
    expect(dts).not.toMatch(/CampaignData|Interpretation\b|HostPort|RecordHost|_state|_index|lorebook/);
  });
});
