// A pack built on a setting pack. The setting of a world (what its magic is, what a Servant is) belongs to no one story
// of it: it is a pack of its own, with a setting graph and no entities or events, and every story of that world is
// built on it. A story's pack is made in two parts — the setting pack, and the story's part, which names it
// (setting_pack, included: false) and holds only what is the story's: its people, events and relations, the nodes
// that are of the story (its fights as precedents), the links that touch them, and who of its people knows what the
// setting keeps secret. composePack puts the two together into the one file a game is started from, which carries the
// setting it was made with: a game reads nothing but its own pack.
import { deepClone, stableStringify } from '../kernel';
import type { CanonPack, SettingPackRef } from './types';

export interface ComposeResult { ok: boolean; errors: string[]; pack?: CanonPack }

export const STORY_PART_ERROR = (ref: SettingPackRef) =>
  `This file is only the story's part of a pack: it is built on the setting pack "${ref.title}" (${ref.pack_id}@${ref.pack_version}), which is not inside it. Import the complete pack (the .canon.json file the story part and its setting pack are composed into), not this part.`;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const arr = (x: unknown): Obj[] => (Array.isArray(x) ? (x as Obj[]) : []);

/** Whether a (valid) pack is only a setting: what a story part can be built on. */
export function settingOnlyProblems(setting: unknown): string[] {
  if (!isObj(setting)) return ['the setting pack is not a JSON object'];
  const out: string[] = [];
  for (const k of ['entities', 'events', 'arcs', 'edges', 'relations', 'frames']) if (arr(setting[k]).length) out.push(`a setting pack has no ${k} (it has ${arr(setting[k]).length}): what happens to whom is a story's`);
  if (arr((setting.initial_state as Obj | undefined)?.facts).length) out.push('a setting pack has no facts at the start: they are a story\'s');
  if (setting.setting_pack !== undefined) out.push('a setting pack is not itself built on another');
  const s = setting.setting;
  if (!isObj(s) || typeof s.basis !== 'string') out.push('a setting pack has a setting graph (setting.basis, nodes, links)');
  return out;
}

/** The story's part and its setting pack, as one pack (validate it afterwards: validatePack). Nothing of either is
 *  changed. The result is the story's part with the setting pack's sources and predicates it did not have, the
 *  setting pack's basis, its nodes and links before the story's own, and setting_pack.included: true. */
export function composePack(storyRaw: unknown, settingRaw: unknown): ComposeResult {
  const errors: string[] = [];
  if (!isObj(storyRaw)) return { ok: false, errors: ['the story part is not a JSON object'] };
  const ref = storyRaw.setting_pack as SettingPackRef | undefined;
  if (!isObj(ref) || ref.included !== false) return { ok: false, errors: ['the story part names the setting pack it is built on: setting_pack { pack_id, pack_version, title, included: false }'] };
  errors.push(...settingOnlyProblems(settingRaw));
  if (errors.length) return { ok: false, errors };
  const base = settingRaw as Obj, story = deepClone(storyRaw) as Obj;
  if (base.pack_id !== ref.pack_id || base.pack_version !== ref.pack_version)
    return { ok: false, errors: [`the story part is built on ${ref.pack_id}@${ref.pack_version}; the setting pack given is ${String(base.pack_id)}@${String(base.pack_version)}`] };
  if (base.title !== ref.title) errors.push(`the story part calls its setting pack "${ref.title}"; its title is "${String(base.title)}"`);
  if (base.language !== story.language) errors.push(`the story part is in "${String(story.language)}", the setting pack in "${String(base.language)}"`);
  // what both declare under one id is the same thing, word for word
  for (const k of ['sources', 'predicates'] as const) {
    const mine = arr(story[k]), have = new Map(mine.map((x) => [x.id, x]));
    for (const x of arr(base[k])) {
      const own = have.get(x.id);
      if (!own) mine.push(deepClone(x));
      else if (stableStringify(own) !== stableStringify(x)) errors.push(`${k}: "${String(x.id)}" is declared by both and not the same in the two`);
    }
    story[k] = mine;
  }
  const bs = base.setting as Obj, ss = (isObj(story.setting) ? story.setting : {}) as Obj;
  for (const k of Object.keys(ss)) if (!['nodes', 'links', 'knowers'].includes(k)) errors.push(`the story part's setting gives nodes, links and knowers; "${k}" comes with the setting pack`);
  const nodes = deepClone(arr(bs.nodes)), byId = new Map(nodes.map((n) => [n.id as string, n]));
  for (const n of nodes) if (n.kind === 'precedent' && (arr(n.who).length || n.event_id)) errors.push(`setting pack node "${String(n.id)}": a fight of a story's people is that story's`);
  // who of the story's people knows what the setting keeps secret: a node as a whole, or one part of an ability
  for (const k of arr(ss.knowers)) {
    const n = byId.get(k.node as string), who = Array.isArray(k.knower_ids) ? (k.knower_ids as string[]) : [];
    const at = `knowers ${String(k.node)}${k.part ? '.' + String(k.part) : ''}`;
    if (!n) { errors.push(`${at}: no such node in the setting pack`); continue; }
    const holder = k.part ? arr(n.parts).find((p) => p.part === k.part) : n;
    const vis = holder?.visibility as { mode?: string; knower_ids?: string[] } | undefined;
    if (!holder) { errors.push(`${at}: the node has no such part`); continue; }
    if (!vis || vis.mode !== 'secret') { errors.push(`${at}: the setting pack does not keep it secret (who knows is only said of what is secret)`); continue; }
    if (!who.length) { errors.push(`${at}: knower_ids names those of the story who know`); continue; }
    vis.knower_ids = [...new Set([...(vis.knower_ids || []), ...who])].sort();
  }
  for (const n of arr(ss.nodes)) {
    if (byId.has(n.id as string)) errors.push(`node "${String(n.id)}" is in the setting pack and in the story part`);
    nodes.push(n);
  }
  const links = deepClone(arr(bs.links)), seen = new Set(links.map((l) => `${String(l.from)}\u0000${String(l.to)}`));
  for (const l of arr(ss.links)) {
    if (seen.has(`${String(l.from)}\u0000${String(l.to)}`)) errors.push(`link ${String(l.from)} -> ${String(l.to)} is in the setting pack and in the story part`);
    links.push(l);
  }
  if (errors.length) return { ok: false, errors };
  story.setting = { basis: bs.basis, nodes, links };
  story.setting_pack = { ...ref, included: true };
  return { ok: true, errors: [], pack: story as unknown as CanonPack };
}
