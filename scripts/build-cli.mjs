import { build } from 'esbuild';
await build({ entryPoints: ['src/cli/lint.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: 'dist/canon-lint.mjs', legalComments: 'none', banner: { js: '/* Canon Engine pack linter (built). Source: src/cli/lint.ts */' } });
console.log('built dist/canon-lint.mjs');
await build({ entryPoints: ['src/cli/compose.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: 'dist/canon-compose.mjs', legalComments: 'none', banner: { js: '/* Canon Engine pack composer (built). Source: src/cli/compose.ts */' } });
console.log('built dist/canon-compose.mjs');
// the general engine for callers that are not JavaScript: JSON in, JSON out (committed, like dist/canon-kernel.mjs)
await build({ entryPoints: ['src/cli/kernel.ts'], bundle: true, platform: 'node', format: 'esm', target: 'node18', outfile: 'dist/canon-kernel-cli.mjs', legalComments: 'none', banner: { js: '/* Canon Engine kernel, command line (built). Source: src/cli/kernel.ts. Do not edit by hand. */' } });
console.log('built dist/canon-kernel-cli.mjs');
