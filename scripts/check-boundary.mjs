// Keeps the engine apart from its hosts: src/core imports nothing outside src/core (and the schemas) and uses no host globals
// (SillyTavern, its scripts, jQuery, toastr); a host (src/hosts/*) and the site's demo use the core only through
// src/core/index.ts. Run by npm run build and npm test.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const root = process.cwd();
const rel = (p) => relative(root, p).split(sep).join('/');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.ts$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : []; });
// import/export statements (static, re-exports, side-effect imports) and import('...') in types or code
const specs = (src) => [
  ...[...src.matchAll(/^\s*(?:import|export)\b[^;'"`]*?\bfrom\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]),
  ...[...src.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm)].map((m) => m[1]),
  ...[...src.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]),
];
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
const problems = [];

for (const f of walk('src/core')) {
  const src = readFileSync(f, 'utf8');
  for (const s of specs(src)) {
    if (!s.startsWith('.')) { if (!/^node:/.test(s)) problems.push(`${rel(f)}: imports package "${s}" (the core bundles no packages)`); else problems.push(`${rel(f)}: imports "${s}" (the core runs in any JavaScript host)`); continue; }
    const target = rel(resolve(dirname(f), s));
    // the task and pack schemas (schemas/) are the engine's own contracts
    if (!target.startsWith('src/core/') && !target.startsWith('schemas/')) problems.push(`${rel(f)}: imports ${target}, outside the core`);
  }
  const body = code(src);
  for (const [re, what] of [[/\bSillyTavern\s*\./, 'the SillyTavern global'], [/['"`]\/scripts?\//, 'a SillyTavern script path'], [/\bjQuery\b|\$\(\s*['"`]/, 'jQuery'], [/\btoastr\b/, 'toastr'], [/\bgetContext\(\)/, 'getContext()']]) {
    if (re.test(body)) problems.push(`${rel(f)}: uses ${what}`);
  }
}
for (const f of [...walk('src/hosts'), ...walk('site/src')]) {
  for (const s of specs(readFileSync(f, 'utf8'))) {
    if (!s.startsWith('.')) continue;
    const target = rel(resolve(dirname(f), s));
    if (target.startsWith('src/core/') && target !== 'src/core/index' && target !== 'src/core/index.ts') problems.push(`${rel(f)}: imports ${target}; a host uses the core through src/core/index.ts`);
  }
}
// 条目的属性 (aspects): an entity's aspects are read only through the readers of src/core/kernel/aspects.ts, each
// module naming the kinds it reads (aspectReader). Raw access is the aspect module's own, the pack lint's (the combat
// section is checked with what the entities have) and the Persona read's, which writes the player character's.
// (world.ts and the kernel's reading of entries hand a definition's aspects on as written; they read none)
const ASPECTS_RAW = ['src/core/kernel/aspects.ts', 'src/core/kernel/setting-graph.ts', 'src/core/runtime/integration.ts', 'src/core/kernel/world.ts', 'src/core/kernel/kernel.ts', 'src/core/kernel/entries.ts'];
for (const f of walk('src/core')) {
  if (ASPECTS_RAW.includes(rel(f)) || rel(f).startsWith('src/core/generated/')) continue;
  if (/\.aspects\b/.test(code(readFileSync(f, 'utf8')))) problems.push(`${rel(f)}: reads an entity's aspects directly; use a reader (aspectReader / aspectWritten in src/core/kernel/aspects.ts) naming the kinds it reads`);
}
// 知情 (who has grounds to know what): decided in src/core/kernel/knowing.ts, and nowhere else. Whom an event was
// written as known to (visibility.knower_ids), who came to know of it since (learned) and when it was made public
// (published) are read there; everything else asks it (knowsEvent, knowersOf, isPublic) or reads a state projected
// for the people concerned (the kernel's project; for a scene, src/core/runtime/told.ts). Writing a record's
// visibility is not reading it. The files listed read these fields for something else, each as said.
const KNOWING_RAW = {
  'src/core/kernel/knowing.ts': 'the rule itself',
  'src/core/kernel/reducer.ts': 'folds the records that say who came to know',
  'src/core/kernel/aspects.ts': "the lint: a written visibility names entities that exist",
  'src/core/kernel/setting-graph.ts': "the lint: a setting node's visibility names entities that exist",
  'src/core/game/pack.ts': "the lint: a pack event's visibility names entities that exist",
  'src/core/game/compose.ts': 'puts a story part\'s knowers into the composed pack',
  'src/core/game/knowing.ts': 'the rule\'s part for the original story: who an event of it is known to by what it is',
  // the setting's nodes and a person's abilities have a knowledge of their own (who has seen one used): not a part
  // of the ledger's projection yet (TODO.md)
  'src/core/kernel/confrontation.ts': 'who knows a setting node or an ability',
  'src/core/combat/panel.ts': 'who knows a setting node or an ability, for the panel',
  'src/core/setting/read.ts': 'who knows a setting node, for the narrator',
};
for (const f of walk('src/core')) {
  if (KNOWING_RAW[rel(f)] || rel(f).startsWith('src/core/generated/')) continue;
  const body = code(readFileSync(f, 'utf8'));
  // (`out.learned` is a reading step's answer, not an event's field)
  if (/\.knower_ids\b/.test(body) || /(?<!\bout)\.learned\b/.test(body) || /\.published\b/.test(body)) problems.push(`${rel(f)}: reads who an event is known to (knower_ids, learned, published) itself; ask src/core/kernel/knowing.ts (knowsEvent, knowersOf, isPublic), or read a state projected for those concerned (project; runtime/told.ts)`);
}
// What a scene is written from: the one index src/core/runtime/told.ts makes (toldIndex). A prompt takes no other
// (context.ts PacketInput.index), and nothing else may call an index one.
for (const f of walk('src/core')) {
  if (rel(f) === 'src/core/runtime/told.ts') continue;
  if (/\bas\s+(?:unknown\s+as\s+)?ToldIndex\b/.test(code(readFileSync(f, 'utf8')))) problems.push(`${rel(f)}: calls an index a ToldIndex by a cast; a scene's index is made by toldIndex (src/core/runtime/told.ts)`);
}
// Feature modules: 战斗 (src/core/combat), 主动敌对 (src/core/hostility) and NSFW 场景 (src/core/nsfw). The rest of the core uses each through its
// index.ts. Only the game layer reaches their pure parts directly (the ledger
// replays the changes), and the prompt registry their prompt text. A module does not reach into the engine, the gate
// or the UI, and uses another module through that one's index.ts too.
const MODULES = {
  combat: { 'src/core/combat/state': ['src/core/game/'], 'src/core/combat/prompts': ['src/core/runtime/prompts.ts'] },
  hostility: { 'src/core/hostility/state': ['src/core/game/'], 'src/core/hostility/prompts': ['src/core/runtime/prompts.ts'] },
  nsfw: {},
  arrangements: { 'src/core/arrangements/prompts': ['src/core/runtime/prompts.ts'] },
  setting: { 'src/core/setting/prompts': ['src/core/runtime/prompts.ts'] },
};
for (const f of walk('src/core')) {
  const from = rel(f);
  for (const s of specs(readFileSync(f, 'utf8'))) {
    if (!s.startsWith('.')) continue;
    const target = rel(resolve(dirname(f), s)).replace(/\.ts$/, '');
    for (const [m, direct] of Object.entries(MODULES)) {
      const dir = `src/core/${m}/`;
      if (from.startsWith(dir)) {
        if (/^src\/core\/(runtime\/(engine|gate)|ui\/)/.test(target)) problems.push(`${from}: imports ${target}; the ${m} module does not reach into the engine, the gate or the UI`);
        continue;
      }
      if (!target.startsWith(dir) || target === `${dir}index`) continue;
      if (!(direct[target] || []).some((p) => from.startsWith(p))) problems.push(`${from}: imports ${target}; the core uses ${m} through ${dir}index.ts`);
    }
  }
}
// The general engine (src/core/kernel; its public interface is kernel/api.ts) knows no original story, no player, no
// chat and no host: a file of it imports only files of it (and its own generated validators), types included. A
// history pack and its timeline (src/core/game), the session, the combat, hostility and other modules are built on
// it, never the other way, and they use it through kernel/index.ts alone: that file is the list of what the kernel
// owes the code above it. The game layer (the pack, its schedule, a game's ledger and index) stands on the kernel and
// on the pure parts of the modules it replays; it knows no session and no UI.
const KERNEL_DIR = 'src/core/kernel/';
let kernelFiles = 0;
for (const f of walk('src/core')) {
  const from = rel(f);
  if (from.startsWith(KERNEL_DIR)) kernelFiles++;
  for (const s of specs(readFileSync(f, 'utf8'))) {
    if (!s.startsWith('.')) continue;
    const target = rel(resolve(dirname(f), s)).replace(/[.]ts$/, '');
    if (from.startsWith(KERNEL_DIR)) {
      if (!target.startsWith(KERNEL_DIR) && target !== 'src/core/generated/kernel-validators.js' && !target.startsWith('schemas/')) problems.push(`${from}: imports ${target}; the general engine imports no pack, session or module code`);
      else if (target === `${KERNEL_DIR}index`) problems.push(`${from}: imports the kernel's index from inside the kernel`);
      continue;
    }
    // (the runtime's public entry point carries the kernel's public interface with it: the one file that takes api.ts)
    if (from === 'src/core/runtime/api.ts' && target === `${KERNEL_DIR}api`) continue;
    if (target.startsWith(KERNEL_DIR) && target !== `${KERNEL_DIR}index` && target !== 'src/core/kernel') problems.push(`${from}: imports ${target}; the code above the kernel uses it through ${KERNEL_DIR}index.ts`);
    if (from.startsWith('src/core/game/') && /^src[/]core[/](runtime|ui|copilot)[/]/.test(target + '/')) problems.push(`${from}: imports ${target}; the game layer knows no session and no UI`);
  }
}
// What kernel/index.ts lists beyond the public interface is there because code above the kernel uses it: a name
// nothing uses any more is taken out of the list (the list only grows on purpose).
{
  const index = readFileSync(`${KERNEL_DIR}index.ts`, 'utf8');
  const listed = [...index.matchAll(/^export (?:type )?[{]([^}]*)[}] from/gm)].flatMap((m) => m[1].split(',').map((x) => x.trim()).filter(Boolean));
  const above = walk('src/core').filter((f) => !rel(f).startsWith(KERNEL_DIR)).map((f) => readFileSync(f, 'utf8')).join(' ');
  for (const name of listed) if (!new RegExp(`[^A-Za-z0-9_$]${name}[^A-Za-z0-9_$]`).test(above)) problems.push(`${KERNEL_DIR}index.ts: lists ${name}, which nothing above the kernel uses; take it out`);
}
if (problems.length) { console.error('Boundary problems:\n  ' + problems.join('\n  ')); process.exit(1); }
console.log(`boundary ok: src/core stands alone; hosts use src/core/index.ts; ${Object.keys(MODULES).join(', ')} are used through their index.ts; the general engine is the ${kernelFiles} files of src/core/kernel, used through its index.ts`);
