// The API reference (site/api/): every example it shows runs on the kernel as shown, and nothing of the public
// interface is missing from it.
import { describe, it, expect } from 'vitest';
import * as K from '../../src/core/kernel/api';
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
});
