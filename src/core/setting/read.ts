// 设定: the setting graph read by what a text brings into play, in any turn (a fight is one user of it, not the
// only one). The nodes the texts name (code: kernel namedInText) are where the walk starts; it takes them whole and
// what they are tied to — what they link to and what links to them — as gists, within a budget. The game master and
// the reviewer get it as background. No model call.
import { type Id, type SettingNode, namedInText, settingNodes, uniq, walkSetting } from '../kernel';
import type { GameIndex } from '../game/game-index';

/** How much of the graph a turn's reading takes: one step around what is named; the named whole, the rest as gists. */
export interface SettingReadSettings { budgetChars: number }
export const DEFAULT_SETTING_READ: SettingReadSettings = { budgetChars: 2500 };
/** At most this many named nodes start a reading (the first of the text). */
export const NAMED_MAX = 8;

/** What a turn read of the setting, by id (kept with the turn: what was named, what was taken, what did not fit). */
export interface SettingRead {
  named: { node: Id; words: string }[];
  nodes: { id: Id; depth: number; inward?: true; from: Id }[];
  left: Id[];
  chars: number;
}

/** The nodes the texts name. Owners in play: those given (the scene, the player characters) and whoever the texts
 *  themselves speak of. */
export function namedNow(index: GameIndex, texts: string[], owners: Id[]): { node: Id; words: string }[] {
  const text = texts.filter(Boolean).join('\n');
  if (index.pack.setting.none !== null || !text.trim()) return [];
  const inPlay = uniq([...owners, ...index.scanEntities(text).map((m) => m.id)]).filter((id) => index.entityExists(id));
  return namedInText(index, text, inPlay).slice(0, NAMED_MAX);
}

const HEAD = 'SETTING IN PLAY (设定: what this world\'s setting says of the things the player\'s message or the scene names. Rules of the world, not events: nothing in it happened, and none of it is a cue to bring something up). Where the reply touches these things it holds to them — what a power does and cannot do, what it needs, what it costs, what stops it. First the things named, whole; then what they are tied to, in a line each ("A —how→ B"). Never recite it. A character knows of it what they would know; a part marked not public, only those named with it.';
const REVIEW = 'For the review: a reply that plainly goes against an entry here with no cause in the story (a power doing what its text rules out) is reported in violations with blocking=false — noted, not a reason to rewrite. What the setting does not say is free.';

/** The setting in play for this turn: the section for the game master (review: with the reviewer's line), and what
 *  was read. Null: the texts name nothing of the setting. */
export function settingInPlay(index: GameIndex, a: { texts: string[]; owners: Id[]; review?: boolean; settings?: Partial<SettingReadSettings> }): { section: string; read: SettingRead } | null {
  const named = namedNow(index, a.texts, a.owners);
  if (!named.length) return null;
  const L = index.pack, st = index.state;
  const N = settingNodes(L, st);
  const walk = walkSetting(L, st, uniq(named.map((n) => n.node)), { maxDepth: 2, fullDepth: 1, budgetChars: a.settings?.budgetChars ?? DEFAULT_SETTING_READ.budgetChars, inward: true });
  if (!walk.nodes.length) return null;
  const words = new Map(named.map((n) => [n.node, n.words]));
  const label = (id: Id) => N.get(id)?.name || (index.entityExists(id) ? index.entityName(id) : id);
  const what = (n: SettingNode) => (n.owner === n.id ? index.entityKind(n.id) || n.kind : n.owner ? `${n.kind} of ${index.entityName(n.owner)}` : n.kind);
  const secret = (v: SettingNode['visibility']) => (v && v.mode !== 'public' ? ` (not public: known only to ${v.knower_ids.map((k) => index.entityName(k)).join(', ') || 'its owner'} and whoever has seen it)` : '');
  const lines = walk.nodes.map((w) => {
    const n = w.node;
    const tie = words.has(n.id) ? `named: «${words.get(n.id)}»` : w.inward ? `${n.name} —${w.viaLabel}→ ${label(w.viaFrom)}` : `${label(w.viaFrom)} —${w.viaLabel ?? 'has'}→ ${n.name}`;
    if (!w.full) return `- ${n.name} [${n.id}] (${what(n)}; ${tie}): ${n.gist}${secret(n.visibility)}`;
    return [`- ${n.name} [${n.id}] (${what(n)}; ${tie})${secret(n.visibility)}: ${n.text}`, ...(n.parts || []).filter((p) => p.text.trim()).map((p) => `    ${p.part}: ${p.text}${secret(p.visibility)}`)].join('\n');
  });
  return {
    section: [HEAD, ...(a.review ? [REVIEW] : []), ...lines].join('\n'),
    read: { named, nodes: walk.nodes.map((w) => ({ id: w.node.id, depth: w.depth, ...(w.inward ? { inward: true as const } : {}), from: w.viaFrom })), left: walk.cut, chars: walk.chars },
  };
}
