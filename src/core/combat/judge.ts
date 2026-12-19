// 战斗分析: a fight is judged before the reply, and the game master only writes the ruling (design: 战斗分析设计稿).
// - The player's message says whether a fight starts, goes on or ends, and who is in it (extract_user `fight`);
//   someone new in it gets an identity there and then.
// - The people in it without anything in the setting that says what they are get it filled in (combat_fill; the
//   lowest source: it never stands against the pack, the lorebook, the Persona or the player).
// - What the fight needs is taken from the setting graph (walkSetting), the lorebook entries about the fighters and the
//   player's Persona; the model rules the turn (combat), the code checks it: the player's words stand unless an
//   objective mechanism (a node the fighters reach without filled-in links, a lorebook entry or the Persona, quoted)
//   stops them; states and who saw what become records of the reply.
import { type CombatLinkChange, type FactDelta, type Id, type JudgeKeys, type JudgeOut, type RulingCore, type RulingExchange as KernelExchange, type StatedOutcome, type StoryTime, type StyleChange, type FillOut, fillTurn, judgeTurn, normalizeName, uniq } from '../kernel';
import { keptAlive, nearHard, pendingHard } from '../game/schedule';
import { eventTime } from '../game/pack';
import type { GameIndex } from '../game/game-index';
import { keyMatch, type LoreEntry } from '../runtime/lore';
import { callStructured, type ModelPort } from '../runtime/model';
import { PROMPTS } from '../runtime/prompts';
import type { RecordDraft } from '../runtime/types';
import { comingHolders, fightNow } from './state';
import { combatRecord as rec } from './record';

export type RulingExchange = KernelExchange;
/** An outcome the player's message states for the player character's own act, and whether it happens as written. */
export type PlayerOutcome = StatedOutcome;
/** This game's names for the judge's fields (the one who plays is the player). */
const KEYS: JudgeKeys = { message: 'player_message', played: 'player_character', fixed: 'canon_fixed', outcomes: 'player_outcomes' };

export interface CombatSettings { maxDepth: number; fullDepth: number; budgetChars: number }
export const DEFAULT_COMBAT: CombatSettings = { maxDepth: 3, fullDepth: 2, budgetChars: 9000 };

/** The ruling of one turn: kept with the reply (the panel shows it; the reviewer checks the reply against it). */
export interface Ruling extends RulingCore {
  /** What was filled in for fighters the setting says nothing about. */
  filled: { links: CombatLinkChange[]; styles: StyleChange[] };
}

/** Lorebook entries about someone: an entry whose title is their name, or one of whose keys is in a name of theirs. */
export function loreAbout(entries: LoreEntry[], names: string[]): LoreEntry[] {
  const ns = names.filter((n) => n && n.trim().length >= 2);
  return entries.filter((e) => !e.disabled && e.content.trim() && (ns.some((n) => normalizeName(e.title || '') === normalizeName(n)) || e.keys.some((k) => ns.some((n) => keyMatch(k, n, e) !== null))));
}

const loreRef = (e: LoreEntry) => `lore:${e.book}/${e.uid}`;

/** Judge this turn of the fight under way (null: none, or the pack has no combat). */
export async function judgeFight(a: {
  port: ModelPort; index: GameIndex; overlay: (records: RecordDraft[]) => GameIndex;
  playerId: Id | null; personaName: string; personaText: string; lore: LoreEntry[];
  /** What anyone may know of the player character (their public identity). */
  playerPublic?: string;
  /** Several player characters: the others (read like the lead: their Persona is their source). */
  otherPlayers?: { id: Id; name: string; text: string; public: string }[];
  playerMessage: string; statements: string[]; recent: string; timeLabel: string; places: Id[];
  /** 设定: what the message means of the setting without naming it, and which of its names are only words there (setting/touch.ts). */
  touched?: Id[]; unmeant?: Id[];
  /** The people here not (yet) in the fight: they may join it on their own. */
  present?: Id[];
  /** The player's acts are attempts (上帝模式 off): someone the story still needs alive (a HARD event's people, until
   *  it) is not killed in this fight, whatever is attempted. */
  attempts?: boolean;
  settings: CombatSettings; signal?: AbortSignal; operationId: string; log?: (l: unknown) => void;
}): Promise<Ruling | null> {
  const L = a.index.pack;
  if (L.setting.none !== null) return null;
  const now = fightNow(a.index.state);
  if (!now.ongoing) return null;
  const fighters = now.participants.filter((id) => a.index.entityExists(id));
  const pcOf = new Map<Id, { name: string; text: string; public: string; ref: string }>();
  if (a.playerId) pcOf.set(a.playerId, { name: a.personaName, text: a.personaText, public: a.playerPublic || '', ref: 'persona' });
  for (const p of a.otherPlayers || []) pcOf.set(p.id, { ...p, ref: `persona:${p.name}` });
  if (fighters.length < 1) return null;
  const notes: string[] = [];
  const name = (id: Id) => pcOf.get(id)?.name || a.index.entityName(id);
  const namesOf = (id: Id) => { const e = L.entities.get(id) || a.index.state.runtimeEntities.get(id); return uniq([name(id), ...(e?.aliases || [])].filter(Boolean)); };
  const loreOf = new Map(fighters.map((id) => [id, pcOf.has(id) ? [] : loreAbout(a.lore, namesOf(id))]));
  const describe = (id: Id) => (L.entities.get(id)?.static_description || a.index.state.runtimeEntities.get(id)?.description || '').slice(0, 600);

  // 1. what nothing says: filled in from the setting's concepts (lowest source, kept with the reply)
  let index = a.index;
  const filled: Ruling['filled'] = { links: [], styles: [] };
  // (kernel/filling.ts; this game gives the Persona of a player's character, the lorebook entries about anyone else)
  const fill = fillTurn({
    world: L, index, who: fighters, played: pcOf, recent: a.recent, message: a.playerMessage, keys: { message: 'player_message' },
    sources: (id) => (pcOf.has(id) ? [{ ref: pcOf.get(id)!.ref, text: pcOf.get(id)!.text.slice(0, 4000) }] : (loreOf.get(id) || []).slice(0, 4).map((e) => ({ ref: loreRef(e), text: e.content.slice(0, 1500) }))),
  });
  if (fill) {
    const got = fill.accept(await callStructured<FillOut>(a.port, 'combat_fill', PROMPTS.combat_fill, fill.input, { signal: a.signal, operationId: a.operationId, log: a.log }));
    filled.links.push(...got.links); filled.styles.push(...got.styles); notes.push(...got.notes);
    if (filled.links.length || filled.styles.length) index = a.overlay([rec({ lo: a.index.state.clock.lo, hi: a.index.state.clock.lo, precision: 'minute' }, [], 'filled in', { combatLinks: filled.links, styles: filled.styles })]);
  }

  // 2. the turn as the kernel's judge takes it (kernel/judging.ts): this game gives it the Persona and the lorebook
  // entries as sources, what the story fixes for later, and its own names for the fields
  const turn = judgeTurn({
    world: L, index, played: pcOf,
    sources: [...[...pcOf.values()].filter((p) => p.text).map((p) => ({ ref: p.ref, text: p.text })), ...[...loreOf.values()].flatMap((es) => es.map((e) => ({ ref: loreRef(e), text: e.content })))],
    message: a.playerMessage, statements: a.statements, recent: a.recent, timeLabel: a.timeLabel, places: a.places, present: a.present, touched: a.touched, unmeant: a.unmeant,
    // what the story fixes for later: an outcome of a near HARD event happens only by that event (live: Alice cut the
    // 能力下降 two days before the raid that destroys it; the ruling had it cut, the reply check refused every reply
    // that showed it, and the turn failed). (an event whose window is open may be this very fight: its outcomes come as it does)
    fixed: (() => {
      const near = nearHard(pendingHard(L, index.state), index.state.clock.hi).filter((x) => x.lo > index.state.clock.hi).flatMap((c) => c.event.outcomes.map((o) => ({ ref: `canon:${c.event.id}`, outcome: o, onlyBy: c.event.title })));
      // (上帝模式 off) a life the story needs later: an attempt on it falls short, as the judge is told of anything fixed —
      // unless a near HARD event's own outcome is that death already (it says so)
      const dies = new Set(near.filter((f) => f.outcome.predicate === 'alive' && f.outcome.value === false).map((f) => f.outcome.entity_id));
      return [...near, ...(a.attempts ? keptAlive(L, index.state, index.state.clock.hi, [...pcOf.keys()]).filter((k) => (k.lo > index.state.clock.hi || k.hi > index.state.clock.hi) && !dies.has(k.who))
        .map((k) => ({ ref: `canon:${k.event.id}`, outcome: { entity_id: k.who, predicate: 'alive', value: false }, onlyBy: `nothing before "${k.event.title}", which needs ${name(k.who)} alive` })) : [])];
    })(),
    coming: comingHolders(L, index.state), when: (id) => eventTime(L, id),
    settings: a.settings, keys: KEYS,
  });
  if (!turn) return null;
  const ask = (extra: object) => callStructured<JudgeOut>(a.port, 'combat', PROMPTS.combat, { ...turn.input, ...extra }, { signal: a.signal, operationId: a.operationId, log: a.log });
  let out = await ask({});
  const extra = turn.again(out);
  if (extra) out = await ask(extra);
  const core = turn.ruling(out, !!extra);
  return { ...core, filled, notes: [...notes, ...core.notes] };
}

/** What the ruling records with the reply: what was filled in, the states, who saw what, the fight's end. */
export function rulingRecord(r: Ruling, st: StoryTime, names: (id: Id) => string): RecordDraft {
  const facts: FactDelta[] = (r.handovers || []).map((h) => (h.to ? { op: 'set' as const, entity_id: h.object, predicate: 'holder', value: h.to, until: 'lasting' as const } : { op: 'unset' as const, entity_id: h.object, predicate: 'holder' }));
  return rec(st, [], `Fight ruled: ${r.exchanges.map((x) => `${names(x.actor)}: ${x.text}`).join(' / ')}${(r.handovers || []).map((h) => ` / ${names(h.object)} → ${h.to ? names(h.to) : 'nobody'}`).join('')}`, {
    ...(facts.length ? { factsSetOrUnset: facts } : {}),
    ...(r.filled.links.length ? { combatLinks: r.filled.links } : {}),
    ...(r.filled.styles.length ? { styles: r.filled.styles } : {}),
    ...(r.statuses.length ? { statuses: r.statuses } : {}),
    ...(r.witnessed.length ? { witnessed: r.witnessed } : {}),
    ...(r.over ? { fight: { ongoing: false, participants: r.fighters, source: 'engine' as const, why: r.overWhy } }
      : r.joined.length || r.ended?.length ? { fight: { ongoing: true, participants: r.fighters, source: 'engine' as const, why: [r.joined.length ? `joined: ${r.joined.map(names).join(', ')}` : '', r.ended?.length ? `stopped: ${r.ended.join(', ')}` : ''].filter(Boolean).join('; '), ...(r.ended?.length ? { ended: r.ended } : {}) } } : {}),
    evidenceKind: 'adjudication',
  });
}
