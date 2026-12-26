// Canon Engine kernel: the types of its public interface (built from src/core/kernel/api.ts; do not edit by hand).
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

export {};
