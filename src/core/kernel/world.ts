// The world a ledger is about, as the kernel needs it: what kinds of facts there are, who and what is known from the
// start, where the clock starts. Nothing here knows of an original story: a history pack is one source of a world
// (pack.ts builds one, with its timeline beside it); createWorld builds one from a plain definition, and an empty
// definition is a world too (entities and facts then come with the records).
import { indexSetting, type SettingIndex } from './setting-graph';
import { indexFrames, type FrameIndex } from './frames';
import type { Aspects } from './aspects';
import type { WorldSource, Id, PackSetting, PackEntity, PackFrame, PackPredicate, PackRelation } from './types';
import { STANDARD_CALENDAR, isStandard, toTick, type Calendar } from './time';
import { EngineError, hashObject } from './util';
import { normalizeName, pairKey } from './values';

export interface World {
  /** Identity of the definition: two worlds with the same hash are the same world. */
  hash: string;
  language: string;
  /** Where the clock stands before any record. */
  start: number;
  /** How this world counts time (time.ts). */
  calendar: Calendar;
  // The rest is the engine's own form of the definition: read a world through reduce and query. (Left out of the
  // published types.)
  /** @internal */
  predicates: Map<Id, PackPredicate>;
  /** @internal */
  entities: Map<Id, PackEntity>;
  /** @internal Normalized name or alias -> entity ids. */
  aliasIndex: Map<string, Id[]>;
  /** @internal */
  frames: FrameIndex;
  /** @internal How two people stand with each other from the start, by pair, and each person's pairs. */
  relations: Map<string, PackRelation>;
  /** @internal */
  relationsOf: Map<Id, string[]>;
  /** @internal The setting graph confrontations are judged by (empty for a world without one). */
  setting: SettingIndex;
  /** @internal The world's markers (turning points named ahead of time; reducer.ts Settled), with the time each is
   *  over at the latest when nothing settles it earlier (Infinity: none). A history pack's events are such markers. */
  markers: Map<Id, number>;
  /** @internal What each marker is called, where the world says (shown to a model that reads a text). */
  markerTitles?: Map<Id, string>;
}

export interface WorldEntityDef {
  id: Id; name: string; kind?: PackEntity['kind']; aliases?: string[]; description?: string;
  /** A place in a time frame of its own. */
  frame?: Id;
  /** A place this place is part of (a room of a house, a house in a district): another place of the world. Who is
   *  in the room is in the house (arrange.present, asked for the house, finds them), and query.place gives where a
   *  place lies. It is not a map: the kernel knows no distances and no ways between places. */
  within?: Id;
  aspects?: Aspects;
}
export interface WorldDef {
  id?: string; title?: string; language?: string;
  /** Where the clock starts (ticks; default 0). */
  start?: number;
  predicates?: (Pick<PackPredicate, 'id' | 'value_type'> & { description?: string; allowed_values?: PackPredicate['allowed_values'] })[];
  entities?: WorldEntityDef[];
  frames?: PackFrame[];
  relations?: Pick<PackRelation, 'people' | 'stages'>[];
  setting?: PackSetting;
  /** How the world counts time, when it is not the standard day: what one tick is in words (tick), the ticks in a
   *  day (day; null: the world has no days) and in an hour (hour; null: none), and the calendar date of day 0
   *  (origin, only with the standard day), and after how many ticks a scene is over (scene; default: three hours,
   *  or an eighth of a day, or 180 ticks). Default: one tick is one minute, 60 an hour, 1440 a day. */
  calendar?: { tick?: string; day?: number | null; hour?: number | null; origin?: { y: number; m: number; d: number } | null; scene?: number; week?: string[] };
  /** Turning points other things hang on: a value may last until one is settled (Lasts {marker}), a relation may
   *  have a stage from one on (stages[].from_event), a written nature or ability a version (from_event /
   *  until_event). by: the time it is over at the latest when no entry settles it earlier. */
  markers?: { id: Id; title?: string; by?: number }[];
}

const KINDS: readonly string[] = ['person', 'organization', 'place', 'object', 'world', 'other'];
const TYPES: readonly string[] = ['boolean', 'number', 'string', 'entity_ref', 'entity_set'];

/** A world from a plain definition. Throws (invalid_input) on a definition that contradicts itself: an id used twice,
 *  an unknown kind or value type, a relation or a frame naming what is not there. */
export function createWorld(def: WorldDef = {}): World {
  const bad = (m: string): never => { throw new EngineError('invalid_input', `world definition: ${m}`); };
  const ids = new Set<string>();
  for (const e of def.entities || []) {
    if (!e || typeof e.id !== 'string' || !e.id || typeof e.name !== 'string' || !e.name) bad('every entity has an id and a name');
    if (ids.has(e.id)) bad(`entity id "${e.id}" is used twice`);
    if (e.kind !== undefined && !KINDS.includes(e.kind)) bad(`entity "${e.id}": unknown kind "${e.kind}" (${KINDS.join(', ')})`);
    ids.add(e.id);
  }
  const preds = new Set<string>();
  for (const p of def.predicates || []) {
    if (!p || typeof p.id !== 'string' || !p.id) bad('every predicate has an id');
    if (preds.has(p.id)) bad(`predicate "${p.id}" is defined twice`);
    if (!TYPES.includes(p.value_type)) bad(`predicate "${p.id}": unknown value type "${p.value_type}" (${TYPES.join(', ')})`);
    preds.add(p.id);
  }
  const frames = new Set((def.frames || []).map((f) => f.id));
  for (const e of def.entities || []) if (e.frame !== undefined && !frames.has(e.frame)) bad(`entity "${e.id}": no frame "${e.frame}"`);
  for (const r of def.relations || []) for (const p of r.people) if (!ids.has(p)) bad(`relation: no entity "${p}"`);
  const markers = new Map<Id, number>();
  const markerTitles = new Map<Id, string>();
  for (const m of def.markers || []) {
    if (!m || typeof m.id !== 'string' || !m.id) bad('every marker has an id');
    if (markers.has(m.id)) bad(`marker "${m.id}" is defined twice`);
    if (m.by !== undefined && !Number.isInteger(m.by)) bad(`marker "${m.id}": "by" is a whole number of ticks`);
    markers.set(m.id, m.by ?? Infinity);
    if (m.title) markerTitles.set(m.id, String(m.title).slice(0, 200));
  }
  for (const r of def.relations || []) for (const s of r.stages || []) if (s.from_event != null && !markers.has(s.from_event)) bad(`relation: stage from "${s.from_event}", which is no marker of the world`);
  const start = def.start ?? 0;
  if (!Number.isInteger(start)) bad('start is a whole number of ticks');
  const c = def.calendar;
  const whole = (n: unknown) => Number.isInteger(n) && (n as number) > 0;
  if (c) {
    if (c.tick !== undefined && (typeof c.tick !== 'string' || !c.tick.trim())) bad('calendar: "tick" says what one tick is, in words');
    if (c.day !== undefined && c.day !== null && !whole(c.day)) bad('calendar: "day" is the whole number of ticks in a day, or null for a world without days');
    if (c.hour !== undefined && c.hour !== null && !whole(c.hour)) bad('calendar: "hour" is the whole number of ticks in an hour, or null');
    if (c.hour && c.day === null) bad('calendar: hours need days');
  }
  const day = c && c.day !== undefined ? c.day : STANDARD_CALENDAR.day;
  // (hours: as given; by default the standard day has them, another day has none unless it says so)
  const hour = c && c.hour !== undefined ? c.hour : day === STANDARD_CALENDAR.day ? STANDARD_CALENDAR.hour : null;
  if (day && hour && (hour > day || day % hour !== 0)) bad('calendar: a day is a whole number of hours');
  if (c?.scene !== undefined && !whole(c.scene)) bad('calendar: "scene" is the whole number of ticks after which a scene is over');
  const calendar: Calendar = { tick: c?.tick?.trim() || STANDARD_CALENDAR.tick, day, hour, origin: null, scene: c?.scene ?? (hour ? hour * 3 : day ? Math.max(1, Math.round(day / 8)) : STANDARD_CALENDAR.scene) };
  if (c?.origin) {
    const o = c.origin;
    if (!isStandard(calendar)) bad('calendar: "origin" (the date of day 0) needs the standard day: 1440 ticks of one minute');
    if (![o.y, o.m, o.d].every(Number.isInteger) || o.m < 1 || o.m > 12 || o.d < 1 || o.d > 31) bad('calendar: "origin" is { y, m, d }');
    calendar.origin = { y: o.y, m: o.m, d: o.d };
  }
  if (c?.week !== undefined) {
    if (!Array.isArray(c.week) || !c.week.length || c.week.some((x) => typeof x !== 'string' || !x.trim())) bad('calendar: "week" is the names of the days of the week, day 0\'s first');
    if (!day) bad('calendar: a week needs days');
    calendar.week = c.week.map((x) => x.trim());
  }
  const kinds = new Map((def.entities || []).map((e) => [e.id, e.kind || 'other']));
  for (const e of def.entities || []) {
    if (e.within === undefined) continue;
    if ((e.kind || 'other') !== 'place') bad(`entity "${e.id}": "within" is for places (the place a place is part of)`);
    if (kinds.get(e.within) !== 'place') bad(`entity "${e.id}": "within" names "${String(e.within)}", which is not a place of this world`);
    const seen = new Set<Id>([e.id]);
    for (let p: Id | undefined = e.within; p; p = (def.entities || []).find((x) => x.id === p)?.within) {
      if (seen.has(p)) bad(`entity "${e.id}": "within" goes round in a circle (${[...seen, p].join(' in ')})`);
      seen.add(p);
    }
  }
  if (!isStandard(calendar) && (def.frames || []).some((f) => f.clock?.kind === 'linked')) bad('a frame whose clock is linked to the main one needs the standard day (its local time is a calendar date)');
  const at = { day: Math.floor(start / 1440), minute: ((start % 1440) + 1440) % 1440 };
  const pack = {
    schema_version: '3.0.0', pack_id: def.id || 'world', pack_version: '0', title: def.title || def.id || 'world', language: def.language || 'en', description: '',
    calendar: { system: 'relative_day', origin_label: '', day_length_minutes: 1440, time_zone_label: '', notes: '' },
    ...(def.frames?.length ? { frames: def.frames } : {}),
    coverage: { start: at, end: at, notes: '' },
    sources: [],
    predicates: (def.predicates || []).map((p) => ({ id: p.id, description: p.description || '', value_type: p.value_type, ...(p.allowed_values ? { allowed_values: p.allowed_values } : {}) })),
    entities: (def.entities || []).map((e) => ({ id: e.id, name: e.name, aliases: e.aliases || [], kind: e.kind || 'other', static_description: e.description || '', source_refs: [],
      ...(e.frame ? { frame_id: e.frame } : {}), ...(e.within ? { within: e.within } : {}), ...(e.aspects ? { aspects: e.aspects } : {}) })),
    initial_state: { at, facts: [] },
    arcs: [], events: [], edges: [],
    ...(def.relations?.length ? { relations: def.relations.map((r) => ({ people: r.people, stages: r.stages, source_refs: [] })) } : {}),
    setting: def.setting || { none: '' },
    ...(def.markers?.length ? { markers: def.markers.map((m) => ({ id: m.id, ...(m.title ? { title: m.title } : {}), ...(m.by !== undefined ? { by: m.by } : {}) })) } : {}),
    // (in the identity only when it is not the default: worlds defined before calendars keep their hash)
    ...(c ? { world_calendar: calendar } : {}),
  };
  // (identity: the definition as a history pack with an empty timeline would write it)
  return { ...indexWorld(pack as WorldSource), start, calendar, hash: hashObject(pack), markers, ...(markerTitles.size ? { markerTitles } : {}) };
}

/** The indexes of a world written as a history pack writes one (a pack's world part; createWorld's definition). */
export function indexWorld(pack: WorldSource): Omit<World, 'hash' | 'markers'> {
  const aliasIndex = new Map<string, Id[]>();
  for (const e of pack.entities) {
    for (const a of [e.name, e.id, ...e.aliases]) {
      const k = normalizeName(a);
      if (!k) continue;
      const list = aliasIndex.get(k) || [];
      if (!list.includes(e.id)) list.push(e.id);
      aliasIndex.set(k, list);
    }
  }
  const relations = new Map<string, PackRelation>();
  const relationsOf = new Map<Id, string[]>();
  for (const r of pack.relations || []) {
    const k = pairKey(r.people[0], r.people[1]);
    relations.set(k, r);
    for (const id of r.people) relationsOf.set(id, [...(relationsOf.get(id) || []), k]);
  }
  return { language: pack.language, start: toTick(pack.coverage.start), predicates: new Map(pack.predicates.map((p) => [p.id, p])), entities: new Map(pack.entities.map((e) => [e.id, e])), aliasIndex,
    frames: indexFrames(pack), relations, relationsOf, setting: indexSetting(pack), calendar: pack.calendar.week?.length ? { ...STANDARD_CALENDAR, week: pack.calendar.week } : STANDARD_CALENDAR };
}
