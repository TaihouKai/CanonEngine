// What someone building on the kernel reads besides its code: the types of the public interface as one declaration
// file (dist/canon-kernel.d.ts, next to dist/canon-kernel.mjs) and JSON Schemas of what a caller writes — a world's
// definition and the ledger's entries (schemas/kernel) — for callers in any language. Both are made from
// src/core/kernel and committed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const run = (bin, args) => execFileSync(process.execPath, [bin, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
run('node_modules/dts-bundle-generator/dist/bin/dts-bundle-generator.js', ['--project', 'tsconfig.kernel.json', '--no-banner', '--silent', '-o', 'dist/canon-kernel.d.ts', 'src/core/kernel/api.ts']);
const dts = readFileSync('dist/canon-kernel.d.ts', 'utf8').replace(/\r\n/g, '\n');
writeFileSync('dist/canon-kernel.d.ts', '// Canon Engine kernel: the types of its public interface (built from src/core/kernel/api.ts; do not edit by hand).\n' + dts);
console.log('built dist/canon-kernel.d.ts');

mkdirSync('schemas/kernel', { recursive: true });
for (const [file, type, out, title] of [
  ['src/core/kernel/kernel.ts', 'Entry', 'entry', 'An entry of the ledger (what reduce takes a list of)'],
  ['src/core/kernel/world.ts', 'WorldDef', 'world', 'The definition of a world (what createWorld takes)'],
]) {
  const json = JSON.parse(run('node_modules/ts-json-schema-generator/bin/ts-json-schema-generator.js', ['--path', file, '--type', type, '--tsconfig', 'tsconfig.kernel.json', '--no-type-check']).toString('utf8'));
  writeFileSync(`schemas/kernel/${out}.schema.json`, JSON.stringify({ $id: `urn:canon-engine:kernel:${out}`, title, ...json }, null, 2) + '\n');
  console.log(`built schemas/kernel/${out}.schema.json`);
}
