// 设定: the setting graph read by what a text brings into play, in any turn (a fight is one user of it, not the
// only one). What is read, and how, is the kernel's (kernel/setting-read.ts: readSetting, inPlayAfter — any host gets
// the same reading through query.inPlay). Here is only what this extension says to its game master and its reviewer
// about it: the section's heading and how each node is written. A turn with nothing in play gets nothing. What a
// message means without naming it is read by a model beside the message (touch.ts) and given here as `touched`.
import { type Carried, type Id, type SettingNode, type SettingRead, inPlayAfter as after, namedNow as named, readSetting, settingNodes } from '../kernel';
import type { GameIndex } from '../game/game-index';

export { NO_READ, type Carried, type SettingRead } from '../kernel';

/** How much of the graph a turn's reading takes (the engine's settings): the budget in characters, for how many
 *  replies in a row a thing stays in play without being named, and how many things named or carried a reading starts
 *  from at most. */
export interface SettingReadSettings { budgetChars: number; carryTurns: number; namedMax: number }
export const DEFAULT_SETTING_READ: SettingReadSettings = { budgetChars: 2500, carryTurns: 3, namedMax: 8 };
/** How many of the story's fights the reading of a message is offered beside the setting's entries (touch.ts). */
export const FIGHTS_OFFERED = 8;

/** The nodes the texts name (owners in play: those given and whoever the texts speak of). */
export const namedNow = (index: GameIndex, texts: string[], owners: Id[], namedMax = DEFAULT_SETTING_READ.namedMax) => named(index, texts, owners, namedMax);
/** What stays in play after a reply (kernel inPlayAfter, with the engine's number of turns). */
export const inPlayAfter = (read: Parameters<typeof after>[0], carryTurns = DEFAULT_SETTING_READ.carryTurns): Carried[] => after(read, carryTurns);

const HEAD = 'SETTING IN PLAY (设定: what this world\'s setting says of the things the player\'s message names or plainly means, or the turns before brought into play, and of what those acting are in it. Rules of the world, not events: nothing in it happened, and none of it is a cue to bring something up). Where the reply touches these things it holds to them — what a power does and cannot do, what it needs, what it costs, what stops it, what happens to someone of one kind who touches a thing of another. First the things named, whole; then what those acting are and what all these are tied to, in a line each ("A —how→ B"). An entry with a premise ("holds only where: …") does not hold everywhere: it holds where what the premise says is so in the story — as the world stands, or as the story itself has brought it about, by whoever — and where it is not so, things go by the entries without one. Never recite it. A character knows of it what they would know; a part marked not public, only those named with it.';
const REVIEW = 'For the review: a reply that plainly goes against an entry here with no cause in the story (a power doing what its text rules out) is reported in violations with blocking=false — noted, not a reason to rewrite. What the setting does not say is free.';

/** The setting in play for this turn: the section for the game master (review: with the reviewer's line), and what
 *  was read. `actors`: those acting whatever the texts say (the player characters). `carried`: what was in play
 *  before this turn (inPlayAfter of the last reply's read). `touched`: what the player's message means without
 *  naming it, `unmeant`: which of the names in it are only words there (touch.ts). Null: nothing of the setting is in play. */
export function settingInPlay(index: GameIndex, a: { texts: string[]; owners: Id[]; actors?: Id[]; carried?: Carried[]; touched?: { node: Id; words: string }[]; unmeant?: Id[]; review?: boolean; settings?: Partial<SettingReadSettings> }): { section: string; read: SettingRead } | null {
  const r = readSetting(index, { texts: a.texts, owners: a.owners, actors: a.actors, carried: a.carried, touched: a.touched, unmeant: a.unmeant, chars: a.settings?.budgetChars ?? DEFAULT_SETTING_READ.budgetChars, most: a.settings?.namedMax ?? DEFAULT_SETTING_READ.namedMax });
  if (!r) return null;
  const N = settingNodes(index.pack, index.state);
  const label = (id: Id) => N.get(id)?.name || (index.entityExists(id) ? index.entityName(id) : id);
  const what = (n: SettingNode) => (n.owner === n.id ? index.entityKind(n.id) || n.kind : n.owner ? `${n.kind} of ${index.entityName(n.owner)}` : n.kind);
  const secret = (v: SettingNode['visibility']) => (v && v.mode !== 'public' ? ` (not public: known only to ${v.knower_ids.map((k) => index.entityName(k)).join(', ') || 'its owner'} and whoever has seen it)` : '');
  const lines = r.nodes.map((w) => {
    const n = w.node, t = w.tie;
    const tie = t.how === 'named' ? `named: «${t.words}»` : t.how === 'meant' ? `meant by: «${t.words}»` : t.how === 'carried' ? 'in play since earlier' : t.how === 'is' ? `${index.entityName(t.who)} —${t.label}→ ${n.name}` : t.inward ? `${n.name} —${t.label}→ ${label(t.from)}` : `${label(t.from)} —${t.label ?? 'has'}→ ${n.name}`;
    const premise = n.premise ? ` (holds only where: ${n.premise})` : '';
    if (!w.full) return `- ${n.name} [${n.id}] (${what(n)}; ${tie}): ${n.gist}${premise}${secret(n.visibility)}`;
    return [`- ${n.name} [${n.id}] (${what(n)}; ${tie})${secret(n.visibility)}: ${n.text}${premise}`, ...(n.parts || []).filter((p) => p.text.trim()).map((p) => `    ${p.part}: ${p.text}${secret(p.visibility)}`)].join('\n');
  });
  return { section: [HEAD, ...(a.review ? [REVIEW] : []), ...lines].join('\n'), read: r.read };
}
