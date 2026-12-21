// What someone building on the kernel reads besides its code: the types of the public interface as one declaration
// file (dist/canon-kernel.d.ts, next to dist/canon-kernel.mjs) and JSON Schemas of what a caller writes — a world's
// definition and the ledger's entries (schemas/kernel) — for callers in any language. Both are made from
// src/core/kernel and committed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const run = (bin, args) => execFileSync(process.execPath, [bin, ...args], { stdio: ['ignore', 'pipe', 'inherit'] });
run('node_modules/dts-bundle-generator/dist/bin/dts-bundle-generator.js', ['--project', 'tsconfig.kernel-types.json', '--no-banner', '--silent', '-o', 'dist/canon-kernel.d.ts', 'src/core/kernel/api.ts']);
const dts = readFileSync('dist/canon-kernel.d.ts', 'utf8').replace(/\r\n/g, '\n');
writeFileSync('dist/canon-kernel.d.ts', '// Canon Engine kernel: the types of its public interface (built from src/core/kernel/api.ts; do not edit by hand).\n' + dts);
// the same next to the module, under the name TypeScript looks for when a caller imports canon-kernel.mjs
writeFileSync('dist/canon-kernel.d.mts', readFileSync('dist/canon-kernel.d.ts', 'utf8'));
// the declarations stand by themselves: a caller that knows nothing else type-checks against them, and the engine's
// own form of a state or a world is not in them
run('node_modules/typescript/bin/tsc', ['--ignoreConfig', '--noEmit', '--strict', '--target', 'es2022', '--module', 'esnext', '--moduleResolution', 'bundler', 'tests/fixtures/kernel/typed-caller.ts']);
console.log('built dist/canon-kernel.d.ts, dist/canon-kernel.d.mts');
// the runtime's (dist/canon-runtime.d.mts, next to dist/canon-runtime.mjs), checked the same way
run('node_modules/dts-bundle-generator/dist/bin/dts-bundle-generator.js', ['--project', 'tsconfig.runtime-types.json', '--no-banner', '--silent', '-o', 'dist/canon-runtime.d.mts', 'src/core/runtime/api.ts']);
writeFileSync('dist/canon-runtime.d.mts', '// Canon Engine runtime: the types of its public interface (built from src/core/runtime/api.ts; do not edit by hand).\n' + readFileSync('dist/canon-runtime.d.mts', 'utf8').replace(/\r\n/g, '\n'));
run('node_modules/typescript/bin/tsc', ['--ignoreConfig', '--noEmit', '--strict', '--target', 'es2022', '--module', 'esnext', '--moduleResolution', 'bundler', 'tests/fixtures/runtime/typed-caller.ts']);
console.log('built dist/canon-runtime.d.mts');

mkdirSync('schemas/kernel', { recursive: true });
for (const [file, type, out, title] of [
  ['src/core/kernel/kernel.ts', 'Entry', 'entry', 'An entry of the ledger (what reduce takes a list of)'],
  ['src/core/kernel/world.ts', 'WorldDef', 'world', 'The definition of a world (what createWorld takes)'],
]) {
  const json = JSON.parse(run('node_modules/ts-json-schema-generator/bin/ts-json-schema-generator.js', ['--path', file, '--type', type, '--tsconfig', 'tsconfig.kernel.json', '--no-type-check']).toString('utf8'));
  writeFileSync(`schemas/kernel/${out}.schema.json`, JSON.stringify({ $id: `urn:canon-engine:kernel:${out}`, title, ...json }, null, 2) + '\n');
  console.log(`built schemas/kernel/${out}.schema.json`);
}
