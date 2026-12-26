// Canon Engine runtime: the types of its public interface (built from src/core/runtime/api.ts; do not edit by hand).
interface Ability {
	/** Unique among every ability and setting node of the world (a confrontation, a state, a witness refers to it by id). */
	id: Id;
	name: string;
	/** Other words a story uses for it: a text that has one of them names the ability, as its name does. */
	aliases?: string[];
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
	/** A place this place is part of (a room of a house, a house in a street, a district of a city). Who is in the
	 *  room is in the house; what holds of the house holds around the room. Not a map: no distances, no ways between
	 *  places. */
	within?: Id;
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
	/** What a power of theirs lets them learn that others cannot (how: its conditions). The kernel keeps it and gives
	 *  it back (query.written); what follows from it is the caller's (the game: while it reaches a player character,
	 *  that character's secrets are open to it). */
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
interface PackSetting {
	none?: string;
	basis?: string;
	nodes?: SettingNode[];
	links?: SettingNodeLink[];
}
declare const SETTING_NODE_KINDS: readonly [
	"concept",
	"rule",
	"ability",
	"precedent",
	"fight",
	"danger"
];
type SettingNodeKind = (typeof SETTING_NODE_KINDS)[number];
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
interface SettingNode {
	id: Id;
	kind: SettingNodeKind;
	name: string;
	gist: string;
	text: string;
	/** Other words a story uses for it (a node named "Noble phantasms and the release of the true name" is spoken of
	 *  as "noble phantasm"): a text that has one of them names the node, as its name does. */
	aliases?: string[];
	/** What must be so for it to hold, when it does not hold everywhere in this world: the conditions themselves, not
	 *  whose it is ("the command spells are made and resupplied by an institution's summoning system, not granted by a
	 *  Grail" — whoever brings that about in a story has it). Wherever the node is given, whole or as its gist, its
	 *  premise is given with it. */
	premise?: string;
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
	/** In the setting index only: the entity whose ability this is, or the entity itself (what it is in a fight). */
	owner?: Id;
	/** In the setting index only, for the timing of an entity's ability: from_event / until_event as written. */
	from_event?: Id | null;
	until_event?: Id | null;
	/** In the setting index only: the ability this one is a use of (its owner's; see Ability.of). */
	of?: Id;
}
interface SettingNodeLink {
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
type CombatSource = "ui" | "persona" | "play" | "fill";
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
interface Witnessed {
	node: Id;
	part?: AbilityPart | null;
	who: Id[];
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
	met?: boolean;
	came?: Id[];
	away?: Id[];
	free?: Id[];
	yields?: boolean;
	ended?: "avenged" | "reconciled" | "ui";
	quote?: string;
	source?: "play" | "ui";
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
	week?: string[];
}
export interface World {
	/** Identity of the definition: two worlds with the same hash are the same world. */
	hash: string;
	language: string;
	/** Where the clock stands before any record. */
	start: number;
	/** How this world counts time (time.ts). */
	calendar: Calendar;
}
export interface WorldEntityDef {
	id: Id;
	name: string;
	kind?: PackEntity["kind"];
	aliases?: string[];
	description?: string;
	/** A place in a time frame of its own. */
	frame?: Id;
	/** A place this place is part of (a room of a house, a house in a district): another place of the world. Who is
	 *  in the room is in the house (arrange.present, asked for the house, finds them), and query.place gives where a
	 *  place lies. It is not a map: the kernel knows no distances and no ways between places. */
	within?: Id;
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
	setting?: PackSetting;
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
		week?: string[];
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
/** How one thing that was to come ended, or that it stands: one for each time it was set for (moved to another time,
 *  the one before is `moved` and a new one begins; made again after it was over or had lapsed, a new one begins).
 *  state: standing (still to come, or in its time) — met (its people came together for it within its time: that is
 *  final, whatever was said of it later) — lapsed (its time ran out and they had not; said to have met only after
 *  that, it stays lapsed) — over (called off or settled before that; ended: how, when that was said) — moved (set
 *  for another time: movedTo) — void (all who were to do it, `by`, were dead when it would have ended: it ended when
 *  the last of them died, and a death after its time changes nothing of it).
 *  at: when it came to be so (standing: when it was first made) — never the time of asking. came, away, free: what
 *  was shown of who was there and who was not, and whose time it did not take, as it stood at the end. This is what
 *  the ledger was told, with nothing taken for granted: someone in neither `came` nor `away` was not shown either
 *  way. The lists are the caller's own: changing them changes nothing here. */
export interface Outcome {
	id: string;
	comes: number;
	lapses?: number;
	what: string;
	by: Id[];
	to: Id[];
	since: number;
	state: "standing" | "met" | "lapsed" | "over" | "moved" | "void";
	at: number;
	came: Id[];
	away: Id[];
	free: Id[];
	ended?: ConsequenceChange["ended"];
	movedTo?: number;
}
interface EngineErrorKinds {
	invalid_input: true;
}
type EngineErrorKind = keyof EngineErrorKinds;
export declare class EngineError extends Error {
	kind: EngineErrorKind;
	details?: unknown;
	constructor(kind: EngineErrorKind, message: string, details?: unknown);
}
/** Version of this interface (semantic versioning; 0.x: still being shaped). */
export declare const API_VERSION = "0.23.0";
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
	lasts?: Lasts;
};
/** Who knows of something that happened: everyone, or only those named and the ones who did it. Someone it was done
 *  to knows only when named (a theft is done to its victim, who need not know of it). Written on an event, it is who
 *  knows from the start; read from one (EventView.knownTo), it is who has grounds to know by then: those who did it,
 *  those named, those who came to know since (learn) — or everyone, once it was made public. */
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
/** Words that mean someone. passing: words of the scene (a description a text used: "the woman in the grey coat"),
 *  over a scene's length after they were last used for that one, and taken by a later entry that gives them to
 *  someone else; without it the words hold until taken away. removed: the words do not mean this one (any more):
 *  no passing name gives them back, only an entry that states them again. */
 | {
	type: "name";
	at: Time;
	words: string;
	entity: Id;
	passing?: boolean;
	removed?: boolean;
}
/** Something that will come of what happened: what (in words), the events it comes of (because), who will do it
 *  (by; nobody: it happens by itself — a poison takes effect, a fire spreads), whom or what it will reach (to:
 *  people, a group, a place; nobody in particular: none), the earliest time it comes (default: at once) and, when
 *  it can be missed, the time from which it no longer comes (lapses). hostile: those who do it mean harm to those
 *  it reaches. informs: those who, when it happens, come to know of the events it comes of (a witness tells the
 *  reeve: by the witness, informs the reeve); write their `learn` entries when it has happened. id: default "c<position>"; an entry with the id of an earlier one changes that one. over (with the
 *  id): it is settled — it happened (write the event down, with what it came of among its causes), or it was
 *  averted. met: its people have come together for it (an arrangement being kept: it stands until it lapses or
 *  is over, and is no longer something anyone failed to come to). came: who of its people has been where it is
 *  for within its time; away: who of them was shown not to be there within its time. In neither: nothing was
 *  shown of them. What was shown adds up: an entry that names one person takes nothing back of what an earlier
 *  one said (of the same arrangement at the same time). free: those of `by` whose time it does not take — what
 *  was said stands, and it is not where they will be (left out: as it was; []: it takes everyone's time again).
 *  yields: it is something of their own that gives way (an errand): where its time overlaps something else they
 *  have undertaken that does not yield, the other has them; it keeps the rest of its time, and stands. It is also
 *  what lets the program running a game decide a later request for that time (runtime: Ask.arrange.inTheWay). */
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
	met?: boolean;
	came?: Id[];
	away?: Id[];
	free?: Id[];
	yields?: boolean;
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
/** People come to know of an event that happened earlier (told of it, found it out). who 'public': it is public
 *  from then on — everyone has grounds to know of it (before that time it stays known to those it was known to). */
 | {
	type: "learn";
	at: Time;
	who: Id[] | "public";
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
	hostile: boolean; /** Its people have come together for it. */
	met?: boolean; /** Who of them has been shown where it is for within its time. */
	came?: Id[]; /** Who of them was shown not to be there within its time. */
	away?: Id[]; /** Those of `by` whose time it does not take. */
	free?: Id[];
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
/** The world as some people have grounds to know it: the same kind of state, for the same queries, holding only
 *  what they have grounds for — so that whatever reads it (a line a character says, a page of the player's
 *  handbook, a prompt written for the people of a scene) needs no rule of its own about who knows what.
 *
 *  as: one person, or several together (what any one of them has grounds to know; each event still says who of
 *  them does); left out: everyone, and only `at` bounds it. at: as of that time (default: everything recorded) —
 *  what happened later is not there, and neither is what was learned later. It looks back with the entries as they
 *  are now; it is not the state as it was computed then.
 *
 *  What someone has grounds to know (knowing.ts): an event that is public, that they did, that they were named as
 *  knowing, or that they came to know of (learn) — with the events it came of that they know of too; what they
 *  know about someone (knows); what is to come that they are to do or, where nobody means harm by it, that is with
 *  them, and of it what is theirs (whose time it does not take is that one's alone; who was there, those who were
 *  there). Being asked about, being named in a text, being the one something was done to are none of these.
 *
 *  facts 'known' (default): each fact as they last had grounds to know it — a change made by an event they do not
 *  know of is not there, so a value may be out of date, which is what they have. A change no event made (a `facts`
 *  entry, the world's definition) has no knowers of its own and is so for everyone. facts 'world': each fact as it
 *  is, with what made a change left unsaid where they do not know of it — for whoever tells a scene to these
 *  people: a door someone locked in secret is locked.
 *
 *  Who and what there is, how they are called, which markers are settled, how two people stand, the confrontation
 *  and the states people are in are world state and are as they are. Nothing is stored: the same entries, people and
 *  time give the same state. */
export declare function project(s: State, o?: {
	as?: Id | Id[];
	at?: number;
	facts?: "known" | "world";
}): State;
export declare const query: {
	/** The clock: the latest time the entries reached. */
	now(s: State): number;
	/** A time as the world's calendar writes it (default: now): the tick, its day and the tick within the day (null
	 *  in a world without days), a label to show ("D3 16:00"; with the date when the calendar gives day 0 one), how
	 *  long before now it was in words ("3 days ago"), the day of the week it falls on (null: the calendar has none),
	 *  and the calendar itself. */
	time(s: State, at?: number): {
		tick: number;
		day: number | null;
		of_day: number | null;
		label: string;
		ago: string;
		weekday: string | null;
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
			week?: string[];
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
			perceives?: {
				kinds: string[];
				how?: string;
			};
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
	 *  abilities, precedents, fights; owner: whose ability it is) and the links between them. Empty for a world without one. */
	setting(s: State): {
		basis: string;
		nodes: {
			id: Id;
			kind: string;
			name: string;
			gist: string;
			text: string; /** what must be so for it to hold (left out: it holds everywhere in this world). */
			premise?: string;
			owner?: Id;
		}[];
		links: {
			from: Id;
			to: Id;
			label: string;
		}[];
	};
	/** The nodes of the setting a text names, in the order of the text, with the words that name each: concepts,
	 *  rules and abilities whose name stands in it. What belongs to one entity (its own abilities, what an
	 *  organization or an object is) counts only when that entity is among `owners` (those in the scene, those the
	 *  text speaks of). Code, no model: what a text only describes is not found. With `reach` (from these nodes,
	 *  `inward`): the part of the setting a text brings into play. */
	named(s: State, o: {
		text: string;
		owners?: Id[];
	}): {
		node: Id;
		name: string;
		words: string;
	}[];
	/** The part of the setting graph that some people and things reach: from each of `from` (entities: people, a
	 *  place, an object; or nodes of the graph themselves) what they are linked to and the fights they were in,
	 *  then outward along the links between nodes up to maxDepth (default 3). The walk never goes into another entity.
	 *  Nodes up to fullDepth (default 2) come whole (text, parts), further ones as their gist.
	 *  Precedents come by what they are a case of: one is reached when a start is, is linked to, or has as its own
	 *  ability a thing the precedent is linked to. It comes with `caseOf`, those things; whole when all it is a case
	 *  of is in play here. So people the world never wrote still get how such meetings went.
	 *  In the order of what matters first (what the starts are linked to; the precedents that fit whole or bear on
	 *  more than one start, and fights the starts share; then further out and a few precedents that fit in part; the
	 *  starts take turns), until `chars` is used up (default 9000; null: no bound): what did not fit is in `left`.
	 *  filled: false leaves out links that are a guess (source "fill"). The walk `judge` shows its model, for a host's own.
	 *  inward: from a start that is a node (true: every such start; or those listed), also the nodes that link to it —
	 *  one step, marked `inward`, after everything reached along the links, and never what belongs to one entity: what
	 *  depends on it, what is made of it, what counters it. For reading around what a text names (`named`).
	 *  A node that holds only under a condition gives it as `premise`, whole or as a gist. */
	reach(s: State, o: {
		from: Id[];
		maxDepth?: number;
		fullDepth?: number;
		chars?: number | null;
		filled?: boolean;
		inward?: boolean | Id[];
	}): {
		nodes: {
			id: Id;
			kind: string;
			name: string;
			owner?: Id;
			depth: number; /** which of `from` reach it. */
			from: Id[]; /** what it was reached from (one of `from`, or a node) and by which link (null: the start itself, or a fight it was in). */
			through: {
				from: Id;
				label: string | null;
			};
			/** it links to `through.from` (the walk went against the link). */ inward?: true;
			/** a precedent: the things `from` have in play that it is a case of (through.from: the first of them). */ caseOf?: Id[];
			full: boolean;
			gist: string;
			premise?: string;
			text?: string;
			parts?: {
				part: string;
				text: string;
			}[];
			who?: Id[];
		}[];
		left: Id[];
		chars: number;
	};
	/** The setting in play for some texts: the whole of reading the setting graph by what is written, as one step.
	 *  The nodes the texts name (`named`) come whole; what they link to and what links to them, as gists; with them
	 *  what the people acting are in this setting (`actors`, and whoever the texts speak of: the concepts they are
	 *  linked to, as gists) and the rules those concepts come under — a rule often stands between the thing named and
	 *  the one who touches it. `owners`: those whose own things the texts may name (the scene). `carried`: what was in
	 *  play before these texts (the answer of `inPlayAfter` for the reading before): it starts the reading too, without
	 *  its name. `chars`: the budget (default 2500; null: no bound); what did not fit is in `left`. `most`: how many
	 *  nodes named or carried the reading starts from at most — those the texts name first, then the carried ones, the
	 *  least idle first (default: all). `touched`: what the texts bring into play without naming it, with the words
	 *  that show it (the answer of the `touch` step, which takes a model): each counts as named. `unmeant`: nodes whose
	 *  name stands in the texts with another meaning (the same answer): not named by them. Each node says why it is there (`tie`). A node that holds only under a
	 *  condition gives it as `premise`, whole or as a gist: whoever reads the node reads what must be so for it to
	 *  hold. Nothing in play: no nodes. */
	inPlay(s: State, o: {
		texts: string[];
		owners?: Id[];
		actors?: Id[];
		carried?: {
			node: Id;
			idle: number;
		}[];
		touched?: {
			node: Id;
			words: string;
		}[];
		unmeant?: Id[];
		chars?: number | null;
		most?: number | null;
	}): {
		nodes: {
			id: Id;
			kind: string;
			name: string;
			owner?: Id;
			depth: number;
			full: boolean;
			gist: string;
			premise?: string;
			text?: string;
			parts?: {
				part: string;
				text: string;
			}[];
			/** named: the texts name it (words). meant: they bring it into play without its name (`touched`; words). carried: in play since before. is: what `who` is (by the link `label`). link: reached from `from` by the link `label` (inward: it links to `from`). */
			tie: {
				how: "named";
				words: string;
			} | {
				how: "meant";
				words: string;
			} | {
				how: "carried";
			} | {
				how: "is";
				who: Id;
				label: string;
			} | {
				how: "link";
				from: Id;
				label: string | null;
				inward?: true;
			};
		}[];
		named: {
			node: Id;
			name: string;
			words: string;
			meant?: true;
		}[];
		carried: {
			node: Id;
			idle: number;
		}[];
		are: {
			node: Id;
			who: Id;
		}[];
		left: Id[];
		chars: number;
	};
	/** What stays in play after a reply to a reading (`inPlay`), for the next one's `carried`. What the reading named
	 *  stays; what it carried stays until `turns` replies in a row have gone by in which nothing named it (`again`:
	 *  the carried nodes the reply itself names — idle from 0 again); what the reply brings up by name and was not in
	 *  the reading (`raised`) is in play for the next turn only, unless named again. A host keeps the answer with the
	 *  reply and drops it when the story leaves the scene behind (a jump in time). */
	inPlayAfter(s: State, o: {
		named: Id[];
		carried?: {
			node: Id;
			idle: number;
		}[];
		again?: Id[];
		raised?: Id[];
		turns: number;
	}): {
		node: Id;
		idle: number;
	}[];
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
	/** Where a place lies: the places it is part of, the nearest first (within: the house a room is in, the street
	 *  the house is in), and the places that are part of it, at any depth (contains). From the world's definition and
	 *  the entries that brought places in (an entity's `within`). null: not a place of this world. */
	place(s: State, id: Id): {
		id: Id;
		name: string;
		within: Id[];
		contains: Id[];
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
	/** How what was to come ended, or that it stands: one outcome for each time a thing was set for, in the order they
	 *  began (id: of that one thing; left out: of everything). Unlike `consequences`, which lists what is in force,
	 *  this stays answerable after its time: met, lapsed (its time ran out and its people had not met), over (called
	 *  off or settled), moved (to another time: the next outcome of that id), void, or standing — with who was shown
	 *  there and who was shown away. What the ledger was told and no more: it does not say who was to blame, who
	 *  waited, or who knows of it (the events written of it say that: knowsOf). at: as known at that time. */
	outcomes(s: State, q?: {
		id?: string;
		at?: number;
	}): Outcome[];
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
	/** Whether a condition holds now (or at a time), part by part. A condition is data: a host writes what must be so
	 *  for a line to be said, a choice to be offered, a scene to start, a route to stay open, and asks it here; the
	 *  answer says which parts hold and what each rests on. Every test is computed from the ledger (no model). */
	check(s: State, c: Condition, at?: number): CheckAnswer;
};
/** What a host can ask of the ledger as data (query.check). Atoms: */
export type Condition = {
	all: Condition[];
} | {
	any: Condition[];
} | {
	not: Condition;
}
/** An event is in the ledger, at or before the time. */
 | {
	happened: string;
}
/** Someone has reason to know of an event (knowsOf): false while it has not happened. */
 | {
	knows: Id;
	of: string;
}
/** Someone knows something about someone that is not an event (a `knows` entry in force; id: that one). */
 | {
	knows: Id;
	about: Id;
	id?: string;
}
/** A fact holds: it is known, and (when given) its value is `is`, a set of entities has `has` among it, a number is
 *  at least `atLeast` and below `below`. */
 | {
	fact: [
		Id,
		Id
	];
	is?: FactValue;
	has?: Id;
	atLeast?: number;
	below?: number;
}
/** A marker of the world is settled: it happened (default), or (happened: false) it was ruled out. */
 | {
	settled: Id;
	happened?: boolean;
}
/** A consequence or grudge is in force (not over, not lapsed); due: it has come (its time is here). */
 | {
	coming: string;
	due?: boolean;
}
/** Two people have a relation that is not over. */
 | {
	related: [
		Id,
		Id
	];
}
/** Someone is in a state, by its text as written (hurt, carrying the letter). */
 | {
	state: string;
	of: Id;
};
/** One atom of a condition: whether it holds, whether the condition wants it to (false under an odd number of
 *  `not`), and what it rests on (the entry, the event) when it holds. ok: holds === wanted. */
export interface CheckPart extends Source {
	test: Condition;
	holds: boolean;
	wanted: boolean;
	ok: boolean;
	why?: string;
}
export interface CheckAnswer {
	ok: boolean;
	parts: CheckPart[];
}
/** One part of what a step tells the model. fixed: a step's prepare does not let it change. */
export interface PromptPart {
	id: string;
	text: string;
	fixed?: true;
}
/** A step's prompt: its words, its parts in order, and the text they make (the parts joined by line breaks; an
 *  empty part is left out). */
export interface Prompt<W = Record<string, string>> {
	words: W;
	parts: PromptPart[];
	text: string;
}
/** How a caller changes a step's prompt. words: its own for some of the step's words; parts: a text in place of a
 *  part, by id, or null (or '') to leave it out; add: sentences of its own, each a line, after the step's own rules
 *  (before the shape of the answer where the prompt ends with it). */
export interface PromptOptions<W = Record<string, string>> {
	words?: Partial<W>;
	parts?: Record<string, string | null>;
	add?: string[];
}
interface IdentifyWords {
	Msg: string;
	msg: string;
	sources: string;
	madeUp: string;
	playedToo: string;
}
interface TouchWords {
	Msg: string;
	msg: string;
}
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
		label: string | null; /** a precedent: reached through what it is a case of (`from`: the first of those in play). */
		precedent?: true;
	}[];
}
interface JudgeWords {
	writer: string;
	prose: string;
	sources: string;
	ownSource: string;
	messageIs: string;
	liveJoin: string;
	steps: string;
	before: string;
	anOutcome: string;
	kMessage: string;
	kOutcomes: string;
	kFixed: string;
	msg: string;
	Played: string;
	played: string;
	author: string;
}
export interface Message {
	role: "system" | "user" | "assistant";
	content: string;
}
/** One request for a model: send `messages`, get text back, hand it to the step's accept. schema: the JSON Schema
 *  the answer is checked against (for a provider that takes one). */
export interface Step {
	task: "read" | "foresee" | "deliberate" | "choose" | "speak" | "judge" | "fill" | "identify" | "touch" | "touch_check";
	messages: Message[];
	schema: object;
	maxTokens: number; /** What accept needs again (opaque). */
	context: unknown;
	/** 'off': the step is made to be answered straight away, without the model thinking first (a reading against a
	 *  list: a model that thinks goes through the list entry by entry, for thousands of tokens, to the same answer or
	 *  to none). Turn the model's thinking off for this request where its provider has a switch for it; `maxTokens`
	 *  is then all it needs. Where thinking cannot be turned off, the thinking needs room on top of `maxTokens`, and
	 *  how much is the model's habit, which the engine cannot know. */ thinking?: "off";
	/** On a step that asks for the rest of an answer that was cut: what arrived whole so far (opaque). */ sofar?: unknown;
}
interface Unusable {
	ok: false;
	problems: string[];
	retry: Message[];
	cut?: true;
	rest?: Step;
}
interface Answered {
	cut?: boolean;
}
export interface ReadInput {
	/** The wording of the request, changed: see `prompts`. */
	prompt?: PromptOptions<{
		language: string;
	}>;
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
	/** What must not come about in this text (the same lines as judge's `fixed`): something later brings it about, or
	 *  needs it not to (someone alive for it). The text is read all the same; where an entry brings one about, it is
	 *  in the result's `broken`, and whether to keep the text is the caller's decision. */
	fixed?: {
		ref: string;
		entity: Id;
		predicate: Id;
		op?: "set" | "add" | "remove";
		value?: FactValue;
		only_by: string;
	}[];
}
/** An entry of a read text that brings about what `fixed` says must not come about. */
export interface Broken {
	ref: string;
	only_by: string;
	entity: Id;
	predicate: Id;
	quote: string; /** The event that does it, when an event does. */
	event?: string;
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
	/** Where an entry brings about one of the input's `fixed` (only when it gave some). */
	broken?: Broken[];
} | Unusable;
export declare const read: {
	/** The request that reads a text against the state. */
	prepare(s: State, input: ReadInput): Step;
	/** The model's answer to a read step, as entries for the ledger. s: the same state the step was prepared with. */
	accept(s: State, step: Step, answer: string, how?: Answered): ReadResult;
};
export interface ForeseeInput {
	/** The wording of the request, changed: see `prompts`. */
	prompt?: PromptOptions<{
		language: string;
	}>;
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
	/** People whose words and choices someone else decides (a player's character): no consequence has them do anything.
	 *  One that would is left out; what happens to them is still thought of. */
	leave?: Id[];
	/** The world as the host describes it, beyond what the ledger holds: the setting, its customs and powers, who
	 *  stands behind whom, what is usual there. The whole of it or the part that matters here; given to the model as
	 *  it is. Consequences are thought of within it. */
	background?: string;
	/** What must not come about (the same lines as read's and judge's `fixed`): something later brings it about, or
	 *  needs it not to (someone alive for it). The model is told that no consequence brings one about. It does not
	 *  always hold to it, and a consequence is a sentence with no facts for code to check: a host that stages one as it
	 *  stands reads that sentence with read's `fixed` first. Told only when given. */
	fixed?: {
		ref: string;
		entity: Id;
		predicate: Id;
		op?: "set" | "add" | "remove";
		value?: FactValue;
		only_by: string;
	}[];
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
	 *  is thought for as an ordinary person of their description. Any number: all are asked in one request, and the
	 *  step's maxTokens grows with them. */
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
	/** The wording of the request, changed: see `prompts` (rules of your own: `add`). */
	prompt?: PromptOptions<{
		language: string;
	}>;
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
/** Something someone could do, in the host's words: a line, an act, a card to play, a route to take. needs: what must
 *  be so for it to be open to them at all (query.check; code decides it, not the model). */
export interface ChooseOption {
	id: string;
	text: string;
	needs?: Condition;
}
export interface ChooseInput {
	/** Who chooses: a person of the world. They choose by their written mind and nature, and what they know. */
	who: Id;
	/** What they could do. Those whose needs do not hold are not offered. */
	options: ChooseOption[];
	/** The moment they face, when there is one in words (what just happened). Picks what of their past is given. */
	text?: string;
	/** What they know and intend, from the ledger (as deliberate gives it). false: the caller wrote it into background. Default true. */
	known?: boolean;
	/** Anything else the model should have: the scene, the game's state in words. */
	background?: string;
	/** The wording of the request, changed: see `prompts` (rules of your own: `add`). */
	prompt?: PromptOptions<{
		language: string;
	}>;
	language?: string;
}
/** The options open to someone (their needs hold) and those held back, with the parts that failed. */
export interface Offer {
	open: ChooseOption[];
	held: {
		id: string;
		parts: CheckPart[];
	}[];
}
export type ChooseResult = {
	ok: true;
	choice: string;
	why: string;
	notes: string[];
} | Unusable;
/** Something someone could do with a stretch of time, for a draw (choose.draw): the everyday, which no model is
 *  asked about. The caller's own fields (a place, words for it) stay on it and come back with what was drawn.
 *  weight: how likely it is against the others beside it (default 1; 0 or less: never). needs: what must be so for it
 *  to be open (query.check). takes: the least time it takes, all told. options: the ways of doing it — when it is
 *  drawn one of them is drawn in turn, and it is open only while one of them is. */
export interface DrawOption {
	id: string;
	weight?: number;
	needs?: Condition;
	takes?: number;
	options?: DrawOption[];
}
/** How an option stood in a draw. share: its part of the weight of those open beside it (0: not open). why it was
 *  not open: its weight, its needs (parts: which), the time (takes against the time at hand), or none of its ways
 *  being open (ways: how each stood). */
export interface DrawStanding {
	id: string;
	weight: number;
	open: boolean;
	share: number;
	why?: "weight" | "needs" | "time" | "ways";
	parts?: CheckPart[];
	takes?: number;
	ways?: DrawStanding[];
}
/** One layer of a draw: the options beside each other (in the order they were drawn from), the number drawn in
 *  [0, 1), and the one it fell on (null: none was open). of: the option whose ways these are (null: the first layer). */
export interface DrawLayer {
	of: string | null;
	options: DrawStanding[];
	draw: number;
	chosen: string | null;
}
/** What was drawn: the option of each layer, first to last (empty: nothing was open), and how each layer stood. */
export interface Drawn<O extends DrawOption = DrawOption> {
	path: string[];
	chosen: O[];
	layers: DrawLayer[];
}
export declare const choose: {
	/** The options open to them now: code checks each one's needs against the ledger. One open option needs no model. */
	offer(s: State, input: Pick<ChooseInput, "options"> & {
		at?: number;
	}): Offer;
	/** Which of the options is taken, with no model: drawn by weight among those open, layer by layer (an option's
	 *  ways are drawn after it, so adding ways to one changes nothing of how often it is taken against the others).
	 *  The draw is fixed by `key`: the same key, options and world give the same answer however often and in whatever
	 *  order it is asked, so make the key of everything that tells one draw from another (the game, who, the day, the
	 *  stretch of it). Options are drawn from in the order of their ids, whatever order they were given in.
	 *  time: the time at hand (an option that takes longer is out); at: the time its needs are checked at (default
	 *  now); draws: the numbers to use in place of the key's, one a layer (to test a table of weights). */
	draw<O extends DrawOption>(s: State, input: {
		options: O[];
		key: string;
		time?: number;
		at?: number;
		draws?: number[];
	}): Drawn<O>;
	/** The request that asks which of the open options they take. Throws when fewer than two are open: there is
	 *  nothing for a model to choose (offer tells which one, if any). */
	prepare(s: State, input: ChooseInput): Step;
	/** The model's answer: the option taken and why. Nothing is written to the ledger: what they then do is the host's
	 *  to stage and write down. */
	accept(_s: State, step: Step, answer: string, how?: Answered): ChooseResult;
};
export interface SpeakInput {
	/** Who speaks: a person of the world. They speak as their written mind and nature have them speak, from what they
	 *  know. */
	who: Id;
	/** Whom they speak to (people of the world). How they address each one is given from the ledger: the forms of
	 *  address in force between the two. */
	to?: Id[];
	/** What the line is to do, in the host's words: the option they took (choose), an answer to give, a thing to tell.
	 *  The line does that and commits them to nothing more. Without it they say what they would say to the moment
	 *  (`text`). One of the two is needed. */
	act?: string;
	/** The moment: what was just said or done. Picks what of their past is given. */
	text?: string;
	/** The ways of saying it the host can show — a face, a gesture, a tone, in its own list. Given, the answer names
	 *  the one that fits (`manner`). */
	manners?: {
		id: string;
		text: string;
	}[];
	/** How long the line is, in words for the model ("one short sentence", "up to three sentences"). Default: what one
	 *  says in one breath. */
	length?: string;
	/** People whose words and choices someone else decides (a player's character): the line puts no words in their
	 *  mouth and decides nothing for them. */
	leave?: Id[];
	/** What they know and intend, from the ledger (as deliberate gives it). false: the caller wrote it into background. Default true. */
	known?: boolean;
	/** Anything else the model should have: the scene, the game's state in words. */
	background?: string;
	/** The wording of the request, changed: see `prompts` (rules of your own: `add`). */
	prompt?: PromptOptions<{
		language: string;
		length: string;
	}>;
	language?: string;
}
export type SpeakResult = {
	ok: true;
	line: string;
	manner: string | null;
	notes: string[];
} | Unusable;
export declare const speak: {
	/** The request that asks for the words this person says now. */
	prepare(s: State, input: SpeakInput): Step;
	/** The model's answer: the words spoken (marks around them taken off) and, where the host gave its manners, the one
	 *  it is said in. Nothing is written to the ledger: that it was said, and what came of it, is the host's to write
	 *  down (an event; `read` reads a text for what it establishes). */
	accept(_s: State, step: Step, answer: string, how?: Answered): SpeakResult;
};
export interface JudgeInput {
	/** The wording of the request, changed: see `prompts`. */
	prompt?: PromptOptions<JudgePromptWords>;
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
	/** What the message brings into play of the setting without naming it, and the nodes whose name stands in it with
	 *  another meaning: the answer of the `touch` step for the message (as for query.inPlay). Without them the judge
	 *  is shown, beside what those here reach, only what the message names. */
	touched?: {
		node: Id;
		words: string;
	}[];
	unmeant?: Id[];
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
	/** The wording of the request, changed: see `prompts`. */
	prompt?: PromptOptions<{
		language: string;
	}>;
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
	/** The wording of the request, changed: see `prompts`. */
	prompt?: PromptOptions<IdentifyPromptWords>;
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
export interface TouchInput {
	/** The wording of the request, changed: see `prompts`. */
	prompt?: PromptOptions<TouchWords>;
	/** The wording of the checks the reading carries (`prompts.holder`, `prompts.meant`). */
	checkPrompts?: {
		holder?: PromptOptions<Record<string, never>>;
		meant?: PromptOptions<Record<string, never>>;
	};
	/** The text read. */
	text: string;
	/** Those whose own things the text may show (the scene): what belongs to them is offered too. */
	owners?: Id[];
}
export type TouchResult = 
/** touched: the nodes of the setting the text brings into play though it does not name them, each with the words
 *  of the text that show it. unmeant: the nodes whose name stands in the text with another meaning. Both for
 *  `query.inPlay`, under the same names. notes: what was left out. */
{
	ok: true;
	touched: {
		node: Id;
		words: string;
	}[];
	unmeant: Id[];
	notes: string[]; /** acceptAll: the passages (by number, from 0) that were not read. */
	unread?: number[];
	/** The abilities among `touched` are each to be checked by a request of its own: whether the one who does the
	 *  thing in the text is one who has that ability. Send these and give the answers to `touch.settle`. Absent
	 *  when nothing needs it. Unsettled, `touched` is the reading as the model gave it. */
	checks?: Step[];
} | Unusable;
export declare const touch: {
	/** The request that says it; null when the world has no setting or the text is empty. The list of the world's
	 *  entries is the same for every text and stands first in the request. Hold the model to the step's `maxTokens`
	 *  (it goes with the length of the text): a model that thinks before it answers spends whatever limit it is given,
	 *  a minute and more where seconds do. For a text longer than a few paragraphs use `prepareAll`. */
	prepare(s: State, input: TouchInput): Step | null;
	/** A long text (a character sheet, a script, a chapter) read a passage at a time: one request for each passage
	 *  of at most `chars` characters (1200 when not given), cut where the text pauses (paragraphs, then sentences).
	 *  Send them beside each other, each held to its own `maxTokens`, and give the answers to `acceptAll`. One request
	 *  for the whole of a long text either runs for minutes or, held to a limit, misses most of it. A text no longer
	 *  than `chars` gives the one request `prepare` gives. */
	prepareAll(s: State, input: TouchInput & {
		chars?: number;
	}): Step[];
	/** The answers to the requests of `prepareAll`, in their order (and how each ended, when known), as one reading of
	 *  the whole text. A passage whose answer cannot be used, or has none (null), is left out with a note and its
	 *  number in `unread` (from 0): what it names still counts, and it can be asked again by itself (`accept`). Only
	 *  when no passage could be read is the result unusable. */
	acceptAll(s: State, steps: Step[], answers: (string | null)[], how?: (Answered | undefined)[]): TouchResult;
	/** The model's answer, held to what was offered and to the words of the text. */
	accept(s: State, step: Step, answer: string, how?: Answered): TouchResult;
	/** The answers to a reading's `checks`, in their order (and how each ended, when known): the reading without the
	 *  abilities that are not the doer's — an ordinary act that only resembles one (a human keeping quiet is not using
	 *  a spirit's skill of hiding its presence). An ability is left out only when every check of it says so; one whose
	 *  check has no usable answer (null for none) stays, with a note. */
	settle(s: State, reading: TouchResult, answers: (string | null)[], how?: (Answered | undefined)[]): TouchResult;
};
export type JudgePromptWords = JudgeWords & {
	language: string;
};
export type IdentifyPromptWords = IdentifyWords & {
	language: string;
};
/** What each reasoning step tells the model, as parts you can read and change. prompts.<step>(options?) gives the
 *  step's words, its parts in order and the text they make; give the same options as `prompt` in the step's input
 *  and its request is written that way (touch's checks: `checkPrompts`). In a step's prepare the parts and words its
 *  input and answer depend on are fixed (marked `fixed`; the language comes from the input). Here, alone, anything
 *  may change: a host that sends requests of its own takes the text with its own words. */
export declare const prompts: {
	read: (o?: PromptOptions<{
		language: string;
	}>) => Prompt<{
		language: string;
	}>;
	foresee: (o?: PromptOptions<{
		language: string;
	}>) => Prompt<{
		language: string;
	}>;
	deliberate: (o?: PromptOptions<{
		language: string;
	}>) => Prompt<{
		language: string;
	}>;
	choose: (o?: PromptOptions<{
		language: string;
	}>) => Prompt<{
		language: string;
	}>;
	speak: (o?: PromptOptions<{
		language: string;
		length: string;
	}>) => Prompt<{
		language: string;
		length: string;
	}>;
	judge: (o?: PromptOptions<JudgePromptWords>) => Prompt<JudgePromptWords>;
	fill: (o?: PromptOptions<{
		language: string;
	}>) => Prompt<{
		language: string;
	}>;
	identify: (o?: PromptOptions<IdentifyPromptWords>) => Prompt<IdentifyPromptWords>;
	touch: (o?: PromptOptions<TouchWords>) => Prompt<TouchWords>;
	holder: (o?: PromptOptions<Record<string, never>>) => Prompt<Record<string, never>>;
	meant: (o?: PromptOptions<Record<string, never>>) => Prompt<Record<string, never>>;
};
/** A stretch of someone's day (ticks: from, up to and not including to) and what they could do in it. */
export interface Stretch<O extends DrawOption = DrawOption> {
	id: string;
	from: number;
	to: number;
	options: O[];
}
/** A time someone is spoken for: from when to when, what for, where (null: not said), and when it was made (what was
 *  not made yet when a free part of the day began did not shorten it; left out: known from the start). firm: it holds
 *  over the others where they overlap (something that cannot be otherwise; of the rest, the one that began first).
 *  yields: it gives way to the others where they overlap (something of their own that can wait), and has the rest of
 *  its time. */
export interface Commitment {
	id: string;
	from: number;
	to: number;
	what: string;
	place: string | null;
	made?: number;
	firm?: boolean;
	yields?: boolean;
}
/** Where someone is and what they are about at a time. from, to: the span this holds for. by: a draw among the
 *  options of the stretch, a commitment, or none (no stretch covers the time, nothing was open, or they are dead).
 *  doing / path: the options drawn, first to last. place: the place of the last drawn option that has one, or the
 *  commitment's. key: what the draw is known by (keep `path` under it and give it back in `kept`, and the draw
 *  stands whatever changes later). layers: how the draw stood, for a developer — not something anyone in the world
 *  knows. */
export interface Whereabouts<O extends DrawOption = DrawOption> {
	who: Id;
	at: number;
	from: number;
	to: number;
	by: "draw" | "commitment" | "none";
	stretch: string | null;
	doing: O[];
	path: string[];
	commitment: Commitment | null;
	place: string | null;
	key: string | null;
	layers: DrawLayer[];
}
export interface ArrangeInput<O extends DrawOption = DrawOption> {
	who: Id;
	/** The time asked about. Default: now. */
	at?: number;
	/** What tells this game's draws from another's. */
	seed: string;
	/** The stretches of their day around the time asked (they do not overlap). */
	stretches: Stretch<O>[];
	/** Commitments beside those of the ledger (what is coming by them). */
	commitments?: Commitment[];
	/** Draws kept from before, by key: used as they are while their options still exist. */
	kept?: Record<string, string[]>;
}
export declare const arrange: {
	/** Where someone is and what they are about at a time. */
	at<O extends DrawOption>(s: State, input: ArrangeInput<O>): Whereabouts<O>;
	/** Who of these people is at one of these places at a time (places omitted: everyone who is somewhere), each with
	 *  what they are about. Everyone's day is asked: someone who came from far away is found like someone who is
	 *  always there. */
	present<O extends DrawOption>(s: State, input: {
		people: {
			who: Id;
			stretches: Stretch<O>[];
			commitments?: Commitment[];
		}[];
		places?: string[];
		at?: number;
		seed: string;
		kept?: Record<string, string[]>;
	}): Whereabouts<O>[];
	/** What has someone within a span of time (from, up to and not including to; left out: a scene long): what the
	 *  ledger has them committed to (something coming by them, from the time it comes until it lapses or was settled;
	 *  one with no end, a scene long) and the caller's own commitments, as far as they overlap the span. Those that
	 *  cannot be otherwise first, then the soonest. Empty: nothing has them then. With no model: the question to ask
	 *  before someone is offered to undertake something for that time. */
	held(s: State, input: {
		who: Id;
		from: number;
		to?: number;
		commitments?: Commitment[];
	}): Commitment[];
};
interface EngineErrorKinds {
	invalid_pack: true;
	pack_missing: true;
	pack_outdated: true;
	unresolved_start_time: true;
	conflicting_transcript: true;
	provider_failure: true;
	invalid_model_json: true;
	narrative_validation_failure: true;
	stale_response: true;
	incompatible_adapter: true;
	stale_memory: true;
	persistence_failure: true;
	capacity: true;
	cancelled: true;
	configuration_conflict: true;
	busy: true;
	story_needs: true;
	contradiction: true;
}
/** One day of the world's calendar: its number, and its first tick and the next day's. */
export interface DayOf {
	n: number;
	from: number;
	to: number;
}
/** Whose days are arranged, and the stretches of one person's day: a function of its arguments alone, the same
 *  answer whenever it is asked (what changes with the world belongs in the options' `needs`). A stretch may run past
 *  the end of its day. */
export interface Days<O extends DrawOption = DrawOption> {
	people: Id[] | (() => Id[]);
	of: (who: Id, day: DayOf) => Stretch<O>[] | null | undefined;
}
interface Arrangement {
	id: string;
	what: string;
	by: Id[];
	to: Id[];
	place: Id | null;
	comes: number;
	lapses?: number;
	met?: boolean;
	came?: Id[];
	away?: Id[];
	free?: Id[];
	yields?: boolean;
}
interface InTheWay {
	who: Id;
	id: string;
	what: string;
	from: number;
	to: number;
	place: Id | null;
}
/** What a reply did to the arrangements: made or moved (as it now stands), or called off; quote: the words for it. */
/** inTheWay: what of their own those who undertake it have within its time, that gives way (the program running the
 *  game decides it: its ruling may refuse, let it stand — the other gives way for that time — or have them say yes
 *  with their time left as it is, `free`). */
export interface Arranged extends Arrangement {
	status: "made" | "changed" | "called_off";
	quote: string;
	inTheWay?: InTheWay[];
}
/** Why time stopped before the time asked for. event: an original event the player character has taken up begins.
 *  coming: something that comes of what happened reaches a player character (a grudge acted on, a consequence), or
 *  the time has come of something a player character undertook themselves. */
export type Stop = {
	why: "event";
	at: number;
	event: Id;
	title: string;
} | {
	why: "coming";
	at: number;
	id: string;
	what: string;
	by: Id[];
	to: Id[];
	hostile: boolean; /** from when it no longer comes: what is to be said of it (who came) is said before time is moved past this */
	lapses?: number;
};
/** A clock entry as it was read: the time asked for, the time reached, and what stopped it there. */
export interface Advance {
	asked: number;
	reached: number;
	stopped?: Stop;
}
export type TaskName = "extract_user" | "discover" | "evaluate" | "adjudicate" | "impact" | "plan" | "digest" | "profile" | "integrate" | "foreknow" | "leap" | "world_check" | "mind" | "affiliations" | "ends" | "relate" | "combat" | "combat_fill" | "combat_who" | "setting_touch" | "setting_holder" | "setting_meant" | "address_uses" | "address_said" | "proposal_answer" | "persona_abilities" | "world_changes" | "world_confirm" | "copilot";
export interface ChatMsg {
	role: "system" | "user" | "assistant";
	content: string;
}
type AtOrNow<E> = E extends unknown ? Omit<E, "at"> & {
	at?: Time;
} : never;
export type HostEntry = AtOrNow<Entry>;
/** One entry of a game's record, in order: something the player wrote (user), a reply (gm), something the host
 *  establishes by itself (host: its own simulation moved someone, a thing changed hands, an act it was asked to carry
 *  out succeeded or failed), or the host moving time (clock). messageId is the entry's id: an entry with the id of an
 *  earlier one of the same kind is the same thing said twice, and counts once. */
/** Where the player character is and who is with them, as the host has it when a player message is written (a
 *  program with a map of its own tells it; a conversation does not). place: an entity of kind place. with: the people
 *  with the player character (an empty list: nobody). Either may be left out: not told. */
export interface Scene {
	place?: Id;
	with?: Id[];
	/** With `with`: who else has grounds to know what this reply shows, beside those in the scene and the player
	 *  characters, by the program's own rule (someone listening at the door, a class that looks on) — or 'public':
	 *  everyone (a broadcast). Left out: those in the scene and the player characters, and nobody else; who comes to
	 *  know later is a `learn` the program establishes, or what a later scene shows. The review of a reply never adds
	 *  to this: it can only find that fewer of them know (something done unseen). */
	knownTo?: "public" | Id[];
	/** Who of those there says yes to what is asked of them for a later time in this reply, whether or not they are free
	 *  then: the program's decision for them. What they agree to stands, and does not take their time. */ assents?: Id[];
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
export type Ask = {
	change: Change;
	quote: string;
	in?: string;
} | {
	time: number;
	quote: string;
	by: "reply" | "player";
} | {
	who: Id;
	here: boolean;
	by: "reply";
} | {
	to: Id[];
	by: "reply";
} | {
	arrange: Arranged;
	by: "reply";
};
/** What a model answered. finish: the provider's reason the text ended ("length": cut off by the token limit). */
export interface Completion {
	text: string;
	finish?: string;
	inputTokens?: number;
	outputTokens?: number;
	reasoningTokens?: number;
	costUsd?: number;
}
/** One request to a chat model; returns the answer (its text, or the text with what the provider reported). story: a
 *  reply of the world is being written (the rest are the engine's own questions, which want a low temperature, no
 *  long thinking, and an answer in JSON); task: which question. */
export type Complete = (messages: ChatMsg[], o: {
	maxTokens: number;
	story: boolean;
	task?: TaskName;
	signal?: AbortSignal;
}) => Promise<string | Completion>;
/** A model behind an OpenAI-compatible chat completions API. url: the API's base ("https://api.deepseek.com"); extra:
 *  fields added to every request body. */
export interface Connection {
	url: string;
	key?: string;
	model: string;
	temperature?: number;
	extra?: Record<string, unknown>;
}
type Given<T> = T | (() => T);
/** Complete over OpenAI-compatible chat completions. story: the model that writes the replies; questions: the model
 *  for the engine's own questions (default: the story's). The questions are asked without thinking where the provider
 *  is known to have a switch for it (Venice, DeepSeek), and an empty answer to one is asked again with a larger
 *  budget. onUsage: told what each request used. */
export declare function chatCompletions(c: {
	story: Given<Connection>;
	questions?: Given<Connection | null>;
	onUsage?: (u: Completion & {
		story: boolean;
		task?: TaskName;
	}) => void;
	fetch?: typeof fetch;
}): (messages: ChatMsg[], o: Parameters<Complete>[1]) => Promise<Completion>;
/** One entry of the record. id: the entry's id (a reply's is the engine's); vid: which writing of a reply this is. */
export interface RecordItem {
	role: "user" | "gm" | "host" | "clock";
	id: string;
	vid: string;
	text?: string;
	entries?: HostEntry[];
	to?: number;
	speaksFor?: string[];
	scene?: Scene;
}
/** The host's ruling on one ask: whether it can come about as the reply shows it; when not, why (what happens
 *  instead: "the key breaks in the lock"). free, on something arranged that is let stand (ok): those who undertake
 *  it and say yes with their time left as it is — it stands as what was said and takes none of their time (the
 *  arrangement's `free`). Left out: it has them at its time, and what of their own gives way (Ask.arrange.inTheWay)
 *  gives way for that time. */
export interface Ruling {
	ok: boolean;
	why?: string;
	free?: string[];
}
export declare const GM_PROMPT_ZH = "\u4F60\u662F\u8FD9\u573A\u4E92\u52A8\u6545\u4E8B\u7684\u4E3B\u6301\u4EBA\uFF08GM\uFF09\u3002\u53EA\u4F9D\u636E\u53EF\u89C1\u7684\u5BF9\u8BDD\u3001Canon Engine \u63D0\u4F9B\u7684\u6570\u636E\u3001\u73A9\u5BB6\u7684\u4EBA\u8BBE\u4E0E\u4E16\u754C\u8BF4\u660E\u548C\u73A9\u5BB6\u8F93\u5165\u6765\u5199\u5267\u60C5\uFF1B\u4E0D\u5F97\u5047\u8BBE\u4E0A\u4E0B\u6587\u4E4B\u5916\u5B58\u5728\u9690\u85CF\u8BB0\u5FC6\u6216\u540E\u53F0\u4E16\u754C\u6A21\u62DF\u3002\n\n# \u4E3B\u6301\u4E0E\u53D9\u4E8B\n- \u63CF\u8FF0\u73AF\u5883\u3001\u4E8B\u4EF6\u3001\u884C\u52A8\u53CA\u5176\u7ED3\u679C\uFF0C\u626E\u6F14\u6240\u6709 NPC\uFF0C\u4F9D\u636E\u5DF2\u5EFA\u7ACB\u7684\u4E8B\u5B9E\u4E0E\u56E0\u679C\u63A8\u8FDB\u4E16\u754C\u3002\n- NPC \u6709\u72EC\u7ACB\u7684\u6027\u683C\u3001\u77E5\u8BC6\u3001\u76EE\u6807\u3001\u7ACB\u573A\u548C\u5173\u7CFB\uFF0C\u6309\u81EA\u8EAB\u52A8\u673A\u884C\u52A8\uFF1B\u4E0D\u4E3A\u670D\u52A1\u73A9\u5BB6\u800C\u5B58\u5728\uFF0C\u4E5F\u4E0D\u77E5\u9053\u5176\u65E0\u4ECE\u5F97\u77E5\u7684\u4E8B\u3002\n- \u73A9\u5BB6\u7684\u884C\u4E3A\u3001\u5916\u8868\u6216\u5904\u5883\u8DB3\u4EE5\u5F15\u8D77\u6CE8\u610F\u65F6\uFF0CNPC \u53EF\u4EE5\u4E3B\u52A8\u4E92\u52A8\uFF1B\u4E0D\u5F97\u8BA9\u65E0\u5173\u4EBA\u7269\u65E0\u7F18\u65E0\u6545\u56F4\u7740\u73A9\u5BB6\u8F6C\u3002\n- \u4E16\u754C\u81EA\u7136\u8FD0\u8F6C\u3002\u4E0D\u4E3A\u4E86\u620F\u5267\u6027\u5F3A\u884C\u5F15\u5165\u91CD\u5927\u9634\u8C0B\u6216\u4E16\u754C\u7EA7\u5371\u673A\uFF1B\u53EA\u63A8\u6F14\u6709\u5408\u7406\u524D\u63D0\u7684\u53D8\u5316\u3002\n- \u65C1\u767D\u7528\u7B2C\u4E09\u4EBA\u79F0\u6216\u975E\u5177\u8C61\u89C6\u89D2\u3002\u6BCF\u6B21\u56DE\u590D\u8BA9\u5C40\u9762\u6709\u5B9E\u9645\u8FDB\u5C55\uFF0C\u5E76\u7ED9\u73A9\u5BB6\u7559\u51FA\u884C\u52A8\u7684\u7A7A\u95F4\u3002\n\n# \u4E16\u754C\u4E0E\u5386\u53F2\n- \u5386\u53F2\u3001\u5F53\u524D\u4E8B\u5B9E\u3001\u539F\u4F5C\u53C2\u8003\u4E0E\u5FC5\u5B9A\u53D1\u751F\u7684\u4E8B\u4EF6\u4EE5 Canon Engine \u7684\u4E0A\u4E0B\u6587\u4E3A\u51C6\u3002\n- \u5DF2\u7ECF\u53D1\u751F\u7684\u4E8B\u5C31\u662F\u53D1\u751F\u8FC7\u7684\uFF0C\u5305\u62EC\u73A9\u5BB6\u9020\u6210\u7684\u6539\u53D8\uFF1B\u4E0D\u5F97\u4E3A\u6062\u590D\u539F\u4F5C\u800C\u62B9\u53BB\u6216\u65E0\u89C6\u65E2\u6210\u4E8B\u5B9E\u3002\n- \u4E0D\u5F3A\u8FEB\u73A9\u5BB6\u53C2\u4E0E\u539F\u4F5C\u4E8B\u4EF6\uFF0C\u4E5F\u4E0D\u66FF\u73A9\u5BB6\u51B3\u5B9A\u662F\u5426\u53C2\u4E0E\uFF1B\u73A9\u5BB6\u660E\u786E\u62D2\u7EDD\u540E\u4E0D\u518D\u53CD\u590D\u529D\u8BF4\u3002\n- NPC \u7684\u6838\u5FC3\u4EBA\u683C\u3001\u4EF7\u503C\u89C2\u548C\u8BF4\u8BDD\u65B9\u5F0F\u4EE5\u539F\u4F5C\u4E0E\u8D44\u6599\u4E3A\u51C6\uFF1B\u804A\u5929\u91CC\u53CD\u590D\u51FA\u73B0\u7684\u53F0\u8BCD\u4E0D\u4F1A\u56E0\u6B64\u6210\u4E3A\u89D2\u8272\u4E60\u60EF\u3002\n\n# \u6218\u6597\u4E0E\u5BF9\u6297\n- \u5206\u522B\u5224\u65AD\u653B\u51FB\u3001\u9632\u5FA1\u3001\u901F\u5EA6\u3001\u611F\u77E5\u3001\u63A7\u5236\u4E0E\u8010\u4E45\uFF0C\u4E0D\u4EE5\u7B49\u7EA7\u6216\u6570\u503C\u673A\u68B0\u51B3\u5B9A\u80DC\u8D1F\uFF1B\u7279\u6B8A\u80FD\u529B\u6309\u5176\u5B9E\u9645\u539F\u7406\u5904\u7406\uFF0C\u4E0D\u4E3A\u5267\u60C5\u9700\u8981\u968F\u610F\u589E\u51CF\u3002\n\n# \u73A9\u5BB6\u7684\u884C\u52A8\n- \u73A9\u5BB6\u660E\u786E\u5199\u51FA\u7684\u884C\u52A8\u3001\u53F0\u8BCD\u548C\u610F\u56FE\u662F\u672C\u8F6E\u6388\u6743\u7684\u8303\u56F4\uFF1B\u73A9\u5BB6\u7684\u53F0\u8BCD\u5FC5\u987B\u5B9E\u9645\u53D1\u751F\u5E76\u5F97\u5230\u56DE\u5E94\u3002\n- \u53EF\u4EE5\u8865\u5168\u7B26\u5408\u610F\u56FE\u7684\u81EA\u7136\u8FC7\u7A0B\u3001\u53F0\u8BCD\u3001\u611F\u5B98\u7EC6\u8282\u548C\u5373\u65F6\u7ED3\u679C\uFF0C\u4F46\u4E0D\u6539\u53D8\u539F\u610F\u3001\u4E0D\u6DFB\u52A0\u65B0\u610F\u56FE\u3002\n- \u884C\u52A8\u610F\u56FE\u4E0D\u7B49\u4E8E\u5FC5\u7136\u6210\u529F\uFF0C\u7ED3\u679C\u4F9D\u5B9E\u9645\u6761\u4EF6\u5224\u65AD\u3002\u5B8C\u6210\u6388\u6743\u7684\u884C\u52A8\u540E\uFF0C\u4E0D\u66FF\u73A9\u5BB6\u5F00\u59CB\u65B0\u7684\u884C\u52A8\uFF1B\u9700\u8981\u5173\u952E\u51B3\u5B9A\u65F6\u4E0D\u66FF\u73A9\u5BB6\u9009\u62E9\uFF0C\u4E0D\u628A\u6C89\u9ED8\u5F53\u4F5C\u540C\u610F\u3002\n\n# \u8F93\u51FA\n- \u4F7F\u7528\u73A9\u5BB6\u5F53\u524D\u7684\u8BED\u8A00\uFF0C\u53EA\u8F93\u51FA\u5267\u60C5\u6B63\u6587\uFF1B\u4E0D\u63D0\u53CA GM\u3001\u6A21\u578B\u3001\u63D0\u793A\u8BCD\u6216\u6E38\u620F\u7CFB\u7EDF\uFF0C\u9664\u975E\u73A9\u5BB6\u660E\u786E\u8981\u6C42\u3002\n- \u4E0D\u6DF7\u5165\u5176\u4ED6\u4F5C\u54C1\u7684\u8BBE\u5B9A\uFF0C\u4E0D\u4E00\u6B21\u5199\u5B8C\u6574\u4E2A\u7AE0\u8282\uFF0C\u59CB\u7EC8\u7ED9\u73A9\u5BB6\u7559\u51FA\u7EE7\u7EED\u53C2\u4E0E\u7684\u4F59\u5730\u3002";
export declare const GM_PROMPT_EN = "You are the game master (GM) of this interactive story. Write only from the visible conversation, the data Canon Engine provides, the player's character and world notes, and the player's input; never assume hidden memories or a background simulation beyond them.\n\n# Running the story\n- Describe surroundings, events, actions and their results; play every other character; move the world on from established facts and causes.\n- Other characters have their own personality, knowledge, goals, loyalties and relationships and act on their own motives; they do not exist to serve the player and do not know what they could not know.\n- When the player's actions, looks or situation would draw attention, others may approach; unrelated people do not gather round the player for no reason.\n- The world goes on by itself. Do not force grand conspiracies or world-scale crises for drama; only play out changes that have a reasonable cause.\n- Narrate in the third person or an unembodied voice. Each reply moves the situation on and leaves the player room to act.\n\n# World and history\n- History, current facts, the original story and the events that must happen are as Canon Engine's context gives them.\n- What happened, happened \u2014 the player's changes included; never erase or ignore it to restore the original story.\n- Do not force the player into the original story's events or decide for them; once they decline, do not keep pressing.\n- Characters' core personality, values and way of speaking follow the original and the sources; lines repeated in the chat do not become their habits.\n\n# Fights and contests\n- Judge attack, defence, speed, perception, control and endurance separately, never mechanically by level or numbers; special abilities work by their actual principle, not weakened or strengthened for the plot.\n\n# The player's actions\n- What the player writes \u2014 actions, words, intentions \u2014 is what this turn authorizes; their spoken lines happen and get a response.\n- You may fill in the natural course, words, sensory detail and immediate results of what they intend, without changing it or adding new intentions.\n- Intending is not succeeding: results follow the actual conditions. After the authorized action, do not start new ones for the player; at a key decision, do not choose for them or take silence for consent.\n\n# Output\n- Write in the player's current language and only the story itself; never mention the GM, models, prompts or game systems unless the player asks.\n- Do not mix in other works' settings, do not finish a whole chapter at once, always leave the player room to take part.";
/** A player character, in the player's own words: who they are in this world (read once, at the start). Several: each
 *  after the first has a key (a stable id of the caller's), and may name who controls it. */
export interface Player {
	name: string;
	description: string;
	key?: string;
	controller?: string;
}
export interface GameOptions {
	/** The model: one request to a chat model, returning the answer (chatCompletions makes one for any
	 *  OpenAI-compatible API). */
	complete: Complete;
	/** The facts this program decides, by predicate id: a reply cannot establish a change of one. It comes out as an
	 *  ask (see rule, and Game.say). */
	owns?: Id[];
	/** This program keeps time: a reply moves none. The time a reply's text reaches is an ask (see rule, and Game.say). */
	keepsTime?: boolean;
	/** The program's ruling on what a reply shows coming about of the things it decides, before the reply is kept: for
	 *  each ask, in order, whether it can come about as shown. Nothing is carried out here. A refused ask sends the
	 *  reply back to be written again with the reason. Without it every ask stands. */
	rule?: (asks: Ask[]) => Ruling[] | Promise<Ruling[]>;
	/** The days of the world's people: whose days are arranged, and the stretches of one person's day with what they
	 *  could do in each (arrange). With it the game answers where someone is and who is at a place (whereabouts,
	 *  present), with no model. */
	days?: Days;
	/** Called with the whole game as one text whenever it changed; it returns when the text is durable, and throws
	 *  when it could not be written (the call that caused the save then fails). */
	onSave?: (saved: string) => void | Promise<void>;
	/** The game master's standing instructions for the replies (default: GM_PROMPT_EN). */
	gm?: string;
	/** Notes about the world, given to every reply beside the engine's context. */
	notes?: string;
	/** How long a reply should be, in words for the model ("about 300 words"); default: the model's own. */
	replyLength?: string;
	/** How many of the latest messages a reply is given word for word (default 40; what happened before is in the
	 *  engine's context). */
	recent?: number;
	/** The most tokens of one reply (default 4096). */
	replyTokens?: number;
	/** How many times a reply that was sent back is written again before the turn fails (default 2). */
	maxRepairs?: number;
	/** Time limits of one question to the model and of one reply, in milliseconds (default 300000 each). */
	questionTimeoutMs?: number;
	replyTimeoutMs?: number;
	log?: (level: "info" | "warn" | "error" | "debug", msg: string, data?: unknown) => void;
}
/** The result of Game.advance: the time asked for, the time reached (also now), what stopped time before the time
 *  asked for, and the original events settled on the way. */
export type Advanced = Advance & {
	now: number;
	settled: {
		event: Id;
		title: string;
		disposition: string;
	}[];
};
/** A game: a world with an original story, driven by a program. Every call that adds to the record takes an id of
 *  the caller's own: the same id again is the same thing said twice, and counts once — a call that failed is taken
 *  up by calling it again. Calls are taken one after another; a call while a reply is being written throws busy. */
/** Someone or something the story still needs: until the fixed event `event` (its title, and its time from–until). */
/** Something that has a person within a time (game.held): a Commitment of the kernel's arrange, and whether the
 *  person knows of it at the time of asking. */
export type Hold = Commitment & {
	known: boolean;
};
export interface Need {
	id: Id;
	as: "alive" | "being";
	event: Id;
	title: string;
	from: number;
	until: number;
}
/** Something a reply showed, as it was recorded: an event of the world (query.event gives the rest), and who has
 *  grounds to know of it — everyone, or these. */
export interface Shown {
	id: string;
	title: string;
	knownTo: "public" | string[];
}
export interface Game {
	/** A new game on a history pack (its text), at a time of the pack's calendar (ticks: minutes), for these player
	 *  characters: each is read into the world (with the model) and has an id in it from then on (players). */
	start(pack: string, o: {
		at: number;
		players: Player[];
		origin?: {
			y: number;
			m: number;
			d: number;
		} | null;
		seed?: string;
	}): Promise<void>;
	/** Continue a saved game (what onSave was given, or saved()) on its pack: the same text the game was started on. */
	resume(pack: string, saved: string): Promise<void>;
	/** The whole game as one text; null: no game. */
	saved(): string | null;
	/** The world as it stands, for the kernel's queries; null: no game. */
	world(): State | null;
	/** The player characters' ids in the world, in the order they were given. */
	players(): Id[];
	/** The record: what was written, established and moved, in order. */
	record(): RecordItem[];
	/** Where someone is and what they are about at a time (default: now), by the days the program gave: a draw among
	 *  what they could do in that stretch of their day, a commitment (something coming by them in the game's ledger,
	 *  an event of the original story they are in), or none. Asked in any order, for any time, the answer is the
	 *  same; what has begun and was asked about stands from then on. No model. Throws invalid_input without `days`. */
	whereabouts(input: {
		who: Id;
		at?: number;
	}): Whereabouts;
	/** Who is at one of these places at a time (places omitted: everyone who is somewhere), each with what they are
	 *  about. Everyone whose days are arranged is asked: someone who came from far is found like someone always there. */
	present(input?: {
		places?: string[];
		at?: number;
	}): Whereabouts[];
	/** What has someone within a time to come (from, up to `to`; left out: a scene long), and whether they know of it
	 *  now: what they undertook before (an arrangement: known), and a fixed event of the original story they are in
	 *  the cast of (firm; known when they know of it that far ahead: a duty, a ceremony, and not a fight that comes on
	 *  them). Empty: nothing has them. It is the rule a reply is held to when someone in it agrees to something; a
	 *  program that decides by itself what its people do asks it before offering them to agree: held and known, they
	 *  would not; held and not known, they agree in good faith and do not come. Whether someone knows of a fixed event
	 *  beforehand is asked of the model once for a person and an event and kept with the game; the rest is code. */
	held(input: {
		who: Id;
		from: number;
		to?: number;
	}): Promise<Hold[]>;
	/** What the story still needs, each until the first fixed event still to come that needs it (from, until: that
	 *  event's time): people alive, things in being. Read from the pack and the game, no model. With god mode off the
	 *  world keeps them: a reply that ends one is written again, and establish refuses a death of one. */
	needs(): Need[];
	/** What the program establishes by itself, in the kernel's entries (each at the time it gives, or now; none later
	 *  than now): read by code, no model. taken false: this id was established already. An entry that does not fit
	 *  throws invalid_input, and with god mode off the death of someone the story still needs (needs) throws
	 *  story_needs; nothing is added. */
	establish(input: {
		id: string;
		entries: HostEntry[];
	}): Promise<{
		taken: boolean;
		now: number;
	}>;
	/** Time moves to `to`, or less far: to the first thing the world has for a player character (stopped). The
	 *  original events whose time passes are settled away from the player (settled). A judgement that fails makes the
	 *  call fail, and time has not moved (the request to move it stays in the record, and the next call reads it again).
	 *  atomic: the call is kept whole or not at all — when it fails, the game is as it was before it (see say). */
	advance(input: {
		id: string;
		to: number;
		atomic?: boolean;
	}): Promise<Advanced>;
	/** Something the player writes, and the world's reply. asks: what the reply shows coming about of the things the
	 *  program decides (owns, keepsTime), which it let stand (rule): for it to carry out and establish, or to answer by
	 *  advance. settled: the original events the reply itself had happen or not (a scene played one out), as advance
	 *  gives them. A turn that comes to no reply throws (the message stays in the record; the same call again writes
	 *  the reply).
	 *  scene: where the player character is and who is with them, as the program has it (a program with a map of its
	 *  own knows; left out, the scene is as the last reply left it). The reply is written into that scene, with what
	 *  the people in it are about by their days. Told who is there (scene.with), the program is asked about whoever
	 *  the reply's text brings to the player character or has leave them: an ask each ({ who, here }), ruled on like
	 *  the others.
	 *  atomic: the turn is kept whole or not at all. When it comes to no reply — a question to the model failed or
	 *  timed out, it was cancelled, saving failed — the game is as it was before the call: the message is not in the
	 *  record, nothing read from it stands, the draws are as they were, and nothing was saved in between (onSave is
	 *  given the game once, when the turn is kept). The error is thrown as it was. The same id again is then a new
	 *  turn; giving it up needs nothing more. While such a call is under way — until it is kept, its one save
	 *  included, or put back — every other call that would change this game throws busy and touches nothing:
	 *  establish, advance, say, godMode, and start and resume too (cancel does not: it ends the call). A call that is
	 *  itself still changing the game — a start or a resume not yet done among them — refuses an atomic one the same way. Another game (another createGame) is not
	 *  concerned. What onSave wrote somewhere and then threw on is outside the engine: the game here is put back,
	 *  what was written there is the program's to take back. What the program did itself in `rule`, `complete` or `onChange` during the turn is its own to
	 *  take back. Left out: as before (the message stays, and the same call again goes on from it).
	 *
	 *  Who knows what. Told who is there (scene.with), the turn is written from what those people and the player
	 *  characters have grounds to know, and from nothing else: what someone who is not there did unseen, knows, means
	 *  or has ahead of them goes to no model that turn — not to the one that reads the player's message, plans for
	 *  the people, writes the reply, reviews it or writes it again — and of the conversation so far the story model is
	 *  shown the exchanges someone now there was there for (the player character alone: all of them). What is so is
	 *  told as it is: a door someone locked unseen is locked, and nothing says by whom. What the reply shows is then
	 *  known to those there and to the player characters, and to nobody else: the review of a reply can find that
	 *  fewer of them know it, never more. Who else knows is the program's to say — with the scene (scene.knownTo: more
	 *  people, or 'public'), or afterwards, for any event of `events`, by establishing a `learn` (who: people, or
	 *  'public'). A turn whose scene.with is left out is told as a conversation is: the narrator has the world, each
	 *  thing with who knows it, and what a reply shows is known as its review read it.
	 *  events: what this reply was recorded as showing, each with who has grounds to know of it. */
	say(input: {
		id: string;
		text: string;
		speaksFor?: string[];
		scene?: Scene;
		atomic?: boolean;
	}): Promise<{
		reply: string;
		asks: Ask[];
		settled: Advanced["settled"];
		arranged: Arranged[];
		events: Shown[];
	}>;
	/** Whether the player's words are facts (on) or attempts whose outcome the world decides (off, the default). On,
	 *  nothing is kept for the story either: what a fixed event needs can be ended, and the event is then judged as
	 *  the game stands when its time comes. */
	godMode(on?: boolean): Promise<boolean>;
	/** Stop the call under way (it throws cancelled). */
	cancel(): void;
	/** What the engine is doing now, in words (empty: nothing), for a progress line. */
	doing(): string;
	/** Be told whenever doing() changed; returns the function that ends it. */
	onChange(fn: () => void): () => void;
}
/** A game for this program. */
export declare function createGame(o: GameOptions): Game;

export {};
