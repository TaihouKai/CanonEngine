// Actual-history retrieval (causal OR mentioned) and independent entity/scene state queries.
// Lookups never traverse the Hard graph and never depend on anchor relevance.
import type { AddressChange, FactValue, Id, LedgerRecord, Occurrence, RelationChange, RelationStage, RelationView, StoryTime } from './types';
import type { World } from './world';
import { normalizeName, pairKey } from './values';
import type { Checkpoint, KernelState, OccurrenceEntry } from './reducer';
import { applyKernel, emptyKernelState, factAt, factKey, factHistory } from './reducer';
import { isPublic, knowersOf, projectRecords, type Viewing } from './knowing';
import { formatStoryTime, formatTick, occurrenceTime } from './time';
import { deltaText } from './delta';
import { mergeAddress } from './address';
import { NAMED_KINDS, nameKey, namesAt, type NameDenied, type NameNow } from './names';
import type { NameBinding } from './types';

/** A relation in force (WorldIndex.relationNow): the whole of it, as this game has it now. source: where its last
 *  change came from (pack: the original story's own stage, nothing in this game changed the pair). */
export interface RelationNow {
  people: [Id, Id]; bond: string; views: RelationView[]; together?: string; ended?: boolean;
  since: number | null; source: 'pack' | RelationChange['source'];
}

/** A relation as it stands: what the changes are merged into. */
export interface RelationBody { bond: string; views: RelationView[]; together?: string; ended?: boolean }

/** A change merged into the relation it changes, part by part: what the change gives replaces that part, what it
 *  leaves out stays (the other side, how they are together); the forms of address are merged form by form
 *  (mergeAddress). The Persona and the user in the panel say the whole relation (it replaces the one there); removed
 *  takes the relation out. */
export function mergeRelation(base: RelationBody | null, c: Pick<RelationChange, 'bond' | 'views' | 'together' | 'ended' | 'removed' | 'source'>): RelationBody | null {
  if (c.removed) return null;
  if (c.source === 'persona' || c.source === 'ui' || !base) {
    const views = c.views.map((v) => { const address = mergeAddress([], v.address); return { who: v.who, ...(address.length ? { address } : {}), sees: v.sees }; });
    return { bond: c.bond, views, ...(c.together ? { together: c.together } : {}), ...(c.ended ? { ended: true } : {}) };
  }
  const views: RelationView[] = base.views.map((v) => ({ ...v }));
  for (const v of c.views) {
    const i = views.findIndex((x) => x.who === v.who);
    const address = mergeAddress(views[i]?.address, v.address);
    const merged = { who: v.who, ...(address.length ? { address } : {}), sees: v.sees || views[i]?.sees || '' };
    if (i < 0) views.push(merged); else views[i] = merged;
  }
  const together = c.together || base.together;
  return { bond: c.bond || base.bond, views, ...(together ? { together } : {}), ...(c.ended ? { ended: true } : {}) };
}


export interface HistoryRecordView {
  occurrenceId: string;
  title: string;
  status: 'occurred';
  account: string;
  time: string;
  timeTicks: StoryTime;
  origin: string;
  actors: string[];
  affected: string[];
  locations: string[];
  outcome: string[];
  /** restricted: not public — that it is why is known only to those who know of both, and `both` names them (none:
   *  nobody has the two together). */
  causes: { occurrenceId: string; title: string; restricted?: true; both?: string[] }[];
  consequences: { occurrenceId: string; title: string }[];
  laterChanges: string[];
  visibility: string;
  evidence: { messageId: string; quote: string }[];
}

export interface EntityStateView {
  entityId: Id;
  name: string;
  kind: string;
  /** restricted: what made it so is an event that is not public (its own record says who knows of it). */
  facts: { predicate: Id; value: FactValue; display: string; since: string; supportRecordId?: string; support: string; restricted?: true }[];
  unknown: Id[];
  uncertain: string[];
  /** The places it is part of, the nearest first (a place's `within`), each with what is so of it. */
  parents: { parentId: Id; parentName: string; parentFacts: string[] }[];
  historyOccurrenceIds: string[];
}

function tokens(text: string): string[] {
  const s = String(text || '').normalize('NFKC').toLowerCase();
  const out: string[] = [];
  for (const w of s.match(/[a-z0-9]+/g) || []) if (w.length > 1 && !STOP.has(w)) out.push(w);
  const cjk = s.replace(/[^㐀-鿿぀-ヿ]/g, ' ');
  for (const seg of cjk.split(/\s+/)) {
    if (!seg) continue;
    if (seg.length === 1) out.push(seg);
    for (let i = 0; i + 1 < seg.length; i++) out.push(seg.slice(i, i + 2));
  }
  return out;
}
const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'and', 'or', 'in', 'on', 'at', 'by', 'for', 'with', 'is', 'was', 'were', 'be', 'it', 'that', 'this', 'as', 'from', 'his', 'her', 'their', 'you', 'your', 'i', 'my', 'me', 'we', 'our']);

/** Longest entity description given to an analysis step (pack descriptions are one sentence). */
export const ENTITY_NOTE_CHARS = 160;

export class WorldIndex {
  /** The world the state is about. */
  readonly world: World;
  readonly state: KernelState;
  private byEntity = new Map<Id, Set<string>>();
  private reverseCauses = new Map<string, Set<string>>();
  protected phraseIndex = new Map<string, Set<string>>();
  private docTokens = new Map<string, Map<string, number>>();
  private df = new Map<string, number>();
  private runtimeAlias = new Map<string, Id[]>();
  /** Whom a name of `id` found in a text means: that one. A layer above may read it as someone else (a game: a name
   *  the player character shares with someone, in a text that names that one by nothing of their own). text:
   *  normalized. */
  protected readAs(id: Id, _text: string): Id { return id; }
  private names: { now: Map<string, NameNow>; denied: Map<string, NameDenied> };

  constructor(world: World, state: KernelState) {
    this.world = world;
    this.state = state;
    for (const o of state.occurrences.values()) this.indexOccurrence(o);
    for (const re of state.runtimeEntities.values()) {
      for (const a of [re.name, re.id, ...re.aliases]) {
        const k = normalizeName(a);
        if (!k) continue;
        this.runtimeAlias.set(k, [...(this.runtimeAlias.get(k) || []), re.id]);
      }
    }
    this.names = namesAt(this.namedOnly(), state.clock.lo, world.calendar.scene);
  }

  /** The same world as some people have grounds to know it (knowing.ts): the ledger projected for them and reduced
   *  like any ledger, so that everything this index answers is answered from what they have grounds for. A layer
   *  above that keeps more in its state folds its own (GameIndex). */
  viewed(v: Viewing): WorldIndex {
    const s = emptyKernelState(this.world);
    for (const r of projectRecords(this.state, v)) applyKernel(s, r);
    s.view = v;
    return new WorldIndex(this.world, s);
  }

  /** Those with grounds to know of an event now, as this index has them: everyone, or these (in a projection, those
   *  of the people it is for). */
  knowersNow(o: OccurrenceEntry): 'public' | Id[] {
    const k = knowersOf(o, this.state.clock.hi), as = this.state.view?.as;
    return k === 'public' || !as ? k : k.filter((x) => as.includes(x));
  }

  /** The 称呼 entries of the kinds the table holds (names.ts NAMED_KINDS). */
  private namedOnly() {
    return (this.state.names || []).filter((n) => NAMED_KINDS.has(this.entityKind(n.id)));
  }

  private indexOccurrence(o: OccurrenceEntry) {
    for (const e of [...o.actors, ...o.affected, ...o.locations]) {
      if (!this.byEntity.has(e)) this.byEntity.set(e, new Set());
      this.byEntity.get(e)!.add(o.occurrenceId);
    }
    for (const c of o.causes) {
      if (!this.reverseCauses.has(c)) this.reverseCauses.set(c, new Set());
      this.reverseCauses.get(c)!.add(o.occurrenceId);
    }
    for (const p of [o.title, ...o.refPhrases]) {
      const k = normalizeName(p);
      if (!k) continue;
      if (!this.phraseIndex.has(k)) this.phraseIndex.set(k, new Set());
      this.phraseIndex.get(k)!.add(o.occurrenceId);
    }
    const names = [...o.actors, ...o.affected, ...o.locations].map((id) => this.allNames(id).join(' ')).join(' ');
    const tf = new Map<string, number>();
    for (const t of tokens(`${o.title} ${o.account} ${o.refPhrases.join(' ')} ${names}`)) tf.set(t, (tf.get(t) || 0) + 1);
    this.docTokens.set(o.occurrenceId, tf);
    for (const t of tf.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
  }

  entityName(id: Id): string {
    return this.world.entities.get(id)?.name || this.state.runtimeEntities.get(id)?.name || id;
  }

  /** The short description of an entity (the pack's static description, or a runtime entity's), for analysis
   *  inputs; '' when there is none. */
  entityNote(id: Id): string {
    const d = this.world.entities.get(id)?.static_description ?? this.state.runtimeEntities.get(id)?.description ?? '';
    const t = String(d).replace(/\s+/g, ' ').trim();
    return t.length > ENTITY_NOTE_CHARS ? `${t.slice(0, ENTITY_NOTE_CHARS - 1)}…` : t;
  }

  allNames(id: Id): string[] {
    const e = this.world.entities.get(id);
    if (e) return [e.name, ...e.aliases];
    const r = this.state.runtimeEntities.get(id);
    return r ? [r.name, ...r.aliases] : [id];
  }

  /** How far a pair follows the original story's stages in this branch (records before sequence `beforeSeq` only;
   *  none: all): the stages in order, each once its from_event has occurred (the first, from_event null, from the
   *  start). An event of a stage that went differently or did not happen breaks the line: the original stages after
   *  it no longer simply follow (broken). index -1: no stage reached. */
  protected canonLine(k: string, beforeSeq = Infinity): { index: number; since: number | null; broken: boolean } {
    const r = this.world.relations.get(k);
    let index = -1, since: number | null = null;
    if (!r) return { index, since, broken: false };
    for (let i = 0; i < r.stages.length; i++) {
      const s = r.stages[i];
      if (s.from_event === null) { if (i === 0) index = 0; continue; }
      const d = this.state.settled.get(s.from_event);
      if (!d || d.seq >= beforeSeq) continue;
      if (!d.happened) return { index, since, broken: true };
      index = i; since = d.tick;
    }
    return { index, since, broken: false };
  }

  /** This game's changes of a pair, in record order (one that answered an event whose result was since replaced is
   *  no longer one). */
  protected relationChanges(k: string) {
    return this.state.relations.filter((c) => pairKey(c.people[0], c.people[1]) === k
      && (!c.event || this.state.settled.get(c.event)?.recordId === c.eventRecord));
  }

  /** The relation in force between two people in this branch. It starts as the original story has it (the pack's
   *  stages, as far as they follow here: canonLine) and, from this game's first change of the pair on, is that stage
   *  with each change merged into it (mergeRelation) — the original stages after that no longer apply by themselves
   *  (what an event of theirs does to the pair is worked out then: relationsDue). null: they do not know each other.
   *  since: the story time of the last change (null: the story start). */
  relationNow(a: Id, b: Id): RelationNow | null {
    const k = pairKey(a, b);
    const r = this.world.relations.get(k);
    const stage = (i: number): RelationBody | null => (r && i >= 0 ? { bond: r.stages[i].bond, views: r.stages[i].views, ...(r.stages[i].together ? { together: r.stages[i].together } : {}) } : null);
    const changes = this.relationChanges(k);
    if (!changes.length) {
      const line = this.canonLine(k);
      const body = stage(line.index);
      return body ? { people: r!.people, ...body, since: line.since, source: 'pack' } : null;
    }
    const line = this.canonLine(k, changes[0].seq);
    let body = stage(line.index);
    for (const c of changes) body = mergeRelation(body, c);
    const last = changes[changes.length - 1];
    return body ? { people: r?.people || last.people, ...body, since: last.tick, source: last.source } : null;
  }

  /** Everyone someone has a relation with now (pack pairs and the changes play made), by id. */
  relationsOf(id: Id): { other: Id; rel: RelationNow }[] {
    const others = new Set<Id>();
    for (const k of this.world.relationsOf.get(id) || []) { const [x, y] = k.split('|'); others.add(x === id ? y : x); }
    for (const c of this.state.relations) if (c.people.includes(id)) others.add(c.people[0] === id ? c.people[1] : c.people[0]);
    return [...others].map((other) => ({ other, rel: this.relationNow(id, other) })).filter((x): x is { other: Id; rel: RelationNow } => !!x.rel);
  }

  entityExists(id: Id): boolean {
    return this.world.entities.has(id) || this.state.runtimeEntities.has(id);
  }

  entityKind(id: Id): string {
    return this.world.entities.get(id)?.kind || this.state.runtimeEntities.get(id)?.kind || 'other';
  }

  /** The place a place is part of (its `within`, in the world's definition or the entry that brought it in). */
  placeWithin(id: Id): Id | null {
    const w = this.world.entities.get(id)?.within ?? this.state.runtimeEntities.get(id)?.within;
    return w && w !== id && this.entityExists(w) && this.entityKind(w) === 'place' ? w : null;
  }
  /** The places a place is part of, the nearest first. */
  placesAround(id: Id): Id[] {
    const out: Id[] = [];
    for (let p = this.placeWithin(id); p && p !== id && !out.includes(p); p = this.placeWithin(p)) out.push(p);
    return out;
  }
  private partsOf: Map<Id, Id[]> | null = null;
  /** The places that are part of a place, at any depth (its rooms, and what is in them). */
  placesInside(id: Id): Id[] {
    if (!this.partsOf) {
      this.partsOf = new Map();
      for (const e of [...this.world.entities.values(), ...this.state.runtimeEntities.values()]) {
        const w = this.placeWithin(e.id);
        if (w) this.partsOf.set(w, [...(this.partsOf.get(w) || []), e.id]);
      }
    }
    const out: Id[] = [];
    for (let todo = [...(this.partsOf.get(id) || [])]; todo.length;) {
      const p = todo.shift()!;
      if (p === id || out.includes(p)) continue;
      out.push(p);
      todo.push(...(this.partsOf.get(p) || []));
    }
    return out;
  }
  /** Whether being at `at` is being at `place`: the same place, or a part of it. */
  isAt(at: Id, place: Id): boolean { return at === place || this.placesAround(at).includes(place); }

  /** Exact identity resolution through names/aliases/ids; collisions are reported as ambiguous. */
  resolveEntity(phrase: string): { ids: Id[]; ambiguous: boolean } {
    const k = normalizeName(phrase);
    const ids = [...new Set([...(this.world.aliasIndex.get(k) || []), ...(this.runtimeAlias.get(k) || [])])];
    if (ids.length) return { ids, ambiguous: ids.length > 1 };
    // containment match on names (e.g. "the Old Market's stalls" -> old-market)
    const hits: Id[] = [];
    const all = [...this.world.entities.values()].map((e) => ({ id: e.id, names: [e.name, ...e.aliases] }))
      .concat([...this.state.runtimeEntities.values()].map((e) => ({ id: e.id, names: [e.name, ...e.aliases] })));
    for (const e of all) {
      if (e.names.some((n) => { const nn = normalizeName(n); return nn.length >= 2 && (k.includes(nn) || (k.length >= 3 && nn.includes(k))); })) hits.push(e.id);
    }
    return { ids: hits, ambiguous: hits.length > 1 };
  }

  /** Find entity mentions inside free text (deterministic name/alias scan, and the words of 称呼 in force). A mention
   *  by a name read as someone else (readAs) is that one. */
  scanEntities(text: string): { id: Id; phrase: string }[] {
    const norm = normalizeName(text);
    const found = new Map<Id, string>();
    const consider = (id: Id, names: string[]) => {
      for (const n of names) {
        const nn = normalizeName(n);
        if (nn.length >= 2 && norm.includes(nn)) { const to = this.readAs(id, norm); if (!found.has(to)) found.set(to, n); return; }
      }
    };
    for (const e of this.world.entities.values()) consider(e.id, [e.name, ...e.aliases]);
    for (const e of this.state.runtimeEntities.values()) consider(e.id, [e.name, ...e.aliases]);
    for (const n of this.names.now.values()) if (n.key.length >= 2 && norm.includes(n.key) && this.entityExists(n.id) && !found.has(n.id)) found.set(n.id, n.words);
    return [...found].map(([id, phrase]) => ({ id, phrase }));
  }

  /** 称呼 as they stand at a story time (now, or later: a text that moves time on). */
  private namesTable(at?: number): { now: Map<string, NameNow>; denied: Map<string, NameDenied> } {
    if (at === undefined || at <= this.state.clock.lo) return this.names;
    if (this.namesLater?.at !== at) this.namesLater = { at, table: namesAt(this.namedOnly(), at, this.world.calendar.scene) };
    return this.namesLater.table;
  }
  private namesLater: { at: number; table: { now: Map<string, NameNow>; denied: Map<string, NameDenied> } } | null = null;

  /** 称呼 in force now (names.ts): whom words of the story mean, the newest first. */
  namesNow(): NameNow[] {
    return [...this.names.now.values()].sort((a, b) => b.last - a.last);
  }

  /** The words the player said are not someone (and the text may not give them back). */
  namesDenied(): NameDenied[] {
    return [...this.names.denied.values()];
  }

  /** Whether the words are a name of theirs (as written: their name or an alias). */
  isNameOf(words: string, id: Id): boolean {
    const k = normalizeName(words);
    return !!k && this.allNames(id).some((n) => normalizeName(n) === k);
  }

  /** Whether the player said these words are not this one. */
  nameDenied(words: string, id: Id): boolean {
    return this.names.denied.has(`${nameKey(words)}|${id}`);
  }


  /** Whom some words of the story mean: the one place a step looks them up (an id, a reference, a name a model wrote).
   *  - an id is itself (a runtime id cut short, the one it starts);
   *  - words of 称呼 in force (this turn's own first: `extra`, what the steps before found in the same text) are whom
   *    they were found to mean;
   *  - else by name (resolveEntity; exact: names only, no containment), leaving out whom the player said the words are
   *    not, each read through readAs (on the text the words are from and the words themselves).
   *  kind: only entities of that kind. readIds: an id a model gave for words of the text is read like a name (readAs): for the analysis of a text, never for a closed list of ids. at: the story time the text is at, when
   *  later than now (a reply or message that moves time on: words of the table unused since then are over). More than
   *  one id: the words fit several. */
  whoIs(words: unknown, o: { text?: string; extra?: readonly NameBinding[]; exact?: boolean; kind?: string; readIds?: boolean; at?: number } = {}): Id[] {
    const w = String(words ?? '').trim();
    if (!w) return [];
    const fit = (id: Id) => !o.kind || this.entityKind(id) === o.kind;
    if (this.entityExists(w)) { const id = o.readIds ? this.readAs(w, normalizeName(o.text || '')) : w; return fit(id) ? [id] : []; }
    if (/^rt\.\S{6,}$/.test(w)) {
      const cut = [...this.state.runtimeEntities.keys()].filter((id) => id.startsWith(w));
      if (cut.length === 1) return fit(cut[0]) ? cut : [];
    }
    const k = normalizeName(w);
    if (!k) return [];
    const table = this.namesTable(o.at);
    const extra = (o.extra || []).filter((n) => !n.removed && nameKey(n.words) === k && !table.denied.has(`${k}|${n.id}`));
    const bound = table.now.get(k);
    const byWords = bound?.source === 'ui' ? bound.id : extra.length ? extra[extra.length - 1].id : bound?.id;
    if (byWords) return fit(byWords) ? [byWords] : [];
    const plain = normalizeName(`${o.text || ''} ${w}`);
    const named = o.exact ? [...new Set([...(this.world.aliasIndex.get(k) || []), ...(this.runtimeAlias.get(k) || [])])] : this.resolveEntity(w).ids;
    // (read as someone else, unless the words were said not to be that one)
    const ids = [...new Set(named.map((id) => { const to = this.readAs(id, plain); return to !== id && table.denied.has(`${k}|${to}`) ? id : to; }))];
    return ids.filter((id) => fit(id) && !table.denied.has(`${k}|${id}`));
  }

  /** The one entity the words mean, or null (none, or several). */
  whoOne(words: unknown, o: Parameters<WorldIndex['whoIs']>[1] = {}): Id | null {
    const ids = this.whoIs(words, o);
    return ids.length === 1 ? ids[0] : null;
  }

  /** Lexical-semantic candidate search over occurrence accounts/evidence (CJK bigrams + words, IDF). */
  semanticSearch(text: string, k = 5, minScore = 1.2): { occurrenceId: string; score: number }[] {
    const q = new Set(tokens(text));
    const N = Math.max(1, this.docTokens.size);
    const scores: { occurrenceId: string; score: number }[] = [];
    for (const [id, tf] of this.docTokens) {
      let s = 0;
      for (const t of q) if (tf.has(t)) s += Math.log(1 + N / (this.df.get(t) || 1));
      if (s >= minScore) scores.push({ occurrenceId: id, score: s });
    }
    return scores.sort((a, b) => b.score - a.score).slice(0, k);
  }

  occurrencesForEntity(id: Id): string[] {
    return [...(this.byEntity.get(id) || [])];
  }

  /** Transitive supported causes (and optionally consequences) of the given occurrences. */
  causalClosure(ids: string[], { consequences = false, maxNodes = 200, maxDepth = Infinity } = {}): string[] {
    // breadth-first, so a depth limit keeps the nearest causes
    const seen = new Set<string>();
    let level = [...ids];
    for (let depth = 0; level.length && seen.size < maxNodes && depth <= maxDepth; depth++) {
      const next: string[] = [];
      for (const id of level) {
        if (seen.has(id) || seen.size >= maxNodes) continue;
        seen.add(id);
        const o = this.state.occurrences.get(id);
        if (!o) continue;
        for (const c of o.causes) if (!seen.has(c)) next.push(c);
        if (consequences) for (const c of this.reverseCauses.get(id) || []) if (!seen.has(c)) next.push(c);
      }
      level = next;
    }
    return [...seen];
  }

  /** Records that established the current values of an entity's facts (state-support causal history). */
  supportingOccurrences(entityId: Id, cp?: Checkpoint): string[] {
    const out = new Set<string>();
    for (const k of this.state.facts.keys()) {
      if (!k.startsWith(entityId + '|')) continue;
      const pred = k.slice(entityId.length + 1);
      const f = factAt(this.state, entityId, pred, cp);
      if (!f.supportRecordId) continue;
      const rec = this.state.recordById.get(f.supportRecordId);
      for (const oid of rec?.eventOccurrenceIds || []) out.add(oid);
    }
    return [...out];
  }

  historyView(id: string, origin: { y: number; m: number; d: number } | null = this.world.calendar.origin): HistoryRecordView | null {
    const o = this.state.occurrences.get(id);
    if (!o) return null;
    const rec = this.state.recordById.get(o.recordId);
    const later: string[] = [];
    // Only the latest change per fact (plus how many came before it): a frequently changing fact such as
    // a location would otherwise repeat its whole movement log on every record that once set it.
    for (const d of o.outcome) {
      const after = factHistory(this.state, d.entity_id, d.predicate).filter((t) => t.seq > o.seq);
      const t = after[after.length - 1];
      if (!t) continue;
      const r = this.state.recordById.get(t.recordId);
      const earlier = after.length > 1 ? ` [after ${after.length - 1} earlier change${after.length > 2 ? 's' : ''}]` : '';
      // (what made it: by its words; an event that is not public is said to be so — its own record says who knows)
      const made = (r?.eventOccurrenceIds || []).map((e) => this.state.occurrences.get(e)).find(Boolean);
      later.push(`${this.entityName(d.entity_id)}.${d.predicate} -> ${t.op === 'set' ? JSON.stringify(t.value) : 'UNKNOWN'} at ${formatTick(t.tick, origin, this.world.calendar)} (${r?.summary || t.recordId}${made && !isPublic(made, this.state.clock.hi) ? '; not public' : ''})${earlier}`);
    }
    return {
      occurrenceId: o.occurrenceId,
      title: o.title,
      status: 'occurred',
      account: o.account,
      time: occurrenceTime(o, origin, 'en', this.world.calendar),
      timeTicks: o.time,
      origin: o.origin,
      actors: o.actors.map((x) => this.entityName(x)),
      affected: o.affected.map((x) => this.entityName(x)),
      locations: o.locations.map((x) => this.entityName(x)),
      outcome: o.outcome.map((d) => deltaText(d, (x) => (this.entityExists(x) ? this.entityName(x) : x))),
      causes: o.causes.map((c) => {
        const co = this.state.occurrences.get(c);
        if (!co || isPublic(co, this.state.clock.hi)) return { occurrenceId: c, title: co?.title || c };
        // (who knows that it is why: whoever knows of the two — not everyone who knows of what came of it)
        const of = this.knowersNow(co) as Id[], here = this.knowersNow(o);
        return { occurrenceId: c, title: co.title, restricted: true as const, both: (here === 'public' ? of : of.filter((x) => here.includes(x))).map((x) => this.entityName(x)) };
      }),
      consequences: [...(this.reverseCauses.get(id) || [])].map((c) => ({ occurrenceId: c, title: this.state.occurrences.get(c)?.title || c })),
      laterChanges: later,
      // who has grounds to know of it now (knowing.ts): not the list it was written with
      visibility: ((k) => (k === 'public' ? 'public' : (o.visibility.mode === 'public' ? 'restricted' : o.visibility.mode) + (k.length ? ` (known to: ${k.map((x) => this.entityName(x)).join(', ')})` : '')))(this.knowersNow(o)),
      evidence: (rec?.sourceRefs || []).flatMap((s) => s.spans.map((sp) => ({ messageId: s.messageId, quote: sp.quote }))),
    };
  }

  entityState(entityId: Id, cp?: Checkpoint, depth = 0): EntityStateView {
    const facts: EntityStateView['facts'] = [];
    const uncertain: string[] = [];
    const seenPreds = new Set<string>();
    for (const k of this.state.facts.keys()) {
      if (!k.startsWith(entityId + '|')) continue;
      const pred = k.slice(entityId.length + 1);
      seenPreds.add(pred);
      const f = factAt(this.state, entityId, pred, cp);
      for (const u of f.uncertain) uncertain.push(`${pred} may change to ${JSON.stringify(u.value)} within ${formatTick(u.tick, this.world.calendar.origin, this.world.calendar)}–${formatTick(u.tickHi, this.world.calendar.origin, this.world.calendar)}`);
      if (!f.known) continue;
      const rec = f.supportRecordId ? this.state.recordById.get(f.supportRecordId) : undefined;
      facts.push({
        predicate: pred,
        value: f.value!,
        display: Array.isArray(f.value) ? f.value.map((x) => this.entityName(x)).join(', ') : this.world.predicates.get(pred)?.value_type === 'entity_ref' ? this.entityName(String(f.value)) : String(f.value),
        since: formatTick(f.validFrom!, this.world.calendar.origin, this.world.calendar),
        supportRecordId: f.supportRecordId,
        support: rec ? rec.summary : '',
        ...((rec?.eventOccurrenceIds || []).some((e) => { const o = this.state.occurrences.get(e); return !!o && !isPublic(o, this.state.clock.hi); }) ? { restricted: true as const } : {}),
      });
    }
    // Relevant predicates with no established value stay explicit UNKNOWN.
    const unknown: Id[] = [];
    const kind = this.entityKind(entityId);
    for (const p of this.world.predicates.values()) {
      if (seenPreds.has(p.id)) continue;
      if (this.predicateRelevantForKind(p.id, kind)) unknown.push(p.id);
    }
    // (what it lies in is the world's to say — a place's `within` — not guessed from what a fact is called)
    const parents: EntityStateView['parents'] = depth > 0 ? [] : this.placesAround(entityId).map((w) => {
      const ps = this.entityState(w, cp, depth + 1);
      return { parentId: w, parentName: ps.name, parentFacts: ps.facts.map((x) => `${x.predicate}=${x.display}`) };
    });
    return {
      entityId,
      name: this.entityName(entityId),
      kind,
      facts,
      unknown,
      uncertain,
      parents,
      historyOccurrenceIds: this.occurrencesForEntity(entityId),
    };
  }

  private predicateRelevantForKind(pred: Id, kind: string): boolean {
    // Predicates used anywhere for entities of the same kind are relevant to this entity.
    for (const [k] of this.state.facts) {
      const ent = k.slice(0, k.indexOf('|'));
      const p = k.slice(k.indexOf('|') + 1);
      if (p === pred && this.entityKind(ent) === kind) return true;
    }
    return false;
  }

  factKeyExists(entity: Id, predicate: Id): boolean {
    return this.state.facts.has(factKey(entity, predicate));
  }
}
