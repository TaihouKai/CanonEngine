// The API reference (site/api/): every example it shows runs on the kernel as shown, and nothing of the public
// interface is missing from it.
import { describe, it, expect } from 'vitest';
import * as K from '../../src/core/kernel/api';
import * as R from '../../src/core/runtime/api';
import { ITEMS, GROUPS, SAMPLE } from '../../site/api/ref/index.js';
import entrySchema from '../../schemas/kernel/entry.schema.json';

type Item = { id: string; group: string; name?: string; title?: { en: string; zh: string }; sig?: string; en: string; zh: string; rows?: string[][]; code?: string; example?: string; sample?: boolean; sampleCode?: boolean };
const items = ITEMS as Item[];
const run = (i: Item) => new Function('K', (i.sample || i.sampleCode ? SAMPLE : '') + '\n' + i.example)(K);

describe('API reference', () => {
  it('AR1 every example runs and gives a result', () => {
    const withExample = items.filter((i) => i.example);
    expect(withExample.length).toBeGreaterThan(50);
    for (const i of withExample) {
      let out: unknown;
      expect(() => { out = run(i); }, i.id).not.toThrow();
      expect(out, i.id).not.toBeUndefined();
      expect(() => JSON.stringify(out), i.id).not.toThrow();
    }
  });

  it('AR2 the step examples end in a result that was taken', () => {
    for (const id of ['read', 'foresee', 'deliberate', 'judge', 'fill', 'identify', 'touch']) expect(run(items.find((i) => i.id === id)!).ok, id).toBe(true);
    const read = run(items.find((i) => i.id === 'read')!);
    expect(read.contradictions).toHaveLength(1);
    expect(read.entries.map((e: { type: string }) => e.type)).toEqual(['time', 'event']);
    expect(run(items.find((i) => i.id === 'foresee')!).notes[0]).toMatch(/wen has no reason to know/);
  });

  it('AR2b the examples with no model give what their text says: a draw fixed by its key, a day cut short by a commitment', () => {
    const draw = run(items.find((i) => i.id === 'choose-draw')!);
    expect(draw.path.length).toBeGreaterThan(0);
    expect(draw.first).toContain('sail: closed (time)');
    expect(run(items.find((i) => i.id === 'choose-draw')!)).toEqual(draw);
    const day = run(items.find((i) => i.id === 'arrange')!);
    expect(day.free[2]).toBe(240);           // the afternoon is free until 18:00
    expect(day.before[1]).toBe(60);          // with the hearing known, until 15:00
    expect(day.closed).toContain('sail (time)');
    expect(day.during).toEqual(['commitment', 'Harl is heard by the harbour court', 'office']);
    expect(day.atTheOffice).toEqual(['harl']);
  });

  it('AR3 every exported name, every query, every entry type and every step has its item', () => {
    const ids = new Set(items.map((i) => i.id));
    expect(ids.size).toBe(items.length);
    for (const q of Object.keys(K.query)) expect(ids.has(`query-${q}`), `query.${q}`).toBe(true);
    for (const i of items.filter((x) => x.id.startsWith('query-'))) expect(Object.keys(K.query), i.id).toContain(i.id.slice(6));
    const entryTypes = [...JSON.stringify(entrySchema).matchAll(/"type":\{[^{}]*?"const":"(\w+)"[^{}]*?\}/g)].map((m) => m[1]);
    expect(new Set(entryTypes).size).toBeGreaterThanOrEqual(16);
    for (const t of new Set(entryTypes)) expect(ids.has(`entry-${t}`), `entry ${t}`).toBe(true);
    for (const name of Object.keys(K)) {
      if (name === 'API_VERSION' || name === 'query') continue;
      expect(ids.has(name === 'EngineError' ? 'errors' : name), name).toBe(true);
    }
    const text = items.map((i) => i.en).join(' ');
    for (const name of Object.keys(K)) expect(text, name).toContain(name);
  });

  it('AR4 every item is written in both languages, and every link inside the page leads somewhere', () => {
    const ids = new Set(items.map((i) => i.id));
    const groups = new Set((GROUPS as string[][]).map((g) => g[0]));
    for (const i of items) {
      expect(groups.has(i.group), i.id).toBe(true);
      expect(i.en.length, i.id).toBeGreaterThan(20);
      expect(i.zh, i.id).toMatch(/[一-鿿]/);
      expect(!!(i.name || i.title), i.id).toBe(true);
      for (const r of i.rows || []) { expect(r.length, i.id).toBe(4); expect(r[3], `${i.id} ${r[0]}`).toMatch(/[一-鿿]/); }
      for (const t of [i.en, i.zh, ...(i.rows || []).flat()]) for (const m of t.matchAll(/href="#([^"]+)"/g)) expect(ids.has(m[1]), `${i.id} → #${m[1]}`).toBe(true);
    }
    // the version the page's history speaks of is the one the kernel has
    expect(items.find((i) => i.id === 'stability')!.rows![0][0]).toBe(K.API_VERSION);
  });

  it('AR5 the runtime: every name it exports beyond the kernel\'s, every method of a game and every option of createGame is written', () => {
    const rt = items.filter((i) => i.group === 'runtime');
    const text = rt.map((i) => [i.name || '', i.sig || '', i.en, ...(i.rows || []).flat()].join(' ')).join(' ');
    const own = Object.keys(R).filter((n) => !(n in K));
    expect(own.sort()).toEqual(['GM_PROMPT_EN', 'GM_PROMPT_ZH', 'chatCompletions', 'createGame']);
    for (const n of own) expect(text, n).toContain(n);
    for (const n of ['createGame', 'chatCompletions']) expect(rt.some((i) => i.id === n), n).toBe(true);
    const game = R.createGame({ complete: async () => '' });
    for (const m of Object.keys(game)) expect(text, `game.${m}`).toMatch(new RegExp(`\\b${m}\\b`));
    const options = items.find((i) => i.id === 'createGame')!.rows!.flatMap((r) => r[0].split(', '));
    expect(options.sort()).toEqual(['complete', 'days', 'gm', 'keepsTime', 'log', 'maxRepairs', 'notes', 'onSave', 'owns', 'questionTimeoutMs', 'recent', 'replyLength', 'replyTimeoutMs', 'replyTokens', 'rule']);
    // the runtime carries the kernel's whole interface
    for (const n of Object.keys(K)) expect(n in R, n).toBe(true);
  });
});
