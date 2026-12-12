// CT1–CT3: the public interface's contract. The golden request (tests/fixtures/kernel) must give the same answer, and
// the names the interface exports must be the ones listed here: changing either is a change of the public interface
// and goes with a new API_VERSION (semantic versioning: an answer that changes or a name that goes is breaking).
import { describe, expect, it, beforeAll } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import * as api from '../../src/core/kernel/api';

const golden = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/kernel/contract-0.6.json'), 'utf8'));

describe('the public interface holds', () => {
  beforeAll(() => { execFileSync(process.execPath, ['scripts/build-cli.mjs'], { cwd: ROOT }); }, 120000);

  it('CT1 the golden request gives the golden answer (through the command line: JSON in, JSON out)', () => {
    const out = JSON.parse(execFileSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify(golden.request), encoding: 'utf8' }));
    expect(out).toEqual(golden.answer);
    expect(out.api).toBe(api.API_VERSION);
  });

  it('CT2 the exported names are these', () => {
    expect(Object.keys(api).sort()).toEqual(['API_VERSION', 'EngineError', 'createWorld', 'deliberate', 'foresee', 'judge', 'query', 'read', 'reduce']);
    expect(Object.keys(api.query).sort()).toEqual(['confrontation', 'consequences', 'due', 'entity', 'event', 'fact', 'frames', 'grudges', 'history', 'knowledge', 'knowsOf', 'links', 'marker', 'now', 'recall', 'relation', 'relations', 'setting', 'states', 'ties', 'time', 'who', 'written']);
    expect(Object.keys(api.read).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.foresee).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.deliberate).sort()).toEqual(['accept', 'prepare']);
    expect(Object.keys(api.judge).sort()).toEqual(['accept', 'prepare']);
    expect(api.API_VERSION).toMatch(/^0[.]6[.]\d+$/);   // the fixture is contract-0.6: a new minor (0.x) or major brings a new fixture
  });

  it('CT3 a request that cannot be answered says why, as JSON, with a failing exit code', () => {
    const r = spawnSync(process.execPath, ['dist/canon-kernel-cli.mjs'], { cwd: ROOT, input: JSON.stringify({ world: { entities: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] } }), encoding: 'utf8' });
    expect(r.status).toBe(1);
    const out = JSON.parse(r.stdout);
    expect(out).toMatchObject({ ok: false, api: api.API_VERSION, error: { code: 'invalid_input' } });
    expect(out.error.message).toMatch(/a/);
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
      return JSON.stringify({ api: K.API_VERSION, answers: req.ask.map(function (q) { return K.query[q.op].apply(null, [s].concat(q.args)); }), read: r.ok && r.entries.length });
    })(${JSON.stringify(golden.request)})`, ctx);
    expect(JSON.parse(out)).toEqual({ api: api.API_VERSION, answers: golden.answer.answers, read: 2 });
  }, 120000);

  it('CT5 text is turned into bytes as the standard has it', () => {
    for (const t of ['', 'plain', 'é ñ ß', '贝尔从村口的井里打水', '日本語 한국어', '😀 𝒳 👨‍👩‍👧', 'a\ud800b', '\udc00', 'end\ud83d']) expect([...utf8(t)]).toEqual([...new TextEncoder().encode(t)]);
  });
});
