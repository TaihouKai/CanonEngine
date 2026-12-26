// The entries of the ledger read into the engine's own records: what reduce does first. Kept apart from kernel.ts so
// that a layer above can read a batch of entries into a game under way (EntryBasis) without that being part of the
// public interface.
import type { Change, Entry, Lasts, Time } from './kernel';
import type { World } from './world';
import { ABILITY_PARTS, type FactDelta, type Id, type LedgerRecord, type Occurrence, type StoryTime, type Until } from './types';
import { grudgeId } from './consequences';
import { EngineError } from './util';

export const bad = (m: string): never => { throw new EngineError('invalid_input', m); };
const span = (at: Time, where: string): StoryTime => {
  const [lo, hi] = typeof at === 'number' ? [at, at] : [at?.from, at?.to];
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || hi < lo) bad(`${where}: "at" is a whole number of ticks, or {from, to} with to not before from`);
  return { lo, hi, precision: lo === hi ? 'minute' : 'range' };
};
const lasting = (l: Lasts | undefined, world: World, where: string): Until => {
  if (!l || l === 'lasting') return 'lasting';
  if ('ticks' in l) return { minutes: l.ticks };
  if (!world.markers.has(l.marker)) bad(`${where}: "lasts" names "${String(l.marker)}", which is no marker of the world`);
  return { event: l.marker };
};
function delta(c: Change, where: string, world: World, known: (id: Id) => boolean): FactDelta {
  if (!c || typeof c.entity !== 'string' || typeof c.predicate !== 'string') bad(`${where}: a change names an entity and a predicate`);
  // a change names what is there, with a value of the predicate's type: a slip in a caller's entry is said at once,
  // not found later as a fact nobody can read
  if (!known(c.entity)) bad(`${where}: unknown entity "${c.entity}"`);
  // (a predicate the world does not declare is kept as given: a world may be defined as the story goes)
  const p = world.predicates.get(c.predicate);
  if (!p) return 'set' in c ? { op: 'set', entity_id: c.entity, predicate: c.predicate, value: c.set, until: lasting(c.lasts, world, where) } : 'clear' in c ? { op: 'unset', entity_id: c.entity, predicate: c.predicate }
    : 'add' in c ? { op: 'add', entity_id: c.entity, predicate: c.predicate, value: c.add, until: lasting(c.lasts, world, where) } : 'drop' in c ? { op: 'remove', entity_id: c.entity, predicate: c.predicate, value: c.drop, until: lasting(c.lasts, world, where) } : bad(`${where}: a change sets, clears, adds or drops`);
  const ids = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string' && known(x));
  const fits = (v: unknown) => (p.value_type === 'boolean' ? typeof v === 'boolean' : p.value_type === 'number' ? typeof v === 'number' && Number.isFinite(v)
    : p.value_type === 'string' ? typeof v === 'string' && (!p.allowed_values?.length || p.allowed_values.includes(v)) : p.value_type === 'entity_ref' ? typeof v === 'string' && known(v) : ids(v));
  const want = `${where}: ${c.entity}.${c.predicate} takes ${p.value_type === 'entity_ref' ? 'the id of an entity' : p.value_type === 'entity_set' ? 'a list of entity ids' : p.allowed_values?.length ? `one of ${p.allowed_values.join(', ')}` : `a ${p.value_type}`}`;
  if ('set' in c && !fits(c.set)) bad(want);
  if (('add' in c || 'drop' in c) && (p.value_type !== 'entity_set' || !ids('add' in c ? c.add : (c as { drop: Id[] }).drop))) bad(`${where}: add and drop take a list of entity ids, for a predicate of type entity_set (${c.entity}.${c.predicate})`);
  if ('set' in c) return { op: 'set', entity_id: c.entity, predicate: c.predicate, value: c.set, until: lasting(c.lasts, world, where) };
  if ('clear' in c) return { op: 'unset', entity_id: c.entity, predicate: c.predicate };
  if ('add' in c) return { op: 'add', entity_id: c.entity, predicate: c.predicate, value: c.add, until: lasting(c.lasts, world, where) };
  if ('drop' in c) return { op: 'remove', entity_id: c.entity, predicate: c.predicate, value: c.drop, until: lasting(c.lasts, world, where) };
  return bad(`${where}: a change sets, clears, adds or drops`);
}

/** What a ledger already holds, for entries that continue it (a layer above reads a batch of entries into a game
 *  under way): the clock, who and what was brought in, the events, the consequences, and the grudges and things
 *  known by id (pair: "holder|target", "knower|subject"; open: in force). tag: put before the ids that follow from
 *  positions, so that two batches never give the same id.
 *  @internal */
export interface EntryBasis { clock: number; entities: Iterable<Id>; /** those of `entities` that are places */ places?: Iterable<Id>; events: Iterable<string>; coming: Iterable<string>;
  grudges: Iterable<{ key: string; pair: string; open: boolean }>; knows: Iterable<{ key: string; pair: string; open: boolean }>; tag: string }

/** The ledger records the entries stand for (the engine's own record format; ids follow from positions). */
export function toRecords(entries: readonly Entry[], world: World, basis?: EntryBasis): LedgerRecord[] {
  const out: LedgerRecord[] = [];
  const tag = basis?.tag ?? '';
  const coming = new Set<string>(basis?.coming);
  const events = new Set<string>(basis?.events);
  let clock = basis?.clock ?? world.start;
  // who and what there is so far: the world's, and what entries brought in
  const brought = new Set<Id>(basis?.entities);
  const known = (id: Id) => world.entities.has(id) || brought.has(id);
  const places = new Set<Id>(basis?.places);
  const isPlace = (id: Id) => world.entities.get(id)?.kind === 'place' || places.has(id);
  const all = (ids: unknown, what: string, where: string): Id[] => {
    if (ids !== undefined && !Array.isArray(ids)) bad(`${where}: ${what} is a list of entity ids`);
    for (const x of (ids as Id[] | undefined) || []) if (typeof x !== 'string' || !known(x)) bad(`${where}: unknown entity "${x}" in ${what}`);
    return [...((ids as Id[] | undefined) || [])];
  };
  // the grudges and the things known so far, by id: whose they are, and which are in force
  const owner = { grudge: new Map<string, string>(), knows: new Map<string, string>() };
  const open = { grudge: new Map<string, Set<string>>(), knows: new Map<string, Set<string>>() };
  for (const [what, list] of [['grudge', basis?.grudges], ['knows', basis?.knows]] as const) for (const x of list || []) {
    owner[what].set(x.key, x.pair);
    if (x.open) open[what].set(x.pair, (open[what].get(x.pair) || new Set<string>()).add(x.key));
  }
  /** The ids an entry is about: its own (new, or an earlier one of the same pair), or when it ends without an id
   *  everything in force of the pair. */
  const idsOf = (what: 'grudge' | 'knows', pair: string, id: unknown, ends: boolean, dflt: string, where: string): string[] => {
    if (id !== undefined && (typeof id !== 'string' || !id)) bad(`${where}: "id" is a text`);
    const mine = open[what].get(pair) || new Set<string>();
    open[what].set(pair, mine);
    if (ends && id === undefined) { const all = [...mine]; mine.clear(); return all; }
    const k = (id as string | undefined) ?? dflt;
    const whose = owner[what].get(k);
    if (whose !== undefined && whose !== pair) bad(`${where}: id "${k}" is used already (for ${whose.replace('|', what === 'grudge' ? ' against ' : ' about ')})`);
    if (ends && whose === undefined) bad(`${where}: no earlier ${what === 'grudge' ? 'grudge' : 'knowledge'} "${k}" of this pair`);
    owner[what].set(k, pair);
    if (ends) mine.delete(k); else mine.add(k);
    return [k];
  };
  const earlier = (ids: unknown, what: string, where: string): string[] => {
    if (ids !== undefined && !Array.isArray(ids)) bad(`${where}: ${what} is a list of event ids`);
    for (const x of (ids as string[] | undefined) || []) if (!events.has(x)) bad(`${where}: "${x}" in ${what} is not an earlier event`);
    return [...((ids as string[] | undefined) || [])];
  };
  const push = (i: number, part: string, r: Pick<LedgerRecord, 'kind' | 'storyTime' | 'summary'> & Partial<LedgerRecord>) => out.push({
    recordId: `${tag}r${i + 1}${part}`, commitId: `${tag}c${i + 1}`, branchId: 'main', sequence: out.length + 1, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [],
    visibility: { mode: 'public', knower_ids: [] }, evidenceKind: 'direct', ...r,
  });
  entries.forEach((e, i) => {
    const where = `entry ${i + 1} (${e?.type})`;
    const st = span(e.at, where);
    if (e.quote !== undefined && typeof e.quote !== 'string') bad(`${where}: "quote" is a text`);
    // the clock follows the entries (never back: an entry about an earlier time is a memory, not a rewind)
    if (st.hi > clock) { clock = st.hi; push(i, 't', { kind: 'time_advance', storyTime: { lo: clock, hi: clock, precision: 'minute' }, summary: `Time: ${clock}` }); }
    if (e.type === 'time') return;
    if (e.type === 'confrontation') {
      if (!Array.isArray(e.participants) || !e.participants.length || !e.participants.every((x) => typeof x === 'string' && known(x))) bad(`${where}: "participants" are known entities`);
      const node = (n: unknown) => typeof n === 'string' && world.setting.nodes.has(n);
      for (const t of e.things || []) if (!t || !node(t.node)) bad(`${where}: a thing at work is a node of the setting ("${String(t?.node)}" is none)`);
      for (const n of e.ended || []) if (!node(n)) bad(`${where}: "${String(n)}" is no node of the setting`);
      push(i, '', { kind: 'combat', storyTime: st, summary: `Confrontation ${e.over ? 'over' : 'under way'}: ${e.participants.join(', ')}`.slice(0, 300),
        fight: { ongoing: !e.over, participants: [...new Set(e.participants)], source: 'engine', ...(e.why ? { why: String(e.why).slice(0, 300) } : {}), ...(e.things?.length ? { things: e.things.map((t) => ({ node: t.node, why: String(t.why || '').slice(0, 200) })) } : {}), ...(e.ended?.length ? { ended: [...e.ended] } : {}) } });
      return;
    }
    if (e.type === 'state') {
      if (typeof e.who !== 'string' || !known(e.who)) bad(`${where}: unknown entity "${String(e.who)}"`);
      if (typeof e.text !== 'string' || !e.text.trim()) bad(`${where}: a state has a text`);
      if (e.count !== undefined && !(Number.isInteger(e.count) && e.count >= 0)) bad(`${where}: "count" is a whole number, 0 or more`);
      if (e.node !== undefined && !world.setting.nodes.has(e.node)) bad(`${where}: "${String(e.node)}" is no node of the setting`);
      if (e.lasts !== undefined && typeof e.lasts === 'object' && 'marker' in e.lasts) bad(`${where}: a state lasts "lasting" or { ticks }`);
      push(i, '', { kind: 'combat', storyTime: st, summary: `State: ${e.who}: ${e.removed ? 'no longer ' : ''}${e.text}`.slice(0, 300),
        statuses: [{ entity: e.who, text: e.text.trim().slice(0, 120), ...(e.count !== undefined ? { count: e.count } : {}), ...(e.removed ? { removed: true } : { until: lasting(e.lasts, world, where) }), ...(e.node ? { node: e.node } : {}), ...(e.while && world.setting.nodes.has(e.while) ? { while: e.while } : {}), source: 'play' }] });
      return;
    }
    if (e.type === 'link') {
      if (typeof e.who !== 'string' || !known(e.who)) bad(`${where}: unknown entity "${String(e.who)}"`);
      if (typeof e.node !== 'string' || !world.setting.nodes.has(e.node)) bad(`${where}: "${String(e.node)}" is no node of the setting`);
      if (!e.removed && (typeof e.label !== 'string' || !e.label.trim())) bad(`${where}: a link has a label (what the node is to them)`);
      push(i, '', { kind: 'combat', storyTime: st, summary: `Link: ${e.who} ${e.removed ? 'no longer' : String(e.label)} ${e.node}`.slice(0, 300),
        combatLinks: [{ entity: e.who, node: e.node, label: String(e.label || '').trim().slice(0, 40), ...(e.removed ? { removed: true } : {}), source: e.filled ? 'fill' : 'play' }] });
      return;
    }
    if (e.type === 'style') {
      if (typeof e.who !== 'string' || !known(e.who)) bad(`${where}: unknown entity "${String(e.who)}"`);
      const y = e.style as Record<string, unknown> | undefined;
      const parts = ['start', 'force', 'response', 'limit', 'stop'] as const;
      if (!y || !parts.every((k) => typeof y[k] === 'string' && (y[k] as string).trim())) bad(`${where}: a style has start, force, response, limit and stop, a sentence each`);
      push(i, '', { kind: 'combat', storyTime: st, summary: `Style: ${e.who}`,
        styles: [{ entity: e.who, style: { start: e.style.start.trim(), force: e.style.force.trim(), response: e.style.response.trim(), limit: e.style.limit.trim(), stop: e.style.stop.trim() }, source: e.filled ? 'fill' : 'play' }] });
      return;
    }
    if (e.type === 'saw') {
      if (!Array.isArray(e.who) || !e.who.length || !e.who.every((x) => typeof x === 'string' && known(x))) bad(`${where}: "who" are known entities`);
      if (typeof e.node !== 'string' || !world.setting.nodes.has(e.node)) bad(`${where}: "${String(e.node)}" is no node of the setting`);
      if (e.part !== undefined && !(ABILITY_PARTS as readonly string[]).includes(e.part)) bad(`${where}: "part" is one of ${ABILITY_PARTS.join(', ')}`);
      push(i, '', { kind: 'combat', storyTime: st, summary: `Saw ${e.node}: ${e.who.join(', ')}`.slice(0, 300), witnessed: [{ node: e.node, ...(e.part ? { part: e.part } : {}), who: [...new Set(e.who)] }] });
      return;
    }
    if (e.type === 'settle') {
      if (typeof e.marker !== 'string' || !world.markers.has(e.marker)) bad(`${where}: "${String(e.marker)}" is no marker of the world`);
      if (e.happened !== undefined && typeof e.happened !== 'boolean') bad(`${where}: "happened" is true or false`);
      push(i, '', { kind: 'marker', storyTime: st, summary: `${e.happened === false ? 'Ruled out' : 'Happened'}: ${e.marker}`, settles: [{ marker: e.marker, happened: e.happened !== false }] });
      return;
    }
    if (e.type === 'entity') {
      const d = e.entity;
      if (!d || typeof d.id !== 'string' || !d.id || typeof d.name !== 'string' || !d.name) bad(`${where}: an entity has an id and a name`);
      if (known(d.id)) bad(`${where}: entity id "${d.id}" is used already`);
      if (d.within !== undefined) {
        if ((d.kind || 'other') !== 'place') bad(`${where}: "within" is for places (the place a place is part of)`);
        if (typeof d.within !== 'string' || !isPlace(d.within)) bad(`${where}: "within" names "${String(d.within)}", which is not a place known here`);
      }
      if ((d.kind || 'other') === 'place') places.add(d.id);
      brought.add(d.id);
      push(i, '', { kind: 'runtime_entity', storyTime: st, summary: `Introduced: ${d.name}`,
        runtimeEntities: [{ id: d.id, name: d.name, aliases: d.aliases || [], kind: d.kind || 'other', description: d.description || '', ...(d.within ? { within: d.within } : {}), ...(d.aspects ? { aspects: d.aspects } : {}) }] });
    } else if (e.type === 'facts') {
      push(i, '', { kind: 'authored_intervention', storyTime: st, summary: typeof e.note === 'string' ? e.note : '', factsSetOrUnset: (e.changes || []).map((c) => delta(c, where, world, known)) });
    } else if (e.type === 'name') {
      if (typeof e.words !== 'string' || !e.words.trim() || !known(e.entity)) bad(`${where}: a name has words and a known entity`);
      push(i, '', { kind: 'naming', storyTime: st, summary: `Named: ${e.words}`, names: [{ words: e.words, id: e.entity, quote: '', source: e.passing ? 'reply' : 'ui', ...(e.removed ? { removed: true } : {}) }] });
    } else if (e.type === 'grudge') {
      if (!known(e.holder) || !known(e.target)) bad(`${where}: a grudge has a holder and a target that are known entities`);
      if (e.comes !== undefined && !Number.isInteger(e.comes)) bad(`${where}: "comes" is a whole number of ticks`);
      const because = earlier(e.because, 'because', where);
      const ids = idsOf('grudge', `${e.holder}|${e.target}`, e.id, !!e.over, `${tag}g${i + 1}`, where);
      if (ids.length) push(i, '', { kind: 'hostility', storyTime: st, summary: `Grudge: ${e.holder} against ${e.target}`,
        consequences: ids.map((key) => ({ id: grudgeId(e.holder, e.target, key), kind: 'grudge' as const, key, what: e.why || '', by: [e.holder], to: [e.target], comes: e.comes ?? st.lo, hostile: true, source: 'ui' as const,
          ...(because.length ? { because } : {}), ...(e.over ? { over: true, ended: 'ui' as const } : {}) })) });
    } else if (e.type === 'consequence') {
      if (e.id !== undefined && (typeof e.id !== 'string' || !e.id)) bad(`${where}: "id" is a text`);
      const id = e.id ?? `${tag}c${i + 1}`;
      if (e.over) {
        if (!coming.has(id)) bad(`${where}: no earlier consequence "${id}"`);
        push(i, '', { kind: 'consequence', storyTime: st, summary: `Settled: ${id}`, consequences: [{ id, what: '', by: [], to: [], comes: st.lo, over: true }] });
      } else {
        if (typeof e.what !== 'string' || !e.what.trim()) bad(`${where}: a consequence says what will happen ("what")`);
        if (e.comes !== undefined && !Number.isInteger(e.comes)) bad(`${where}: "comes" is a whole number of ticks`);
        const comes = e.comes ?? st.lo;
        if (e.lapses !== undefined && (!Number.isInteger(e.lapses) || e.lapses <= comes)) bad(`${where}: "lapses" is a whole number of ticks after "comes"`);
        coming.add(id);
        const by = all(e.by, 'by', where), shown = (k: 'came' | 'away' | 'free') => (e[k] === undefined ? undefined : all(e[k], k, where));
        const free = shown('free');
        for (const p of free || []) if (!by.includes(p)) bad(`${where}: "free" names "${p}", who is not among those it is by ("by")`);
        const came = shown('came'), away = shown('away');
        if (e.yields !== undefined && typeof e.yields !== 'boolean') bad(`${where}: "yields" is true or false`);
        push(i, '', { kind: 'consequence', storyTime: st, summary: e.what!.trim(), consequences: [{ id, what: e.what!.trim(), because: earlier(e.because, 'because', where), by, to: all(e.to, 'to', where),
          informs: all(e.informs, 'informs', where), comes, ...(e.lapses !== undefined ? { lapses: e.lapses } : {}), hostile: !!e.hostile, ...(e.met ? { met: true } : {}), ...(came?.length ? { came } : {}), ...(away?.length ? { away } : {}), ...(free ? { free } : {}), ...(e.yields !== undefined ? { yields: e.yields } : {}) }] });
      }
    } else if (e.type === 'relation') {
      if (!Array.isArray(e.people) || e.people.length !== 2 || e.people[0] === e.people[1]) bad(`${where}: "people" is two different entities`);
      all(e.people, 'people', where);
      for (const v of e.views || []) if (!v || !e.people.includes(v.who)) bad(`${where}: a view is one of the two people's ("who")`);
      push(i, '', { kind: 'relation', storyTime: st, summary: `Relation: ${e.people[0]} and ${e.people[1]}`,
        relations: [{ people: [e.people[0], e.people[1]], bond: e.bond || '', views: (e.views || []).map((v) => ({ who: v.who, sees: v.sees || '', ...(v.address ? { address: v.address.map((a) => ({ term: a.term, use: a.use, ...(a.when ? { when: a.when } : {}) })) } : {}) })),
          ...(e.together ? { together: e.together } : {}), ...(e.ended ? { ended: true } : {}), quote: '', source: 'play' }] });
    } else if (e.type === 'learn') {
      if (!events.has(e.event)) bad(`${where}: "${e.event}" is not an earlier event`);
      // (everyone: it is public from now on; what it was known to before stays as it was)
      const everyone = (e.who as unknown) === 'public';
      if (!everyone) all(e.who, 'who', where);
      push(i, '', { kind: 'world_event', storyTime: st, summary: everyone ? `Made public: ${e.event}` : `Learned of ${e.event}: ${(e.who as Id[] || []).join(', ')}`, learned: [{ occurrenceId: e.event, who: everyone ? [] : [...(e.who as Id[] || [])], ...(everyone ? { public: true } : {}) }] });
    } else if (e.type === 'knows') {
      if (!known(e.knower) || !known(e.subject)) bad(`${where}: knowledge has a knower and a subject that are known entities`);
      const from = earlier(e.events, 'events', where);
      if (!e.forgotten && (typeof e.about !== 'string' || !e.about.trim())) bad(`${where}: knowledge says what is known ("about")`);
      // (one record per thing: a record carries one)
      idsOf('knows', `${e.knower}|${e.subject}`, e.id, !!e.forgotten, `${tag}k${i + 1}`, where).forEach((key, n) => push(i, n ? `.${n}` : '', { kind: 'player_tie', storyTime: st, summary: `Knows: ${e.knower} about ${e.subject}`,
        tie: { key, who: e.knower, subject: e.subject, name: e.knower, level: 'secrets', about: e.about || '', quote: '', source: 'ui', ...(from.length ? { events: from } : {}), ...(e.forgotten ? { removed: true } : {}) } }));
    } else if (e.type === 'event') {
      const id = e.id || `${tag}e${i + 1}`;
      if (events.has(id)) bad(`${where}: event id "${id}" is used twice`);
      for (const c of e.causes || []) if (!events.has(c)) bad(`${where}: cause "${c}" is not an earlier event`);
      events.add(id);
      if (typeof e.title !== 'string' || !e.title.trim()) bad(`${where}: an event has a title`);
      all(e.actors, 'actors', where); all(e.affected, 'affected', where); all(e.places, 'places', where);
      if (e.knownTo !== undefined && e.knownTo !== 'public') all(e.knownTo, 'knownTo', where);
      const deltas = (e.changes || []).map((c) => delta(c, where, world, known));
      const visibility = e.knownTo === undefined || e.knownTo === 'public' ? { mode: 'public' as const, knower_ids: [] } : { mode: 'restricted' as const, knower_ids: [...e.knownTo] };
      const occ: Occurrence = { occurrenceId: id, title: e.title, account: e.account || e.title, actors: e.actors || [], affected: e.affected || [], locations: e.places || [], time: st,
        outcome: deltas, causes: e.causes || [], refPhrases: e.phrases || [], origin: 'gm', visibility };
      push(i, '', { kind: 'world_event', storyTime: st, summary: e.title, factsSetOrUnset: deltas, eventOccurrenceIds: [id], occurrences: [occ], visibility });
    } else bad(`${where}: unknown entry type`);
  });
  return out;
}
