// Builds the engine core on its own (src/core/index.ts → dist/canon-core.mjs): no host, no packages, for any
// JavaScript host (a browser page, Node, another frontend). Not committed; npm run build makes it.
import { build } from 'esbuild';
await build({
  entryPoints: ['src/core/index.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'neutral',
  outfile: 'dist/canon-core.mjs',
  legalComments: 'none',
  banner: { js: '/* Canon Engine core (built). Source: src/core. Do not edit by hand. */' },
});
console.log('built dist/canon-core.mjs');
// The general engine by its public interface alone (src/core/kernel/api.ts → dist/canon-kernel.mjs): committed, so that
// someone can take the one file from the repository.
await build({
  entryPoints: ['src/core/kernel/api.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'neutral',
  outfile: 'dist/canon-kernel.mjs',
  legalComments: 'none',
  banner: { js: '/* Canon Engine kernel and reasoning (built). Source: src/core/kernel/api.ts. Do not edit by hand. */' },
});
console.log('built dist/canon-kernel.mjs');
// The runtime by its public interface (src/core/runtime/api.ts → dist/canon-runtime.mjs): a game on a history pack for
// any program, with the kernel's whole interface in it. Committed as well.
await build({
  entryPoints: ['src/core/runtime/api.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'neutral',
  outfile: 'dist/canon-runtime.mjs',
  legalComments: 'none',
  banner: { js: '/* Canon Engine runtime (built): a game on a history pack, and the kernel. Source: src/core/runtime/api.ts. Do not edit by hand. */' },
});
console.log('built dist/canon-runtime.mjs');
// The same as a plain script for an engine that runs no modules (V8 or QuickJS embedded in another language): it
// leaves one global, CanonKernel. Committed as well.
await build({
  entryPoints: ['src/core/kernel/api.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'CanonKernel',
  target: 'es2020',
  platform: 'neutral',
  outfile: 'dist/canon-kernel.js',
  legalComments: 'none',
  banner: { js: '/* Canon Engine kernel and reasoning (built, plain script: global CanonKernel). Source: src/core/kernel/api.ts. Do not edit by hand. */' },
});
console.log('built dist/canon-kernel.js');
