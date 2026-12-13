// 设定: the setting graph read by what a text brings into play, in any turn (a fight is one user of it, not the
// only one). The nodes the texts name (code: kernel namedInText) are where the walk starts; it takes them whole and
// what they are tied to — what they link to and what links to them — as gists, within a budget. With them goes what
// the people acting are in this setting (the player characters, those the texts speak of: the concepts they are
// linked to, not their abilities) and the rules those concepts come under: a rule often stands between the thing
// named and the one who touches it. What was named stays in play for the turns that follow (a message need not say
// the name again): until a few replies in a row have gone by in which neither the player nor the reply named it, or
// the story jumps in time. What a reply itself brings up by name is in play for the turn after it (the player answers
// what the reply showed). A turn with nothing in play gets nothing. The game master and the reviewer get it as background. No model call.
import { type Id, type SettingNode, linksOf, namedInText, settingNodes, uniq, walkSetting } from '../kernel';
import type { GameIndex } from '../game/game-index';

/** How much of the graph a turn's reading takes: one step around what is named; the named whole, the rest as gists. */
export interface SettingReadSettings { budgetChars: number; /** for how many replies in a row a thing stays in play without being named. */ carryTurns: number }
export const DEFAULT_SETTING_READ: SettingReadSettings = { budgetChars: 2500, carryTurns: 3 };
/** A thing still in play from the turns before: for how many replies it has gone unnamed. */
export interface Carried { node: Id; idle: number }
/** At most this many named nodes start a reading (the first of the text). */
export const NAMED_MAX = 8;

/** What a turn read of the setting, by id (kept with the turn: what was named, what was taken, what did not fit). */
export interface SettingRead {
  named: { node: Id; words: string }[];
  /** still in play from the turns before (the least idle first). */
  carried?: Carried[];
  /** what those acting are in the setting: the concept and whose it is. */
  are: { node: Id; who: Id }[];
  nodes: { id: Id; depth: number; inward?: true; from: Id }[];
  left: Id[];
  chars: number;
}

const spokenOf = (index: GameIndex, text: string): Id[] => uniq(index.scanEntities(text).map((m) => m.id)).filter((id) => index.entityExists(id));

/** The nodes the texts name. Owners in play: those given (the scene, the player characters) and whoever the texts
 *  themselves speak of. */
export function namedNow(index: GameIndex, texts: string[], owners: Id[]): { node: Id; words: string }[] {
  const text = texts.filter(Boolean).join('\n');
  if (index.pack.setting.none !== null || !text.trim()) return [];
  return namedInText(index, text, uniq([...owners.filter((id) => index.entityExists(id)), ...spokenOf(index, text)])).slice(0, NAMED_MAX);
}

const HEAD = 'SETTING IN PLAY (设定: what this world\'s setting says of the things the player\'s message names or the turns before brought into play, and of what those acting are in it. Rules of the world, not events: nothing in it happened, and none of it is a cue to bring something up). Where the reply touches these things it holds to them — what a power does and cannot do, what it needs, what it costs, what stops it, what happens to someone of one kind who touches a thing of another. First the things named, whole; then what those acting are and what all these are tied to, in a line each ("A —how→ B"). Never recite it. A character knows of it what they would know; a part marked not public, only those named with it.';
const REVIEW = 'For the review: a reply that plainly goes against an entry here with no cause in the story (a power doing what its text rules out) is reported in violations with blocking=false — noted, not a reason to rewrite. What the setting does not say is free.';

/** The setting in play for this turn: the section for the game master (review: with the reviewer's line), and what
 *  was read. `actors`: those acting whatever the texts say (the player characters). `carried`: what was in play
 *  before this turn (inPlayAfter of the last reply's read). Null: nothing of the setting is in play. */
export function settingInPlay(index: GameIndex, a: { texts: string[]; owners: Id[]; actors?: Id[]; carried?: Carried[]; review?: boolean; settings?: Partial<SettingReadSettings> }): { section: string; read: SettingRead } | null {
  if (index.pack.setting.none !== null) return null;
  const named = namedNow(index, a.texts, a.owners);
  const L = index.pack, st = index.state;
  const N = settingNodes(L, st);
  const now = uniq(named.map((n) => n.node));
  // what this turn names first, then what was in play (the least idle first), up to the same number in all
  const carried = [...(a.carried || [])].filter((c) => N.has(c.node) && !now.includes(c.node)).sort((x, y) => x.idle - y.idle).slice(0, Math.max(0, NAMED_MAX - now.length));
  const still = new Set(carried.map((c) => c.node));
  const starts = [...now, ...still];
  if (!starts.length) return null;
  // what those acting are: the concepts and rules of the setting they are linked to (their abilities come when named)
  const are = new Map<Id, { who: Id; label: string }>();
  for (const who of uniq([...(a.actors || []).filter((id) => index.entityExists(id)), ...spokenOf(index, a.texts.filter(Boolean).join('\n'))])) {
    if (index.entityKind(who) !== 'person') continue;
    for (const l of linksOf(L, st, who)) {
      const n = N.get(l.node);
      if (n && !n.owner && (n.kind === 'concept' || n.kind === 'rule') && !starts.includes(n.id) && !are.has(n.id)) are.set(n.id, { who, label: l.label });
    }
  }
  const walk = walkSetting(L, st, [...starts, ...are.keys()], { maxDepth: 2, fullDepth: 1, budgetChars: a.settings?.budgetChars ?? DEFAULT_SETTING_READ.budgetChars, inward: starts,
    // from what someone is, only the rules it comes under
    follow: (start, n) => !are.has(start) || n.kind === 'rule',
    // and of what someone is, the gist: it is there for the rules, the Persona and the pack say the rest
    gist: new Set(are.keys()) });
  if (!walk.nodes.length) return null;
  const words = new Map(named.map((n) => [n.node, n.words]));
  const label = (id: Id) => N.get(id)?.name || (index.entityExists(id) ? index.entityName(id) : id);
  const what = (n: SettingNode) => (n.owner === n.id ? index.entityKind(n.id) || n.kind : n.owner ? `${n.kind} of ${index.entityName(n.owner)}` : n.kind);
  const secret = (v: SettingNode['visibility']) => (v && v.mode !== 'public' ? ` (not public: known only to ${v.knower_ids.map((k) => index.entityName(k)).join(', ') || 'its owner'} and whoever has seen it)` : '');
  const lines = walk.nodes.map((w) => {
    const n = w.node;
    const tie = words.has(n.id) ? `named: «${words.get(n.id)}»` : still.has(n.id) ? 'in play since earlier' : are.has(n.id) && w.depth === 1 ? `${index.entityName(are.get(n.id)!.who)} —${are.get(n.id)!.label}→ ${n.name}` : w.inward ? `${n.name} —${w.viaLabel}→ ${label(w.viaFrom)}` : `${label(w.viaFrom)} —${w.viaLabel ?? 'has'}→ ${n.name}`;
    if (!w.full) return `- ${n.name} [${n.id}] (${what(n)}; ${tie}): ${n.gist}${secret(n.visibility)}`;
    return [`- ${n.name} [${n.id}] (${what(n)}; ${tie})${secret(n.visibility)}: ${n.text}`, ...(n.parts || []).filter((p) => p.text.trim()).map((p) => `    ${p.part}: ${p.text}${secret(p.visibility)}`)].join('\n');
  });
  return {
    section: [HEAD, ...(a.review ? [REVIEW] : []), ...lines].join('\n'),
    read: { named, ...(carried.length ? { carried } : {}), are: [...are].filter(([id]) => walk.nodes.some((w) => w.node.id === id)).map(([node, x]) => ({ node, who: x.who })), nodes: walk.nodes.map((w) => ({ id: w.node.id, depth: w.depth, ...(w.inward ? { inward: true as const } : {}), from: w.viaFrom })), left: walk.cut, chars: walk.chars },
  };
}

/** What stays in play after a reply: what its turn named, what it carried that has not gone unnamed for
 *  `carryTurns` replies in a row (named by the player's message or by the reply itself: idle again from 0), and what
 *  the reply brought up by name itself (`raised`): for the next turn only, unless it is named again. */
export function inPlayAfter(read: (SettingRead & { used?: Id[]; raised?: Id[] }) | null | undefined, carryTurns = DEFAULT_SETTING_READ.carryTurns): Carried[] {
  if (!read || carryTurns < 1) return [];
  const used = new Set(read.used || []);
  const named = uniq(read.named.map((n) => n.node));
  const kept = [...named.map((node) => ({ node, idle: 0 })),
    ...(read.carried || []).filter((c) => !named.includes(c.node)).map((c) => ({ node: c.node, idle: used.has(c.node) ? 0 : c.idle + 1 })).filter((c) => c.idle < carryTurns)];
  return [...kept, ...uniq(read.raised || []).filter((id) => !kept.some((c) => c.node === id)).map((node) => ({ node, idle: carryTurns - 1 }))];
}

/** A read that gave nothing (a turn with nothing in play whose reply brings something up). */
export const NO_READ: SettingRead = { named: [], are: [], nodes: [], left: [], chars: 0 };
