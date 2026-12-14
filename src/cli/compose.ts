// canon-compose: the story's part of a pack and the setting pack it is built on, as the one pack a game starts from.
// Usage: node dist/canon-compose.mjs <story part.json> <setting pack.canon.json> -o <pack.canon.json> [--json]
// The result is validated like any pack (canon-lint); nothing is written when it does not hold.
import { readFileSync, writeFileSync } from 'node:fs';
import { composePack } from '../core/game/compose';
import { validatePack } from '../core/game/pack';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const o = args.indexOf('-o');
const out = o >= 0 ? args[o + 1] : '';
const files = args.filter((a, i) => !a.startsWith('-') && i !== o + 1);
if (files.length !== 2 || !out) {
  console.error('usage: node dist/canon-compose.mjs <story part.json> <setting pack.canon.json> -o <pack.canon.json> [--json]');
  process.exit(2);
}
const read = (f: string) => JSON.parse(readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
const say = (ok: boolean, errors: string[], more: Record<string, unknown> = {}) => {
  if (asJson) console.log(JSON.stringify({ ok, errors, ...more }, null, 1));
  else { for (const e of errors) console.error('ERROR ' + e); if (ok) console.log(`composed ${out}: ${JSON.stringify(more)}`); }
  process.exit(ok ? 0 : 1);
};
const setting = read(files[1]);
const base = validatePack(setting);
if (!base.ok) say(false, base.errors.map((e) => `setting pack ${e.path}: ${e.message}`));
const r = composePack(read(files[0]), setting);
if (!r.ok || !r.pack) say(false, r.errors);
const v = validatePack(r.pack);
if (!v.ok) say(false, v.errors.map((e) => `${e.path}: ${e.message}`));
writeFileSync(out, JSON.stringify(r.pack, null, 1) + '\n');
say(true, [], { pack: `${r.pack!.pack_id}@${r.pack!.pack_version}`, setting_pack: `${r.pack!.setting_pack!.pack_id}@${r.pack!.setting_pack!.pack_version}`, nodes: r.pack!.setting.nodes?.length, warnings: v.warnings.length });
