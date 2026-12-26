// The general engine's types: a world as written (entities, predicates, frames, relations, the setting graph) and the
// records of what happened in it. What a history pack and a game add (a timeline of events, a game's record fields)
// is declared in ../game/types.ts.

export type Id = string;
export type FactValue = boolean | number | string | string[];
export interface PackTime { day: number; minute: number }
export interface Fact { entity_id: Id; predicate: Id; value: FactValue }
/** How long what an effect writes holds. Every effect of a pack says it (the pack lint refuses one that does not):
 *  "lasting" — until a later change of the same fact (a death, joining, a post, knowing something, a lasting injury);
 *  {minutes} — for that long after it happens (being knocked out, a fight's transformation, a short stay somewhere);
 *  {event} — until that event is settled, or its window is over (in hospital until the event that discharges them,
 *  inside a place until the story there ends). When it is over, the fact is what it was before (what lasts). */
export type Until = 'lasting' | { minutes: number } | { event: Id };
export interface Visibility { mode: 'public' | 'restricted' | 'secret'; knower_ids: Id[] }
export interface PackEntity {
  id: Id; name: string; aliases: string[];
  kind: 'person' | 'organization' | 'place' | 'object' | 'world' | 'other';
  static_description: string; source_refs: Id[];
  /** A place in a time frame (a past era, another world): scenes and events there keep that frame's local time. */
  frame_id?: Id;
  /** A place this place is part of (a room of a house, a house in a street, a district of a city). Who is in the
   *  room is in the house; what holds of the house holds around the room. Not a map: no distances, no ways between
   *  places. */
  within?: Id;
  /** What the world knows of it, in the fixed kinds of aspects.ts (常态, 思考方式, 对抗倾向, 能力, 设定归属, 战斗中);
   *  modules read them through aspectReader only. */
  aspects?: import('./aspects').Aspects;
}
/** 对抗倾向: how a person acts in a confrontation, the same five things for anyone in any setting, a sentence each.
 *  What holds toward one person only (a friend whose shocks are play) is part of the two people's relation, not
 *  this. "照常人" says nothing sets them apart. Versions as 常态: the first holds at the start, a later one from its
 *  event. */
export interface CombatStyleVersion {
  from_event: Id | null; until_event?: Id | null; why?: string;
  /** 出手: when they start a fight themselves. */
  start: string;
  /** 下手: how much of their strength they use, whether they kill, when they go all out. */
  force: string;
  /** 应对: what they do when attacked: fight back, dodge, flee, take it. */
  response: string;
  /** 底线: whom or what they would risk their life or give themselves up for. */
  limit: string;
  /** 收手: when they give up, retreat or stop. */
  stop: string;
  /** Written by a model where the sources say nothing (reviewed by a person like the rest). */
  generated?: boolean;
}
/** How a person thinks: how much effort they put into thinking before they act and how well they reason when they do
 *  are separate (a brawler can be sharp and rarely bother). Those who think before they act get their moves planned
 *  each turn they are in the scene (the engine's 角色盘算); the game master plays everyone by it. */
export interface MindProfile {
  deliberation: 'rarely' | 'situational' | 'habitual';
  sharpness: 'plain' | 'sharp' | 'exceptional';
  approach: string; thinks_hard_about?: string; pushed?: string; notices?: string; blind?: string; speaks?: string;
}
/** One version of a 常态. The first (from_event null) holds at the story start; a later one once its from_event has
 *  occurred in the branch, until its until_event has. Written as patterns, never as story. */
export interface NatureVersion {
  from_event: Id | null; until_event?: Id | null; why?: string;
  habits: string; uses: string; others: string; limits: string;
  /** What a power of theirs lets them learn that others cannot (how: its conditions). The kernel keeps it and gives
   *  it back (query.written); what follows from it is the caller's (the game: while it reaches a player character,
   *  that character's secrets are open to it). */
  perceives?: { kinds: PerceiveKind[]; how?: string };
}
export const PERCEIVE_KINDS = ['thoughts', 'memories', 'emotions', 'hidden', 'whereabouts', 'lies', 'past'] as const;
export type PerceiveKind = (typeof PERCEIVE_KINDS)[number];
export interface PackPredicate {
  id: Id; description: string;
  value_type: 'boolean' | 'number' | 'string' | 'entity_ref' | 'entity_set';
  allowed_values?: FactValue[];
}
/** A part of the world that keeps its own local time. The story clock is always the main clock; a frame says how
 *  local time reads there: linked (local = `local` at main time `at`, running `rate` local minutes per main minute)
 *  or unlinked (no conversion; `label` says how local time reads). */
export interface PackFrame {
  id: Id; name: string; description: string;
  clock: { kind: 'linked'; at: PackTime; local: string; rate?: number } | { kind: 'unlinked'; label: string };
  notes?: string;
}
/** What confrontations in this world are judged by. Either `none` (the story has no fighting worth judging: the
 *  reason) or the rest: `basis`, what the world runs on by default ("real-world physics"), and the setting: nodes
 *  that belong to no one entity — concepts, rules, shared abilities (firearms), precedents, fights, dangers — joined by
 *  links. What an entity has or is (its own abilities, its kinds, what it is in a fight) is written on the entity
 *  (aspects); the combat analysis takes what is linked from those in a fight, outward. */
export interface PackSetting {
  none?: string;
  basis?: string;
  nodes?: SettingNode[];
  links?: SettingNodeLink[];
}
export const SETTING_NODE_KINDS = ['concept', 'rule', 'ability', 'precedent', 'fight', 'danger'] as const;
export type SettingNodeKind = (typeof SETTING_NODE_KINDS)[number];
export const DANGER_FREQUENCIES = ['common', 'occasional', 'rare'] as const;
export type DangerFrequency = (typeof DANGER_FREQUENCIES)[number];
export const ABILITY_PARTS = ['principle', 'effect', 'conditions', 'cost', 'limits', 'counters'] as const;
export type AbilityPart = (typeof ABILITY_PARTS)[number];
/** One node. gist: one sentence (what the analysis gets for a node further away); text: the whole of it — a
 *  concept's description, a rule with when it applies, what a precedent shows and under which conditions, how a
 *  fight went.
 *  An ability is told in parts (how it works, what it does, conditions, cost, limits, known ways to beat it), each
 *  with who knows it. A precedent is a case of the setting at work: what happened when such things met, told of
 *  the things and not of the people, so that it holds for anyone under the same conditions; it is linked to what it
 *  is a case of (concepts, rules, abilities), and those links bring it wherever they are in play. A fight is a fight
 *  of this world's people: who of them fought whom, and the event; it is part of their history and comes with them.
 *  Nodes are public unless their visibility says
 *  otherwise; a person always knows their own abilities. The setting index also holds every entity's abilities and
 *  what an entity is in a fight as nodes (owner: that entity; never written so in a pack). */
export interface SettingNode {
  id: Id; kind: SettingNodeKind; name: string; gist: string; text: string;
  /** Other words a story uses for it (a node named "Noble phantasms and the release of the true name" is spoken of
   *  as "noble phantasm"): a text that has one of them names the node, as its name does. */
  aliases?: string[];
  /** What must be so for it to hold, when it does not hold everywhere in this world: the conditions themselves, not
   *  whose it is ("the command spells are made and resupplied by an institution's summoning system, not granted by a
   *  Grail" — whoever brings that about in a story has it). Wherever the node is given, whole or as its gist, its
   *  premise is given with it. */
  premise?: string;
  parts?: { part: AbilityPart; text: string; visibility?: Visibility }[];
  who?: Id[]; event_id?: Id;
  /** A danger: the hours it happens in (from–to, may cross midnight; absent: any time) and how often someone there
   *  then meets it. Linked from the places (or organizations) it belongs to. */
  hours?: { from: string; to: string }; frequency?: DangerFrequency;
  visibility?: Visibility;
  source_refs: Id[];
  /** Written by a model where the sources say nothing (reviewed by a person like the rest). */
  generated?: boolean;
  /** In the setting index only: the entity whose ability this is, or the entity itself (what it is in a fight). */
  owner?: Id;
  /** In the setting index only, for the timing of an entity's ability: from_event / until_event as written. */
  from_event?: Id | null; until_event?: Id | null;
  /** In the setting index only: the ability this one is a use of (its owner's; see Ability.of). */
  of?: Id;
}
/** A link between two nodes of the setting (an entity's ability among them), with what it is ("属于", "依赖",
 *  "克制"): the setting, always in force. An entity's own links are its aspects (设定归属). */
export interface SettingNodeLink { from: Id; to: Id; label: string }
/** How two people of the story stand with each other in the original story. The stages are in story order; one holds
 *  once its from_event has occurred in the branch (null: from the story start) until the next one does. Before the
 *  first holds they do not know each other. Each stage is the whole relation then (a game can start at any time) and,
 *  after the first, says what changed there (why): in a game where the pair already went otherwise, that change is
 *  applied to the relation the game has instead (WorldIndex.relationsDue). Play changes a relation from there
 *  (RelationChange), for anyone, the player too. */
export interface PackRelation { people: [Id, Id]; stages: RelationStage[]; source_refs: Id[] }
export interface RelationStage { from_event: Id | null; why?: string; bond: string; views: RelationView[]; together?: string }
/** One side of a relation: how `who` addresses the other (address) and regards and treats them (sees). */
export interface RelationView { who: Id; address?: AddressForm[]; sees: string }
/** How often a form of address is used: always — the only one they use for the other; usually — the common one;
 *  sometimes — now and then, in the situation `when` says. */
export type AddressUse = 'always' | 'usually' | 'sometimes';
/** A form by which one side addresses or refers to the other that a reader could not guess from the other's full
 *  name (a nickname, a title, an honorific, an insult, an endearment, the surname or the given name alone). The plain
 *  full name is never one: with no form given, people use the name as the story would. */
export interface AddressForm { term: string; use: AddressUse; when?: string }
/** A change of the forms of address, merged form by form (mergeAddress): a form given replaces the one with the same
 *  term or is added; dropped: the side no longer uses it. */
export interface AddressChange { term: string; use: AddressUse | 'dropped'; when?: string }
/** A change of one side: sees '' leaves it as it is. */
export interface RelationViewChange { who: Id; address?: AddressChange[]; sees: string }

// ---------------------------------------------------------------------------------------------
// Runtime
/** Story time as integer tick bounds with a precision label. lo==hi means a point. */
export interface StoryTime { lo: number; hi: number; precision: 'minute' | 'day' | 'range' | 'approx' }
export interface SourceSpan { quote: string }
export interface SourceRef {
  messageId: string;
  variantId: string;
  contentHash: string;
  spans: SourceSpan[];
}
export type EvidenceKind = 'direct' | 'attempt' | 'quote' | 'hypothetical' | 'dream' | 'belief' | 'outcome' | 'adjudication' | 'bootstrap';
export type FactDelta =
  | { op: 'set'; entity_id: Id; predicate: Id; value: FactValue; until?: Until }
  | { op: 'unset'; entity_id: Id; predicate: Id }
  | { op: 'add' | 'remove'; entity_id: Id; predicate: Id; value: FactValue; until?: Until };
export type RecordKind =
  | 'initial_bootstrap'
  | 'user_assertion'
  | 'enacted_action'
  | 'world_event'
  | 'canon_occurrence'
  | 'canon_disposition'
  | 'authored_intervention'
  | 'time_advance'
  | 'participation_decline'
  | 'runtime_entity'
  | 'configuration_revision'
  | 'persona_seed'
  | 'engagement'
  | 'world_contact'
  | 'player_tie'
  | 'relation'
  | 'scene_frame'
  | 'combat'
  | 'hostility'
  | 'consequence'
  | 'marker'
  | 'naming';
/** What someone knows about the player, changed in play (or by the user in the panel). The Persona gives the start;
 *  these change it from there. */
export interface TieInfo {
  /** One of several things known by the same one about the same one (the kernel's), and the events it comes from. */
  key?: string;
  events?: string[];
  /** Whom the knowledge is about (absent in a game with one player character: that character). */
  subject?: Id;
  /** An entity id when they are known to this world, else null (matched by name: a group). */
  who: Id | null;
  name: string;
  /** How much they know now and what. */
  level: 'exists' | 'identity' | 'secrets';
  about: string;
  quote: string;
  source: 'play' | 'ui';
  /** ui: the knower is taken out altogether. */
  removed?: boolean;
}
/** A change of a relation between two people: from the Persona (the player's start), from play (the analysis of an
 *  accepted reply), from a settled event of the pack the game worked out (event) or from the user in the panel. The
 *  Persona and the panel give the whole relation; play and events are merged into the relation as it stands, part by
 *  part (mergeRelation): the parts they give replace those parts, the rest stays. */
export interface RelationChange {
  people: [Id, Id];
  /** What they are to each other now ('' : unchanged). */
  bond: string;
  views: RelationViewChange[];
  together?: string;
  /** It is over (one of them dead, broken off for good). */
  ended?: boolean;
  /** The relation is taken out altogether (the user in the panel, a Persona revision that no longer has it). */
  removed?: boolean;
  quote: string;
  source: 'persona' | 'play' | 'ui' | 'event';
  /** source event: the pack event whose result this works out, and the record that settled it (a change for a result
   *  since replaced no longer counts). */
  event?: Id;
  eventRecord?: string;
}
/** An actual occurrence (something that happened in this branch). */
export interface Occurrence {
  occurrenceId: string;
  title: string;
  /** Concise faithful account of what actually happened and its result. */
  account: string;
  actors: Id[];
  affected: Id[];
  locations: Id[];
  time: StoryTime;
  /** Actual outcome facts established by this occurrence. */
  outcome: FactDelta[];
  /** Supported actual causal links (occurrence ids). Distinct from source dependency. */
  causes: string[];
  /** Reference phrases/aliases by which the occurrence may be mentioned later. */
  refPhrases: string[];
  /** Scene grouping: the earlier occurrence (same ongoing scene) this one continues; shown and summarized as one box. */
  continues?: string;
  /** Small past a reply invents (backstory) whose time it does not give: some time before `time.hi`, not an event lasting
   *  the whole of `time` (live: "last time we went shopping" shown as D0 00:00 – D61 17:14). */
  undated?: true;
  origin: 'player' | 'gm' | 'canon' | 'offscreen' | 'bootstrap' | 'intervention';
  visibility: Visibility;
}
/** Where a change of the confrontation state comes from, highest first: stated by hand (ui), a character sheet a
 *  host keeps (persona), the story (play: a text read, a ruling), and last what was filled in where nothing said
 *  anything (fill), which never stands against anything above it. Entries of the public interface are play, or fill
 *  when marked filled. */
export type CombatSource = 'ui' | 'persona' | 'play' | 'fill';
/** A link of someone to a combat node as this game changed it (removed: no longer). Over the pack's links. */
export interface CombatLinkChange { entity: Id; node: Id; label: string; removed?: boolean; source: CombatSource; quote?: string }
/** 状态: a state someone is in — hurt, bleeding, elated, carrying something (equipment is a state too) — with a count
 *  where it is counted (令咒 2) and how long it holds (Until; lasting: until it is changed or the player takes it
 *  away). The same text again replaces it; removed takes it away. node: the combat node it brings (holding a sword
 *  brings the sword's abilities). */
export interface StatusChange { entity: Id; text: string; count?: number | null; until?: Until; node?: Id | null; removed?: boolean; source: CombatSource; quote?: string;
  /** A thing at work in the fight the state lasts as long as (a headache from a jamming noise): it ends when that
   *  thing stops or the fight is over. */
  while?: Id }
/** 对抗倾向 as this game set it: the panel, the Persona (the player character), or filled in for someone without one. */
export interface StyleChange { entity: Id; style: Pick<CombatStyleVersion, 'start' | 'force' | 'response' | 'limit' | 'stop'>; source: CombatSource }
/** A fight under way or over, with who is in it. player: the player's message started it; engine: a reply or ruling
 *  found it so; ui: the player's correction in the panel (just the state from then on, no lock). */
export interface FightChange { ongoing: boolean; participants: Id[]; source: 'player' | 'engine' | 'ui'; why?: string;
  /** Things of the setting at work in the fight (a device, an object used, a field on the place): the walk starts from them too. */
  things?: { node: Id; why: string }[];
  /** Things at work in the fight that stopped (destroyed, switched off, carried off): no longer in it. */
  ended?: Id[] }
/** Who saw an ability (or a part of it) used: they know it from then on. */
export interface Witnessed { node: Id; part?: AbilityPart | null; who: Id[] }

export interface LedgerRecord {
  recordId: string;
  commitId: string;
  branchId: string;
  sequence: number;
  kind: RecordKind;
  storyTime: StoryTime;
  sourceRefs: SourceRef[];
  factsSetOrUnset: FactDelta[];
  eventOccurrenceIds: string[];
  occurrences?: Occurrence[];
  visibility: Visibility;
  summary: string;
  evidenceKind: EvidenceKind;
  /** Runtime entity definitions created by this record. */
  runtimeEntities?: RuntimeEntity[];
  /** kind player_tie: what someone knows about the player, changed. */
  tie?: TieInfo;
  /** Relations as they stand from this record on (kind relation from play or the panel; persona_seed: the player's
   *  relations the Persona gives). */
  relations?: RelationChange[];
  /** The confrontation state this record changes (confrontation.ts): what someone is linked to in the setting, the
   *  states they are in, how they act in a confrontation, a confrontation under way or over, who saw what used. */
  combatLinks?: CombatLinkChange[];
  statuses?: StatusChange[];
  styles?: StyleChange[];
  fight?: FightChange;
  witnessed?: Witnessed[];
  /** What is to come of what happened, as it changes (consequences.ts): taken up, changed, settled. */
  consequences?: ConsequenceChange[];
  /** Markers of the world this record settles (reducer.ts Settled): each happened, or was ruled out. */
  settles?: { marker: Id; happened: boolean }[];
  /** Someone the game knew under another name or a description, now named (runtime entities only): the new name
   *  becomes their name, the old one an alias. */
  renames?: { id: Id; name: string }[];
  /** 称呼: whom words of the story mean, as a step that read them found (names.ts); kind naming: the panel. */
  names?: NameBinding[];
  /** People who came to know of something that happened earlier (told of it, found it out): from this record on
   *  they are among those the occurrence is known to. */
  learned?: { occurrenceId: string; who: Id[];
    /** It is public from this record on: everyone has grounds to know of it. */
    public?: boolean }[];
}
/** 称呼: whom some words of the story mean — a description (「金发混混」, "the woman with the hook") or another name —
 *  as the step that read them found it. source: player (the reading of the player's message), fight (who the fight's
 *  newcomer is), reply (the reading of the GM's reply), ui (the player in the panel: these words mean them from now on,
 *  in any scene). removed (ui only): these words are not them. */
export interface NameBinding { words: string; id: Id; quote: string; source: 'player' | 'fight' | 'reply' | 'ui'; why?: string; removed?: boolean }
/** Someone who holds a grudge against the player character and means to come for them. comes: the earliest story
 *  time they come (tick). ended: why it is over — avenged (they came: a fight with the player began), reconciled (the
 *  story made peace), ui (the player took it away in the panel). The latest change per holder holds. */
/** A change of something that is to come of what happened (consequences.ts): the whole of it as it stands from
 *  this record on (a record with the id of an earlier one changes that one). what: what will happen; because: the
 *  events it comes of; by: who does it (nobody: it happens by itself); to: whom or what it reaches; informs: who comes
 *  to know of its causes when it happens; comes: the earliest story time; lapses: from then on it no longer comes;
 *  over: settled (ended: how, when that is said); met: those it is by and those it is with have come together for it
 *  (it is taking place, and holds until it lapses or is over). came: who of them has been where it is for within
 *  its time; away: who of them has been shown not to be there within its time (never, or at some moment of it).
 *  Someone in neither: nothing was shown of them. met, came and away are what was shown: they add up over the changes
 *  of one arrangement at one time (a change that leaves them out takes nothing back; a new time starts anew). free:
 *  those of `by` whose time it does not take — it stands as what was said, and is not where they will be (left out:
 *  as it was). yields: it is something of their own that gives way — where its time overlaps something else they
 *  have undertaken that does not yield, the other has them, and this has the rest of its time (left out: as it was).
 *  kind grudge: one holds it against one other (by: the holder, to: the
 *  target, or nobody for a record made before targets were written: that game's one player character; key: one of
 *  several of the pair). quote: the words it was read from; source: play, or the panel / the caller (ui). */
export interface ConsequenceChange { id: string; kind?: 'grudge'; key?: string; what: string; because?: string[]; by: Id[]; to: Id[]; informs?: Id[]; comes: number; lapses?: number; hostile?: boolean;
  over?: boolean; met?: boolean; came?: Id[]; away?: Id[]; free?: Id[]; yields?: boolean; ended?: 'avenged' | 'reconciled' | 'ui'; quote?: string; source?: 'play' | 'ui' }
export interface RuntimeEntity {
  id: Id; // rt.<...>
  name: string;
  aliases: string[];
  kind: PackEntity['kind'];
  description: string;
  /** A place brought in as part of another place (PackEntity.within). */
  within?: Id;
  /** Aspects of someone the story brought in (the player character's, read from the Persona): read like a pack
   *  entity's, by the same readers. */
  aspects?: import('./aspects').Aspects;
}
export const UNKNOWN = Symbol('UNKNOWN');
export type Tri = true | false | typeof UNKNOWN;
/** A world as written down, as a history pack writes its world part (createWorld's definition becomes one): what the
 *  kernel indexes. events / sources: ids a written world may refer to (a pack's timeline and sources), for its lint. */
export interface WorldSource {
  language: string;
  coverage: { start: PackTime };
  calendar: { main_frame_name?: string; week?: string[] };
  frames?: PackFrame[];
  predicates: PackPredicate[];
  entities: PackEntity[];
  relations?: PackRelation[];
  setting: PackSetting;
  events?: { id: Id; frame_id?: Id; location_ids: Id[] }[];
  sources?: { id: Id }[];
}
