// EX1–EX2: the minimal example host (examples/minimal-host) uses the built public file alone, and runs.
import { describe, expect, it, beforeAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';

describe('the minimal example host', () => {
  beforeAll(() => { execFileSync(process.execPath, ['scripts/build-core.mjs'], { cwd: ROOT }); }, 120000);

  it('EX1 imports nothing but the built kernel file', () => {
    const src = readFileSync(join(ROOT, 'examples/minimal-host/story.mjs'), 'utf8');
    const imports = [...src.matchAll(/^\s*import\b[^'"]*['"]([^'"]+)['"]/gm), ...src.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]);
    expect(imports).toEqual(['../../dist/canon-kernel.mjs']);
  });

  it('EX2 runs and shows the four things: the ledger, different knowledge, a grudge that comes, a recall with causes', () => {
    const out = execFileSync(process.execPath, ['examples/minimal-host/story.mjs'], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, MODEL_URL: '' } });
    expect(out).toMatch(/the manifest is with mara since minute 1440, because of: Mara steals the manifest/);
    expect(out).toMatch(/earlier \(minute 10\) it was with harl/);
    expect(out).toMatch(/tobin : \(nothing\)/);
    expect(out).toMatch(/harl  : Mara steals the manifest/);
    expect(out).toMatch(/harl, a day before Old Wen spoke: \(nothing\)/);
    expect(out).toMatch(/day 4, mara: nobody/);
    expect(out).toMatch(/day 5, mara: harl comes for mara \(she stole his manifest\)/);
    expect(out).toMatch(/day 5, tobin: nobody/);
    expect(out).toMatch(/after the reckoning: 0 due/);
    // (what it came of is told to the one who knows of that too: Harl was told who did it, Mara was not there for it)
    expect(out).toMatch(/mara:\r?\n {2}minute {2}7290 {2}Harl corners Mara on the quay {2}\[about, text\]\r?\n/);
    expect(out).toMatch(/harl:\r?\n {2}minute {2}7290 {2}Harl corners Mara on the quay {2}\[about, text\] {2}<- t3\.1/);
    expect(out).toMatch(/Mara steals the manifest {2}\[about\]/);
  });
});
