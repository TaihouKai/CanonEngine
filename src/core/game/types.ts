// What a history pack and a game on its timeline add to the general engine's types (../kernel/types.ts): the pack's
// events, arcs and edges, and the fields a game's records carry beside the kernel's (the disposition of an original
// event, the player's decisions, contacts, the combat changes). Runtime schemas: docs/RUNTIME_SCHEMAS.md.
import type { AbilityPart, CombatStyleVersion, Fact, FactValue, Id, PackSetting, PackEntity, PackFrame, PackPredicate, PackRelation, PackTime, Until, Visibility } from '../kernel';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { fact: Fact }
  | { occurred: Id };
export interface PackEvent {
  /** summary: the event as text (a structured summary is rendered into it at import); sections: the structured
   *  summary itself (null for an older pack that gives plain text). */
  id: Id; title: string; summary: string; sections?: import('./summary').EventSummary | null;
  classification: 'HARD' | 'SOFT' | 'FREE';
  required_description: string | null;
  when: PackWhen;
  entity_ids: Id[]; location_ids: Id[]; arc_id: Id | null;
  canonical_preconditions: Condition;
  outcomes: Outcome[];
  canonical_effects: Effect[];
  visibility: Visibility;
  participation: { offer: 'when_relevant' | 'never'; hook: string };
  source_refs: Id[]; author_note: string;
  /** Who is at the event and from when (fixed story times inside its window): the GM brings each one in at that time. */
  cast?: CastMember[];
  /** The time frame it happens in (default: the frame of its places, else the main frame). */
  frame_id?: Id;
  /** Set by a builder when something about the event needs a person's decision (its time, an effect's end, an
   *  impact it could not express): the pack lint refuses a pack while any event carries one. */
  review?: string;
}
/** essential: the event cannot happen without this person — they bring its result about (who strikes, takes,
 *  decides). Not a witness or companion. The world keeps an essential person alive until the event (schedule.ts neededBy). */
export interface CastMember { entity_id: Id; at: PackTime; role: string; essential?: boolean;
  /** From how long before this person knows they will be at the event: long (it stands days ahead: a duty, a
   *  ceremony, an appointment), day (they come to know the day before), moment (only as it comes about), none (it
   *  comes on them without warning). Left out: the engine has a model judge it once (runtime foreknow). */
  foreknown?: 'long' | 'day' | 'moment' | 'none' }
export interface PackEdge { id: Id; from: Id; to: Id; relation: 'enables' | 'motivates' | 'precedes' | 'related'; basis: string; source_refs: Id[]; note: string }
export interface PackArc { id: Id; title: string; summary: string; event_ids: Id[] }
export interface CanonPack {
  $schema?: string;
  schema_version: '3.0.0';
  pack_id: Id; pack_version: string; title: string; language: string; description: string;
  /** week: the names of the days of this world's week, day 0's first ("Day 0 is a Monday" as data: a game then
   *  knows which day a named one is). Left out, a game knows days of the week only from the date given to day 0. */
  calendar: { system: 'relative_day'; origin_label: string; day_length_minutes: 1440; time_zone_label: string; notes: string; main_frame_name?: string; week?: string[] };
  /** Time frames (optional): places that keep their own local time. */
  frames?: PackFrame[];
  coverage: { start: PackTime; end: PackTime; notes: string };
  sources: { id: Id; title: string; locator: string; kind: string; notes: string }[];
  predicates: PackPredicate[];
  entities: PackEntity[];
  initial_state: { at: PackTime; facts: { fact: Fact; source_refs: Id[]; note: string }[] };
  arcs: PackArc[];
  events: PackEvent[];
  edges: PackEdge[];
  /** How two people stand with each other, in stages (see PackRelation). */
  relations?: PackRelation[];
  /** 战斗: what a confrontation is judged by (see PackSetting). Every pack says it, if only that it has none. */
  setting: PackSetting;
  /** The setting pack this pack is built on (compose.ts): inside this pack (included: true), or still missing — the
   *  file is only the story's part, and no game starts from it. */
  setting_pack?: SettingPackRef;
}
export interface SettingPackRef { pack_id: Id; pack_version: string; title: string; included: boolean }
/** What a player decision or a contact is about. event/arc: pack ids; faction: an organization entity id;
 *  contact: a world_contact record id; storyline: a free label (out-of-character "stop this line"). */
export type ScopeKind = 'event' | 'arc' | 'faction' | 'contact' | 'storyline';
/** The player's stance on being drawn into something (narrative integration). Recorded from the player's own
 *  words or clear voluntary actions, or from an explicit UI action. */
export interface EngagementInfo {
  /** Which of the player's characters decided this (their entity id), when there are several; absent: the lead. */
  who?: Id;
  scopeKind: ScopeKind;
  scopeRef: string;
  scopeLabel: string;
  /** declined: stop pulling me in; deferred: not now (until, when the player named a time); accepted: agreed;
   *  joined: clearly took part in the thing itself by their own action; limited: one act within it (rescued one
   *  person and left) — no acceptance of the rest; ooc_suppress: out of character, stop building this line;
   *  reopened: explicitly allows contact again (player's words or UI); done: the player finished the matter (UI). */
  stance: 'declined' | 'deferred' | 'accepted' | 'joined' | 'limited' | 'ooc_suppress' | 'reopened' | 'answered' | 'refused' | 'done';
  quote: string;
  until?: number | null;
  source: 'player_message' | 'ui';
  /** 强烈拒绝: the player made this refusal binding (UI). Without it a declined/deferred stance is a wish the GM
   *  should respect, not something the reviewer sends replies back for; an out-of-character stop is always binding. */
  strong?: boolean;
}
/** A contact from the world that actually reached the player in an accepted reply. */
export interface ContactInfo {
  /** Which of the player's characters it reached (their entity id), when there are several; absent: the lead. */
  who?: Id;
  scopeKind: ScopeKind;
  scopeRef: string;
  scopeLabel: string;
  /** The suggestion this carried out, when it came from one (cache id; may no longer exist). */
  opportunityId: string | null;
  contactKind: 'invitation' | 'request' | 'information' | 'probe' | 'hostile' | 'consequence' | 'encounter';
  actors: Id[];
  quote: string;
  /** A small job for a quiet day: it lapses at `expires` (the start of the next day) unless the player took it. */
  sideJob?: boolean;
  expires?: number | null;
  /** What the small matter asked (from the suggestion the GM carried out). */
  job?: string;
}
// The game's and its hosts' kinds of error (the kernel throws invalid_input only).
declare module '../kernel/util' {
  interface EngineErrorKinds {
    invalid_pack: true; pack_missing: true; pack_outdated: true; unresolved_start_time: true; conflicting_transcript: true;
    provider_failure: true; invalid_model_json: true; narrative_validation_failure: true; stale_response: true;
    incompatible_adapter: true; stale_memory: true; persistence_failure: true; capacity: true; cancelled: true;
    configuration_conflict: true; busy: true; story_needs: true; contradiction: true;
  }
}
// The game's fields on the kernel's records and occurrences (the kernel reads none of them).
declare module '../kernel/types' {
  interface Occurrence {
  packEventId?: Id;
  /** A canonical event this beat shows under way whose result is not settled yet (it keeps no disposition). */
  inProgressOf?: Id;
  /** After story: a later development of a canonical event that already has its result (merged by 重新分析). */
  afterOf?: Id;
  /** A canonical event the player linked by hand to these story beats (关联本局事件). */
  linkedFrom?: string[];
  }
  interface LedgerRecord {
  /** canon records */
  packEventId?: Id;
  disposition?: 'occurred' | 'diverged' | 'omitted';
  dispositionReason?: string;
  /** Replaces an existing disposition (the player forced the event to complete). */
  override?: boolean;
  adjudicationId?: string;
  triggerCommitId?: string;
  /** For participation declines. */
  declinedEventId?: Id;
  /** A correction of the records the player asked for (copilot): its id (one correction is undone whole), the wish
   *  and the statement of what is true. */
  correction?: { id: string; wish: string; statement: string };
  /** kind persona_seed: the key of the player character it seeds, when that is not the lead. */
  protagonist?: string;
  /** Plan step ids enacted by this record. */
  enactedStepIds?: string[];
  /** kind engagement: the player's decision. */
  engagement?: EngagementInfo;
  /** kind world_contact: a contact that reached the player. */
  contact?: ContactInfo;
  /** kind scene_frame: the time frame the scene is in from now on (MAIN_FRAME for the main frame). */
  frameId?: Id;
    /** 主动敌对: a danger of the setting that came to the player at this record's time. */
  danger?: { node: Id; place: Id | null };
  }
}

/** add/remove change a fact by what joins or leaves it, as it stands when the change applies: an entity set gains or
 *  loses those ids (an organization's members); a single value is filled when vacant (add) or emptied when it is that
 *  value (remove) — so a canon change keeps whatever play made of the fact (the player in a canon organization, a
 *  member who left in play, a leader the Persona made). */
export type Effect = { op: 'set'; fact: Fact; until?: Until } | { op: 'unset'; entity_id: Id; predicate: Id } | { op: 'add' | 'remove'; entity_id: Id; predicate: Id; value: FactValue; until?: Until };

/** An outcome is a fact the event results in; op add/remove: those ids join or leave an entity set. */
export interface Outcome extends Fact { op?: 'add' | 'remove' }

/** How well the time of an event is known; the window [earliest, latest] covers exactly that much. "minute": at a
 *  known moment; "range": during a known span; "part_of_day": some time in that part of one day (morning, night);
 *  "day": some time that day; "days": some time within those days; "month", "year": some time within it; "unknown":
 *  no time. Only "minute" and "range" give a time: the others never stand for a moment in the window (the engine
 *  treats them as "some time then"). */
export type WhenPrecision = 'minute' | 'range' | 'part_of_day' | 'day' | 'days' | 'month' | 'year' | 'unknown';

export const EXACT_PRECISIONS: readonly WhenPrecision[] = ['minute', 'range'];

export interface PackWhen {
  earliest: PackTime | null;
  latest: PackTime | null;
  precision: WhenPrecision;
  label: string;
  basis: 'documented' | 'editorial' | 'unknown';
  notes: string;
}
