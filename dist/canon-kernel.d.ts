// Canon Engine kernel: the types of its public interface (built from src/core/kernel/api.ts; do not edit by hand).
interface Ability {
	/** Unique among every ability and setting node of the pack (a fight, a state, a witness refers to it by id). */
	id: Id;
	name: string;
	/** One sentence: what it is in a fight (what the analysis gets of it further away). */
	gist: string;
	/** The whole of it in a few sentences. */
	text: string;
	parts: {
		part: AbilityPart;
		text: string;
		visibility?: Visibility;
	}[];
	/** Who knows it at all (absent: public; its owner always knows it). */
	visibility?: Visibility;
	/** The setting's nodes it belongs to or depends on ("属于电击使能力"). */
	links?: {
		to: Id;
		label: string;
	}[];
	/** 用法: this is a use of another ability of the same entity (光子振动炮 of 万光统御; 反射 of 一方通行). It tells
	 *  only what is its own; the power's conditions, cost, limits and counters hold for it too. One level only, and it
	 *  holds only while its power does. */
	of?: Id;
	from_event?: Id | null;
	until_event?: Id | null;
	source_refs: Id[];
	/** Written by a model where the sources say nothing (reviewed by a person like the rest). */
	generated?: boolean;
}
interface SettingLink {
	node: Id;
	label: string;
	from_event?: Id | null;
	until_event?: Id | null;
}
interface Fighting {
	gist: string;
	text: string;
	visibility?: Visibility;
}
interface Aspects {
	/** 常态: how a person's power, condition or non-human body shows in everyday scenes, in versions. */
	nature?: NatureVersion[];
	/** 思考方式: how the person thinks. */
	mind?: MindProfile;
	/** 对抗倾向: how the person acts in a confrontation, in versions. */
	combat_style?: CombatStyleVersion[];
	/** 能力: what it can do. */
	abilities?: Ability[];
	/** 设定归属: its links into the setting. */
	setting?: SettingLink[];
	/** 战斗中: what it is in a fight (not a person: a person is their abilities and kinds). */
	fighting?: Fighting;
}
export type Id = string;
export type FactValue = boolean | number | string | string[];
interface PackTime {
	day: number;
	minute: number;
}
type Until = "lasting" | {
	minutes: number;
} | {
	event: Id;
};
interface Visibility {
	mode: "public" | "restricted" | "secret";
	knower_ids: Id[];
}
interface PackEntity {
	id: Id;
	name: string;
	aliases: string[];
	kind: "person" | "organization" | "place" | "object" | "world" | "other";
	static_description: string;
	source_refs: Id[];
	/** A place in a time frame (a past era, another world): scenes and events there keep that frame's local time. */
	frame_id?: Id;
	/** What the world knows of it, in the fixed kinds of aspects.ts (常态, 思考方式, 对抗倾向, 能力, 设定归属, 战斗中);
	 *  modules read them through aspectReader only. */
	aspects?: Aspects;
}
interface CombatStyleVersion {
	from_event: Id | null;
	until_event?: Id | null;
	why?: string;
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
interface MindProfile {
	deliberation: "rarely" | "situational" | "habitual";
	sharpness: "plain" | "sharp" | "exceptional";
	approach: string;
	thinks_hard_about?: string;
	pushed?: string;
	notices?: string;
	blind?: string;
	speaks?: string;
}
interface NatureVersion {
	from_event: Id | null;
	until_event?: Id | null;
	why?: string;
	habits: string;
	uses: string;
	others: string;
	limits: string;
	/** What the power lets them learn that others cannot (how: its conditions); while it reaches the player character,
	 *  their secrets are open to it (unless the player turned that off or the Persona shields them). */
	perceives?: {
		kinds: PerceiveKind[];
		how?: string;
	};
}
declare const PERCEIVE_KINDS: readonly [
	"thoughts",
	"memories",
	"emotions",
	"hidden",
	"whereabouts",
	"lies",
	"past"
];
type PerceiveKind = (typeof PERCEIVE_KINDS)[number];
interface PackPredicate {
	id: Id;
	description: string;
	value_type: "boolean" | "number" | "string" | "entity_ref" | "entity_set";
	allowed_values?: FactValue[];
}
interface PackFrame {
	id: Id;
	name: string;
	description: string;
	clock: {
		kind: "linked";
		at: PackTime;
		local: string;
		rate?: number;
	} | {
		kind: "unlinked";
		label: string;
	};
	notes?: string;
}
interface PackCombat {
	none?: string;
	basis?: string;
	nodes?: CombatNode[];
	links?: CombatLink[];
}
declare const COMBAT_NODE_KINDS: readonly [
	"concept",
	"rule",
	"ability",
	"precedent",
	"danger"
];
type CombatNodeKind = (typeof COMBAT_NODE_KINDS)[number];
declare const DANGER_FREQUENCIES: readonly [
	"common",
	"occasional",
	"rare"
];
type DangerFrequency = (typeof DANGER_FREQUENCIES)[number];
declare const ABILITY_PARTS: readonly [
	"principle",
	"effect",
	"conditions",
	"cost",
	"limits",
	"counters"
];
type AbilityPart = (typeof ABILITY_PARTS)[number];
interface CombatNode {
	id: Id;
	kind: CombatNodeKind;
	name: string;
	gist: string;
	text: string;
	parts?: {
		part: AbilityPart;
		text: string;
		visibility?: Visibility;
	}[];
	who?: Id[];
	event_id?: Id;
	/** A danger: the hours it happens in (from–to, may cross midnight; absent: any time) and how often someone there
	 *  then meets it. Linked from the places (or organizations) it belongs to. */
	hours?: {
		from: string;
		to: string;
	};
	frequency?: DangerFrequency;
	visibility?: Visibility;
	source_refs: Id[];
	/** Written by a model where the sources say nothing (reviewed by a person like the rest). */
	generated?: boolean;
	/** In the combat index only: the entity whose ability this is, or the entity itself (what it is in a fight). */
	owner?: Id;
	/** In the combat index only, for the timing of an entity's ability: from_event / until_event as written. */
	from_event?: Id | null;
	until_event?: Id | null;
	/** In the combat index only: the ability this one is a use of (its owner's; see Ability.of). */
	of?: Id;
}
interface CombatLink {
	from: Id;
	to: Id;
	label: string;
}
interface PackRelation {
	people: [
		Id,
		Id
	];
	stages: RelationStage[];
	source_refs: Id[];
}
interface RelationStage {
	from_event: Id | null;
	why?: string;
	bond: string;
	views: RelationView[];
	together?: string;
}
interface RelationView {
	who: Id;
	address?: AddressForm[];
	sees: string;
}
type AddressUse = "always" | "usually" | "sometimes";
interface AddressForm {
	term: string;
	use: AddressUse;
	when?: string;
}
interface AddressChange {
	term: string;
	use: AddressUse | "dropped";
	when?: string;
}
interface RelationViewChange {
	who: Id;
	address?: AddressChange[];
	sees: string;
}
interface StoryTime {
	lo: number;
	hi: number;
	precision: "minute" | "day" | "range" | "approx";
}
interface SourceSpan {
	quote: string;
}
interface SourceRef {
	messageId: string;
	variantId: string;
	contentHash: string;
	spans: SourceSpan[];
}
type EvidenceKind = "direct" | "attempt" | "quote" | "hypothetical" | "dream" | "belief" | "outcome" | "adjudication" | "bootstrap";
type FactDelta = {
	op: "set";
	entity_id: Id;
	predicate: Id;
	value: FactValue;
	until?: Until;
} | {
	op: "unset";
	entity_id: Id;
	predicate: Id;
} | {
	op: "add" | "remove";
	entity_id: Id;
	predicate: Id;
	value: FactValue;
	until?: Until;
};
type RecordKind = "initial_bootstrap" | "user_assertion" | "enacted_action" | "world_event" | "canon_occurrence" | "canon_disposition" | "authored_intervention" | "time_advance" | "participation_decline" | "runtime_entity" | "configuration_revision" | "persona_seed" | "engagement" | "world_contact" | "player_tie" | "relation" | "scene_frame" | "combat" | "hostility" | "consequence" | "marker" | "naming";
interface TieInfo {
	/** One of several things known by the same one about the same one (the kernel's), and the events it comes from. */
	key?: string;
	events?: string[];
	/** Whom the knowledge is about (absent in a game with one player character: that character). */
	subject?: Id;
	/** An entity id when they are known to this world, else null (matched by name: a group). */
	who: Id | null;
	name: string;
	/** How much they know now and what. */
	level: "exists" | "identity" | "secrets";
	about: string;
	quote: string;
	source: "play" | "ui";
	/** ui: the knower is taken out altogether. */
	removed?: boolean;
}
interface RelationChange {
	people: [
		Id,
		Id
	];
	/** What they are to each other now ('' : unchanged). */
	bond: string;
	views: RelationViewChange[];
	together?: string;
	/** It is over (one of them dead, broken off for good). */
	ended?: boolean;
	/** The relation is taken out altogether (the user in the panel, a Persona revision that no longer has it). */
	removed?: boolean;
	quote: string;
	source: "persona" | "play" | "ui" | "event";
	/** source event: the pack event whose result this works out, and the record that settled it (a change for a result
	 *  since replaced no longer counts). */
	event?: Id;
	eventRecord?: string;
}
interface Occurrence {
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
	origin: "player" | "gm" | "canon" | "offscreen" | "bootstrap" | "intervention";
	visibility: Visibility;
}
type CombatSource = "ui" | "persona" | "play" | "fill";
interface CombatLinkChange {
	entity: Id;
	node: Id;
	label: string;
	removed?: boolean;
	source: CombatSource;
	quote?: string;
}
interface StatusChange {
	entity: Id;
	text: string;
	count?: number | null;
	until?: Until;
	node?: Id | null;
	removed?: boolean;
	source: CombatSource;
	quote?: string;
	/** A thing at work in the fight the state lasts as long as (a headache from a jamming noise): it ends when that
	 *  thing stops or the fight is over. */
	while?: Id;
}
interface StyleChange {
	entity: Id;
	style: Pick<CombatStyleVersion, "start" | "force" | "response" | "limit" | "stop">;
	source: CombatSource;
}
interface FightChange {
	ongoing: boolean;
	participants: Id[];
	source: "player" | "engine" | "ui";
	why?: string;
	/** Things of the setting at work in the fight (a device, an object used, a field on the place): the walk starts from them too. */
	things?: {
		node: Id;
		why: string;
	}[];
	/** Things at work in the fight that stopped (destroyed, switched off, carried off): no longer in it. */
	ended?: Id[];
}
interface Witnessed {
	node: Id;
	part?: AbilityPart | null;
	who: Id[];
}
interface LedgerRecord {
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
	settles?: {
		marker: Id;
		happened: boolean;
	}[];
	/** Someone the game knew under another name or a description, now named (runtime entities only): the new name
	 *  becomes their name, the old one an alias. */
	renames?: {
		id: Id;
		name: string;
	}[];
	/** 称呼: whom words of the story mean, as a step that read them found (names.ts); kind naming: the panel. */
	names?: NameBinding[];
	/** People who came to know of something that happened earlier (told of it, found it out): from this record on
	 *  they are among those the occurrence is known to. */
	learned?: {
		occurrenceId: string;
		who: Id[];
	}[];
}
interface NameBinding {
	words: string;
	id: Id;
	quote: string;
	source: "player" | "fight" | "reply" | "ui";
	why?: string;
	removed?: boolean;
}
interface ConsequenceChange {
	id: string;
	kind?: "grudge";
	key?: string;
	what: string;
	because?: string[];
	by: Id[];
	to: Id[];
	informs?: Id[];
	comes: number;
	lapses?: number;
	hostile?: boolean;
	over?: boolean;
	ended?: "avenged" | "reconciled" | "ui";
	quote?: string;
	source?: "play" | "ui";
}
interface RuntimeEntity {
	id: Id;
	name: string;
	aliases: string[];
	kind: PackEntity["kind"];
	description: string;
	/** Aspects of someone the story brought in (the player character's, read from the Persona): read like a pack
	 *  entity's, by the same readers. */
	aspects?: Aspects;
}
interface CombatIndex {
	/** none: the pack's reason it has no fighting worth judging (the analysis never runs). */
	none: string | null;
	basis: string;
	/** The setting's nodes, every entity's abilities (owner: the entity) and what an entity is in a fight (id and
	 *  owner: the entity itself). */
	nodes: Map<Id, CombatNode>;
	/** Links between nodes by where they start (the setting's links and an ability's links into the setting). */
	linksFrom: Map<Id, CombatLink[]>;
	/** Precedents by the people in them. */
	precedentsOf: Map<Id, Id[]>;
}
interface FrameIndex {
	frames: Map<Id, PackFrame>;
	/** Event id -> its frame (events in the main frame are not listed). */
	eventFrame: Map<Id, Id>;
	/** Place id -> its frame. */
	placeFrame: Map<Id, Id>;
	mainName: string;
}
interface Calendar {
	tick: string;
	day: number | null;
	hour: number | null;
	origin: {
		y: number;
		m: number;
		d: number;
	} | null;
	scene: number;
}
export interface World {
	/** Identity of the definition: two worlds with the same hash are the same world. */
	hash: string;
	language: string;
	/** Where the clock stands before any record. */
	start: number;
	predicates: Map<Id, PackPredicate>;
	entities: Map<Id, PackEntity>;
	/** Normalized name or alias -> entity ids. */
	aliasIndex: Map<string, Id[]>;
	frames: FrameIndex;
	/** How two people stand with each other from the start, by pair, and each person's pairs. */
	relations: Map<string, PackRelation>;
	relationsOf: Map<Id, string[]>;
	/** The setting graph confrontations are judged by (empty for a world without one). */
	combat: CombatIndex;
	/** How this world counts time (time.ts). */
	calendar: Calendar;
	/** The world's markers (turning points named ahead of time; reducer.ts Settled), with the time each is over at the
	 *  latest when nothing settles it earlier (Infinity: none). A history pack's events are such markers. */
	markers: Map<Id, number>;
	/** What each marker is called, where the world says (shown to a model that reads a text). */
	markerTitles?: Map<Id, string>;
}
export interface WorldEntityDef {
	id: Id;
	name: string;
	kind?: PackEntity["kind"];
	aliases?: string[];
	description?: string;
	/** A place in a time frame of its own. */
	frame?: Id;
	aspects?: Aspects;
}
export interface WorldDef {
	id?: string;
	title?: string;
	language?: string;
	/** Where the clock starts (ticks; default 0). */
	start?: number;
	predicates?: (Pick<PackPredicate, "id" | "value_type"> & {
		description?: string;
		allowed_values?: PackPredicate["allowed_values"];
	})[];
	entities?: WorldEntityDef[];
	frames?: PackFrame[];
	relations?: Pick<PackRelation, "people" | "stages">[];
	setting?: PackCombat;
	/** How the world counts time, when it is not the standard day: what one tick is in words (tick), the ticks in a
	 *  day (day; null: the world has no days) and in an hour (hour; null: none), and the calendar date of day 0
	 *  (origin, only with the standard day), and after how many ticks a scene is over (scene; default: three hours,
	 *  or an eighth of a day, or 180 ticks). Default: one tick is one minute, 60 an hour, 1440 a day. */
	calendar?: {
		tick?: string;
		day?: number | null;
		hour?: number | null;
		origin?: {
			y: number;
			m: number;
			d: number;
		} | null;
		scene?: number;
	};
	/** Turning points other things hang on: a value may last until one is settled (Lasts {marker}), a relation may
	 *  have a stage from one on (stages[].from_event), a written nature or ability a version (from_event /
	 *  until_event). by: the time it is over at the latest when no entry settles it earlier. */
	markers?: {
		id: Id;
		title?: string;
		by?: number;
	}[];
}
/** A world from a plain definition. Throws (invalid_input) on a definition that contradicts itself: an id used twice,
 *  an unknown kind or value type, a relation or a frame naming what is not there. */
export declare function createWorld(def?: WorldDef): World;
type Replayed<T> = T & {
	recordId: string;
	seq: number;
	tick: number;
};
interface CombatState {
	links: Replayed<CombatLinkChange>[];
	statuses: Replayed<StatusChange>[];
	styles: Replayed<StyleChange>[];
	fights: Replayed<FightChange>[];
	witnessed: Replayed<Witnessed>[];
}
interface NameEntry extends NameBinding {
	recordId: string;
	seq: number;
	tick: number;
}
interface NameNow {
	key: string;
	words: string;
	id: Id;
	source: NameBinding["source"];
	quote: string;
	why?: string;
	since: number;
	last: number;
	recordId: string;
}
interface NameDenied {
	words: string;
	id: Id;
	recordId: string;
	since: number;
}
interface Transition {
	tick: number;
	tickHi: number;
	seq: number;
	op: "set" | "unset";
	value?: FactValue;
	recordId: string;
	kind: LedgerRecord["kind"];
	/** An add/remove as it was given. Its value is the fact as it stands before it with this applied, and is worked
	 *  out again when a change is put in at an earlier time (a record's time can lie before changes already there). */
	change?: {
		op: "add" | "remove";
		value: FactValue;
	};
	/** Over from this tick on (its effect said for how long, or until when); then the fact is what it was before. */
	end?: number;
	/** Over once this event is settled, if that comes before `end` (its window end). */
	untilEvent?: Id;
}
interface OccurrenceEntry extends Occurrence {
	/** Who came to know of it later, and when (records' `learned`). */
	learned?: {
		who: Id;
		tick: number;
	}[];
	recordId: string;
	seq: number;
	commitId: string;
	kind: LedgerRecord["kind"];
	sourceMessageIds: string[];
}
interface TieEntry extends TieInfo {
	recordId: string;
	seq: number;
	tick: number;
}
interface RelationEntry extends RelationChange {
	recordId: string;
	seq: number;
	tick: number;
}
interface Settled {
	tick: number;
	seq: number;
	recordId: string;
	happened: boolean;
}
interface KernelState {
	packHash: string;
	facts: Map<string, Transition[]>;
	/** add/remove changes that change nothing where they stand (not part of a fact's history; one may come to change
	 *  something when an earlier change is put in before it). */
	idleChanges: Map<string, Transition[]>;
	occurrences: Map<string, OccurrenceEntry>;
	/** The markers settled so far (see Settled). */
	settled: Map<Id, Settled>;
	/** The confrontation state (confrontation.ts), replayed in record order. */
	combat: CombatState;
	/** Who knows what about whom, as the records changed it (record order). */
	ties: TieEntry[];
	/** Relations between two people as the records set them (record order; see WorldIndex.relationNow). */
	relations: RelationEntry[];
	/** What is to come of what happened, as the records changed it (consequences.ts), grudges among them. */
	consequences: (ConsequenceChange & {
		recordId: string;
		seq: number;
		tick: number;
	})[];
	runtimeEntities: Map<Id, RuntimeEntity & {
		recordId: string;
	}>;
	/** 称呼: whom words of the story were found to mean, in record order (names.ts; WorldIndex.whoIs reads them). */
	names: NameEntry[];
	clock: StoryTime;
	/** The latest time of each marker of the world: an effect that holds until a marker is over by then. */
	eventEnds: Map<Id, number>;
	records: LedgerRecord[];
	recordById: Map<string, LedgerRecord>;
	lastSeq: number;
}
interface Checkpoint {
	tick: number;
	seq?: number;
}
interface RelationNow {
	people: [
		Id,
		Id
	];
	bond: string;
	views: RelationView[];
	together?: string;
	ended?: boolean;
	since: number | null;
	source: "pack" | RelationChange["source"];
}
interface HistoryRecordView {
	occurrenceId: string;
	title: string;
	status: "occurred";
	account: string;
	time: string;
	timeTicks: StoryTime;
	origin: string;
	actors: string[];
	affected: string[];
	locations: string[];
	outcome: string[];
	causes: {
		occurrenceId: string;
		title: string;
	}[];
	consequences: {
		occurrenceId: string;
		title: string;
	}[];
	laterChanges: string[];
	visibility: string;
	evidence: {
		messageId: string;
		quote: string;
	}[];
}
interface EntityStateView {
	entityId: Id;
	name: string;
	kind: string;
	facts: {
		predicate: Id;
		value: FactValue;
		display: string;
		since: string;
		supportRecordId?: string;
		support: string;
	}[];
	unknown: Id[];
	uncertain: string[];
	parents: {
		predicate: Id;
		parentId: Id;
		parentName: string;
		parentFacts: string[];
	}[];
	historyOccurrenceIds: string[];
}
declare class WorldIndex {
	/** The world the state is about. */
	readonly world: World;
	readonly state: KernelState;
	private byEntity;
	private reverseCauses;
	protected phraseIndex: Map<string, Set<string>>;
	private docTokens;
	private df;
	private runtimeAlias;
	/** Whom a name of `id` found in a text means: that one. A layer above may read it as someone else (a game: a name
	 *  the player character shares with someone, in a text that names that one by nothing of their own). text:
	 *  normalized. */
	protected readAs(id: Id, _text: string): Id;
	private names;
	constructor(world: World, state: KernelState);
	/** The 称呼 entries of the kinds the table holds (names.ts NAMED_KINDS). */
	private namedOnly;
	private indexOccurrence;
	entityName(id: Id): string;
	/** The short description of an entity (the pack's static description, or a runtime entity's), for analysis
	 *  inputs; '' when there is none. */
	entityNote(id: Id): string;
	allNames(id: Id): string[];
	/** How far a pair follows the original story's stages in this branch (records before sequence `beforeSeq` only;
	 *  none: all): the stages in order, each once its from_event has occurred (the first, from_event null, from the
	 *  start). An event of a stage that went differently or did not happen breaks the line: the original stages after
	 *  it no longer simply follow (broken). index -1: no stage reached. */
	protected canonLine(k: string, beforeSeq?: number): {
		index: number;
		since: number | null;
		broken: boolean;
	};
	/** This game's changes of a pair, in record order (one that answered an event whose result was since replaced is
	 *  no longer one). */
	protected relationChanges(k: string): RelationEntry[];
	/** The relation in force between two people in this branch. It starts as the original story has it (the pack's
	 *  stages, as far as they follow here: canonLine) and, from this game's first change of the pair on, is that stage
	 *  with each change merged into it (mergeRelation) — the original stages after that no longer apply by themselves
	 *  (what an event of theirs does to the pair is worked out then: relationsDue). null: they do not know each other.
	 *  since: the story time of the last change (null: the story start). */
	relationNow(a: Id, b: Id): RelationNow | null;
	/** Everyone someone has a relation with now (pack pairs and the changes play made), by id. */
	relationsOf(id: Id): {
		other: Id;
		rel: RelationNow;
	}[];
	entityExists(id: Id): boolean;
	entityKind(id: Id): string;
	/** Exact identity resolution through names/aliases/ids; collisions are reported as ambiguous. */
	resolveEntity(phrase: string): {
		ids: Id[];
		ambiguous: boolean;
	};
	/** Find entity mentions inside free text (deterministic name/alias scan, and the words of 称呼 in force). A mention
	 *  by a name read as someone else (readAs) is that one. */
	scanEntities(text: string): {
		id: Id;
		phrase: string;
	}[];
	/** 称呼 as they stand at a story time (now, or later: a text that moves time on). */
	private namesTable;
	private namesLater;
	/** 称呼 in force now (names.ts): whom words of the story mean, the newest first. */
	namesNow(): NameNow[];
	/** The words the player said are not someone (and the text may not give them back). */
	namesDenied(): NameDenied[];
	/** Whether the words are a name of theirs (as written: their name or an alias). */
	isNameOf(words: string, id: Id): boolean;
	/** Whether the player said these words are not this one. */
	nameDenied(words: string, id: Id): boolean;
	/** Whom some words of the story mean: the one place a step looks them up (an id, a reference, a name a model wrote).
	 *  - an id is itself (a runtime id cut short, the one it starts);
	 *  - words of 称呼 in force (this turn's own first: `extra`, what the steps before found in the same text) are whom
	 *    they were found to mean;
	 *  - else by name (resolveEntity; exact: names only, no containment), leaving out whom the player said the words are
	 *    not, each read through readAs (on the text the words are from and the words themselves).
	 *  kind: only entities of that kind. readIds: an id a model gave for words of the text is read like a name (readAs): for the analysis of a text, never for a closed list of ids. at: the story time the text is at, when
	 *  later than now (a reply or message that moves time on: words of the table unused since then are over). More than
	 *  one id: the words fit several. */
	whoIs(words: unknown, o?: {
		text?: string;
		extra?: readonly NameBinding[];
		exact?: boolean;
		kind?: string;
		readIds?: boolean;
		at?: number;
	}): Id[];
	/** The one entity the words mean, or null (none, or several). */
	whoOne(words: unknown, o?: Parameters<WorldIndex["whoIs"]>[1]): Id | null;
	/** Lexical-semantic candidate search over occurrence accounts/evidence (CJK bigrams + words, IDF). */
	semanticSearch(text: string, k?: number, minScore?: number): {
		occurrenceId: string;
		score: number;
	}[];
	occurrencesForEntity(id: Id): string[];
	/** Transitive supported causes (and optionally consequences) of the given occurrences. */
	causalClosure(ids: string[], { consequences, maxNodes, maxDepth }?: {
		consequences?: boolean | undefined;
		maxNodes?: number | undefined;
		maxDepth?: number | undefined;
	}): string[];
	/** Records that established the current values of an entity's facts (state-support causal history). */
	supportingOccurrences(entityId: Id, cp?: Checkpoint): string[];
	historyView(id: string, origin?: {
		y: number;
		m: number;
		d: number;
	} | null): HistoryRecordView | null;
	entityState(entityId: Id, cp?: Checkpoint, depth?: number): EntityStateView;
	private predicateRelevantForKind;
	factKeyExists(entity: Id, predicate: Id): boolean;
}
type EngineErrorKind = "invalid_pack" | "pack_missing" | "pack_outdated" | "unresolved_start_time" | "conflicting_transcript" | "provider_failure" | "invalid_model_json" | "narrative_validation_failure" | "stale_response" | "incompatible_adapter" | "stale_memory" | "persistence_failure" | "capacity" | "cancelled" | "configuration_conflict" | "busy" | "invalid_input";
export declare class EngineError extends Error {
	kind: EngineErrorKind;
	details?: unknown;
	constructor(kind: EngineErrorKind, message: string, details?: unknown);
}
/** Version of this interface (semantic versioning; 0.x: still being shaped). */
export declare const API_VERSION = "0.7.0";
/** A story time in ticks (whole numbers; what a tick is — a minute, a turn — is the caller's): a moment, or a span. */
export type Time = number | {
	from: number;
	to: number;
};
/** How long a value holds: until a later change of the same fact, for so many ticks, or until a marker of the world
 *  is over. When it is over the fact is what it was before. */
export type Lasts = "lasting" | {
	ticks: number;
} | {
	marker: Id;
};
/** One change of a fact. set: the value from now on. clear: nothing is recorded any more. add / drop: members joining
 *  or leaving a set of entities (an organization's members). */
export type Change = {
	entity: Id;
	predicate: Id;
	set: FactValue;
	lasts?: Lasts;
} | {
	entity: Id;
	predicate: Id;
	clear: true;
} | {
	entity: Id;
	predicate: Id;
	add: Id[];
	lasts?: Lasts;
} | {
	entity: Id;
	predicate: Id;
	drop: Id[];
};
/** Who knows of something that happened: everyone, or only those named and the ones who did it. Someone it was done
 *  to knows only when named (a theft is done to its victim, who need not know of it). */
export type KnownTo = "public" | Id[];
/** One entry of the ledger. Entries are applied in the order given; `at` never moves the clock back. */
export type Entry = {
	/** The words an entry rests on, when it was read from a text (read gives them). Kept with the entry by the
	 *  caller; the ledger does not use them. */
	quote?: string;
} & (
/** Someone or something the story brought in (not in the world's definition). */
{
	type: "entity";
	at: Time;
	entity: WorldEntityDef;
}
/** Something that happened: who did it, to whom, where, what it changed, what caused it (ids of earlier events),
 *  the words it may later be spoken of by. id: unique among events (default: "e<position>"). */
 | {
	type: "event";
	at: Time;
	id?: string;
	title: string;
	account?: string;
	actors?: Id[];
	affected?: Id[];
	places?: Id[];
	changes?: Change[];
	causes?: string[];
	phrases?: string[];
	knownTo?: KnownTo;
}
/** Facts that changed with no event worth telling (a correction, a setup). */
 | {
	type: "facts";
	at: Time;
	changes: Change[];
	note?: string;
}
/** Time passes. */
 | {
	type: "time";
	at: Time;
}
/** A marker of the world is settled: it happened (default), or it was ruled out for good (happened: false). What
 *  lasts until it is over from then on; stages and versions written from it on hold only when it happened. A later
 *  entry for the same marker replaces the earlier one. */
 | {
	type: "settle";
	at: Time;
	marker: Id;
	happened?: boolean;
}
/** A confrontation — a contest whose result depends on one side's abilities against the other's — is under way
 *  (default) or over: who is in it, the things of the setting at work in it (a device running, a field on the
 *  place), those of them that stopped. The judge step rules its turns. */
 | {
	type: "confrontation";
	at: Time;
	participants: Id[];
	over?: boolean;
	things?: {
		node: Id;
		why?: string;
	}[];
	ended?: Id[];
	why?: string;
}
/** A state someone is in — hurt, bleeding, exhausted, carrying something — with a count where it is counted and
 *  how long it holds. The same text again replaces it; removed takes it away. node: what of the setting it brings
 *  (holding a sword brings what the sword is in a confrontation). */
 | {
	type: "state";
	at: Time;
	who: Id;
	text: string;
	count?: number;
	lasts?: "lasting" | {
		ticks: number;
	};
	removed?: boolean;
	node?: Id;
	/** A thing at work in the confrontation the state lasts as long as: it ends when that thing stops or the confrontation is over. */
	while?: Id;
}
/** What someone has of the setting from now on — a link to a node of the setting graph (label: what it is to
 *  them: "has", "trained in") — or no longer has (removed). Over what the world's definition gives them. */
 | {
	type: "link";
	at: Time;
	who: Id;
	node: Id;
	label: string;
	removed?: boolean;
	/** Filled in where the setting says nothing (the fill step): the lowest source — a ruling never stops a stated outcome by it. */
	filled?: boolean;
}
/** How someone acts in a confrontation, a sentence each: when they start one, how much force they use, what they
 *  do when attacked, what they would risk their life for, when they stop. Over what the world's definition writes. */
 | {
	type: "style";
	at: Time;
	who: Id;
	style: {
		start: string;
		force: string;
		response: string;
		limit: string;
		stop: string;
	};
	filled?: boolean;
}
/** People who saw an ability (or one part of it) used: they know it from then on. */
 | {
	type: "saw";
	at: Time;
	who: Id[];
	node: Id;
	part?: AbilityPart;
}
/** Words of the story that mean someone ("the tall one" is Kol). */
 | {
	type: "name";
	at: Time;
	words: string;
	entity: Id;
}
/** Something that will come of what happened: what (in words), the events it comes of (because), who will do it
 *  (by; nobody: it happens by itself — a poison takes effect, a fire spreads), whom or what it will reach (to:
 *  people, a group, a place; nobody in particular: none), the earliest time it comes (default: at once) and, when
 *  it can be missed, the time from which it no longer comes (lapses). hostile: those who do it mean harm to those
 *  it reaches. informs: those who, when it happens, come to know of the events it comes of (a witness tells the
 *  reeve: by the witness, informs the reeve); write their `learn` entries when it has happened. id: default "c<position>"; an entry with the id of an earlier one changes that one. over (with the
 *  id): it is settled — it happened (write the event down, with what it came of among its causes), or it was
 *  averted. */
 | {
	type: "consequence";
	at: Time;
	id?: string;
	what?: string;
	because?: string[];
	by?: Id[];
	to?: Id[];
	informs?: Id[];
	comes?: number;
	lapses?: number;
	hostile?: boolean;
	over?: boolean;
}
/** A grudge: the consequence in which one person holds something against one other and means to act on it (the
 *  same as a hostile consequence by the holder to the target; kept as an entry of its own because a holder's
 *  grudges against someone are taken up and settled together). Someone comes to hold a grudge against someone and means to act on it: why, the events it is held for
 *  (because: ids of earlier events), and the earliest time they come (default: at once). Each entry is a grudge of
 *  its own (id; default "g<position>"): a second one of the same holder against the same target stands beside the
 *  first. An entry with the id of an earlier one changes that one (a new reason, a later time). over: settled
 *  (acted on, or made up): the one with that id, or without an id every grudge of the holder against the target. */
 | {
	type: "grudge";
	at: Time;
	holder: Id;
	target: Id;
	id?: string;
	why?: string;
	because?: string[];
	comes?: number;
	over?: boolean;
}
/** How two people stand with each other changes (they meet, grow close, fall out). The parts given replace those
 *  parts of the relation as it stands, the rest stays: bond (what they are to each other), views (how each sees
 *  the other, and the forms of address each uses for the other: a form given replaces that form, use "dropped"
 *  ends it), together (what they do when together). ended: the relation is over. */
 | {
	type: "relation";
	at: Time;
	people: [
		Id,
		Id
	];
	bond?: string;
	views?: {
		who: Id;
		sees?: string;
		address?: {
			term: string;
			use: "always" | "usually" | "sometimes" | "dropped";
			when?: string;
		}[];
	}[];
	together?: string;
	ended?: boolean;
}
/** People come to know of an event that happened earlier (told of it, found it out). */
 | {
	type: "learn";
	at: Time;
	who: Id[];
	event: string;
}
/** What someone knows about someone else that is not an event (a secret, an identity), and the earlier events it
 *  comes from (events). Each entry is one thing known (id; default "k<position>"): a second one of the same pair
 *  stands beside the first. An entry with the id of an earlier one replaces that one. forgotten: they no longer
 *  know the one with that id, or without an id anything about the subject. */
 | {
	type: "knows";
	at: Time;
	knower: Id;
	subject: Id;
	id?: string;
	about?: string;
	events?: string[];
	forgotten?: boolean;
});
/** A relation as it stands. views: how each of the two sees the other and the forms of address they use. */
export interface RelationView_ {
	people: [
		Id,
		Id
	];
	bond: string;
	views: {
		who: Id;
		sees: string;
		address?: {
			term: string;
			use: "always" | "usually" | "sometimes";
			when?: string;
		}[];
	}[];
	together?: string;
	ended?: boolean;
	since: number | null;
}
export interface State {
	readonly world: World;
	/** Internal form (not part of the interface). */
	readonly _state: KernelState;
	readonly _index: WorldIndex;
}
/** The state the entries give in this world. */
export declare function reduce(world: World, entries: readonly Entry[]): State;
/** What made a fact what it is: the entry (its position in the entries, from 1), and the id of its event, or the
 *  note of a facts entry that has one. */
export interface Source {
	entry?: number;
	event?: string;
	note?: string;
}
export interface FactAnswer extends Source {
	known: boolean;
	value?: FactValue;
	/** Since when it holds, and (a value that lasts only so long) when it is over by itself. */
	since?: number;
	until?: number;
}
export interface Change_ {
	at: number;
	value?: FactValue;
	cleared: boolean; /** Over by itself from this time on (a change that lasts only so long): the fact is then what the latest change still holding made it. */
	until?: number;
}
export interface EventView {
	id: string;
	title: string;
	account: string;
	at: {
		from: number;
		to: number;
	};
	actors: Id[];
	affected: Id[];
	places: Id[];
	causes: string[];
	knownTo: KnownTo;
}
export interface GrudgeView {
	id: string;
	holder: Id;
	target: Id;
	why: string;
	because: string[];
	since: number;
	comes: number;
}
/** Something that is to come of what happened, in force. kind: a consequence, or a grudge (by: its holder, to: its
 *  target, what: its reason, hostile). unaware: those of `by` with no reason to know, at the time asked, of some
 *  event it comes of (nobody acts on what they do not know: a consequence with someone here is not ready). */
export interface ConsequenceView {
	id: string;
	kind: "consequence" | "grudge";
	what: string;
	by: Id[];
	to: Id[]; /** Who comes to know of its causes when it happens. */
	informs: Id[];
	because: string[];
	since: number;
	comes: number;
	lapses?: number;
	hostile: boolean;
	unaware: Id[];
}
export interface KnowledgeView {
	id: string;
	knower: Id;
	subject: Id;
	about: string;
	events: string[];
	since: number;
}
export interface Recalled extends EventView {
	/** Why it came up: it involves someone asked about, its words match the text, it was asked for by id, or it is a
	 *  cause or an effect of one that did. */
	why: ("about" | "text" | "event" | "cause" | "effect")[];
}
export declare const query: {
	/** The clock: the latest time the entries reached. */
	now(s: State): number;
	/** A time as the world's calendar writes it (default: now): the tick, its day and the tick within the day (null
	 *  in a world without days), a label to show ("D3 16:00"; with the date when the calendar gives day 0 one), how
	 *  long before now it was in words ("3 days ago"), and the calendar itself. */
	time(s: State, at?: number): {
		tick: number;
		day: number | null;
		of_day: number | null;
		label: string;
		ago: string;
		calendar: {
			tick: string;
			day: number | null;
			hour: number | null;
			origin: {
				y: number;
				m: number;
				d: number;
			} | null;
			scene: number;
		};
	};
	/** How two people stand with each other now: the world's definition (the stage its markers have reached) with the
	 *  changes entries made; null: nothing between them. since: the time of the latest change (null: from the start). */
	relation(s: State, a: Id, b: Id): RelationView_ | null;
	/** Everyone someone has a relation with now. */
	relations(s: State, of: Id): RelationView_[];
	/** What the world's definition writes of an entity, as it holds now: a part that has versions gives the one in
	 *  force (a version from a marker on holds once that marker happened), a list the items in force. nature: how
	 *  they are (habits, how they use what they can do, how they are with others, limits); mind: how they think;
	 *  style: how they act in a confrontation; abilities: what they can do, told in parts; fighting: what a thing or
	 *  a group is in a confrontation. */
	written(s: State, id: Id): {
		nature?: {
			habits: string;
			uses: string;
			others: string;
			limits: string;
		};
		mind?: MindProfile;
		style?: {
			start: string;
			force: string;
			response: string;
			limit: string;
			stop: string;
		};
		abilities: {
			id: Id;
			name: string;
			gist: string;
			text: string;
			parts: {
				part: string;
				text: string;
			}[];
		}[];
		fighting?: {
			gist: string;
			text: string;
		};
	};
	/** What someone holds and what they belong to now (or at a time): the objects whose holder they are, the groups
	 *  whose members they are among. */
	ties(s: State, id: Id, at?: number): {
		holds: Id[];
		memberOf: Id[];
	};
	/** Local time: the world's frames (places whose time is not the main clock's: another calendar, another speed),
	 *  each with its time at the main clock's `at` (now by default) and the places in it. */
	frames(s: State, at?: number): {
		id: Id;
		name: string;
		local: string;
		linked: boolean;
		places: Id[];
	}[];
	/** The confrontation under way, if one is: who is in it, since when, the things of the setting at work in it. */
	confrontation(s: State): {
		under_way: boolean;
		participants: Id[];
		since?: number;
		things: {
			node: Id;
			why: string;
		}[];
	};
	/** The states someone is in now (hurt, carrying something): each with its count where counted, since when, and
	 *  the time it is over by itself (until) when it does not last. */
	states(s: State, of: Id): {
		text: string;
		count?: number;
		since: number;
		until?: number;
		node?: Id;
	}[];
	/** What someone has of the setting now: the nodes of the setting graph they are linked to — by the world's
	 *  definition (their abilities, what they are written to have), by an object they hold or a group they belong to
	 *  (via, how), by a link entry. */
	links(s: State, of: Id): {
		node: Id;
		name: string;
		label: string;
		via?: Id;
		how?: "holds" | "belongs";
	}[];
	/** The setting graph confrontations are judged by: what the world runs on (basis), its nodes (concepts, rules,
	 *  abilities, precedents; owner: whose ability it is) and the links between them. Empty for a world without one. */
	setting(s: State): {
		basis: string;
		nodes: {
			id: Id;
			kind: string;
			name: string;
			gist: string;
			text: string;
			owner?: Id;
		}[];
		links: {
			from: Id;
			to: Id;
			label: string;
		}[];
	};
	/** A marker of the world: whether it is settled (by an entry, at `at`; happened, or ruled out), and the time it is
	 *  over at the latest when nothing settles it (by). */
	marker(s: State, id: Id): {
		settled: boolean;
		happened?: boolean;
		at?: number;
		by?: number;
	};
	/** A fact now, or as it stood at a time. */
	fact(s: State, entity: Id, predicate: Id, at?: number): FactAnswer;
	/** Every change a fact went through, in order. until: that change was over by itself then. */
	history(s: State, entity: Id, predicate: Id): (Change_ & Source)[];
	/** An entity as it stands: its name, kind and every fact known of it now (or at a time). */
	entity(s: State, id: Id, at?: number): {
		id: Id;
		name: string;
		kind: string;
		facts: {
			predicate: Id;
			value: FactValue;
			since: number;
		}[];
	} | null;
	/** The grudges in force (at a time): all, or those of one holder, or those against one target. */
	grudges(s: State, q?: {
		holder?: Id;
		target?: Id;
		at?: number;
	}): GrudgeView[];
	/** What is to come of what happened, in force (at a time), grudges among them: all, or what any of those named is to
	 *  do (by), or what is to reach any of those named (to). Each: one id or several ( — a person, the groups they belong to, the
	 *  place they are in). Earliest first. */
	consequences(s: State, q?: {
		by?: Id | Id[];
		to?: Id | Id[];
		at?: number;
	}): ConsequenceView[];
	/** What comes now: those of `consequences` whose time has come. The host stages each (or lets it pass), writes
	 *  down what happened, and settles it (over). */
	due(s: State, q?: {
		by?: Id | Id[];
		to?: Id | Id[];
		at?: number;
	}): ConsequenceView[];
	/** Whether someone has reason to know of an event (at a time): it is public, they did it, or they were told. */
	knowsOf(s: State, who: Id, event: string, at?: number): boolean;
	/** What people know about each other that is not an event: all, or by knower, or by subject. */
	knowledge(s: State, q?: {
		knower?: Id;
		subject?: Id;
		at?: number;
	}): KnowledgeView[];
	/** Whom words of the story mean (a name, an alias, or words an entry bound): the ids, one when it is clear. */
	who(s: State, words: string): Id[];
	/** One event. */
	event(s: State, id: string): EventView | null;
	/** (What a viewer knows is as of `at`: someone told of an event later did not know of it before.)
	 *  What is worth recalling now: the events that involve those asked about or changed a fact of theirs, those whose
	 *  words match the text (words shared with an event's title, account, phrases or the names of those in it: by the
	 *  words, not by the meaning), those asked for by id (a grudge's `because`), with the events that caused them
	 *  (two steps back) and those that came of them (two steps on). Only what happened by `at`. viewer: only what that character has
	 *  reason to know of (without it: everything, as a narrator who knows all). Newest first, causes after what they
	 *  explain. */
	recall(s: State, q: {
		about?: Id[];
		text?: string;
		events?: string[];
		at?: number;
		viewer?: Id;
		limit?: number;
	}): Recalled[];
};
interface RulingExchange {
	actor: Id;
	text: string;
	basis: {
		ref: string;
		quote?: string;
	}[];
	unsupported?: boolean;
}
interface StatedOutcome {
	quote: string;
	stands: boolean;
	why: string;
	basis: {
		ref: string;
		quote?: string;
	}[];
}
/** What a ruling decided, as the code accepted it. */
export interface RulingCore {
	fighters: Id[];
	exchanges: RulingExchange[];
	statuses: StatusChange[];
	witnessed: Witnessed[];
	over: boolean;
	overWhy: string;
	stopAt: string;
	/** People here who joined the confrontation this turn on their own. */
	joined: Id[];
	/** Things at work in it that stopped this turn (destroyed, switched off, carried off). */
	ended?: Id[];
	/** Objects of the world that changed hands this turn: who holds each now (null: nobody). */
	handovers?: {
		object: Id;
		to: Id | null;
	}[];
	/** Each outcome the message states, standing or stopped by an objective mechanism. */
	outcomes: StatedOutcome[];
	/** The message's words that stand although the judge ruled against them without an objective mechanism. */
	stands: string[];
	/** Nodes the walk left out for the budget. */
	cut: Id[];
	notes: string[];
	reasoning: string;
	/** The nodes the judge was given, in the walk's order. */
	walked: {
		node: Id;
		depth: number;
		full: boolean;
		from: Id;
		label: string | null;
	}[];
}
export interface Message {
	role: "system" | "user" | "assistant";
	content: string;
}
/** One request for a model: send `messages`, get text back, hand it to the step's accept. schema: the JSON Schema
 *  the answer is checked against (for a provider that takes one). */
export interface Step {
	task: "read" | "foresee" | "deliberate" | "judge" | "fill" | "identify";
	messages: Message[];
	schema: object;
	maxTokens: number; /** What accept needs again (opaque). */
	context: unknown;
}
interface Unusable {
	ok: false;
	problems: string[];
	retry: Message[];
	cut?: true;
}
interface Answered {
	cut?: boolean;
}
export interface ReadInput {
	/** The text to read: narration, a message, a report. */
	text: string;
	/** Who wrote or said it, when that matters (an entity id), and what kind of text it is. */
	by?: Id;
	kind?: "narration" | "speech" | "report";
	/** What one tick is, in words, when it is not what the world's calendar says. */
	tick?: string;
	/** The text that came just before this one and that it answers (a player's message before the narrator's reply):
	 *  a time, an amount of time or a skip stated there counts for when this text ends. It is not read itself. */
	before?: string;
	/** A prefix for the ids of the events found (unique per text: a message id). Default: from the clock and the
	 *  number of events so far. */
	idPrefix?: string;
	/** The language the titles and accounts are written in (default: the world's). */
	language?: string;
	/** The story time of this text, when the host keeps the time itself (not before the clock): every entry is at it,
	 *  and the model is not asked how much time passes. Without it the model says how far the text moves the clock. */
	at?: number;
}
/** Something the text takes for true that the ledger has otherwise. exact: the two values are of a kind that is
 *  compared as they are (true/false, a number, an entity, one of a predicate's allowed values). Not exact: free
 *  text, where the model that read the text judged that the two cannot both be true (other words for the same
 *  thing are no contradiction, and only a reader can tell). */
export interface Contradiction extends Source {
	quote: string;
	entity: Id;
	predicate: Id;
	claimed: FactValue;
	actual: FactValue;
	exact: boolean;
	since: number;
	/** Set when the ledger has nothing on the entity itself: what it lies inside, whose state (actual) rules the claim out. */
	inside?: Id;
}
export type ReadResult = 
/** entries: what the text establishes, ready to append to the ledger. contradictions: where the text takes for
 *  true what the ledger has otherwise (the entries are given all the same; whether to keep the text is the
 *  caller's decision). notes: what was left out and why.
 *  at: the story time the entries are at. Each entry carries the words of the text it rests on (quote). */
{
	ok: true;
	at: number;
	entries: Entry[];
	contradictions: Contradiction[];
	notes: string[];
} | Unusable;
export declare const read: {
	/** The request that reads a text against the state. */
	prepare(s: State, input: ReadInput): Step;
	/** The model's answer to a read step, as entries for the ledger. s: the same state the step was prepared with. */
	accept(s: State, step: Step, answer: string, how?: Answered): ReadResult;
};
export interface ForeseeInput {
	/** The events to think from (ids). Default: the latest five. */
	events?: string[];
	/** What one tick is in this world, in words: how the model counts time. */
	tick?: string;
	/** A prefix for the ids of the consequences found (unique per request). Default: from the clock. */
	idPrefix?: string;
	language?: string;
	/** The most consequences to give (default 5). */
	limit?: number;
	/** The host's own word on what it wants thought of (a genre, a tone, what to leave alone). */
	guidance?: string;
	/** The world as the host describes it, beyond what the ledger holds: the setting, its customs and powers, who
	 *  stands behind whom, what is usual there. The whole of it or the part that matters here; given to the model as
	 *  it is. Consequences are thought of within it. */
	background?: string;
}
export type ForeseeResult = 
/** entries: consequence entries, ready to append, each one after the entity entries of those it brings in.
 *  notes: what was left out and why. */
{
	ok: true;
	entries: Entry[];
	notes: string[];
} | Unusable;
export declare const foresee: {
	/** The request that asks what will come of events. */
	prepare(s: State, input?: ForeseeInput): Step;
	/** The model's answer to a foresee step, as consequence entries. s: the state the step was prepared with. */
	accept(s: State, step: Step, answer: string, how?: Answered): ForeseeResult;
};
export interface DeliberateInput {
	/** Who thinks: people of the world. One with a written way of thinking (the `mind` aspect) thinks by it; one without
	 *  is thought for as an ordinary person of their description. At most 6. */
	people: Id[];
	/** The moment they face: the text of what just happened (the end of the story so far). */
	text: string;
	/** People whose words, choices and feelings someone else decides (a player's character, another author's): nobody's
	 *  plan decides anything for them. */
	leave?: Id[];
	/** What each one knows, from the ledger: the events they know of that bear on the moment, what they know about
	 *  others, how they stand with the others, what they already mean to do. false: the caller wrote all of that into
	 *  `background` itself (nothing is added). Default true. */
	known?: boolean;
	/** Anything else the model should have: the scene, the world, who is where. */
	background?: string;
	/** Rules of the caller's own, added to the step's (one sentence each). */
	rules?: string[];
	language?: string;
}
/** One person's read of the moment. reads: what they notice or conclude (what), from what (basis), how sure, and how
 *  it comes out next: they say it (purpose: what saying it does for them), show it without words, or keep it. wants:
 *  their goal here; move: what they do; next: their answer to how others may react. */
export interface Mind {
	who: Id;
	reads: {
		what: string;
		basis?: string;
		sure?: "low" | "mid" | "high";
		surface: "say" | "show" | "keep";
		purpose?: string;
	}[];
	wants: string;
	move: string;
	next?: string;
}
export type DeliberateResult = {
	ok: true;
	minds: Mind[];
	notes: string[];
} | Unusable;
export declare const deliberate: {
	/** The request that asks what these people make of the moment. */
	prepare(s: State, input: DeliberateInput): Step;
	/** The model's answer to a deliberate step. Nothing is written to the ledger: a plan is not something that
	 *  happened (what they then do is read from the text that tells it). */
	accept(_s: State, step: Step, answer: string, how?: Answered): DeliberateResult;
};
export interface JudgeInput {
	/** What is given as done this turn, in words: by whoever plays the played ones, or by whoever starts the turn. */
	message: string;
	/** Those in the confrontation whose acts the message gives (someone plays them): they do nothing it does not
	 *  say, and an outcome it states for their act stands unless an objective mechanism of the setting stops it. */
	played?: Id[];
	/** What the message establishes as happening and what it only attempts, when the caller has told them apart. */
	statements?: string[];
	/** People here who are not in it (they may join on their own), and the places it is at. */
	present?: Id[];
	places?: Id[];
	/** Texts the judge may decide by besides the setting graph (cited by ref, with their words). */
	sources?: {
		ref: string;
		text: string;
	}[];
	/** What must not come about in this turn because something later brings it about: a fact, and what it comes by. */
	fixed?: {
		ref: string;
		entity: Id;
		predicate: Id;
		op?: "set" | "add" | "remove";
		value?: FactValue;
		only_by: string;
	}[];
	/** The end of the story so far, and the time in words. */
	recent?: string;
	time?: string;
	/** How far the setting graph is walked from those here, and how much of it is shown. */
	budget?: {
		maxDepth?: number;
		fullDepth?: number;
		chars?: number;
	};
	language?: string;
}
export type JudgeResult = 
/** ruling: the turn as it holds up (each exchange with its basis, each stated outcome standing or stopped, the
 *  states, who saw what, what changed hands, whether it is over). entries: what the turn changes in the ledger,
 *  ready to append (states, handovers, who saw what, the confrontation's end or who joined). What happened is told
 *  by the text written from the ruling: read that text for its events. */
{
	ok: true;
	ruling: RulingCore;
	entries: Entry[];
}
/** The answer stopped a stated outcome without an objective mechanism (or destroyed what is fixed): send `step`,
 *  the same request told so, and accept its answer. */
 | {
	ok: "again";
	step: Step;
	notes: string[];
} | Unusable;
export declare const judge: {
	/** The request that asks for the ruling of this turn. Throws when no confrontation is under way. */
	prepare(s: State, input: JudgeInput): Step;
	/** The model's answer to a judge step, held to what the judge was shown. */
	accept(s: State, step: Step, answer: string, how?: Answered): JudgeResult;
};
export interface FillInput {
	/** Whom to fill in (default: those in the confrontation under way). Only those who lack something are asked about. */
	who?: Id[];
	/** Those someone plays: how they act in a confrontation is their player's, so no way of acting is filled in for them. */
	played?: Id[];
	/** Texts about them the model may judge by (about: whom the text is about). */
	sources?: {
		about: Id;
		ref: string;
		text: string;
	}[];
	/** The end of the story so far, and the latest message. */
	recent?: string;
	message?: string;
	language?: string;
}
export type FillResult = {
	ok: true;
	entries: Entry[];
	notes: string[];
} | Unusable;
export declare const fill: {
	/** The request that fills in those who lack something; null when nobody does (or the setting has no concepts). */
	prepare(s: State, input?: FillInput): Step | null;
	/** The model's answer: `link` and `style` entries marked filled, for those who lacked them. */
	accept(s: State, step: Step, answer: string, how?: Answered): FillResult;
};
export interface IdentifyInput {
	/** The text that brings them in. */
	text: string;
	/** Those it shows without a name the world knows: how it calls them, a line about them, and its words about them. */
	people?: {
		name: string;
		description?: string;
		words: string;
	}[];
	/** What it shows at work in the scene that is nobody's own: its words, and what that was read as. */
	things?: {
		words: string;
		what?: string;
	}[];
	/** Those in the scene already (default: those in the confrontation under way): never the answer, and what they have
	 *  comes with them. near: people near the story now, always offered. played: those someone plays, never offered. */
	here?: Id[];
	near?: Id[];
	played?: Id[];
	/** Texts of the caller's about people of the world (looks, habits), used to find and to tell them. */
	sources?: {
		about: Id;
		text: string;
	}[];
	/** The time in words (default: now as the world's calendar writes it). */
	time?: string;
	language?: string;
}
export type IdentifyResult = 
/** people: each newcomer that is someone of the world (entity), with why. things: the nodes of the setting at work.
 *  entries: the words the text calls them by, as `name` entries. notes: what was left out. */
{
	ok: true;
	people: {
		name: string;
		entity: Id;
		why: string;
	}[];
	things: {
		node: Id;
		why: string;
	}[];
	entries: Entry[];
	notes: string[];
} | Unusable;
export declare const identify: {
	/** The request that tells them; null when nobody and nothing of the world is like what the text shows. */
	prepare(s: State, input: IdentifyInput): Step | null;
	/** The model's answer, held to the candidates it was offered. */
	accept(s: State, step: Step, answer: string, how?: Answered): IdentifyResult;
};

export {};
