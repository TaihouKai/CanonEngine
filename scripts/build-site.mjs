// Builds the GitHub Pages site in site/: the live demo bundled from the engine's own code (site/src/demo.ts →
// site/js/engine-demo.js), Canon Engine Play (the web host, src/hosts/web → site/play/play.js), the engine panels'
// stylesheet (style.css → site/css/engine.css) the example packs they read (examples/ → site/data/), and the kernel files the API reference runs and offers (dist/, schemas/kernel/ → site/api/kernel/). The outputs are not committed; CI runs this before deploying.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

await build({
  entryPoints: ['site/src/demo.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'browser',
  minify: true,
  outfile: 'site/js/engine-demo.js',
  legalComments: 'none',
});
// the web host: Canon Engine Play (site/play/), the engine running on its own with the player's model
await build({
  entryPoints: ['src/hosts/web/app.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'browser',
  minify: true,
  outfile: 'site/play/play.js',
  legalComments: 'none',
});
// the kernel alone, small: the home page's story runs on it (site/js/home.js)
await build({
  entryPoints: ['src/core/kernel/api.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  platform: 'browser',
  minify: true,
  outfile: 'site/js/kernel.js',
  legalComments: 'none',
});
mkdirSync('site/data', { recursive: true });
copyFileSync('examples/toaru-index.canon.json', 'site/data/toaru-index.canon.json');
copyFileSync('examples/demo/demo.canon.json', 'site/data/demo.canon.json');
copyFileSync('examples/fgo-chronicle.canon.json', 'site/data/fgo-chronicle.canon.json');   // the second setting graph the home page offers
// the setting packs: Play offers them as worlds with no story of their own
mkdirSync('site/data/settings', { recursive: true });
for (const f of ['typemoon.canon.json', 'toaru.canon.json']) copyFileSync(`examples/settings/${f}`, `site/data/settings/${f}`);
// the example pack's numbers, as the engine loads it (the home page shows them before fetching the pack)
const statsJs = join(tmpdir(), `canon-build-stats-${process.pid}.mjs`);
await build({ entryPoints: ['site/src/build-stats.ts'], bundle: true, format: 'esm', platform: 'node', target: 'node18', outfile: statsJs, logLevel: 'warning' });
await import(pathToFileURL(statsJs).href);
rmSync(statsJs, { force: true });
copyFileSync('style.css', 'site/css/engine.css');
// the kernel's reference (site/api/): the kernel itself, for the examples the page runs and for download
mkdirSync('site/api/kernel', { recursive: true });
for (const f of ['dist/canon-kernel.mjs', 'dist/canon-kernel.js', 'dist/canon-kernel.d.ts', 'dist/canon-kernel.d.mts', 'dist/canon-kernel-cli.mjs', 'dist/canon-runtime.mjs', 'dist/canon-runtime.d.mts', 'schemas/kernel/world.schema.json', 'schemas/kernel/entry.schema.json']) copyFileSync(f, `site/api/kernel/${f.split('/').pop()}`);
// the pages written as content (site/content/): Technology and Documentation
await import('./build-pages.mjs');
console.log('built site/js/engine-demo.js, site/play/play.js, site/css/engine.css, site/data/ (example packs), site/api/kernel/');
