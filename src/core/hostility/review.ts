// 主动敌对 in the review of a reply: grudges the reply (or the player's message) shows someone taking up against the
// player, grudges it settles, a grudge acted on (a fight with its holder began: decided by code), and whether what was
// due came (a grudge or a danger the GM was told to bring): when it did not, the reply is sent back.
import { type Id, type StoryTime, quoteInText, uniq, factAt } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { fightNow } from '../combat';
import type { RecordDraft } from '../runtime/types';
import { hostilityRecord } from './record';
import { grudgeChange, grudgesOnPlayers, type GrudgeChange } from './state';
import type { HostileDue } from './turn';

/** The review's part (evaluate): grudges taken up and settled in this reply. */
export interface HostilityEvalOut {
  /** target: with several player characters, the one it is held against (default: the lead) */
  grudges?: { who: string; why: string; quote: string; comes?: { day: number; minute: number } | null; target?: string }[];
  grudges_ended?: { who: string; quote: string; target?: string }[];
  /** where the player character is at the end, most specific first */
  player_places?: string[];
  /** who comes at the player character in this reply (to hurt, rob, corner, threaten) */
  attackers?: string[];
}

/** What the review of this reply needs: what was due in it. */
export interface HostilityReview { due: HostileDue | null; playerId: Id | null; /** every player character, the lead first (several) */ playerIds?: Id[] }

/** The grudges in force, as the reviewer gets them (to end one the reply settles, or not take one up twice). */
export function grudgesForReview(index: GameIndex): { who: string; why: string }[] {
  const many = index.playerIds.length > 1;
  return grudgesOnPlayers(index).map((g) => ({ who: `${g.holder} | ${index.entityName(g.holder)}`, why: g.why, ...(many ? { target: index.entityName(g.target ?? index.playerId!) } : {}) }));
}

/** When someone comes who gave no time: the next evening (18:00) at least six hours away. */
export function defaultComes(tick: number): number {
  let t = Math.floor(tick / 1440) * 1440 + 18 * 60;
  while (t < tick + 6 * 60) t += 1440;
  return t;
}

export function gateHostility(h: HostilityReview, ev: HostilityEvalOut, a: {
  index: GameIndex; text: string; userText: string; resolve: (x: string) => Id | null; isPerson: (id: Id) => boolean;
  /** what this reply records so far (fights it starts, contacts it makes) */
  records: RecordDraft[]; sceneEnd: StoryTime; draft: boolean;
}): { records: RecordDraft[]; violations: string[]; warnings: string[] } {
  const violations: string[] = [], warnings: string[] = [];
  const st = a.index.state;
  const tick = a.sceneEnd.lo;
  // several player characters: a grudge is against one of them (one recorded without a target: the lead)
  const pcs = h.playerIds?.length ? h.playerIds : h.playerId ? [h.playerId] : [];
  const many = pcs.length > 1;
  const isPC = (id: Id) => pcs.includes(id);
  const key = (holder: Id, target?: Id | null) => (many ? `${holder}|${target ?? h.playerId}` : holder);
  // whom: the one the review names; else the only one its words name (live: the reviewer left the target out of a
  // grudge whose reason began with the other player character's name, and it was taken for the lead's); else the lead
  const namedIn = (words: string) => pcs.filter((p) => a.index.allNames(p).some((n) => n.length >= 2 && words.includes(n)));
  const targetOf = (x?: string, words = ''): Id => {
    const t = x ? a.resolve(String(x).trim()) : null;
    if (t && isPC(t)) return t;
    const named = namedIn(words);
    return named.length === 1 ? named[0] : h.playerId!;
  };
  const to = (target?: Id | null) => (many ? { target: target ?? h.playerId! } : {});
  const pc = (target?: Id | null) => (many ? `${name(target ?? h.playerId!)} (a player character)` : 'the player character');
  const open = new Map(grudgesOnPlayers(a.index, tick).map((g) => [key(g.holder, g.target), g]));
  const shown = (q: string) => !!q && (quoteInText(q, a.text) || quoteInText(q, a.userText));
  const changes: GrudgeChange[] = [];
  const name = (id: Id) => a.index.entityName(id);

  // a fight with the holder begins (the player's message or this reply): the grudge is acted on
  const fought = new Set<Id>([...(fightNow(st).ongoing ? fightNow(st).participants : []), ...a.records.flatMap((r) => (r.fight?.ongoing ? r.fight.participants : []))]);
  for (const g of open.values()) if (fought.has(g.holder) && (!many || fought.has(g.target ?? h.playerId!))) changes.push({ holder: g.holder, ...to(g.target), why: g.why, quote: g.quote, comes: g.comes, ended: 'avenged', source: 'play' });
  const acted = new Set(changes.map((c) => key(c.holder, c.target)));

  for (const x of ev.grudges || []) {
    const who = a.resolve(String(x.who || '').trim());
    const quote = String(x.quote || '').trim();
    if (!who || isPC(who) || !a.isPerson(who)) { warnings.push(`grudge of "${x.who}" left out: not a known person`); continue; }
    const target = many ? targetOf(x.target, `${x.why || ''} ${quote}`) : null;
    const k = key(who, target);
    if (!shown(quote)) { warnings.push(`grudge of ${name(who)} left out: its words are not in the reply or the player's message`); continue; }
    if (acted.has(k)) continue;
    const at = x.comes && Number.isFinite(x.comes.day) && Number.isFinite(x.comes.minute) ? Math.max(tick, Math.round(x.comes.day) * 1440 + Math.round(x.comes.minute)) : null;
    if (open.has(k) && at === null) continue;   // already holds one; nothing new about when
    changes.push({ holder: who, ...(many ? { target: target! } : {}), why: String(x.why || '').trim().slice(0, 200) || open.get(k)?.why || '', quote: quote.slice(0, 300), comes: at ?? defaultComes(tick), source: 'play' });
  }
  for (const x of ev.grudges_ended || []) {
    const who = a.resolve(String(x.who || '').trim());
    // (several player characters and none named: the one grudge this holder has, if it is one)
    const theirs = who ? [...open.values()].filter((o) => o.holder === who) : [];
    const g = who ? (many && !x.target && theirs.length === 1 ? theirs[0] : open.get(key(who, many ? targetOf(x.target, String(x.quote || '')) : null))) : undefined;
    if (!g || acted.has(key(g.holder, g.target))) continue;
    if (!shown(String(x.quote || '').trim())) { warnings.push(`the end of ${name(g.holder)}'s grudge left out: its words are not in the reply`); continue; }
    changes.push({ holder: g.holder, ...to(g.target), why: g.why, quote: g.quote, comes: g.comes, ended: 'reconciled', source: 'play' });
  }

  // what was due came: a fight with them begins. The reply was told to stop where the attack begins, so when they come
  // at the player (a hostile contact) and the review saw no fight yet, the code starts it: the player, them, and the
  // people of that contact (live: the reply stopped as a Level 3 raised his hand at the player; the review called it a
  // hostile contact, not a fight)
  let danger: { node: Id; place: Id | null } | undefined;
  let fight: { ongoing: true; participants: Id[]; source: 'engine'; why: string } | undefined;
  if (h.due && a.draft) {
    // who came at the player: the review's attackers and the people of a hostile contact (live: two thugs blocked the
    // player and one reached for her; the review gave neither a fight nor a hostile contact)
    const attackers = uniq([...(ev.attackers || []).map((x) => a.resolve(String(x || '').trim())), ...a.records.filter((r) => r.contact && r.contact.contactKind === 'hostile').flatMap((r) => r.contact!.actors)].filter((x): x is Id => !!x && !isPC(x) && a.isPerson(x)));
    const started = a.records.some((r) => r.fight?.ongoing);
    const begin = (people: Id[], why: string, at: Id | null = h.playerId) => {
      if (!started && at) fight = { ongoing: true, participants: uniq([at, ...people]).filter((x) => x === at || a.isPerson(x)), source: 'engine', why };
    };
    if (h.due.kind === 'grudge') {
      const g = h.due.grudge;
      // (live: the holder died in an event of the story's own that fell within this reply's time; the reply was still
      // told to bring them, and every draft that did was sent back for showing a dead person alive)
      const alive = factAt(st, g.holder, 'alive', { tick });
      if (fought.has(g.holder) || (alive.known && alive.value === false)) { /* recorded above; or nobody is left to come */ }
      // (several player characters — live: the holder came for the second one, and the reviewer, asked who comes at
      // "the player character", listed nobody; every draft was sent back. What the reply's own events have decides
      // too: the holder does something to the one they hold it against.)
      else if (attackers.includes(g.holder) || (many && a.records.some((r) => (r.occurrences || []).some((o) => o.actors.includes(g.holder) && (o.affected.includes(g.target ?? h.playerId!) || o.actors.includes(g.target ?? h.playerId!)))))) {
        begin(uniq([g.holder, ...attackers]), `${name(g.holder)} comes for ${many ? name(g.target ?? h.playerId!) : 'the player'} (grudge: ${g.why})`, g.target ?? h.playerId);
        changes.push({ holder: g.holder, ...to(g.target), why: g.why, quote: g.quote, comes: g.comes, ended: 'avenged', source: 'play' });
      } else violations.push(`${name(g.holder)} holds a grudge against ${pc(g.target)} (${g.why}) and comes for them in this reply, but the reply does not show it. Bring them in where the player character is — waiting on the way, at a door, catching up in the street — and stop where the attack begins; leave what the player character does to the player.`);
    } else {
      if (started || attackers.length) {
        danger = { node: h.due.node.id, place: h.due.from };
        begin(attackers, `${h.due.node.name}`);
      } else violations.push(`The danger of this place and hour reaches the player character in this reply (${h.due.node.name}), but the reply does not show it. Bring in people of the sort it says, who pick the player character, and stop where the attack begins; leave what the player character does to the player.`);
    }
  }
  const records: RecordDraft[] = [];
  if (changes.length || danger || fight) {
    const summary = [...changes.map((c) => `${name(c.holder)}: ${c.ended ? `grudge over (${c.ended})` : many ? `grudge against ${name(c.target!)}` : 'grudge against the player'}`), ...(danger ? [`danger: ${a.index.pack.setting.nodes.get(danger.node)?.name || danger.node}`] : []), ...(fight ? ['a fight begins'] : [])].join('; ');
    records.push(hostilityRecord(a.sceneEnd, [], summary, { ...(changes.length ? { consequences: uniqChanges(changes).map(grudgeChange) } : {}), ...(danger ? { danger } : {}), ...(fight && fight.participants.length >= 2 ? { fight } : {}) }));
  }
  return { records, violations, warnings };
}

/** One change per holder and target (the last). */
function uniqChanges(list: GrudgeChange[]): GrudgeChange[] {
  const by = new Map<string, GrudgeChange>();
  for (const c of list) by.set(`${c.holder}|${c.target ?? ''}`, c);
  return uniq([...by.values()]);
}
