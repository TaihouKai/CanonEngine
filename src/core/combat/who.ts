// 战斗: what the player's message brings into a fight that the setting knows, though the message does not name it.
// - Someone brought in without a name ("a red-haired girl with a flashlight") may be a person of the world. Live,
//   three were (a teleporter, the fourth and the second Level 5) and were judged as ordinary strangers, so nothing
//   the setting says about them reached the ruling.
// - Something in the scene that no fighter has may be in the setting ("a piercing noise" was a device that stops
//   espers' powers): it is part of the fight from then on, and the walk starts from it too.
// The code picks the people and the things of the setting whose texts share the most with the message's words, and
// a focused call says which of them are meant (combat_who). A stranger the player made up stays a stranger.
import { type Id, type NameBinding, bindingFrom, describes, identifyTurn, normalizeName, quoteInText, uniq, whoCandidates as candidatesOf, thingCandidates as thingsOf, type IdentifyOut } from '../kernel';
import type { GameIndex } from '../game/game-index';
import type { LoreEntry } from '../runtime/lore';
import { callStructured, type ModelPort } from '../runtime/model';
import { PROMPTS } from '../runtime/prompts';
import { loreAbout } from './judge';
import type { FightOut } from './message';
import { settingNodes, comingHolders, fightNow, holderOf, linksOf } from './state';

/** What this game adds to telling people apart (kernel/identifying.ts): the lorebook entries about someone, the
 *  player's characters (never the one a newcomer is), and what the story's events under way hand to whom. */
const ctxOf = (index: GameIndex, lore: LoreEntry[]) => ({
  extra: (id: Id) => { const e = index.pack.entities.get(id); return e ? loreAbout(lore, [e.name, ...(e.aliases || [])]).map((x) => x.content) : []; },
  played: new Set(index.playerIds), coming: comingHolders(index.pack, index.state),
});
/** This game's names for the request's fields. */
const KEYS = { message: 'message', source: 'lorebook' };

/** The people of the world most like the words about each described newcomer (kernel/identifying.ts). */
export function whoCandidates(index: GameIndex, words: string[], lore: LoreEntry[], near: Id[] = []): Id[] { return candidatesOf(index, words, ctxOf(index, lore), near); }
/** The setting's abilities and dangers most like each thing the message shows (kernel/identifying.ts). */
export function thingCandidates(index: GameIndex, things: string[], fighters: Id[], inFight: Id[] = []): Id[] { return thingsOf(index, things, fighters, inFight); }

/** Says which of the fight's new people are people of the world, and which things of the setting the message shows
 *  in it; writes both into the fight in place (identified people leave new_people and are among the participants by
 *  id). Returns notes for the turn's warnings and the 称呼 it found: the words the message calls them by (names.ts). A
 *  failed call leaves the fight as it was. */
export async function identifyInFight(a: {
  port: ModelPort; index: GameIndex; fight: FightOut | null | undefined; text: string; timeLabel: string;
  lore: LoreEntry[]; near: Id[]; signal?: AbortSignal; operationId: string; log?: (l: unknown) => void;
  /** The player character: a fighter whatever the message says (what they have is theirs, read from the Persona like
   *  anyone's: live, a light shield and a light blade of the player's own were matched to other people's). */
  player?: { id: Id } | null;
  /** Whom the message's words already mean (称呼 the reading of this message found: its references with one candidate). */
  known?: NameBinding[];
  /** The story time the message is at (later than now when it skips time). */
  at?: number;
}): Promise<{ notes: string[]; names: NameBinding[] }> {
  const f = a.fight;
  const L = a.index.pack;
  const names: NameBinding[] = [];
  // the people a message brings in are told apart in a fight or not (live: two thugs blocked the player's way, one
  // with the gun 滨面 held; nobody fought yet, nobody asked who he was, and the reply made him someone new); what is
  // at work in a fight only in one
  const fighting = !!f && (f.state === 'starts' || f.state === 'continues') && L.setting.none === null;
  // (whoever someone is does not need a setting with fights: a pack without combat tells its people apart too)
  if (!f || ((!fighting || L.setting.none !== null) && !f.new_people?.length)) return { notes: [], names };
  const now = fightNow(a.index.state);
  const notes: string[] = [];
  const call = (p: { name?: string; quote?: string }, id: Id, why: string) => { const b = describes(String(p.name || '')) ? bindingFrom(p.name, id, p.quote, fighting ? 'fight' : 'player', why) : null; if (b) names.push(b); };
  // a newcomer the reading already resolved is that person (live: the man in a white suit was among the fighters as
  // the alchemist the reference named, and as a newcomer too, who was then matched to his double)
  const same = (x: string, y: string) => !!x && !!y && (normalizeName(x) === normalizeName(y) || (y.length >= 4 && x.includes(y)) || (x.length >= 4 && y.includes(x)));
  for (const p of [...(f.new_people || [])]) {
    const k = (a.known || []).find((r) => a.index.entityExists(r.id) && a.index.entityKind(r.id) === 'person' && [r.words, r.quote].some((w) => same(String(p.name || ''), w) || same(String(p.quote || ''), w)));
    if (!k) continue;
    f.new_people = (f.new_people || []).filter((x) => x !== p);
    const had = (f.participants || []).map(String).includes(k.id);
    f.participants = uniq((f.participants || []).map((x) => (normalizeName(String(x)) === normalizeName(String(p.name || '')) ? k.id : String(x))).concat(k.id));
    if (!had) call(p, k.id, 'the message refers to them');
    notes.push(`fight: "${p.name}" is ${a.index.entityName(k.id)} (the message refers to them)`);
  }
  // a newcomer with an object in hand that the world says someone holds now is that someone (live: the blond thug with
  // the ladies' handgun 滨面 held then was "too ordinary" to be him, and the gun taken from him was nobody's)
  const canHold = L.predicates.get('holder')?.value_type === 'entity_ref';
  const holderNow = (obj: Id): Id | null => { const h = holderOf(L, a.index.state, obj); return h && L.entities.get(h)?.kind === 'person' ? h : null; };
  for (const p of canHold ? [...(f.new_people || [])] : []) {
    const words = `${p.name || ''} ${p.quote || ''}`;
    const by = uniq((a.known || []).filter((r) => L.entities.has(r.id) && L.entities.get(r.id)!.kind !== 'person' && [r.words, r.quote].some((w) => !!w && w.length >= 2 && words.includes(w)))
      .map((r) => holderNow(r.id)).filter((h): h is Id => !!h && h !== a.player?.id));
    const obj = (a.known || []).find((r) => by.length === 1 && holderNow(r.id) === by[0]);
    if (by.length !== 1 || (f.participants || []).map(String).includes(by[0]) || !obj) continue;
    f.new_people = (f.new_people || []).filter((x) => x !== p);
    f.participants = uniq((f.participants || []).map((x) => (normalizeName(String(x)) === normalizeName(String(p.name || '')) ? by[0] : String(x))).concat(by[0]));
    call(p, by[0], `holds ${a.index.entityName(obj.id)}, which ${a.index.entityName(by[0])} holds now`);
    notes.push(`fight: "${p.name}" is ${a.index.entityName(by[0])} (holds ${a.index.entityName(obj.id)})`);
  }
  const fresh = (f.new_people || []).filter((p) => String(p.name || '').trim() && quoteInText(p.quote, a.text) && a.index.whoIs(p.name, { text: a.text, extra: a.known, at: a.at, kind: 'person' }).length !== 1);
  const fighters = uniq([...(a.player ? [a.player.id] : []), ...(f.participants || []).map(String).filter((x) => a.index.entityExists(x)), ...(f.state === 'continues' && now.ongoing ? now.participants : [])]);
  const shown = fighting ? (f.things || []).filter((t) => quoteInText(t.quote, a.text)).slice(0, 12) : [];
  const turn = identifyTurn({
    index: a.index, text: a.text, timeLabel: a.timeLabel, people: fresh.map((p) => ({ name: p.name, description: p.description, quote: p.quote })), shown: shown.map((t) => ({ quote: t.quote, what: t.what })),
    fighters, near: a.near, inScene: now.ongoing ? now.things.map((t) => t.node) : [], ctx: ctxOf(a.index, a.lore), keys: KEYS,
    source: (id) => { const e = L.entities.get(id); return e ? loreAbout(a.lore, [e.name, ...(e.aliases || [])])[0]?.content : undefined; },
  });
  if (!turn) return { notes, names };
  let out: IdentifyOut;
  try {
    out = await callStructured<IdentifyOut>(a.port, 'combat_who', PROMPTS.combat_who, turn.input, { signal: a.signal, operationId: a.operationId, log: a.log });
  } catch (e) {
    if (a.signal?.aborted) throw e;
    return { notes: [...notes, `fight: who and what the message brings in was not decided (${String((e as Error).message || e).slice(0, 160)})`], names };
  }
  const got = turn.accept(out);
  for (const r of got.refused) if (r.kind === 'person') notes.push(`fight: "${r.name}" said to be "${r.id}", not a candidate (kept as a newcomer)`);
  for (const r of got.people) {
    const p = fresh.find((x) => normalizeName(x.name) === normalizeName(r.of.name))!;
    f.participants = (f.participants || []).map((x) => (normalizeName(String(x)) === normalizeName(p.name) ? r.id : x));
    if (!f.participants.includes(r.id)) f.participants.push(r.id);
    f.new_people = (f.new_people || []).filter((x) => x !== p);
    call(p, r.id, r.why);
    notes.push(`fight: "${p.name}" is ${a.index.entityName(r.id)} (${r.why.slice(0, 160)})`);
  }
  // what someone now in the fight has comes with them, not as a thing of its own (live: the flashlight of the
  // teleporter just identified was also put in the fight as a thing at work)
  const owner = (id: Id) => (f.participants || []).map(String).find((p) => a.index.entityExists(p) && linksOf(L, a.index.state, p).some((l) => l.node === id));
  for (const r of got.refused) if (r.kind === 'thing') notes.push(`fight: "${r.id}" is not one of the things offered (left out)`);
  for (const t of got.things) {
    const o = owner(t.id);
    if (o) { notes.push(`fight: ${settingNodes(L, a.index.state).get(t.id)!.name} comes with ${a.index.entityName(o)} (not a thing of its own)`); continue; }
    if (f.nodes?.some((x) => x.node === t.id)) continue;
    f.nodes = [...(f.nodes || []), { node: t.id, why: t.why.slice(0, 300) }];
    notes.push(`fight: ${settingNodes(L, a.index.state).get(t.id)!.name} is in it (${t.why.slice(0, 160)})`);
  }
  return { notes, names };
}
