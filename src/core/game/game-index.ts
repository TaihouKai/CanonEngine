// The index of a game on an original story's timeline: the kernel's index (world-query.ts) with what reads the history
// pack beside the world (its events and their windows, the stages of relations at events) and who the player
// characters are (the Persona reads among the records).
import { type AddressChange, type HistoryRecordView, type Id, type LedgerRecord, type Occurrence, type RelationBody, type RelationStage, type Viewing, normalizeName, projectRecords, WorldIndex } from '../kernel';
import { GAME_POLICY, gameEvent } from './knowing';
import type { LoadedPack } from './pack';
import { reduce, type WorldState } from './ledger';

/** A pair whose relation a settled event of the pack changes and the game has to work out (the original story's
 *  stage does not simply follow): the event went differently, or this game had already changed the pair, or an
 *  earlier change of the original story did not come about. change: what the original story changes there; address:
 *  how its forms of address change there (addressDelta). */
export interface RelationDue { people: [Id, Id]; eventId: Id; eventRecordId: string; change: string; address: { who: Id; address: AddressChange[] }[]; now: RelationBody | null }

/** How the forms of address change from one stage of the original story to the next (prev null: they meet — every
 *  form of the stage): each side's forms that are new or used otherwise, and the ones no longer used (dropped). */
export function addressDelta(prev: RelationStage | null, next: RelationStage): { who: Id; address: AddressChange[] }[] {
  const k = (t: string) => normalizeName(t);
  return next.views.map((v) => {
    const old = prev?.views.find((x) => x.who === v.who)?.address || [];
    const now = v.address || [];
    const changed: AddressChange[] = now.filter((f) => !old.some((o) => k(o.term) === k(f.term) && o.use === f.use && (o.when || '') === (f.when || '')));
    const dropped: AddressChange[] = old.filter((o) => !now.some((f) => k(f.term) === k(o.term))).map((o) => ({ term: o.term, use: 'dropped' }));
    return { who: v.who, address: [...changed, ...dropped] };
  }).filter((x) => x.address.length);
}

/** The player character's entity ids (integration.ts buildProfile names them so). */
export const PLAYER_PREFIX = 'rt.player.';

export interface CanonStatusView {
  packEventId: Id;
  title: string;
  classification: string;
  status: 'occurred' | 'diverged' | 'omitted' | 'pending' | 'future' | 'unresolved' | 'unscheduled';
  note: string;
}

/** The player characters of the records so far, the lead first (the latest Persona read's; the others: the latest
 *  seed of each key). */
function played(state: WorldState): Id[] {
  const seeds = [...state.records].reverse().filter((r) => r.kind === 'persona_seed' && (r.runtimeEntities || []).some((e) => e.id.startsWith(PLAYER_PREFIX)));
  const pc = (r: LedgerRecord) => r.runtimeEntities!.find((e) => e.id.startsWith(PLAYER_PREFIX))!.id;
  const seed = seeds.find((r) => !r.protagonist);
  const lead = seed ? pc(seed) : null;
  // the other player characters: the latest seed of each key
  const others = new Map<string, Id>();
  for (const r of seeds) if (r.protagonist && !others.has(r.protagonist)) others.set(r.protagonist, pc(r));
  return [...(lead ? [lead] : []), ...[...others.values()].reverse().filter((id) => id !== lead)];
}

export class GameIndex extends WorldIndex {
  declare readonly state: WorldState;
  /** The world as a history pack with its timeline. */
  readonly pack: LoadedPack;

  /** Those a person plays, the lead first (a name one of them shares with someone else is theirs); playerId: the
   *  lead, or null. */
  readonly playerId: Id | null;
  readonly playerIds: Id[];

  constructor(pack: LoadedPack, state: WorldState) {
    super(pack, state);
    this.pack = pack;
    this.playerIds = played(state);
    this.playerId = this.playerIds[0] ?? null;
  }

  /** The same game as some people have grounds to know it (kernel/knowing.ts): its ledger projected for them and
   *  reduced as a game's. What the original story fixes, and how its events were settled, is as it is. */
  override viewed(v: Viewing): GameIndex {
    const s = reduce(this.pack, projectRecords(this.state, v, GAME_POLICY, gameEvent));
    s.view = v;
    return new GameIndex(this.pack, s);
  }

  private views?: Map<Id, GameIndex>;
  /** The game as it concerns one of the player's characters: the same world, with only the decisions that one made
   *  and the contacts that reached that one (a record that names nobody is the lead's). The world's reaction is worked
   *  out for each of them apart, on this. With one character: this index itself. */
  forPlayer(id: Id): GameIndex {
    if (this.playerIds.length < 2 || !this.playerIds.includes(id)) return this;
    const had = (this.views ||= new Map()).get(id);
    if (had) return had;
    const lead = this.playerIds[0], mine = (w?: Id) => (w ?? lead) === id;
    const state: WorldState = { ...this.state, engagements: this.state.engagements.filter((e) => mine(e.who)), contacts: this.state.contacts.filter((c) => mine(c.who)) };
    const view = Object.create(this, { state: { value: state, enumerable: true }, views: { value: new Map([[id, null]]), writable: true } }) as GameIndex;
    view.views = new Map([[id, view]]);
    this.views.set(id, view);
    return view;
  }

  /** Whether this is a player character. */
  isPlayer(id: Id | null | undefined): boolean { return !!id && this.playerIds.includes(id); }

  /** Whether a name of someone is one the player character shares (神光爱丽丝 and 爱丽丝·异典 are both 「爱丽丝」) and the
   *  text names them by none of their own: then the text means the player character (live: 「爱丽丝低头看了看手里的
   *  枪」 was filed on 爱丽丝·异典). text: normalized. */
  playerByName(id: Id, text: string): boolean {
    const p = this.playerId;
    if (!p || id === p || !this.entityExists(p)) return false;
    const parts = (n: string) => [n, ...n.split(/[·・\s]/)].map(normalizeName).filter((k) => k.length >= 2);
    const mine = new Set(this.allNames(p).flatMap(parts));
    const theirs = this.allNames(id).flatMap(parts);
    return theirs.some((k) => mine.has(k)) && !theirs.some((k) => !mine.has(k) && text.includes(k));
  }

  protected override readAs(id: Id, text: string): Id { return this.playerByName(id, text) ? this.playerId! : id; }

  /** The record of something that happened, with the original event it is (when it is one). */
  override historyView(id: string, origin?: { y: number; m: number; d: number } | null): (HistoryRecordView & { packEventId?: Id }) | null {
    const v = origin === undefined ? super.historyView(id) : super.historyView(id, origin);
    return v && { ...v, packEventId: this.state.occurrences.get(id)?.packEventId };
  }

  /** The pairs whose relation these settled events of the pack change in a way this game has to work out: an event
   *  where a pair's original stage starts went differently, or it happened but the pair no longer follows the original
   *  stages (this game changed them, or an earlier stage's event went otherwise). Where the pair still follows them,
   *  the stage simply holds (relationNow); an event that did not happen changes nothing. */
  relationsDue(eventIds: Iterable<Id>): RelationDue[] {
    const out: RelationDue[] = [];
    for (const e of new Set(eventIds)) {
      const d = this.state.settled.get(e);
      if (!d || d.disposition === 'omitted') continue;
      for (const k of this.pack.relationsAt.get(e) || []) {
        const r = this.world.relations.get(k)!;
        const i = r.stages.findIndex((s) => s.from_event === e);
        const changes = this.relationChanges(k);
        if (changes.some((c) => c.event === e)) continue;
        if (d.disposition === 'occurred' && !changes.length && !this.canonLine(k).broken) continue;
        const now = this.relationNow(r.people[0], r.people[1]);
        const s = r.stages[i];
        out.push({ people: r.people, eventId: e, eventRecordId: d.recordId, change: s.why?.trim() || `they come to know each other: ${s.bond}`, address: addressDelta(i > 0 ? r.stages[i - 1] : null, s), now: now ? { bond: now.bond, views: now.views, ...(now.together ? { together: now.together } : {}), ...(now.ended ? { ended: true } : {}) } : null });
      }
    }
    return out;
  }

  resolveEventPhrase(phrase: string): { occurrenceIds: string[]; packEventIds: Id[] } {
    const k = normalizeName(phrase);
    const occ = new Set(this.phraseIndex.get(k) || []);
    const packEventIds = [...(this.pack.eventTitleIndex.get(k) || [])];
    if (!occ.size) for (const h of this.semanticSearch(phrase, 3, 2.0)) occ.add(h.occurrenceId);
    for (const pe of packEventIds) for (const o of this.state.occurrences.values()) if (o.packEventId === pe) occ.add(o.occurrenceId);
    return { occurrenceIds: [...occ], packEventIds };
  }

  /** Beats that show a canonical event under way without settling its result. */
  inProgressBeats(eventId: Id): Occurrence[] {
    if (this.state.settled.has(eventId)) return [];
    return [...this.state.occurrences.values()].filter((o) => o.inProgressOf === eventId).sort((a, b) => a.time.lo - b.time.lo);
  }

  /** After story: later developments of a settled event that its result does not include yet (重新分析 merges them). */
  afterStory(eventId: Id): Occurrence[] {
    const d = this.state.settled.get(eventId);
    if (!d) return [];
    const merged = new Set((d.occurrenceId && this.state.occurrences.get(d.occurrenceId)?.linkedFrom) || []);
    return [...this.state.occurrences.values()].filter((o) => o.afterOf === eventId && !merged.has(o.occurrenceId)).sort((a, b) => a.time.lo - b.time.lo);
  }

  canonStatus(eventId: Id, nowTick: number): CanonStatusView | null {
    const ev = this.pack.events.get(eventId);
    if (!ev) return null;
    const d = this.state.settled.get(eventId);
    const t = this.pack.timeIndex.find((x) => x.id === eventId);
    let status: CanonStatusView['status'];
    let note = '';
    if (d) {
      status = d.disposition;
      note = d.reason || '';
      const after = this.afterStory(eventId);
      if (after.length) note = `${note}${note ? '; ' : ''}after story (later developments): ${after.map((o) => o.title).join('; ')}`.slice(0, 600);
    } else if (!t) {
      status = 'unscheduled';
      note = 'unknown-time background reference; never automatically scheduled or treated as accomplished';
    } else if (t.lo > nowTick) {
      status = 'future';
      note = 'not yet due; NOT accomplished history';
    } else if (t.hi >= nowTick) {
      status = 'pending';
      const beats = this.inProgressBeats(eventId);
      note = beats.length ? `UNDER WAY in this branch (${beats.map((o) => o.title).join('; ')}); its result is not settled yet` : 'window open; not yet occurred in this branch';
    } else {
      status = 'unresolved';
      note = 'window passed without a recorded disposition; it is closed from actual play at the next story-time advance';
    }
    return { packEventId: eventId, title: ev.title, classification: ev.classification, status, note };
  }
}
