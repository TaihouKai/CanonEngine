// Deterministic gate over evaluator output: evidence, references, time, Hard invariants,
// player agency, plan transitions, state contradictions, containment and coverage.
// The evaluator's own verdicts never bypass these checks.
import { confine, partiesOf, relationChanges, whoIsNew, setDifference, widest, type Reach, checkClaim as claimFinding, type FactDelta, type FactValue, type Id, type NameBinding, type Occurrence, type RuntimeEntity, type SourceRef, type StoryTime, type Until, NAMED_KINDS, bindingFrom, describes, claimComparable, claimMatches, valuesEqual, coerceClaimValue, cleanForms, cleanViews, HOLDER, factAt, applyChange, deltaText, toTick, formatTick, newId, quoteInText, uniq, MAIN_FRAME, normalizeName } from '../kernel';
import { deltaMeets, outcomeDelta, withPackEnd } from '../game/effects';
import { GAME_GRANTS, storyGrounds } from '../game/knowing';
import { breaksSceneBox, sceneRoot } from './scenes';
import type { ContactInfo, ScopeKind } from '../game/types';
import type { LoadedPack } from '../game/pack';
/** A holder recorded longer ago than this (story minutes) yields to what a reply takes for granted. */
const STALE_HOLDER_MINUTES = 1440;
import type { GameIndex } from '../game/game-index';
import { type Change, type TimeEvidence } from '../kernel';
import { gateCombat, holderOf, type CombatEvalOut, type CombatReview } from '../combat';
import { gateHostility, type HostilityEvalOut, type HostilityReview } from '../hostility';
import { gateArrangements, sceneEndsAt, type Arranged, type ArrangementsEvalOut, type Proposal } from '../arrangements';
import { ends, isDue, kept as keptNow, preempts, pendingHard, type Kept } from '../game/schedule';
import type { ClaimInput, Retrieval } from './context';
import { withUntil } from './ends';
import { opportunityBy, reached } from './integration';
import { voiceAllows, type PlayerVoice } from './voice';
import type { CoverageEntry, Opportunity, PlanRevision, PlayerAction, RecordDraft, StateClaim } from './types';

export interface EvalOutput extends CombatEvalOut, HostilityEvalOut, ArrangementsEvalOut {
  decision: 'retain' | 'repair' | 'conflict';
  scene_end: { lo: { day: number; minute: number }; hi: { day: number; minute: number }; precision: StoryTime['precision'] } | null;
  flashback?: boolean;
  /** the time expressions of the reply and the player's message, read by the reviewer (scenetime.ts) */
  time_evidence?: TimeEvidence[];
  claim_checks: { claim_id: string; verdict: string; record_ids?: string[]; note?: string }[];
  /** until: how long a set value holds — the analysis's answer, read into an Until by the engine before the gate (ends.ts) */
  transitions: { op: 'set' | 'unset'; entity_id: string; predicate: string; value?: FactValue; quote?: string; occurrence_ref?: string | null; until?: unknown }[];
  occurrences: {
    ref: string; title: string; account: string; actors: string[]; affected?: string[]; locations?: string[];
    time?: EvalOutput['scene_end']; causes?: string[]; quote: string; pack_event_id?: string | null; disposition?: 'occurred' | 'diverged' | 'ongoing' | null;
    ref_phrases?: string[]; continues?: string | null; backstory?: boolean; visibility?: 'public' | 'restricted' | 'secret'; knowers?: string[]; origin?: 'player' | 'gm' | 'intervention';
  }[];
  state_claims: { entity_id: string; predicate: string; value: FactValue; quote: string; at?: { day: number; minute: number } | null }[];
  player_actions: { quote: string; authorized_by_quote: string | null; category?: string | null }[];
  step_enactments?: { step_id: string; occurrence_ref: string; quote: string }[];
  new_entities?: { ref: string; name: string; kind: RuntimeEntity['kind']; description: string; quote: string; same_as?: string | null }[];
  violations: { code: string; quote?: string; detail: string; blocking?: boolean }[];
  hard_checks: { event_id: string; status: 'fulfilled' | 'not_due' | 'missing' | 'contradicted'; occurrence_ref?: string | null; quote?: string | null }[];
  scene_entities?: string[];
  scene_groups?: string[];
  /** Time frames (only asked when the pack has frames): the frame the scene is in at the reply's end, or null. */
  scene_frame?: string | null;
  /** 上帝模式 off: for each of player_asserted, whether the reply shows it so, and whether the player character's own act brings it about. */
  /** 上帝模式 off: for each of kept_in_being, whether the reply ends it (destroyed, broken up, gone). */
  kept_checks?: { n: number; ended: boolean; quote?: string | null }[];
  asserted_checks?: { n: number; shown_so: boolean; by_attempt?: boolean | null; already?: boolean | null; not_coming?: string | null; quote?: string | null }[];
  summary?: string;
  /** Narrative integration: contacts from the world that reached the player in this reply. */
  contacts?: { quote: string; actors?: string[]; kind: ContactInfo['contactKind']; scope_kind: ScopeKind; scope_ref: string; scope_label?: string; opportunity_id?: string | null }[];
  /** Relations between two people (the player character like anyone) that this reply begins, changes or ends. */
  relations?: { people: string[]; bond: string; views?: { who: string; sees: string }[]; address?: { by: string; to: string; term: string; use: string; when?: string; quote: string }[]; together?: string; ended?: boolean; quote: string }[];
  /** The people physically with the player character where the reply ends. */
  present?: string[];
  /** Narrative integration: what people know about the player character, changed. */
  player_knowers?: { who: string; existing_id?: string | null; level?: 'exists' | 'identity' | 'secrets'; about?: string; quote: string }[];
}

/** A quote that is a line of speech: a quoted span (“…” 「…」 『…』 "…" ‘…’) with at most a short attribution around it. */
export function spokenLine(q: string): boolean {
  const s = q.trim();
  const m = /^(.{0,12}?)(“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*"|‘[^’]*’)(.{0,12})$/su.exec(s);
  return !!m && m[2].length > 2;
}

/** The pack event or arc (or an earlier contact's matter) a free contact label names, when exactly one fits: the
 *  same title, or the title without its storyline prefix ("使徒十字篇：追击欧莉安娜" for "追击欧莉安娜"). */
export function matchScope(pack: LoadedPack, contacts: { scopeKind: ScopeKind; scopeRef: string; scopeLabel: string }[], label: string): { scopeKind: ScopeKind; scopeRef: string; label: string } | null {
  const norm = (x: string) => x.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
  const want = norm(label);
  if (want.length < 2) return null;
  const tail = (title: string) => title.split(/[：:]/).slice(-1)[0];
  const fits = (title: string) => norm(title) === want || norm(tail(title)) === want;
  const hits: { scopeKind: ScopeKind; scopeRef: string; label: string }[] = [];
  for (const e of pack.events.values()) if (fits(e.title)) hits.push({ scopeKind: 'event', scopeRef: e.id, label: e.title });
  for (const a of pack.pack.arcs) if (fits(a.title)) hits.push({ scopeKind: 'arc', scopeRef: a.id, label: a.title });
  if (hits.length === 1) return hits[0];
  if (hits.length) return null;
  const earlier = uniq(contacts.filter((c) => c.scopeKind !== 'storyline' && fits(c.scopeLabel)).map((c) => `${c.scopeKind}\u0000${c.scopeRef}\u0000${c.scopeLabel}`));
  if (earlier.length !== 1) return null;
  const [scopeKind, scopeRef, l] = earlier[0].split('\u0000');
  return { scopeKind: scopeKind as ScopeKind, scopeRef, label: l };
}

export interface GateInput {
  pack: LoadedPack;
  index: GameIndex; // committed prefix + staged overlay
  text: string; // complete candidate (or complete revised reply)
  userText: string;
  userSource: { messageId: string; contentHash: string } | null;
  evaluation: EvalOutput;
  retrieval: Retrieval;
  claims: ClaimInput[];
  plan: PlanRevision | null;
  clockTick: number;
  /** Staged offscreen occurrences for HARD events crossed in this operation (eventId -> occurrence). */
  stagedHard: Map<Id, Occurrence>;
  /** What the GM may write for the player character without the player writing it (settings). */
  voice: PlayerVoice;
  /** How many refusals in force are binding (强烈拒绝 or out of character); with none, pressure is only a note. */
  /** Decisions enforced as rules: binding refusals and the questions the player answered lately. */
  bindingDecisions?: number;
  /** The player's message carries out-of-character directions (OOC keyword) this turn. */
  hasOoc?: boolean;
  mode: 'draft' | 'retained';
  forced: boolean;
  /** Narrative integration: the player character's entity and the suggestion offered to the GM this turn. */
  playerId?: Id | null;
  /** Every player character, the lead first (several player characters). */
  playerIds?: Id[];
  /** The player's Persona name (the analysis may name the player character by it). */
  personaName?: string;
  offered?: Opportunity | null;
  /** Contacts this reply must make (the player's own position binds them to the matter): a draft without one is
   *  sent back. */
  required?: Opportunity[];
  /** Companions' events that come without warning (judged not known in advance, not declined): with the person
   *  still beside the player when the reply passes the start, the event happens to both of them (user design). */
  chanceCompanions?: { eventId: Id; personId: Id; lo: number; title: string; who: string; loose?: boolean }[];
  /** Whether skipping such an event sends the reply back: only the first draft of a turn. It may already have been
   *  shown without being recognised as the event (live: an unnamed girl's phone question), so a repair that still
   *  does not show it is kept with a note; the turn never fails over it. */
  chanceBlocking?: boolean;
  /** A time leap reply: the GM writes the player character's life in it (any kind of act; contradicting the player's
   *  message is still the reviewer's violation). */
  leap?: boolean;
  /** 战斗: how the reply is reviewed for combat (combat/review.ts); null: not at all. */
  combat?: CombatReview | null;
  /** 主动敌对: what was due in this reply (hostility/review.ts). */
  hostility?: HostilityReview | null;
  /** 约定 (arrangements/review.ts): who is with the player character as the host told the reply began (left out: the
   *  host did not say); and what cannot be otherwise that has someone within a time (a game whose people have days:
   *  the cast of a fixed event). */
  toldWith?: readonly Id[];
  /** With toldWith: who else has grounds to know what the reply shows, by the program's own rule, or 'public'
   *  (Scene.knownTo). */
  toldKnown?: 'public' | readonly Id[];
  /** The index the scene is told from (told.ts): a problem's words name what made something so as the scene's
   *  people have it, never as the world does. Absent: the world's. */
  told?: GameIndex;
  /** where the host told the scene is as the reply began (an arrangement takes place at its place) */
  toldPlace?: Id | null;
  /** who says yes to what is asked of them for a later time whether or not they are free then (the program's decision) */
  assents?: readonly Id[];
  /** the host rules on what a reply arranges (arrangements/review.ts gateArrangements `decides`) */
  decides?: boolean;
  /** what was proposed for a later time before this reply and not yet answered */
  proposedBefore?: readonly Proposal[];
  held?: (who: Id, from: number, to: number) => { what: string; from: number; to: number } | null;
  unsure?: (who: Id, from: number, to: number) => boolean;
  /** what had someone within a time that is past (arrangements: who did not come, and why) */
  away?: (who: Id, from: number, to: number) => { what: string } | null;
  /** The standing arrangements someone does not come to by the world's own doing (a fixed event has them at its time,
   *  which has come): that they did not come is no assertion of the player's, whoever says it. */
  absent?: ReadonlySet<string>;
  /** times in words, as the game shows them */
  when?: (tick: number) => string;
  /** 称呼 the reading of this reply found (discovery: references with one candidate), whom its words mean. */
  names?: NameBinding[];
  /** The facts the host decides (EngineSettings.hostOwns: predicate ids): a change of one the reply shows is not
   *  recorded from the reply; it is an ask (GateResult.asks) the host rules on, and establishes itself. */
  owned?: ReadonlySet<Id>;
  /** The player takes this text as it stands (copilot / 按原样接受): nothing sends it back. Where it takes a recorded
   *  fact to be otherwise, its version is recorded; everything else held against it is returned in `waived`. */
  accept?: boolean;
  /** The player's acts are attempts (上帝模式 off): a reply in which someone the story still needs alive dies (a
   *  HARD event's people, until it: game/schedule.ts keptAlive) is sent back, the attempt to fall short. */
  attempts?: boolean;
  /** 上帝模式 off: what the player's message asserted (not recorded): a reply that shows one so, not as what the
   *  player character's own act brings about, is sent back (the reviewer says what the reply shows; the code decides). */
  asserted?: string[];
  /** 上帝模式 off: the things a fixed event later needs that the reviewer was asked about (kept_in_being, in order). */
  keptThings?: Kept[];
  /** The reply's opening lines that the GM's own prompt spells out word for word (DraftInfo.framing): the user's format. */
  framing?: string[];
}

export interface GateResult {
  violations: string[];
  warnings: string[];
  records: RecordDraft[];
  stateClaims: StateClaim[];
  playerActions: PlayerAction[];
  sceneEnd: StoryTime | null;
  /** set by the engine: the latest end the reply's own text accounts for, when it reaches a time (scenetime.ts) */
  timeBound?: number | null;
  flashback: boolean;
  sceneEntities: Id[];
  /** The people with the player character where the reply ends (the reviewer's present). */
  present: Id[];
  /** Where the player character is at the end (most specific first). */
  places: Id[];
  /** The frame the scene moved to in this reply (a known frame id or MAIN_FRAME), or null when it stays. */
  sceneFrame: Id | null;
  enactedSteps: string[];
  hardFulfilled: Id[];
  coverage: CoverageEntry[];
  coverageGaps: string[];
  runtimeEntities: RuntimeEntity[];
  /** With GateInput.accept: what was held against the text and waived. */
  waived?: string[];
  /** Changes the reply shows of facts the host decides (GateInput.owned), in the order found. */
  asks: Ask[];
  /** 约定: what this reply did to the arrangements (made, moved, called off). */
  arranged: Arranged[];
  /** 约定: what is proposed for a later time and not yet answered, after this reply. */
  proposed: Proposal[];
}

/** Something the host decides, as a reply shows it coming about. change: a fact (EngineSettings.hostOwns), as an
 *  entry of the kernel writes a change (the host that carries it out can establish it as it stands), with the title
 *  of what happened when the reviewer filed it under something that happened. time: a later time (EngineSettings
 *  .hostClock), for the host to move the clock to — the time the reply's text reaches (by reply), or the time the
 *  player's message means to pass to while the reply stays before it (by player: nothing in the reply depends on
 *  it, and the host is not asked to rule on it). quote: the words for it, of the reply or of the player's message.
 *  The scene, when the host told it with the message (say's scene). Told who is with the player character: someone
 *  the reply's text brings to them (here: true) or has leave them (here: false), one ask a person. Told where: the
 *  place the reply's text takes the player character to (to: where they are when it ends, the most specific place
 *  first, then the places it lies in).
 *  What someone of the world undertakes for a later time in the reply, or an arrangement that stands moved (arrange:
 *  as it would stand; arrangements/review.ts): the host may know why it cannot be (a way that is shut, a rule of its
 *  world). arrange.inTheWay: what of their own those who undertake it have within that time and that gives way (a
 *  consequence the host wrote with `yields`): nothing else stands against it, and whether they refuse, come, or say
 *  yes and keep to what they had is the host's ruling (Ruling.ok, Ruling.free). The ask changes nothing: it is asked
 *  for every draft of a reply, and only the ruling on the draft that is kept takes effect, with the reply. */
export type Ask = { change: Change; quote: string; in?: string } | { time: number; quote: string; by: 'reply' | 'player' } | { who: Id; here: boolean; by: 'reply' } | { to: Id[]; by: 'reply' } | { arrange: Arranged; by: 'reply' };
const askChange = (d: FactDelta): Change => (d.op === 'set' ? { entity: d.entity_id, predicate: d.predicate, set: d.value } : d.op === 'unset' ? { entity: d.entity_id, predicate: d.predicate, clear: true }
  : d.op === 'add' ? { entity: d.entity_id, predicate: d.predicate, add: d.value as Id[] } : { entity: d.entity_id, predicate: d.predicate, drop: d.value as Id[] });

/** How far an estimated (not stated) time may lie before a canonical event's start and still be moved up to it. */
export const EARLY_SHIFT_MAX = 3 * 60;

/** Does a reviewer's text refer to this HARD event (id, title, or a run of its required description)? */
export function refersToHard(text: string, id: string, title: string, required: string): boolean {
  if (text.includes(id) || (title && text.includes(title))) return true;
  // a copied phrase of the description: 6+ consecutive CJK characters, or 4+ consecutive words
  const t = text.replace(/\s+/g, ' ');
  const cjk = required.match(/[\u3400-\u9fff]+/g) || [];
  for (const run of cjk) for (let i = 0; i + 6 <= run.length; i++) if (t.includes(run.slice(i, i + 6))) return true;
  const words = required.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i + 4 <= words.length; i++) if (t.toLowerCase().includes(words.slice(i, i + 4).join(' '))) return true;
  return false;
}

export function toStoryTime(t: EvalOutput['scene_end'] | undefined | null): StoryTime | null {
  if (!t) return null;
  const lo = toTick(t.lo), hi = toTick(t.hi);
  return { lo: Math.min(lo, hi), hi: Math.max(lo, hi), precision: t.precision };
}

function slug(s: string): string {
  return (String(s).normalize('NFKC').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'entity').slice(0, 24);
}

/** A model's thinking marker left in a reply's text (<think>, <thinking>, DeepSeek's <｜begin▁of▁thinking｜>). */
export const THINKING_MARK = /<[｜|]\s*(begin|end)[▁_ ]of[▁_ ]thinking\s*[｜|]>|<\/?think(ing)?>/i;

/** The record of the 称呼 a step found (names.ts), or none: each words once (the latest). */
export function namingRecord(names: readonly NameBinding[], st: StoryTime, src: SourceRef[], name: (id: Id) => string, kind: (id: Id) => string): RecordDraft | null {
  const one = [...new Map(names.filter((n) => NAMED_KINDS.has(kind(n.id))).map((n) => [normalizeName(n.words), n])).values()];
  if (!one.length) return null;
  return { recordId: newId('rec'), kind: 'naming', storyTime: { ...st }, sourceRefs: src, factsSetOrUnset: [], eventOccurrenceIds: [], visibility: { mode: 'public', knower_ids: [] },
    summary: `Names: ${one.map((n) => `「${n.words}」 = ${name(n.id)}`).join('; ').slice(0, 300)}`, evidenceKind: 'direct', names: one };
}

export function runGate(g: GateInput): GateResult {
  const { pack, index, text, evaluation: ev } = g;
  const violations: string[] = [];
  const warnings: string[] = [];
  const pcs: Id[] = g.playerIds?.length ? g.playerIds : g.playerId ? [g.playerId] : [];
  const isPC = (id: Id | null | undefined) => !!id && pcs.includes(id);
  /** Several player characters and the review names none: the only one the words name, else the lead. */
  const aboutWhom = (words: string): Id => {
    const named = pcs.filter((p) => g.index.allNames(p).some((n) => n.length >= 2 && words.includes(n)));
    return named.length === 1 ? named[0] : g.playerId!;
  };
  const records: RecordDraft[] = [];
  const hasQuote = (q?: string | null) => !!q && quoteInText(q, text);
  // live (DeepSeek): the model's own reasoning written into the reply, opened by its thinking marker and never closed,
  // so neither SillyTavern nor the host split it off. Not story: written again.
  if (g.mode === 'draft' && THINKING_MARK.test(text)) violations.push('The reply contains the own reasoning of its writer (a thinking marker and the planning after it). Write only the story.');

  // ---- runtime entities (code-assigned ids) ---------------------------------------------------
  const runtimeEntities: RuntimeEntity[] = [];
  const refToId = new Map<string, Id>();
  const renames: { id: Id; name: string }[] = [];
  // 称呼 (names.ts): whom this reply's words mean — what its reading found, what the steps before found (the player's
  // message, the fight: in the index), and what the review below finds of someone known under other words
  const names: NameBinding[] = [...(g.names || [])];
  // (at the time the reply ends: words unused for hours by then are over)
  const at = ev.flashback ? g.clockTick : Math.max(g.clockTick, toStoryTime(ev.scene_end)?.lo ?? g.clockTick);
  for (const ne of ev.new_entities || []) {
    if (!hasQuote(ne.quote)) { warnings.push(`new entity "${ne.name}" dropped: evidence not found in text`); continue; }
    // is this one new? (the kernel's check, newcomers.ts: known under other words, or holding what someone holds)
    // (not an object that changes hands in this reply: someone taking it is not who held it)
    const moving = new Set((ev.transitions || []).filter((t) => t.predicate === 'holder').map((t) => index.whoOne(t.entity_id) || String(t.entity_id)));
    const who = whoIsNew(index, ne, { text, names, at, moving, holder: (o) => holderOf(pack, index.state, o), never: isPC });
    if (!who.new) {
      const known = who.id;
      refToId.set(ne.ref, known);
      refToId.set(ne.name, known);
      if (who.why === 'same') {
        // someone already known under a description or another name, now named (live: 「初中男生」 and 「小仓航」 became two people)
        if (index.state.runtimeEntities.has(known) && index.entityName(known) !== ne.name) renames.push({ id: known, name: ne.name.slice(0, 80) });
        else if (!index.isNameOf(ne.name, known) && describes(ne.name)) { const b = bindingFrom(ne.name, known, ne.quote, 'reply', 'the review: the same one'); if (b) names.push(b); }
      } else if (who.why === 'words') {
        // someone the words already mean is not new (live: the blond thug the fight knew as 滨面 became a new person
        // 「金发混混」 of the reply): renaming or duplicating a known identity cannot bypass its history (W17)
        warnings.push(`"${ne.name}" is ${index.entityName(known)} (${known}); not registered as new`);
      } else {
        // someone new with an object in hand that the world says someone holds now is that one, unless the reply
        // names them besides (live: the thug with the gun 滨面 held was a new person 「金发刺猬头混混」)
        const b = describes(ne.name) ? bindingFrom(ne.name, known, ne.quote, 'reply', `holds what ${index.entityName(known)} holds now`) : null;
        if (b) names.push(b);
        warnings.push(`"${ne.name}" is ${index.entityName(known)}: holds what they hold now; not registered as new`);
      }
      continue;
    }
    const id = `rt.${slug(ne.name)}.${newId('e').slice(2, 8)}`;
    runtimeEntities.push({ id, name: ne.name, aliases: [], kind: ne.kind, description: ne.description });
    refToId.set(ne.ref, id);
    refToId.set(ne.name, id);
  }
  // what the review writes for someone (an id, a new_entities ref, a name) is whom the reply's words mean (whoIs: an
  // id the review gave for someone who shares a name with the player character is read like the name, live: 「爱丽丝低
  // 头看了看手里的枪」 was filed on 爱丽丝·异典 by id)
  const resolveId = (x: string): Id | null => {
    if (refToId.has(x)) return refToId.get(x)!;
    if (runtimeEntities.some((r) => r.id === x)) return x;
    return index.whoOne(x, { text, extra: names, readIds: true, at });
  };
  const entityKnown = (id: Id) => index.entityExists(id) || runtimeEntities.some((r) => r.id === id);

  // ---- typed delta validation ------------------------------------------------------------------
  /** A model's fact change, typed. An entity set changes by who joins (add) or leaves (remove); a whole list the
   *  model gives is read as that difference from the list as it stands, so nobody it forgot is dropped silently
   *  only when the list really omits them (the difference is reported). */
  const checkDelta = (d: { op: 'set' | 'unset' | 'add' | 'remove'; entity_id: string; predicate: string; value?: FactValue; until?: unknown }, where: string): FactDelta[] | null => {
    const eid = resolveId(d.entity_id);
    if (!eid || !entityKnown(eid)) { warnings.push(`${where}: unknown entity "${d.entity_id}" (kept as narrative detail only)`); return null; }
    const p = pack.predicates.get(d.predicate);
    if (!p) { warnings.push(`${where}: undeclared predicate "${d.predicate}" (kept as narrative detail only)`); return null; }
    if (d.op === 'unset') return [{ op: 'unset', entity_id: eid, predicate: p.id }];
    let v = d.value as FactValue;
    if (p.value_type === 'entity_set') {
      const arr = (Array.isArray(v) ? v : typeof v === 'string' ? [v] : null)?.map((x) => resolveId(String(x)));
      if (!arr || arr.some((x) => !x)) { warnings.push(`${where}: unknown entity in set ${JSON.stringify(v)}`); return null; }
      const ids = [...new Set(arr as Id[])];
      if (d.op === 'add' || d.op === 'remove') return ids.length ? [{ op: d.op, entity_id: eid, predicate: p.id, value: ids }] : null;
      const { joins, leaves } = setDifference(index.state, eid, p.id, ids, { tick: g.clockTick });
      if (leaves.length || joins.length) warnings.push(`${where}: ${eid}.${p.id} given as a whole list, read as ${joins.length ? `+[${joins.join(', ')}]` : ''}${leaves.length ? ` −[${leaves.join(', ')}]` : ''}`);
      return [...(joins.length ? [{ op: 'add' as const, entity_id: eid, predicate: p.id, value: joins }] : []), ...(leaves.length ? [{ op: 'remove' as const, entity_id: eid, predicate: p.id, value: leaves }] : [])];
    }
    const okType =
      (p.value_type === 'boolean' && typeof v === 'boolean') ||
      (p.value_type === 'number' && typeof v === 'number' && Number.isFinite(v)) ||
      (p.value_type === 'string' && typeof v === 'string') ||
      (p.value_type === 'entity_ref' && typeof v === 'string');
    if (!okType) { warnings.push(`${where}: value ${JSON.stringify(v)} has the wrong type for ${p.id}`); return null; }
    if (p.value_type === 'entity_ref') { const r = resolveId(String(v)); if (!r) { warnings.push(`${where}: unknown entity value ${v}`); return null; } v = r; }
    if (p.allowed_values && !p.allowed_values.some((a) => valuesEqual(a, v))) { warnings.push(`${where}: ${JSON.stringify(v)} not allowed for ${p.id}`); return null; }
    // add/remove of a single value: filled when vacant / emptied when it holds that value; a set value holds as long
    // as its until says (read by the engine before the gate; anything else here is no end)
    const u = d.until;
    return [withUntil({ op: d.op, entity_id: eid, predicate: p.id, value: v }, u === 'lasting' || (u && typeof u === 'object' && ('minutes' in u || 'event' in u)) ? u as Until : null)];
  };

  // ---- time --------------------------------------------------------------------------------
  let sceneEnd = toStoryTime(ev.scene_end);
  const flashback = !!ev.flashback;
  if (sceneEnd && !flashback && sceneEnd.hi < g.clockTick) violations.push(`Story time moves backwards (ends ${formatTick(sceneEnd.hi)} before the committed ${formatTick(g.clockTick)}) without a flashback frame or recorded intervention.`);
  if (!sceneEnd) sceneEnd = { lo: g.clockTick, hi: g.clockTick, precision: 'approx' };

  // ---- HARD invariants ------------------------------------------------------------------------
  const pendingHardMap = new Map(pendingHard(pack, index.state).map((c) => [c.event.id, c]));
  /** A change pre-empts a pending HARD event (game/schedule.ts preempts: the rule a program's entries are held to
   *  as well). */
  const pendingList = [...pendingHardMap.values()];
  const preempted = (d: FactDelta, at: number): Id | undefined => preempts(pack, index.state, d, at, pendingList)?.event.id;

  // occurrences
  const occByRef = new Map<string, Occurrence>();
  const occRecords: RecordDraft[] = [];
  const hardFulfilled: Id[] = [];
  const transitionsByRef = new Map<string, FactDelta[]>();
  const looseDeltas: { d: FactDelta; quote: string }[] = [];
  const asks: Ask[] = [];
  /** The reply's words for a change (for an ask). */
  const wordsOf = new Map<FactDelta, string>();
  // Reviewer bookkeeping slips around HARD events (real-model finding): the HARD check names the
  // occurrence that fulfils it but that occurrence lacks pack_event_id, or a required outcome fact with
  // exactly the required value is filed under a sibling occurrence (or none). Re-file them; a different
  // value is still a violation below.
  for (const h of ev.hard_checks) {
    if (h.status !== 'fulfilled' || !h.occurrence_ref || !pendingHardMap.has(h.event_id) || ev.occurrences.some((x) => x.pack_event_id === h.event_id)) continue;
    const o = ev.occurrences.find((x) => x.ref === h.occurrence_ref && !x.pack_event_id);
    if (o) { o.pack_event_id = h.event_id; o.disposition = 'occurred'; warnings.push(`occurrence "${o.title}" linked to HARD ${h.event_id} from the reviewer's HARD check`); }
  }
  const hardOccRef = new Map<Id, string>();
  for (const o of ev.occurrences) if (o.pack_event_id && pendingHardMap.has(o.pack_event_id)) hardOccRef.set(o.pack_event_id, o.ref);
  for (const t of ev.transitions) {
    if (!hasQuote(t.quote)) { warnings.push(`transition ${t.entity_id}.${t.predicate} dropped: evidence quote not found`); continue; }
    const ds = checkDelta(t, 'transition');
    if (!ds) continue;
    for (const d of ds) {
      wordsOf.set(d, t.quote!);
      // (a fact can be a required outcome of several HARD events, e.g. a conflict starting and ending)
      const hardRef = [...hardOccRef].find(([hid]) => pendingHardMap.get(hid)!.event.outcomes.some((r) => deltaMeets(d, r)))?.[1];
      let ref = t.occurrence_ref;
      if (hardRef && ref !== hardRef) {
        warnings.push(`transition ${d.entity_id}.${d.predicate} re-filed under the HARD occurrence ${hardRef} (was ${ref || 'none'})`);
        ref = hardRef;
      }
      if (ref) transitionsByRef.set(ref, [...(transitionsByRef.get(ref) || []), d]);
      else looseDeltas.push({ d, quote: t.quote! });
    }
  }
  // live: a reply announced the opening ceremony at its authored time ("开幕式现在开始！"); the reviewer filed it as a story
  // event setting the HARD outcome (大霸星祭 进行中) but neither linked it nor confirmed the HARD check, and the draft was sent
  // back as setting the outcome "without that event occurring". An occurrence whose facts are all the required outcomes of
  // a pending HARD event, exactly and with no other value of them, at a time within its window, is that event occurring.
  for (const o of ev.occurrences) {
    if (o.pack_event_id || o.backstory || !hasQuote(o.quote)) continue;
    const ds = transitionsByRef.get(o.ref) || [];
    if (!ds.length) continue;
    const given = toStoryTime(o.time);
    const when = given || (g.leap && sceneEnd.lo > g.clockTick ? { lo: g.clockTick, hi: sceneEnd.lo, precision: 'range' as const } : sceneEnd);
    const early = !flashback && when.precision !== 'minute' ? EARLY_SHIFT_MAX : 0;
    const hid = [...pendingHardMap.values()].find((c) => !hardOccRef.has(c.event.id)
      && !ev.hard_checks.some((h) => h.event_id === c.event.id && h.status === 'contradicted')
      && when.hi >= c.lo - early && when.lo <= c.hi
      && c.event.outcomes.every((r) => ds.some((d) => deltaMeets(d, r)))
      && !ds.some((d) => c.event.outcomes.some((r) => r.entity_id === d.entity_id && r.predicate === d.predicate && !deltaMeets(d, r))))?.event.id;
    if (!hid) continue;
    o.pack_event_id = hid; o.disposition = 'occurred'; hardOccRef.set(hid, o.ref);
    const hc = ev.hard_checks.find((h) => h.event_id === hid);
    if (hc) { hc.status = 'fulfilled'; hc.occurrence_ref = o.ref; } else ev.hard_checks.push({ event_id: hid, status: 'fulfilled', occurrence_ref: o.ref, quote: o.quote });
    warnings.push(`occurrence "${o.title}" sets the required outcome of HARD "${pendingHardMap.get(hid)!.event.title}" within its window: taken as that event occurring`);
  }
  // Who has grounds to know what the reply shows. A conversation: as the review read it. A scene whose people the
  // program told (toldWith): those people and the player characters, and whom the program named besides
  // (toldKnown) — or everyone, where the program said so. The review can find that fewer of them know (something
  // one of them does unseen); it cannot add anyone: who else comes to know is the program's to say (a `learn`), or
  // a later scene's to show. Being there is where knowing starts, not all it can ever be.
  const scope = g.toldWith === undefined ? null : uniq([...g.toldWith.filter((id) => index.entityExists(id)), ...(g.playerIds || (g.playerId ? [g.playerId] : [])), ...(Array.isArray(g.toldKnown) ? g.toldKnown.filter((id) => index.entityExists(id)) : [])]);
  /** Those of a told scene who have grounds to know something the reply shows by having been shown it: everyone,
   *  where the program said so; else its people, or the fewer of them the review finds. */
  const heardBy = (o: EvalOutput['occurrences'][number]): 'public' | Id[] => {
    if (g.toldKnown === 'public') return 'public';
    const fewer = o.visibility && o.visibility !== 'public' ? uniq((o.knowers || []).map(resolveId).filter(Boolean) as Id[]).filter((x) => scope!.includes(x)) : [];
    return fewer.length ? fewer : scope!;
  };
  const shownTo = (o: EvalOutput['occurrences'][number]): Occurrence['visibility'] => {
    if (!scope) return { mode: o.visibility || 'public', knower_ids: uniq((o.knowers || []).map(resolveId).filter(Boolean) as Id[]) };
    const heard = heardBy(o);
    return heard === 'public' ? { mode: 'public', knower_ids: [] } : { mode: o.visibility === 'secret' ? 'secret' : 'restricted', knower_ids: heard };
  };
  // Who is in reach of the reply, in such a scene: whoever can have done something in it, taken something up, come
  // to know or to think something by it. Those the program told, the player characters and whom it named besides;
  // whom the reply brings to them (the program is asked about each: Ask who/here) or brings into being; and whom
  // the world itself sent into this reply — a contact it offered or required, a grudge or a danger that was due,
  // the one a fixed event comes with, those in a fight with them. Someone else did nothing here and has nothing
  // from here, whatever the review names (what is said in a scene of someone who is not in it is what someone
  // there says): every record this reply makes is held to that at the end (kernel/knowing.ts confine), so that no
  // reading — of a kind there is now, or one added later — gives grounds beyond it.
  const personNow = (x: Id | null): x is Id => !!x && (index.entityExists(x) ? index.entityKind(x) === 'person' : runtimeEntities.some((r) => r.id === x && r.kind === 'person'));
  const presentNow = () => uniq((ev.present || []).map((x) => resolveId(String(x || '').trim())).filter(personNow));
  const sent: Id[] = [...[...(g.required || []), ...(g.offered ? [g.offered] : [])].flatMap((o) => o.actors), ...(g.chanceCompanions || []).map((c) => c.personId), ...(g.combat?.fighters || []),
    ...(g.hostility?.due ? [g.hostility.due.kind === 'grudge' ? g.hostility.due.grudge.holder : g.hostility.due.from] : [])];
  const reach = (): Reach | null => (!scope ? null : {
    people: new Set([...scope, ...presentNow(), ...runtimeEntities.filter((r) => r.kind === 'person').map((r) => r.id), ...sent]),
    someone: (id) => (index.entityExists(id) ? index.entityKind(id) : runtimeEntities.find((r) => r.id === id)?.kind) === 'person',
    open: g.toldKnown === 'public',
    // (an event that was over before the scene began: whoever did it was there then)
    beyond: (o) => (o.time.hi < g.clockTick ? 'anyone' : storyGrounds(pack, o)),
    standing: (c) => index.state.consequences.filter((x) => x.id === c.id && (x.kind ?? '') === (c.kind ?? '')).flatMap((x) => partiesOf(x)),
    left: (what) => warnings.push(`not in this scene: ${what}`),
  });
  /** Coming to know of something that was over before the scene began: by being told of it now. */
  const toldNow: { occ: Occurrence; who: Id[]; open: boolean }[] = [];
  for (const o of ev.occurrences) {
    if (!hasQuote(o.quote)) { warnings.push(`occurrence "${o.title}" dropped: evidence quote not found in text`); continue; }
    const actors = uniq(o.actors.map(resolveId).filter(Boolean) as Id[]);
    const affected = uniq((o.affected || []).map(resolveId).filter(Boolean) as Id[]);
    const locations = uniq((o.locations || []).map(resolveId).filter(Boolean) as Id[]);
    const causes = (o.causes || []).filter((c) => index.state.occurrences.has(c) || occByRef.has(c));
    // Backstory: a small past the reply invents (an anecdote, a minor earlier incident) that nothing contradicts. It is
    // recorded at its past time so later replies can rely on it; it never links a canonical event, joins a scene box
    // or changes current facts.
    if (o.backstory) {
      if (o.pack_event_id || transitionsByRef.has(o.ref)) warnings.push(`backstory "${o.title}": canonical link / fact changes ignored`);
      o.pack_event_id = null; o.disposition = null; o.continues = null;
      transitionsByRef.delete(o.ref);
    }
    const deltas = transitionsByRef.get(o.ref) || [];
    const given = toStoryTime(o.time);
    // a beat of a time leap without a usable time happened somewhere in the leap, not at its landing (live: four
    // episodes of a 33-day leap all recorded at the landing time)
    // a backstory without a usable time is undated: some time in the year before now (story time may be before day 0)
    const undated = o.backstory && !(given && given.hi < g.clockTick);
    let time = o.backstory ? (!undated ? given! : { lo: g.clockTick - 365 * 1440, hi: g.clockTick - 1, precision: 'range' as const })
      : given || (g.leap && sceneEnd.lo > g.clockTick ? { lo: g.clockTick, hi: sceneEnd.lo, precision: 'range' as const } : { ...sceneEnd });
    const occ: Occurrence = {
      occurrenceId: newId('occ'), title: o.title, account: o.account, actors, affected, locations, time, outcome: deltas,
      causes: causes.map((c) => occByRef.get(c)?.occurrenceId || c), refPhrases: uniq([o.title, ...(o.ref_phrases || [])]),
      origin: o.origin === 'player' ? 'player' : o.origin === 'intervention' ? 'intervention' : 'gm',
      visibility: shownTo(o),
      ...(undated ? { undated: true as const } : {}),
    };
    let kind: RecordDraft['kind'] = occ.origin === 'player' ? 'enacted_action' : occ.origin === 'intervention' ? 'authored_intervention' : 'world_event';
    let packEventId: Id | undefined;
    let disposition: 'occurred' | 'diverged' | undefined;
    if (o.pack_event_id && index.state.settled.has(o.pack_event_id) && pack.events.has(o.pack_event_id)) {
      // The event is closed (its window passed or it was settled): what the story shows of it now is its after story,
      // an ordinary beat kept with the event; 重新分析 merges it into the result.
      occ.afterOf = o.pack_event_id;
      warnings.push(`occurrence "${o.title}": after story of "${pack.events.get(o.pack_event_id)!.title}" (the event already has its result)`);
    } else if (o.pack_event_id && o.disposition === 'ongoing') {
      // Under way, result not settled: an ordinary beat linked to the event; the event is closed when its window passes.
      if (pack.events.has(o.pack_event_id)) occ.inProgressOf = o.pack_event_id;
    } else if (o.pack_event_id) {
      const pe = pack.events.get(o.pack_event_id);
      if (!pe) violations.push(`Occurrence cites unknown canonical event "${o.pack_event_id}".`);
      else {
        packEventId = pe.id;
        occ.packEventId = pe.id;
        // An event of the original story is known as the story has it, wherever it is played out: public there, it
        // is public; known to some there, it is known to them and to those of this scene. (Who is in a scene
        // narrows what the scene itself shows, never what the story fixes.)
        if (scope) occ.visibility = widest(pe.visibility, occ.visibility);
        disposition = o.disposition === 'diverged' ? 'diverged' : 'occurred';
        kind = 'canon_occurrence';
        // a result that is the event's own effect holds as the pack says, whatever the analysis guessed
        deltas.forEach((d, i) => { deltas[i] = withPackEnd(pe, d); });
        const st = pack.timeIndex.find((x) => x.id === pe.id);
        if (st) {
          // clamp to the authored bounds; outside them is a violation for HARD
          // live: a morning reply walked to the opening ceremony (08:00) and the reviewer's minimum estimate of the
          // whole reply ended at 07:40; three rewrites were sent back over it. The pack knows when the event starts:
          // an estimated time a little before it is moved up to its start, and the scene ends no earlier.
          const early = time.hi < st.lo && !flashback && time.precision !== 'minute' && st.lo - time.hi <= EARLY_SHIFT_MAX;
          if (early) {
            warnings.push(`"${pe.title}" estimated at ${formatTick(time.lo)}, before its authored start ${formatTick(st.lo)}: moved to its start`);
            time = { lo: st.lo, hi: Math.max(st.lo, Math.min(st.hi, time.hi)), precision: 'range' };
            if (sceneEnd.hi < st.lo) sceneEnd = { lo: Math.max(sceneEnd.lo, st.lo), hi: st.lo, precision: sceneEnd.precision };
            else if (sceneEnd.lo < st.lo) sceneEnd = { ...sceneEnd, lo: st.lo };
          } else if (time.hi < st.lo || time.lo > st.hi) {
            if (pe.classification === 'HARD') violations.push(`HARD "${pe.title}" is depicted at ${formatTick(time.lo)}, outside its authored bounds ${formatTick(st.lo)}–${formatTick(st.hi)}.`);
            time = { lo: Math.max(st.lo, Math.min(time.lo, st.hi)), hi: Math.min(st.hi, Math.max(time.hi, st.lo)), precision: 'range' };
          }
          occ.time = { lo: Math.max(time.lo, st.lo), hi: Math.min(time.hi, st.hi), precision: time.precision };
        }
        if (pe.classification === 'HARD') {
          let missing = pe.outcomes.filter((req) => !deltas.some((d) => deltaMeets(d, req)));
          // a change of the same fact that is not the required one (for who joins or leaves: one the other way)
          // (a free text set in other words is no other value: live, 「肩膀与侧腹被金属钉贯穿」 for 「肩部与身体多处被螺丝钉、
          // 针贯穿」 sent three replies back; the reviewer's check says whether it is the required content)
          const wording = (d: FactDelta, req: { op?: string }) => d.op === 'set' && (!req.op || req.op === 'set') && pack.predicates.get(d.predicate)?.value_type === 'string';
          const wrong = deltas.filter((d) => pe.outcomes.some((req) => req.entity_id === d.entity_id && req.predicate === d.predicate && !deltaMeets(d, req) && !wording(d, req)
            && (!req.op || d.op === 'unset' || (d.op !== 'set' && d.op !== req.op && [d.value].flat().some((x) => [req.value].flat().includes(x))))));
          // live: the reviewer confirmed the HARD content depicted (an off-screen abduction reported by text message)
          // but left out the outcome fact, whose exact pack wording it never reproduces ("被秘密带离并藏匿"); three
          // rewrites were sent back over it. Its own confirmation stands for the required facts; a different value is
          // still a violation.
          const hc0 = ev.hard_checks.find((h) => h.event_id === pe.id);
          if (missing.length && !wrong.length && disposition === 'occurred' && hc0?.status === 'fulfilled') {
            for (const m of missing) deltas.push(withPackEnd(pe, outcomeDelta(m)));
            warnings.push(`HARD "${pe.title}": required outcome ${missing.map((m) => `${m.entity_id}.${m.predicate}`).join(', ')} taken from the pack (the reviewer confirmed it depicted)`);
            missing = [];
          }
          if (disposition !== 'occurred' || missing.length || wrong.length) {
            violations.push(`HARD "${pe.title}" must occur with its exact required outcome (${pe.required_description}). Depicted result differs: missing ${missing.map((m) => deltaText(outcomeDelta(m))).join(', ') || 'none'}${wrong.length ? `; conflicting ${wrong.map((w) => deltaText(w)).join(', ')}` : ''}.`);
          } else {
            const hc = ev.hard_checks.find((h) => h.event_id === pe.id);
            if (!hc || hc.status !== 'fulfilled') violations.push(`HARD "${pe.title}" outcome facts are claimed but the reviewer did not confirm the required content is depicted (${hc?.status || 'no check'}).`);
            else hardFulfilled.push(pe.id);
          }
        }
      }
    }
    if (o.continues && !packEventId) {
      const prev = occByRef.get(o.continues) || index.state.occurrences.get(o.continues);
      if (prev && !prev.packEventId && prev.occurrenceId !== occ.occurrenceId) {
        // the box the previous beat belongs to (committed members plus earlier beats of this reply)
        const all = new Map<string, Occurrence>([...index.state.occurrences, ...[...occByRef.values()].map((x) => [x.occurrenceId, x] as [string, Occurrence])]);
        const root = sceneRoot(all, prev.occurrenceId);
        const members = [...all.values()].filter((m) => !m.packEventId && sceneRoot(all, m.occurrenceId) === root);
        if (breaksSceneBox(members, occ)) warnings.push(`occurrence "${o.title}": starts a new box (the scene box would exceed its time/place/size limits)`);
        else occ.continues = prev.occurrenceId;
      } else warnings.push(`occurrence "${o.title}": continues=${o.continues} ignored (unknown or canonical box)`);
    }
    // When it happened and when someone came to know of it are two times. What was over before this scene began (a
    // past someone tells of) was known then to those who did it; the people of the scene have it from being told,
    // at the scene's time — not from when it happened. (An event of the original story is known as the story has
    // it. A conversation says who knows as its review read it, with nothing to tell those who were there then from
    // those who hear of it now: it is left as read.)
    if (scope && !packEventId && occ.time.hi < g.clockTick) {
      const heard = heardBy(o);
      occ.visibility = { mode: o.visibility === 'secret' ? 'secret' : 'restricted', knower_ids: [] };
      const who = heard === 'public' ? [] : heard.filter((p) => !actors.includes(p));
      if (heard === 'public' || who.length) toldNow.push({ occ, who, open: heard === 'public' });
    }
    // (held to the scene's reach here already: what follows reads who acts in what the reply shows)
    const r0 = reach();
    if (r0) { const kept = confine({ occurrences: [occ] }, r0)!.occurrences![0]; if (kept !== occ) Object.assign(occ, { actors: kept.actors, visibility: kept.visibility }); }
    occByRef.set(o.ref, occ);
    occRecords.push({
      recordId: newId('rec'), kind, storyTime: occ.time, sourceRefs: [], factsSetOrUnset: deltas, eventOccurrenceIds: [occ.occurrenceId],
      occurrences: [occ], visibility: occ.visibility, summary: `${o.backstory ? 'backstory: ' : ''}${occ.title}${packEventId ? ` (${disposition} ${packEventId})` : ''}`,
      evidenceKind: 'direct', packEventId, disposition, dispositionReason: packEventId ? `depicted in accepted reply: "${o.quote.slice(0, 120)}"` : undefined,
    });
  }
  // transitions referencing a missing occurrence ref become loose
  for (const [ref, ds] of transitionsByRef) if (!occByRef.has(ref)) ds.forEach((d) => looseDeltas.push({ d, quote: '' }));

  // C17: HARD outcome facts can only be produced by the HARD occurrence itself
  for (const { d } of looseDeltas) {
    const hid = preempted(d, sceneEnd.hi);
    if (hid) violations.push(`Fact ${d.entity_id}.${d.predicate} is a required outcome of pending HARD "${pack.events.get(hid)!.title}"; it can only be established by depicting that event occurring at its authored time.`);
  }
  for (const r of occRecords) {
    if (r.packEventId && pack.events.get(r.packEventId)?.classification === 'HARD') continue;
    for (const d of r.factsSetOrUnset) {
      const hid = preempted(d, r.storyTime.hi);
      if (hid) violations.push(`"${r.summary}" sets ${d.entity_id}.${d.predicate}, a required outcome of pending HARD "${pack.events.get(hid)!.title}", without that event occurring.`);
    }
  }

  // HARD deadlines crossed by this reply must be realized (onscreen or by staged offscreen adjudication).
  for (const [id, c] of pendingHardMap) {
    if (hardFulfilled.includes(id) || g.stagedHard.has(id)) continue;
    if (isDue(c, sceneEnd.lo) || isDue(c, g.clockTick)) {
      violations.push(`HARD "${c.event.title}" is due by ${formatTick(c.hi)} and this reply reaches ${formatTick(Math.max(sceneEnd.lo, g.clockTick))}, but the event is not realized: ${c.event.required_description}`);
    } else if (!flashback && c.hi <= sceneEnd.hi) {
      // The end time's range reaches a HARD checkpoint the reply does not depict. lo is the least time the depicted events
      // need and the clock moves to lo; the rest of the range is unstated slack. So the scene ends before the checkpoint,
      // and the event stays due (staged offscreen once time passes it). Decided here, not by rewriting the reply (live:
      // two repairs of a quiet waiting scene, 15:35–16:00 around the 16:00 checkpoint).
      warnings.push(`scene end ${formatTick(sceneEnd.lo)}–${formatTick(sceneEnd.hi)} reaches the HARD checkpoint "${c.event.title}" at ${formatTick(c.hi)} without depicting it: taken as ending before it`);
      sceneEnd = { ...sceneEnd, hi: Math.max(sceneEnd.lo, c.hi - 1) };
    }
  }
  // Reviewer-reported contradictions of HARD contracts
  // HARD events not yet due at the end of this reply (and not depicted in it): see the reviewer-violation filter below.
  const depicted = new Set(ev.occurrences.map((o) => o.pack_event_id).filter(Boolean));
  const notDue = [...pendingHardMap.values()].filter((c) => !depicted.has(c.event.id) && !hardFulfilled.includes(c.event.id) && !g.stagedHard.has(c.event.id) && c.hi > Math.max(sceneEnd.lo, g.clockTick) && !(!flashback && c.hi <= sceneEnd.hi));
  for (const h of ev.hard_checks) {
    if (h.status !== 'contradicted') continue;
    // Not yet due: confinement, distance or obstacles do not contradict it (the world can still bring it
    // about, and the deadline rule forces it). A typed fact that rules out the outcome is caught above.
    const nd = notDue.find((c) => c.event.id === h.event_id);
    if (nd) { warnings.push(`reviewer "contradicted" for not-yet-due HARD "${nd.event.title}" ignored (deadline ${formatTick(nd.hi)}): ${h.quote || ''}`); continue; }
    violations.push(`Reviewer: text contradicts HARD "${pack.events.get(h.event_id)?.title || h.event_id}" (${h.quote || ''}).`);
  }

  // ---- player agency ---------------------------------------------------------------------------
  const playerActions: PlayerAction[] = [];
  for (const a of ev.player_actions) {
    if (!hasQuote(a.quote)) continue;
    const auth = a.authorized_by_quote && g.userSource && quoteInText(a.authorized_by_quote, g.userText) ? { messageId: g.userSource.messageId, quote: a.authorized_by_quote } : null;
    // live: the reviewer left category out (its answer format lacked it) and the player character's own lines were
    // sent back as unlabelled acts; a quote that is plainly a spoken line is dialogue
    if (!a.category && spokenLine(a.quote)) a.category = 'dialogue';
    const allowed = !!g.leap || voiceAllows(g.voice, a.category);
    if (!auth && !allowed && g.mode === 'draft') violations.push(`The reply has the player character do something the player did not write and leaves to themselves${a.category ? ` (${a.category})` : ''}: "${a.quote}". Leave it to the player.`);
    playerActions.push({ quote: a.quote, authorizedBy: auth, category: a.category ?? null });
  }

  // ---- state claims vs actual state (+ staged overlay, containment) -----------------------------
  const stateClaims: StateClaim[] = [];
  const cp = { tick: Math.max(sceneEnd.lo, g.clockTick) };
  const setInReply = (eid: Id, pred: Id, v: FactValue) =>
    occRecords.some((r) => r.factsSetOrUnset.some((d) => d.entity_id === eid && d.predicate === pred && (d.op === 'set' ? valuesEqual(d.value, v) : d.op === 'add' && claimMatches(d.value, v))));
  // (the check is the kernel's, claims.ts: the ledger's value at the claim's own time, and the cases where a reader
  // files a claim on the wrong thing. What this game does with a real conflict follows here.)
  const checkClaim = (eid: Id, pred: Id, value0: FactValue, quote: string, label: string, atTick?: number) => {
    // Each claim is checked at its own story checkpoint (flashbacks use then-valid facts).
    const claimCp = atTick !== undefined ? { tick: atTick } : cp;
    const found = claimFinding(pack, index, { entity: eid, predicate: pred, value: value0, quote }, text, claimCp, (v) => atTick === undefined && setInReply(eid, pred, v));
    if (found.is === 'misfiled') {
      warnings.push(found.why === 'place'
        ? `state claim "${quote.slice(0, 60)}" filed on ${index.entityName(eid)}.${pred} ignored: the reply does not mention that place`
        : `state claim "${quote.slice(0, 60)}" filed as ${index.entityName(eid)}.${pred}=${JSON.stringify(coerceClaimValue(pack, pred, value0))} ignored: the sentence does not speak of that holder`);
      return;
    }
    if (found.is === 'inside') {
      for (const p of found.parents) violations.push(`${label} "${quote}" presents ${index.entityName(eid)} as ${pred}=${JSON.stringify(found.value)}, but it lies inside ${p.name}, whose ${pred} is ${JSON.stringify(p.value)}, and no supported exception is recorded.`);
      return;
    }
    if (found.is === 'conflict') {
      const value = found.value;
      const f = { value: found.actual, validFrom: found.validFrom, supportRecordId: found.supportRecordId };
      // The reply shows the change happening (the dog is hit and collapses) but the reviewer filed the new
      // state as a presupposition (live finding: three repairs of a correct reply). When an event of this
      // reply involves the entity, take the claim as that event's result. Never for coming back to life.
      const revival = typeof f.value === 'boolean' && f.value === false && value === true && /alive|living|存活|生存/i.test(pred);
      const host = atTick === undefined && !revival ? occRecords.find((r) => (r.occurrences || []).some((o) => o.affected.includes(eid) || o.actors.includes(eid))) : undefined;
      if (host) {
        const d: FactDelta = { op: pack.predicates.get(pred)?.value_type === 'entity_set' ? 'add' : 'set', entity_id: eid, predicate: pred, value };
        host.factsSetOrUnset.push(d);
        host.occurrences?.[0]?.outcome.push(d);
        wordsOf.set(d, quote);
        warnings.push(`state claim "${quote.slice(0, 60)}" taken as a change this reply depicts: ${eid}.${pred}=${JSON.stringify(value)}`);
        return;
      }
      // An object the reply takes to be with someone else than the books say, where the books' holder was set more
      // than a day of the story ago: things change hands off the page, and a holder recorded long ago is as likely
      // wrong as the reply (live finding: a box filed with the player by a misread record failed every reply that
      // mentioned it a month later, with nothing the player could do). The reply's holder is taken, and said so.
      if (pred === HOLDER && atTick === undefined && f.validFrom !== undefined && cp.tick - f.validFrom > STALE_HOLDER_MINUTES
        && !preempted({ op: 'set', entity_id: eid, predicate: pred, value }, sceneEnd.hi)) {
        looseDeltas.push({ d: { op: 'set', entity_id: eid, predicate: pred, value, until: 'lasting' }, quote });
        warnings.push(`state claim "${quote.slice(0, 60)}": ${index.entityName(eid)} was last recorded with ${JSON.stringify(f.value)} over a day ago; the reply's holder ${JSON.stringify(value)} is taken`);
        return;
      }
      // (what made it so, as the scene is told it: these words go back to whoever writes the reply)
      const rec = f.supportRecordId ? (g.told || index).state.recordById.get(f.supportRecordId) : undefined;
      // taken as it stands by the player: the text's version becomes the record (else the next reply meets the same wall)
      if (g.accept && atTick === undefined && !preempted({ op: 'set', entity_id: eid, predicate: pred, value }, sceneEnd.hi)) {
        looseDeltas.push({ d: { op: 'set', entity_id: eid, predicate: pred, value, until: 'lasting' }, quote });
        warnings.push(`state claim "${quote.slice(0, 60)}": ${index.entityName(eid)}.${pred} was recorded as ${JSON.stringify(f.value)}; the accepted text's ${JSON.stringify(value)} is taken`);
        return;
      }
      violations.push(`${label} "${quote}" presupposes ${index.entityName(eid)}.${pred}=${JSON.stringify(value)}, but the actual state is ${JSON.stringify(f.value)} (established by: ${rec?.summary || 'record'}). No supported change is recorded through this scene.`);
    }
  };
  // the people or things a claimed value names are those entities, by id or by name (live: 食蜂派阀.members claimed as
  // ["帆风润子","口囃子早鸟","食蜂操祈"] against the state's ["hokaze-junko","kobayashi-satori","shokuhou-misaki"] failed a
  // reply); null: one of them is no known entity (nothing to compare)
  const claimValue = (pred: Id, v: FactValue): FactValue | null => {
    const type = pack.predicates.get(pred)?.value_type;
    const one = (x: unknown) => (typeof x === 'string' && x.trim() ? resolveId(x.trim()) : null);
    if (type === 'entity_ref') return one(v);
    if (type === 'entity_set') { const ids = (Array.isArray(v) ? v : [v]).map(one); return ids.length && ids.every(Boolean) ? [...new Set(ids as Id[])] : null; }
    return v;
  };
  for (const c of ev.state_claims) {
    if (!hasQuote(c.quote)) continue;
    const eid = resolveId(c.entity_id);
    if (!eid || !pack.predicates.has(c.predicate)) continue;
    const value = claimValue(c.predicate, c.value);
    if (value === null) { warnings.push(`state claim "${c.quote.slice(0, 60)}" on ${index.entityName(eid)}.${c.predicate} not checked: ${JSON.stringify(c.value)} names no known entity`); continue; }
    stateClaims.push({ entity_id: eid, predicate: c.predicate, value, quote: c.quote });
    if (flashback && !c.at) continue; // a flashback claim without its time cannot be checked against the present
    checkClaim(eid, c.predicate, value, c.quote, c.at ? 'Flashback' : 'Narration', c.at ? toTick(c.at) : undefined);
  }
  // discovery "expected" facts on narrator-asserted claims are checked deterministically too
  for (const c of g.claims) {
    if (!c.expected || !['narrator', 'new_event'].includes(c.assertion) || flashback) continue;
    if (!quoteInText(c.quote, text)) continue;
    const eid = resolveId(c.expected.entity_id);
    if (!eid || !pack.predicates.has(c.expected.predicate)) continue;
    const value = claimValue(c.expected.predicate, c.expected.value as FactValue);
    if (value !== null) checkClaim(eid, c.expected.predicate, value, c.quote, 'Claim');
  }

  // ---- coverage: every discovered claim needs a verdict; contradictions block --------------------
  const coverage = g.retrieval.entries.map((e) => ({ ...e }));
  const coverageGaps: string[] = [];
  const checks = new Map(ev.claim_checks.map((c) => [c.claim_id, c]));
  for (const c of g.claims) {
    const chk = checks.get(c.id);
    if (!chk) { coverageGaps.push(`claim ${c.id} ("${c.quote.slice(0, 80)}") was not reviewed`); continue; }
    if (chk.verdict === 'contradiction') violations.push(`Contradiction with actual history/state: "${c.quote}"${chk.note ? ` — ${chk.note}` : ''}`);
    // Only claims about what HAPPENED (recollections, causes) need an actual record. Present-scene
    // details without a record are compatible new details unless they contradict something.
    if (chk.verdict === 'unsupported' && ['recollection', 'causal'].includes(c.kind) && ['narrator', 'new_event'].includes(c.assertion)) {
      violations.push(`Unsupported historical claim (no actual record): "${c.quote}"${chk.note ? ` — ${chk.note}` : ''}`);
    } else if (chk.verdict === 'unsupported' && ['narrator', 'new_event'].includes(c.assertion)) {
      warnings.push(`present-state detail without a record (accepted as new detail): "${c.quote.slice(0, 80)}"`);
    }
    if (chk.verdict === 'unsupported' && c.kind === 'recollection' && c.assertion === 'dialogue') warnings.push(`character recollection without record (kept as a belief): "${c.quote.slice(0, 80)}"`);
  }
  for (const e of coverage) {
    const looked = e.lookups.entityIds.length + e.lookups.occurrenceIds.length + e.lookups.canonEventIds.length > 0 || e.disposition === 'new' || e.disposition === 'unresolved';
    e.checked = looked;
    if (!looked) coverageGaps.push(`reference ${e.refId} has no lookup`);
    if (e.disposition === 'unresolved' && e.kind === 'event' && ['narrator'].includes(e.assertion) && e.quote && quoteInText(e.quote, text)) {
      // an asserted past event with no actual record must be reviewed explicitly
      const chk = [...checks.values()].find((c) => c.claim_id === e.refId);
      if (chk && chk.verdict === 'unsupported') violations.push(`The reply asserts a past event with no actual record: "${e.quote}"`);
    }
  }
  // A HARD event that is not yet due is never a violation: the scene may end before it, and the world
  // can still bring it about offscreen (adjudicated when story time passes it). Deadlines are enforced
  // above; an explicit contradiction comes through hard_checks. Reviewer complaints about such an event
  // ("no escape route yet", "the meeting is not depicted") are therefore ignored.
  for (const v of ev.violations) {
    // the reviewer itself marked it non-blocking (minor/acceptable); a missing flag counts as blocking
    if (v.blocking === false) { warnings.push(`non-blocking reviewer note: ${v.detail.slice(0, 160)}`); continue; }
    // A message already in the chat cannot be repaired: whether it can stay is the reviewer's decision
    // (retain / conflict). A complaint about a message it keeps — e.g. a card greeting that is a setup
    // instruction rather than a story scene (live finding) — is a note, not an editorial conflict.
    if (g.mode === 'retained' && ev.decision === 'retain') { warnings.push(`reviewer note on a retained message: ${v.detail.slice(0, 160)}`); continue; }
    if (v.quote && !quoteInText(v.quote, text)) { warnings.push(`reviewer violation without valid evidence ignored: ${v.detail}`); continue; }
    // a line the GM's own instructions spell out (the user's format: DraftInfo.framing) is no fault of the reply
    if (v.quote && g.framing?.some((f) => quoteInText(v.quote!, f))) { warnings.push(`reviewer violation on a line the GM's prompt itself asks for ignored: ${v.detail.slice(0, 160)} ("${v.quote}")`); continue; }
    // Pulling the player toward something they declined is its own problem, never "restating a HARD event"
    // (it may name one): it bypasses the HARD-noise filter below.
    if (/engagement[_ ]pressure/i.test(v.code) && !g.bindingDecisions) { warnings.push(`touches a decision the player left as a wish (not enforced): ${v.detail.slice(0, 200)}${v.quote ? ` ("${v.quote}")` : ''}`); continue; }
    // live: the reviewer also sent back the player character's lines as a free-text violation ("the reply writes
    // dialogue for the player character") although the player lets the GM write dialogue
    // live: with no OOC directions this turn, the reviewer called the user's preset preamble ("好的，这是你需求的最终输出：",
    // hidden by the user's own regex) an OOC leak
    if (/ooc[_ ]?leak/i.test(v.code) && !g.hasOoc) { warnings.push(`reviewer "ooc_leak" ignored: the player gave no out-of-character directions this turn: ${v.detail.slice(0, 160)}`); continue; }
    if (/ooc[_ ]?leak/i.test(v.code)) { violations.push(`The reply gives away the player's out-of-character instructions: ${v.detail}${v.quote ? ` ("${v.quote}")` : ''}. Apply them silently — no thoughts, plans or narration about them.`); continue; }
    const agency = /agency|player[_ ]?(act|voice|dialogue|speech|line)|godmod|puppet/i.test(v.code) || (/玩家|player/i.test(v.detail) && /代写|替玩家|台词|player_only|on (the )?player'?s? behalf|for the player/i.test(v.detail));
    if (agency) {
      const act = v.quote ? playerActions.find((a) => quoteInText(v.quote!, a.quote) || quoteInText(a.quote, v.quote!)) : undefined;
      const kind = act?.category ?? (v.quote && spokenLine(v.quote) ? 'dialogue' : null);
      if (voiceAllows(g.voice, kind)) { warnings.push(`reviewer complaint about a player-character act the settings let the GM write (${kind}) ignored: ${v.detail.slice(0, 160)}`); continue; }
      // live: "走一路烧一路魔法陷阱" — the reviewer authorized the burning in player_actions, then still sent back the
      // incantation and the fire as player-only skills the player had not spelled out
      if (act?.authorizedBy) { warnings.push(`reviewer complaint about a player-character act the player's message authorizes ("${act.authorizedBy.quote}") ignored: ${v.detail.slice(0, 160)}`); continue; }
      // live: "the reply has 美铃 and 刀夜 go along without the player agreeing", quoting 美铃's own request, in a reply
      // that ended on 食蜂 asking the player what she would do. A player-character act is in the reviewer's
      // player_actions (checked above) or at least names the player character; evidence that does neither is
      // someone else's line.
      if (!act && v.quote && g.playerId) {
        const names = uniq(pcs.flatMap((p) => g.index.allNames(p)).flatMap((n) => [n, ...n.split(/[·・\s]/)]).filter((n) => n.length >= 2));
        // (by a name, or by words the story uses for them: 称呼)
        if (names.length && !names.some((n) => v.quote!.includes(n)) && !g.index.scanEntities(v.quote).some((m) => isPC(m.id))) { warnings.push(`reviewer complaint about the player character ignored: its evidence is not something the player character does ("${v.quote.slice(0, 80)}"): ${v.detail.slice(0, 160)}`); continue; }
      }
    }
    // a caricature is sent back once: a rewrite that still has it stands (the turn never fails over style)
    if (/caricature/i.test(v.code)) { (g.chanceBlocking === false ? warnings : violations).push(`A character acts as a caricature of themselves: ${v.detail}${v.quote ? ` ("${v.quote}")` : ''}. Write them as the person the story shows, with the common sense of their age and situation.`); continue; }
    if (/engagement[_ ]pressure/i.test(v.code)) { violations.push(`The reply pulls the player toward something they declined or deferred: ${v.detail}${v.quote ? ` ("${v.quote}")` : ''}. Do not press it again through anyone or anything; let the world go on without it.`); continue; }
    // HARD conformance is decided by the structured HARD checks and deadlines above. A free-text
    // complaint that only restates a HARD event (live finding: the reviewer treated the canonical ROUTE
    // in the description as actual history and called the player's own actions a contradiction) is
    // ignored when that event is not yet due or is confirmed fulfilled in this reply.
    const about = [...pendingHardMap.values()].find((c) => (notDue.includes(c) || hardFulfilled.includes(c.event.id)) && refersToHard(`${v.code} ${v.detail}`, c.event.id, c.event.title, c.event.required_description || ''));
    if (about && !/without a credible cause/.test(v.detail)) { warnings.push(`reviewer violation restating HARD "${about.event.title}" ignored (${hardFulfilled.includes(about.event.id) ? 'fulfilled in this reply' : 'not yet due'}): ${v.detail.slice(0, 160)}`); continue; }
    violations.push(`Reviewer: ${v.detail}${v.quote ? ` ("${v.quote}")` : ''}`);
  }
  if (/\[CANON[ _]ENGINE|ACTUAL HISTORY|FUTURE OBLIGATIONS|"entity_id"|<\/?canon/i.test(text)) violations.push('The reply leaks internal engine labels/JSON into the narrative.');

  // ---- plan transitions ------------------------------------------------------------------------
  const enactedSteps: string[] = [];
  for (const s of ev.step_enactments || []) {
    const step = g.plan?.steps.find((x) => x.step_id === s.step_id);
    const occ = occByRef.get(s.occurrence_ref);
    if (!step || !occ || !hasQuote(s.quote)) { warnings.push(`step enactment ${s.step_id} ignored (unknown step/occurrence or invalid evidence)`); continue; }
    enactedSteps.push(step.step_id);
    const rec = occRecords.find((r) => r.eventOccurrenceIds.includes(occ.occurrenceId));
    if (rec) rec.enactedStepIds = [...(rec.enactedStepIds || []), step.step_id];
  }

  // ---- assemble records --------------------------------------------------------------------------
  if (runtimeEntities.length) {
    records.push({
      recordId: newId('rec'), kind: 'runtime_entity', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
      visibility: { mode: 'public', knower_ids: [] }, summary: `Introduced: ${runtimeEntities.map((r) => r.name).join(', ')}`, evidenceKind: 'direct', runtimeEntities,
    });
  }
  // chronological order of occurrences
  occRecords.sort((a, b) => a.storyTime.lo - b.storyTime.lo);
  records.push(...occRecords);
  // (told at the time of the scene: a flashback tells the past now)
  const told = flashback ? g.clockTick : Math.max(g.clockTick, sceneEnd.lo);
  for (const t of toldNow) records.push({
    recordId: newId('rec'), kind: 'world_event', storyTime: { lo: told, hi: told, precision: 'minute' }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
    visibility: { mode: 'public', knower_ids: [] }, summary: t.open ? `Made public: ${t.occ.title}` : `Told of "${t.occ.title}": ${t.who.map((p) => (entityKnown(p) && index.entityExists(p) ? index.entityName(p) : p)).join(', ')}`, evidenceKind: 'direct',
    learned: [{ occurrenceId: t.occ.occurrenceId, who: t.who, ...(t.open ? { public: true } : {}) }],
  });
  if (looseDeltas.length) {
    records.push({
      recordId: newId('rec'), kind: 'world_event', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: looseDeltas.map((x) => x.d), eventOccurrenceIds: [],
      visibility: { mode: 'public', knower_ids: [] }, summary: `Facts established in reply: ${looseDeltas.map((x) => `${x.d.entity_id}.${x.d.predicate}`).join(', ')}`, evidenceKind: 'direct',
    });
  }
  // ---- contacts that reached the player (narrative integration) ---------------------------------------
  for (const k of ev.contacts || []) {
    if (!hasQuote(k.quote)) { warnings.push(`contact "${(k.quote || '').slice(0, 40)}" ignored: evidence not found in text`); continue; }
    const actors = uniq((k.actors || []).map(resolveId).filter(Boolean) as Id[]).filter((a) => !isPC(a));
    let scopeKind = k.scope_kind, scopeRef = String(k.scope_ref || '').trim(), label = (k.scope_label || '').trim();
    if (scopeKind === 'event') { if (!pack.events.has(scopeRef)) { warnings.push(`contact "${k.quote.slice(0, 40)}": unknown event ${scopeRef}, kept as a storyline`); scopeKind = 'storyline'; label ||= scopeRef; } else label ||= pack.events.get(scopeRef)!.title; }
    else if (scopeKind === 'arc') { const a = pack.pack.arcs.find((x) => x.id === scopeRef); if (!a) { scopeKind = 'storyline'; label ||= scopeRef; } else label ||= a.title; }
    else if (scopeKind === 'faction') { const id = resolveId(scopeRef); if (!id) { scopeKind = 'storyline'; label ||= scopeRef; } else { scopeRef = id; label ||= index.entityName(id); } }
    else if (scopeKind === 'contact') { const c = index.state.contacts.find((x) => x.recordId === scopeRef); if (c) { scopeKind = c.scopeKind; scopeRef = c.scopeRef; label ||= c.scopeLabel; } else { scopeKind = 'storyline'; label ||= scopeRef; } }
    // live: the same matter filed once under its event and once as a free storyline ("追击欧莉安娜" for the event
    // "使徒十字篇：追击欧莉安娜"): a label naming one pack event or arc, or an earlier contact's matter, is filed there
    // a storyline ref an earlier contact already uses (the reviewer repeating its scope) stays that matter
    const same = scopeKind === 'storyline' ? index.state.contacts.find((c) => c.scopeKind === 'storyline' && c.scopeRef === scopeRef) : undefined;
    if (same) label = same.scopeLabel;
    else if (scopeKind === 'storyline') { const m = matchScope(pack, index.state.contacts, label || scopeRef); if (m) ({ scopeKind, scopeRef, label } = m); }
    if (scopeKind === 'storyline' && !same) { label ||= scopeRef || k.quote.slice(0, 40); scopeRef = String(label).normalize('NFKC').toLowerCase().replace(/[^a-z0-9㐀-鿿]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'storyline'; }
    // the offered suggestion is credited only when the contact is about the same thing
    const req = (g.required || []).find((o) => k.opportunity_id === o.id || reached(index.state, o, [{ scopeKind, scopeRef, actors }]));
    const opp = req ? req.id : g.offered && k.opportunity_id === g.offered.id && g.offered.scopeKind === scopeKind && g.offered.scopeRef === scopeRef ? g.offered.id : null;
    // the offered small job, delivered (about the same matter): it lapses at the start of the next day unless taken
    const job = !!g.offered?.sideJob && g.offered.scopeKind === scopeKind && g.offered.scopeRef === scopeRef;
    // whom of the player's characters it reached, when it carries out a suggestion made for one of the others
    const reachedWho = (req || (opp || job ? g.offered : null))?.forPlayer;
    records.push({
      recordId: newId('rec'), kind: 'world_contact', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
      visibility: { mode: 'public', knower_ids: [] }, summary: `Contact (${k.kind}) about ${label}: ${k.quote.slice(0, 120)}`, evidenceKind: 'direct',
      contact: { ...(reachedWho ? { who: reachedWho } : {}), scopeKind, scopeRef, scopeLabel: label.slice(0, 300), opportunityId: opp ?? (job ? g.offered!.id : null), contactKind: k.kind, actors, quote: k.quote.slice(0, 300), ...(job ? { sideJob: true, expires: Math.floor(sceneEnd.lo / 1440) * 1440 + 1440, job: g.offered!.contact.slice(0, 300) } : {}) },
    });
  }
  // ---- relations between two people (the player character like anyone), as this reply changes them --------------
  const evidence = (q?: string | null) => hasQuote(q) || quoteInText(q || '', g.userText || '');
  const relationDrafts: RecordDraft[] = [];
  // an id, a new_entities ref, or a name as written (a looser match would tie someone new to a known person)
  // (the player character by any of their names or by their id cut short, live "rt.player.神光爱丽丝" for
  // rt.player.神光爱丽丝.bc6a3c: whoIs)
  const relationRef = (x: string): Id | null => {
    if (refToId.has(x) || runtimeEntities.some((r) => r.id === x)) return resolveId(x);
    return index.whoOne(x, { text, extra: names, exact: true, readIds: true, at });
  };
  const isPerson = (id: Id) => (index.entityExists(id) ? index.entityKind(id) : runtimeEntities.find((r) => r.id === id)?.kind) === 'person';
  const said = (t: string) => normalizeName(g.userText || '').includes(normalizeName(t));
  // (the check is the kernel's, relating.ts: two known people, evidence, each form on the side of the one who uses
  // it. This game's part: the player character's forms are the player's own words, never the reply's — user: the GM
  // once had the player call 美琴 姐姐大人, 黑子's form, and must not make that a fact — so the player's message has
  // the term; and the player's own word for a form stands where the other side has the same term)
  const nameOf = (id: Id) => (index.entityExists(id) ? index.entityName(id) : runtimeEntities.find((x) => x.id === id)?.name || id);
  for (const r of relationChanges(ev.relations, {
    index, ref: relationRef, isPerson, name: nameOf, evidence, warn: (m) => warnings.push(m),
    notShown: (f) => (isPC(f.by)
      ? (said(f.term) || (f.use === 'dropped' && quoteInText(f.quote, g.userText || '')) ? null : "the player's message does not have it (the player character's forms are the player's own words)")
      : (hasQuote(f.quote) ? null : 'its quote is not in the reply')),
    own: (f) => isPC(f.by) && said(f.term),
    introduce: (name, bond) => {
      const nid = `rt.person.${slug(name)}.${newId('e').slice(2, 8)}`;
      runtimeEntities.push({ id: nid, name: name.slice(0, 100), aliases: [], kind: 'person', description: bond });
      refToId.set(name, nid);
      return nid;
    },
  })) {
    relationDrafts.push({
      recordId: newId('rec'), kind: 'relation', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
      visibility: { mode: 'public', knower_ids: [] }, summary: `Relation: ${nameOf(r.people[0])} – ${nameOf(r.people[1])}: ${r.ended ? 'ENDED: ' : ''}${r.bond || '(as before)'}`.slice(0, 300), evidenceKind: 'direct',
      relations: [{ people: r.people, bond: r.bond, views: r.views, ...(r.together ? { together: r.together } : {}), ...(r.ended ? { ended: true } : {}), quote: r.quote, source: 'play' }],
    });
  }
  // people first met here: introduced before their relations (when no other new entity made the record above)
  if (runtimeEntities.length && !records.some((r) => r.kind === 'runtime_entity')) records.push({
    recordId: newId('rec'), kind: 'runtime_entity', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
    visibility: { mode: 'public', knower_ids: [] }, summary: `Introduced: ${runtimeEntities.map((r) => r.name).join(', ')}`, evidenceKind: 'direct', runtimeEntities,
  });
  if (renames.length) records.push({
    recordId: newId('rec'), kind: 'runtime_entity', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
    visibility: { mode: 'public', knower_ids: [] }, summary: `Named: ${renames.map((r) => `${index.entityName(r.id)} is ${r.name}`).join(', ')}`, evidenceKind: 'direct', renames,
  });
  records.push(...relationDrafts);
  // ---- 战斗: states this reply changes, a fight it starts, and the reply held to the ruling (combat/review.ts) ----
  if (g.combat) {
    // the people a canon event brings into this reply (one it must show, or one it shows), who are not in the fight
    const storyPeople = uniq([...(g.chanceCompanions || []).map((c) => c.eventId), ...ev.occurrences.map((o) => o.pack_event_id).filter((x): x is Id => !!x)]
      .flatMap((e) => pack.events.get(e)?.entity_ids || [])).filter((id) => pack.entities.get(id)?.kind === 'person' && !g.combat!.fighters.includes(id) && !isPC(id));
    const cb = gateCombat(g.combat, ev, text, g.userText, (x) => relationRef(String(x)), sceneEnd, (w) => !!storyPeople.length && index.scanEntities(w).some((m) => storyPeople.includes(m.id)));
    records.push(...cb.records);
    violations.push(...cb.violations);
    warnings.push(...cb.warnings);
  }
  // ---- 主动敌对: grudges taken up and settled, a grudge acted on, and what was due came (hostility/review.ts) ----
  if (g.hostility) {
    const hs = gateHostility(g.hostility, ev, { index, text, userText: g.userText, resolve: (x) => relationRef(String(x)), isPerson, records, sceneEnd, draft: g.mode === 'draft' && !g.leap });
    records.push(...hs.records);
    violations.push(...hs.violations);
    warnings.push(...hs.warnings);
  }
  // ---- what people know about the player character, as this reply changes it --------------
  if (g.playerId) {
    for (const t of ev.player_knowers || []) {
      const name = String(t.who || '').trim();
      if (!name || !evidence(t.quote)) { warnings.push(`knower "${name || (t.quote || '').slice(0, 40)}" ignored: evidence not found in text`); continue; }
      const id = (t.existing_id ? resolveId(t.existing_id) : null) || resolveId(name);
      if (isPC(id)) continue;
      // several player characters: which of them it is about (default: the lead)
      const subject = pcs.length > 1 ? (((t as { player?: string }).player ? resolveId(String((t as { player?: string }).player)) : null)) : null;
      const about = String(t.about || '').trim().slice(0, 400);
      if (!about && !t.level) continue;
      const label = (id && index.entityExists(id) ? index.entityName(id) : runtimeEntities.find((r) => r.id === id)?.name) || name;
      records.push({
        recordId: newId('rec'), kind: 'player_tie', storyTime: { ...sceneEnd }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
        visibility: { mode: 'public', knower_ids: [] }, summary: `Who knows: ${label} — ${about}`.slice(0, 300), evidenceKind: 'direct',
        // (whom it is about is written down, one player character or several: the kernel's knowledge query lists it)
        tie: { who: id, name: label, level: t.level || 'identity', about, quote: t.quote.slice(0, 300), source: 'play', subject: pcs.length > 1 ? (isPC(subject) ? subject! : aboutWhom(`${about} ${t.quote}`)) : g.playerId },
      });
    }
  }
  // a required contact the reply leaves out (it may also show the player already in the event itself)
  if (g.mode === 'draft' && !g.leap) {
    const made = records.filter((r) => r.contact).map((r) => r.contact!);
    const inEvent = new Set(ev.occurrences.filter((o) => o.pack_event_id).map((o) => o.pack_event_id));
    for (const o of g.required || []) {
      if (made.some((m) => m.opportunityId === o.id) || reached(index.state, o, made) || (o.targetEventId && inEvent.has(o.targetEventId))) continue;
      violations.push(`The world must reach ${o.forPlayer ? `${index.entityName(o.forPlayer)} (a player character)` : 'the player character'} in this reply about "${o.scopeLabel}" (${o.requiredBasis || o.motivation}), but the reply does not show it: ${opportunityBy(index, o).join(', ')} reach them — ${o.contact} Wherever they are and whatever they are doing: after what the player does in this reply, or interrupting it when the matter begins first. Leave their answer to the player.`);
    }
  }
  const sceneEntities = uniq((ev.scene_entities || []).map(resolveId).filter(Boolean) as Id[]);
  const present = presentNow();
  const isPlace = (x: Id) => (index.entityExists(x) ? index.entityKind(x) === 'place' : runtimeEntities.some((r) => r.id === x && r.kind === 'place'));
  const places = uniq((ev.player_places || []).map((x) => resolveId(String(x || '').trim())).filter((x): x is Id => !!x && isPlace(x))).slice(0, 4);
  // ---- 约定: what someone undertakes for a later time, and what becomes of one that stands (arrangements/review.ts) ----
  const arranged: Arranged[] = [];
  let proposed: Proposal[] = [...(g.proposedBefore || [])];
  if (!g.leap && !flashback) {
    // Who is with the player character. A conversation: the reviewer's list of who is there as the reply ends, and
    // whoever acts in what this reply shows happening (a reviewer that leaves the list out must not turn a meeting
    // that took place into one that was missed) — who is there is read from the texts, and acting in them is the
    // reading there is. A scene whose people the program told: those it told, and whom the reply brings to them
    // (the reviewer's list: the program is asked about each, Ask who/here). Acting in such a scene is not being in
    // it: the program may have named someone as in reach who is somewhere else (toldKnown: a voice on the telephone,
    // someone behind a wall). What they do and say there is theirs — they speak for themselves, and may undertake
    // something — and it is no evidence of where they are: nothing that takes being there is settled by it.
    const acting = uniq(records.flatMap((r) => r.occurrences || []).filter((o) => (o.origin === 'gm' || o.origin === 'player') && !o.undated && o.time.hi >= g.clockTick).flatMap((o) => o.actors));
    const ar = gateArrangements(ev, { index, text, userText: g.userText || '', resolve: (x) => relationRef(String(x)), isPerson, isPlace,
      sceneEnd, calendar: pack.calendar, playerIds: g.playerIds || (g.playerId ? [g.playerId] : []), when: g.when || ((t) => formatTick(t)), together: uniq([...present, ...(g.toldWith || acting)]), acting, exact: g.toldWith !== undefined, at: sceneEndsAt(index, g.toldPlace, places), assents: g.assents, decides: !!g.decides && !g.accept, held: g.held, unsure: g.unsure, away: g.away, draft: g.mode === 'draft', open: g.proposedBefore });
    records.push(...ar.records);
    violations.push(...ar.violations);
    warnings.push(...ar.warnings);
    arranged.push(...ar.arranged);
    proposed = ar.proposed;
  }
  // live: 佐天 walked with the player from 08:35 to 09:20 and the reply went past 索绮特's 09:00 chance encounter
  // without it; it was then settled offscreen as if she had been elsewhere.
  if (g.mode === 'draft' && !flashback) {
    const shown = new Set(ev.occurrences.map((o) => o.pack_event_id).filter(Boolean));
    for (const c of g.chanceCompanions || []) {
      if (shown.has(c.eventId) || sceneEnd.lo < c.lo || !sceneEntities.includes(c.personId)) continue;
      (g.chanceBlocking === false ? warnings : violations).push(`"${c.title}" comes to ${c.who} without warning ${c.loose ? `by ${formatTick(c.lo)} (its exact time is not known)` : `at ${formatTick(c.lo)}`}, and ${c.who} is still with the player when this reply passes that time, but the reply does not show it: show it happening to both of them where they are, or end the reply before ${formatTick(c.lo)}.`);
    }
  }
  // Time frames: the frame the scene is in after this reply, when the reviewer names a known one (by id or name)
  // and it is not the current one. Without one, the place of the last beat the player character takes part in, when
  // that place belongs to a frame (or is a known place of the main frame). A flashback does not move the scene.
  let sceneFrame = flashback ? null : frameRef(g.pack, ev.scene_frame);
  if (!sceneFrame && !flashback && g.playerId && g.pack.frames.frames.size) {
    const fx = g.pack.frames;
    for (const o of ev.occurrences) {
      if (o.backstory || !hasQuote(o.quote) || !o.actors.map(resolveId).some((x) => x === g.playerId)) continue;
      const fr = (o.locations || []).map(resolveId).map((l) => (!l ? null : fx.placeFrame.get(l) || (g.pack.entities.get(l)?.kind === 'place' ? MAIN_FRAME : null))).find(Boolean);
      if (fr) sceneFrame = fr;
    }
  }
  // what the reading of the reply found is written down only of someone the review finds in the scene (here, part of
  // it, or in what happens in it): live, the reading took the reply's 「御坂美琴的妹妹」 — the goggled sister right there
  // — for 最后之作, who was nowhere near; the review's own finding (a newcomer who is someone known) always stands
  const inScene = new Set<Id>([...sceneEntities, ...present, ...places, ...records.flatMap((r) => (r.occurrences || []).flatMap((o) => [...o.actors, ...o.affected, ...o.locations])),
    ...stateClaims.map((c) => c.entity_id), ...[...refToId.values()]]);
  const fromReading = new Set(g.names || []);
  const named = namingRecord(names.filter((n) => entityKnown(n.id) && (!fromReading.has(n) || inScene.has(n.id))), { lo: sceneEnd.lo, hi: sceneEnd.lo, precision: sceneEnd.precision }, [], (id) => index.entityName(id), (id) => index.entityKind(id));
  if (named) records.push(named);
  const frameNow = g.index.state.sceneFrame?.frameId || MAIN_FRAME;
  if (sceneFrame && sceneFrame !== frameNow) {
    records.push({
      recordId: newId('rec'), kind: 'scene_frame', storyTime: { lo: sceneEnd.lo, hi: sceneEnd.lo, precision: sceneEnd.precision }, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
      visibility: { mode: 'public', knower_ids: [] }, summary: `The scene is now in ${sceneFrame === MAIN_FRAME ? 'the main frame' : g.pack.frames.frames.get(sceneFrame)!.name}`, evidenceKind: 'direct', frameId: sceneFrame,
    });
  }
  // 上帝模式 off: the player's acts are attempts, and the world keeps alive whom its fixed events still need (whatever
  // the reply records: an event's change, a fact of the reply, a state claim taken as a change)
  if (g.attempts) {
    const needed = keptNow(pack, index.state, g.clockTick, g.playerIds || (g.playerId ? [g.playerId] : []));
    const ended = new Map<Id, Kept>();
    for (const r of records) {
      // (the fixed event itself may be their death, or the thing's end)
      if (r.packEventId && pack.events.get(r.packEventId)?.classification === 'HARD') continue;
      for (const d of r.factsSetOrUnset) { const k = ends(needed, d); if (k) ended.set(k.who, k); }
    }
    // (a thing: the fact that says it is gone, set by the reply; what the prose shows without a fact is the
    // reviewer's kept_checks below)
    for (const k of ended.values()) if (k.as === 'being') violations.push(`${index.entityName(k.who)} is ended in this reply, but the world keeps it in being until the fixed event "${k.event.title}" (${formatTick(k.lo)}), which is about it: the player's act is an attempt. Write the attempt falling short of ending it by a concrete cause in the scene that fits; harm short of that can happen. Nobody in the story knows why.`);
    for (const k of ended.values()) {
      if (k.as !== 'alive') continue;
      const who = k.who;
      violations.push(`${index.entityName(who)} dies in this reply, but the world keeps them alive until the fixed event "${k.event.title}" (${formatTick(k.lo)}), in which they take part: the player's act is an attempt. Write the attempt falling short by a concrete cause in the scene that fits (someone arrives or steps in, they get away or are carried off, the blow misses or is not fatal), a cause outside the player character: they do what the player wrote with all they have, never giving up of their own accord; nobody in the story knows why.`);
    }
  }
  // 上帝模式 off: a thing a fixed event later is about is not ended before it (the reviewer says what the reply shows)
  if (g.attempts && g.keptThings?.length) for (const c of ev.kept_checks || []) {
    const k = g.keptThings[c.n - 1];
    if (!k || c.ended !== true) continue;
    if (!hasQuote(c.quote)) { warnings.push(`kept ${k.who} shown ended, without a quote of the reply: not held`); continue; }
    violations.push(`${index.entityName(k.who)} is ended in this reply ("${c.quote}"), but the world keeps it in being until the fixed event "${k.event.title}" (${formatTick(k.lo)}), which is about it: the player's act is an attempt. Write the attempt falling short of ending it by a concrete cause in the scene that fits; harm short of that can happen. Nobody in the story knows why.`);
  }
  // 上帝模式 off: what the player's message asserted is not so because it was written (live: the reviewer asked to
  // judge it sent back replies that did NOT take it as so; it now only says what each reply shows)
  if (g.attempts && g.asserted?.length) for (const c of ev.asserted_checks || []) {
    const said = g.asserted[c.n - 1];
    // (already: it was so before this message — the Persona, the world's facts, the story so far — and the reply only shows it)
    if (!said || c.shown_so !== true || c.by_attempt === true || c.already === true) continue;
    if (!hasQuote(c.quote)) { warnings.push(`asserted «${said}» shown so, without a quote of the reply: not held`); continue; }
    // the world's own doing: someone a fixed event has did not come to what was arranged (the reviewer says which
    // arrangement the statement is about; that someone does not come to it is the code's: live, a reply that showed
    // Mikoto kept away by the fight was sent back three times because the player had written that nobody came)
    if (c.not_coming && g.absent?.has(c.not_coming)) { warnings.push(`asserted «${said}» is the world as it is (who does not come to ${c.not_coming}): not held`); continue; }
    // what the reply shows is the player character's own act, authorized by words inside this very statement (an act
    // read as an assertion is at worst an attempt: live, "我坐在床上听着雨声发呆" was sent back as making the sitting so).
    // Not when the statement is only a part of the act's words ("满城的雪" of "我看着满城的雪"): that is the world it sees.
    const own = playerActions.find((p) => p.authorizedBy && (quoteInText(c.quote!, p.quote) || quoteInText(p.quote, c.quote!)) && quoteInText(p.authorizedBy.quote, said));
    if (own) { warnings.push(`asserted «${said}» shown as the player character's own act ("${own.quote}"): an attempt, not held`); continue; }
    // statements of the player character's own are no different (user, 2026-12-19: who the character is goes in the Persona)
    violations.push(`The reply makes «${said}» so because the player's message said it ("${c.quote}"), but the player's message establishes nothing of the world: it is what their character says, thinks and tries. Write the world as it was before the message — what the character does toward it is an attempt, and what they only state is not so (they may still say or believe it).`);
  }
  // What the host decides is not taken from the reply. Whatever way a change of such a fact came into this reply's
  // records (a transition, a state the reply presupposes and an event of it explains, a holder long unrecorded), it
  // comes out here as an ask: the host is asked, and establishes it itself. Up to here the reply was checked with its
  // own changes in place (what it shows coming about, it may go on to describe as so). The original story's own
  // outcomes, on an event this reply has happen, are the pack's and stay.
  if (g.owned?.size) for (const r of records) {
    const canon = r.packEventId ? pack.events.get(r.packEventId)?.outcomes || [] : [];
    const stays = (d: FactDelta) => !g.owned!.has(d.predicate) || canon.some((o) => deltaMeets(d, o));
    if (r.factsSetOrUnset.every(stays)) continue;
    for (const d of r.factsSetOrUnset.filter((x) => !stays(x))) {
      // (a "change" to what the fact already is asks nothing: live, "he pulls the key from his coat" filed as the key
      // coming to the one who had it)
      const cur = factAt(index.state, d.entity_id, d.predicate, { tick: Number.MAX_SAFE_INTEGER });
      if (d.op === 'unset' ? !cur.known : d.op === 'set' ? cur.known && cur.value !== undefined && valuesEqual(cur.value, d.value) : applyChange(cur.known ? cur.value : undefined, d) === 'same') continue;
      const change = askChange(d), key = JSON.stringify(change);
      if (asks.some((a) => 'change' in a && JSON.stringify(a.change) === key)) continue;
      const title = r.occurrences?.[0]?.title;
      asks.push({ change, quote: wordsOf.get(d) || looseDeltas.find((x) => x.d === d)?.quote || title || r.summary, ...(title ? { in: title } : {}) });
    }
    r.factsSetOrUnset = r.factsSetOrUnset.filter(stays);
    for (const o of r.occurrences || []) o.outcome = o.outcome.filter(stays);
  }
  // every record of this reply, held to the scene's reach (see `reach` above)
  const within = reach();
  if (within) for (let i = records.length - 1; i >= 0; i--) { const kept = confine(records[i], within, GAME_GRANTS); if (kept) records[i] = kept; else records.splice(i, 1); }
  const held = uniq(violations);
  return { violations: g.accept ? [] : held, ...(g.accept ? { waived: [...held, ...coverageGaps.map((x) => `Coverage gap: ${x}`)] } : {}), warnings, records, stateClaims: g.accept ? [] : stateClaims, playerActions, sceneEnd, flashback, sceneEntities, present, places, sceneFrame: sceneFrame && sceneFrame !== frameNow ? sceneFrame : null, enactedSteps, hardFulfilled, coverage, coverageGaps: g.accept ? [] : coverageGaps, runtimeEntities, asks, arranged, proposed };
}

/** A frame named by a model: its id, MAIN_FRAME, or its name (also the main frame's name); null for anything else. */
export function frameRef(pack: LoadedPack, ref: unknown): Id | null {
  if (typeof ref !== 'string' || !ref.trim() || !pack.frames.frames.size) return null;
  const r = ref.trim();
  if (r === MAIN_FRAME || pack.frames.frames.has(r)) return r;
  const n = normalizeName(r);
  if (pack.frames.mainName && normalizeName(pack.frames.mainName) === n) return MAIN_FRAME;
  for (const f of pack.frames.frames.values()) if (normalizeName(f.name) === n) return f.id;
  return null;
}
