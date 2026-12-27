// Who has grounds to know what — the one place that says it — and the ledger as some people have grounds to know it.
//
// A record of the ledger is world truth: what happened, what is so. Who has grounds to know of it is a second
// thing, and it is decided here, once, for every kind of content a record carries (KERNEL_POLICY). Whatever asks
// "does this person know of that" asks knowsEvent. Whatever shows the world to someone — a query made for one
// character, a prompt written for the people of a scene — reads the ledger projected for them (projectRecords)
// and reduced the ordinary way: the code that reads it runs unchanged on a ledger that holds only what they have
// grounds for, so it needs no rule of its own and cannot forget one.
//
// What this is not: a memory of each person, a belief, an inference. Nobody knows something here because they
// could have worked it out, and nothing is known because a model was shown it. Grounds are what the ledger was
// told: someone did it, was named as knowing it, came to know of it (learn), is party to it.
import type { ConsequenceChange, Id, LedgerRecord, Occurrence, Visibility } from './types';
import type { KernelState, OccurrenceEntry } from './reducer';
import { EngineError } from './util';

/** A projection of the ledger. as: whose grounds — these people together (what any one of them has grounds to
 *  know; each thing still says who of them does), or null: everyone's, bounded by the time only. at: as of this
 *  time (ticks; Infinity: everything recorded) — what happened later is not there, and neither is what someone came
 *  to know later. This looks back with the ledger as it is now; it is not the ledger as it was then. facts: 'known'
 *  — each fact as these people last had grounds to know it (a change made by something they do not know of is not
 *  there: the value may be out of date, which is what they have); 'world' — each fact as it is, and what made a
 *  change is left unsaid where they do not know of it (for whoever tells a scene: a locked door is locked, whoever
 *  locked it). */
export interface Viewing { as: readonly Id[] | null; at: number; facts: 'known' | 'world' }

/** What a record says made a change, where those it is shown to have no grounds to know what did. */
export const UNTOLD = 'something nobody here has grounds to know of';

/** Whether an event is known to everyone at a time: written so, or made public since. */
export const isPublic = (o: Pick<OccurrenceEntry, 'visibility' | 'published'>, at: number): boolean => o.visibility.mode === 'public' || (o.published !== undefined && o.published <= at);

/** Whether someone has grounds to know of an event at a time: it is public, they did it, they were named as
 *  knowing it, or they came to know of it by then. Someone it was done to has none by that alone. */
export function knowsEvent(o: OccurrenceEntry, who: Id, at: number): boolean {
  return isPublic(o, at) || o.actors.includes(who) || o.visibility.knower_ids.includes(who) || (o.learned || []).some((l) => l.who === who && l.tick <= at);
}

/** Those with grounds to know of an event at a time: everyone ('public'), or these (those named, those who did it,
 *  those who came to know by then), in that order. */
export function knowersOf(o: OccurrenceEntry, at: number): 'public' | Id[] {
  if (isPublic(o, at)) return 'public';
  return [...new Set([...o.visibility.knower_ids, ...o.actors, ...(o.learned || []).filter((l) => l.tick <= at).map((l) => l.who)])];
}

/** Known as widely as either says: public where one is, else to those of both (written as the first is: restricted,
 *  or secret). For an event that has knowers by what it is — an event of a story played out in a scene — and by
 *  where it was shown. */
export const widest = (a: Visibility, b: Visibility): Visibility => (a.mode === 'public' || b.mode === 'public' ? { mode: 'public', knower_ids: [] } : { mode: a.mode, knower_ids: [...new Set([...a.knower_ids, ...b.knower_ids])] });

/** Those something to come is known to by being theirs: who is to do it, and — where nobody means harm by it —
 *  whom it is with. What someone means to do to another is the doer's alone. */
export const partiesOf = (c: Pick<ConsequenceChange, 'kind' | 'by' | 'to' | 'hostile'>): Id[] => (c.kind === 'grudge' || c.hostile ? [...c.by] : [...new Set([...c.by, ...c.to])]);

// ---------------------------------------------------------------------------------------------
// The policy of each thing a record carries

/** What a projection is working with. who: the people it is for (null: everyone). kept: whether an event is one
 *  they have grounds to know of (any one of them). knows: whether this one of them does. shared: whether two events
 *  are both known to one of them — what ties two things together (one came of the other, one goes on from the
 *  other) is there only for someone who has both: two people who each have one end do not have it between them.
 *  dark: this record tells of events, and of none they know. parties: those each thing to come was known to as it
 *  last stood (a change of it is known to them as well as to its own). */
export interface ViewContext { v: Viewing; who: ReadonlySet<Id> | null; kept: (event: string) => boolean; knows: (event: string, who: Id) => boolean; shared: (a: string, b: string) => boolean;
  dark: boolean; parties: Map<string, ReadonlySet<Id>> }

/** What becomes of one field of a record in a projection: the field as these people have grounds for it, or nothing
 *  (it is not there for them). */
export type FieldPolicy<K extends keyof LedgerRecord> = (value: NonNullable<LedgerRecord[K]>, c: ViewContext, rec: LedgerRecord) => LedgerRecord[K] | undefined;
export type Policies = { [K in keyof LedgerRecord]?: FieldPolicy<K> };

/** The field as it is: what the record is (its id, its time), or world state — what there is and what is so,
 *  whoever knows of it. */
const asIs = <T>(x: T): T => x;
const among = (ids: readonly Id[], c: ViewContext): Id[] => (c.who ? ids.filter((p) => c.who!.has(p)) : [...ids]);
const seen = (vis: Visibility, c: ViewContext): Visibility => (c.who && vis.mode !== 'public' ? { ...vis, knower_ids: among(vis.knower_ids, c) } : vis);

/** An event as those it is shown to have it: the events it came of that someone of them knows of with it (a cause is
 *  told with its effect only where one person knows of both — shared), and of those it was named as known to, the
 *  ones among them. */
function eventFor(o: Occurrence, c: ViewContext): Occurrence {
  const { continues, ...rest } = o;
  return { ...rest, causes: o.causes.filter((x) => c.shared(o.occurrenceId, x)), visibility: seen(o.visibility, c), ...(continues && c.shared(o.occurrenceId, continues) ? { continues } : {}) };
}

/** Of what one telling of something to come shows — who was at its place within its time, and who was elsewhere —
 *  the part some people have grounds for: all of it where one of them was there (who was there saw who else was,
 *  and who was not); else of each of them what is told of themselves. Two tellings are two times: someone who was
 *  there for one has nothing of the other by that. */
export function shownTo(x: Pick<ConsequenceChange, 'came' | 'away'>, who: ReadonlySet<Id>): { came: Id[]; away: Id[] } {
  const there = (x.came || []).some((p) => who.has(p)), of = (ids?: Id[]) => (there ? [...(ids || [])] : (ids || []).filter((p) => who.has(p)));
  return { came: of(x.came), away: of(x.away) };
}

/** Something to come as those it is shown to have it. Whose time it does not take is theirs alone to know (free:
 *  a thing they mean, and nobody else's). Who was there within its time is known to those who were there, and of
 *  the others each knows of themselves (came, away: shownTo). Whom it will inform is the doers' to know. */
function comingFor(x: ConsequenceChange, c: ViewContext, theirs: readonly Id[]): ConsequenceChange {
  if (!c.who) return x;
  const shown = shownTo(x, c.who);
  // (what it came of: as those of them whose it is know it)
  return { ...x, ...(x.because ? { because: x.because.filter((e) => theirs.some((p) => c.knows(e, p))) } : {}), ...(x.free ? { free: among(x.free, c) } : {}),
    ...(x.came ? { came: shown.came } : {}), ...(x.away ? { away: shown.away } : {}),
    ...(x.informs && !x.by.some((p) => c.who!.has(p)) ? { informs: [] } : {}) };
}

/** Every field of a record the kernel writes, and what a projection makes of it. A field with no policy fails the
 *  projection (and, for the fields a layer above adds, its build: game/knowing.ts): something new that can be shown
 *  must say who has grounds to know it. */
export const KERNEL_POLICY = {
  // what the record is
  recordId: asIs, commitId: asIs, branchId: asIs, sequence: asIs, kind: asIs, storyTime: asIs, evidenceKind: asIs,
  // world state: who and what there is, how they are called, which markers are settled, how two people stand, the
  // confrontation and the states people are in — what is so, whoever knows of it
  runtimeEntities: asIs, renames: asIs, names: asIs, settles: asIs, relations: asIs, combatLinks: asIs, statuses: asIs, styles: asIs, fight: asIs,
  // an event: there for those with grounds to know of it (knowsEvent)
  occurrences: (list, c) => list.filter((o) => c.kept(o.occurrenceId)).map((o) => eventFor(o, c)),
  eventOccurrenceIds: (ids, c) => ids.filter(c.kept),
  visibility: (vis, c) => (c.dark ? { mode: 'restricted', knower_ids: [] } : seen(vis, c)),
  // (its words and its evidence are the event's own)
  summary: (text, c) => (c.dark ? UNTOLD : text),
  sourceRefs: (refs, c) => (c.dark ? [] : refs),
  // a change of facts: known with the event that made it; one no event made (a setup, a correction) has no knowers
  // of its own and is so for everyone
  factsSetOrUnset: (list, c) => (c.dark && c.v.facts === 'known' ? [] : list),
  // what someone knows about someone: theirs (and of the events it is from, those they know of themselves)
  tie: (t, c) => (!c.who ? t : t.who !== null && c.who.has(t.who) ? { ...t, ...(t.events ? { events: t.events.filter((e) => c.knows(e, t.who!)) } : {}) } : undefined),
  // something to come: its parties', as it stands and as it stood before this change
  consequences: (list, c) => list.flatMap((x) => {
    const k = `${x.kind ?? ''}|${x.id}`, before = c.parties.get(k), now = new Set(partiesOf(x));
    // (a change that names nobody — it is over — leaves it known to those it was known to)
    c.parties.set(k, now.size ? now : before || now);
    const theirs = c.who ? [...c.who].filter((p) => now.has(p) || before?.has(p)) : [];
    return !c.who || theirs.length ? [comingFor(x, c, theirs)] : [];
  }),
  // coming to know of an event: each of their own; made public: everyone's
  learned: (list, c) => list.filter((l) => c.kept(l.occurrenceId)).map((l) => ({ ...l, who: among(l.who, c) })).filter((l) => l.who.length || l.public),
  // having seen an ability used: each of their own
  witnessed: (list, c) => list.map((w) => ({ ...w, who: among(w.who, c) })).filter((w) => w.who.length),
} satisfies Policies;

/** The fields that are a record's content: one that has none of them left, after a projection took something of it
 *  away, says nothing and is not there. (A record that moves the clock is its time.) */
const CONTENT: (keyof LedgerRecord)[] = ['occurrences', 'factsSetOrUnset', 'runtimeEntities', 'tie', 'relations', 'combatLinks', 'statuses', 'styles', 'fight', 'witnessed', 'consequences', 'settles', 'renames', 'names', 'learned'];
const filled = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null);

/** The ledger as a projection has it: the records of `state`, in order, each as those it is for have grounds to
 *  know it. more: the policies of the fields a layer above adds to records (a field with none throws), and what it
 *  makes of an event's own added fields. Reduced like any records, they give the world as those people have it. */
export function projectRecords(state: KernelState, v: Viewing, more: Policies = {}, event?: (o: Occurrence, c: ViewContext) => Occurrence): LedgerRecord[] {
  const who = v.as ? new Set(v.as) : null;
  // each event that is there, with who of those this is for has grounds to know of it (null: everyone)
  const known = new Map<string, ReadonlySet<Id> | null>();
  for (const o of state.occurrences.values()) {
    if (o.time.lo > v.at) continue;
    if (!who || isPublic(o, v.at)) { known.set(o.occurrenceId, null); continue; }
    const by = [...who].filter((p) => knowsEvent(o, p, v.at));
    if (by.length) known.set(o.occurrenceId, new Set(by));
  }
  const knows = (id: string, p: Id) => { const by = known.get(id); return by === null || !!by?.has(p); };
  const policies = { ...more, ...KERNEL_POLICY } as Record<string, FieldPolicy<keyof LedgerRecord> | undefined>;
  const c: ViewContext = { v, who, kept: (id) => known.has(id), knows, dark: false, parties: new Map(),
    shared: (a, b) => { const x = known.get(a), y = known.get(b); return x !== undefined && y !== undefined && (x === null || y === null || [...x].some((p) => y.has(p))); } };
  const out: LedgerRecord[] = [];
  for (const rec of state.records) {
    if (rec.storyTime.lo > v.at) continue;
    const told = [...new Set([...rec.eventOccurrenceIds, ...(rec.occurrences || []).map((o) => o.occurrenceId)])];
    c.dark = told.length > 0 && !told.some(c.kept);
    const next: Record<string, unknown> = {};
    let changed = false;
    for (const [k, value] of Object.entries(rec)) {
      if (value === undefined || value === null) continue;
      const policy = policies[k];
      if (!policy) throw new EngineError('invalid_input', `a record field with no knowledge policy: "${k}" (kernel/knowing.ts KERNEL_POLICY, or the policies of the layer that writes it)`);
      let as = policy(value as never, c, rec) as unknown;
      if (k === 'occurrences' && event && Array.isArray(as)) as = (as as Occurrence[]).map((o) => event(o, c));
      if (as !== value) changed = true;
      if (as !== undefined) next[k] = as;
    }
    // (taken apart and nothing of it left: it is not there)
    if (changed && rec.kind !== 'time_advance' && rec.kind !== 'initial_bootstrap' && !Object.keys(next).some((k) => (CONTENT as string[]).includes(k) ? filled(next[k]) : !(k in KERNEL_POLICY) && filled(next[k]))) continue;
    out.push(changed ? next as unknown as LedgerRecord : rec);
  }
  // The time itself is the world's, and passes for everyone: as of a time before now, it is that time, whatever had
  // happened by then that is not shown (the clock moves by its own records; without this, how far it had moved
  // would say when something was last written down).
  if (v.at < state.clock.hi && v.at > (out.length ? Math.max(...out.filter((r) => r.kind === 'time_advance' || r.kind === 'initial_bootstrap').map((r) => r.storyTime.lo), -Infinity) : -Infinity)) {
    const last = state.records[state.records.length - 1];
    out.push({ recordId: 'view:clock', commitId: last?.commitId ?? 'view', branchId: last?.branchId ?? 'view', sequence: state.lastSeq + 1, kind: 'time_advance', storyTime: { lo: v.at, hi: v.at, precision: 'minute' },
      sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [], visibility: { mode: 'public', knower_ids: [] }, summary: `Time: ${v.at}`, evidenceKind: 'direct' });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// What a source may write
//
// The other side of the same table. A program that establishes an entry says what is so, and who knows it is its
// to say. A record read from something only some people were in reach of — a scene told to them, of which a model
// says what it showed — is another matter: it can give grounds to those people and to nobody else, whatever the
// reading names. Someone who was not in reach did nothing in it, came to know nothing by it, took nothing up and
// thinks nothing new, unless what the record tells of is theirs by what it is (an event of the past they did; an
// event of a story whose people they are). Each field of a record says here whom it gives grounds to, and what is
// left of it when they are held to a reach; a field with no entry does not compile (game/knowing.ts for the fields
// a layer above adds). So a new kind of thing a reading can produce cannot be forgotten: it is held to the reach
// like the rest.

/** Those in reach of a source. people: who they are. someone: whether an id is one who can come to know anything
 *  (a person) — a body that acts, a place or a thing something reaches is not held to the reach (left out: every
 *  id is). open: what the source showed is everyone's to know (it was said so by whoever told who is in reach): who
 *  knows of it is then not held to the reach — who did something in it still is. beyond: for an event, who has
 *  grounds in it by what it is besides — these, or 'anyone' (an event that is everyone's or of the past: its doers
 *  were there then). standing: for something to come, those it was already theirs before this (a change of it does
 *  not take it from them). left: what was taken out of a record, in words. */
export interface Reach { people: ReadonlySet<Id>; someone?: (id: Id) => boolean; open?: boolean; beyond?: (o: Occurrence) => ReadonlySet<Id> | 'anyone' | undefined;
  standing?: (c: ConsequenceChange) => readonly Id[]; left?: (what: string) => void }

/** What becomes of one field of a record held to a reach: the field with only the grounds the reach can give (the
 *  field itself where that is all it gives), or nothing. */
export type WritePolicy<K extends keyof LedgerRecord> = (value: NonNullable<LedgerRecord[K]>, r: Reach) => LedgerRecord[K] | undefined;
export type Grants = { [K in keyof LedgerRecord]?: WritePolicy<K> };

/** The field gives nobody grounds to know anything: what the record is, or world state. */
const free = <T>(x: T): T => x;
const inReach = (r: Reach, p: Id) => r.people.has(p) || (!!r.someone && !r.someone(p));
/** Of some ids, those in reach or with grounds of their own (`ok`); the list itself when that is all of them. */
const within = (ids: readonly Id[], r: Reach, what: string, ok: (p: Id) => boolean = () => false): Id[] => {
  const out = ids.filter((p) => inReach(r, p) || ok(p));
  if (out.length === ids.length) return ids as Id[];
  r.left?.(`${what}: ${ids.filter((p) => !out.includes(p)).join(', ')} not in reach of it`);
  return out;
};
/** A list with each item as `f` makes it (nothing: taken out); the list itself when nothing changed. */
const each = <T>(list: T[], f: (x: T) => T | undefined): T[] => {
  const out = list.map(f);
  return out.every((x, i) => x === list[i]) ? list : out.filter((x): x is T => x !== undefined);
};

export const KERNEL_GRANTS = {
  recordId: free, commitId: free, branchId: free, sequence: free, kind: free, storyTime: free, evidenceKind: free, summary: free, sourceRefs: free,
  // world state: what there is and what is so
  runtimeEntities: free, renames: free, names: free, settles: free, combatLinks: free, statuses: free, styles: free, fight: free, factsSetOrUnset: free, eventOccurrenceIds: free,
  // (a record's own visibility is its event's: confine sets it from there)
  visibility: free,
  // an event: its doers know it by having done it, those it names by being named — both are of the reach, or have
  // grounds in it by what it is. Whom it was done to and where are world state.
  occurrences: (list, r) => each(list, (o) => {
    const more = r.beyond?.(o);
    if (more === 'anyone') return o;
    const ok = (p: Id) => !!more?.has(p);
    const actors = within(o.actors, r, `"${o.title}" (who did it)`, ok);
    let vis = o.visibility;
    if (!r.open) {
      if (vis.mode === 'public') { vis = { mode: 'restricted', knower_ids: [...r.people] }; r.left?.(`"${o.title}": known to those in reach of it, not to everyone`); }
      else { const k = within(vis.knower_ids, r, `"${o.title}" (who knows of it)`, ok); if (k !== vis.knower_ids) vis = { ...vis, knower_ids: k }; }
    }
    return actors === o.actors && vis === o.visibility ? o : { ...o, actors, visibility: vis };
  }),
  // what someone knows about someone: theirs (one known by a name only is nobody this world can show anything to)
  tie: (t, r) => { if (r.open || t.who === null || inReach(r, t.who)) return t; r.left?.(`what ${t.name} knows: not in reach of it`); return undefined; },
  // how two people stand is world state; how one sees the other is theirs
  relations: (list, r) => each(list, (x) => {
    const views = x.views.filter((v) => inReach(r, v.who));
    if (views.length === x.views.length) return x;
    r.left?.(`how ${x.views.filter((v) => !inReach(r, v.who)).map((v) => v.who).join(', ')} sees the other: not in reach of it`);
    return x.bond || views.length || x.together || x.ended || x.removed ? { ...x, views } : undefined;
  }),
  // something to come: who is to do it undertakes it, whom it is with is party to it — those in reach, and those
  // whose it already was. Nobody in reach left to do it: it was not undertaken here.
  consequences: (list, r) => each(list, (x) => {
    const was = r.standing?.(x) || [];
    const ok = (p: Id) => was.includes(p);
    const by = within(x.by, r, `"${x.what}" (who is to do it)`, ok);
    if (x.by.length && !by.length) return undefined;
    const to = x.kind === 'grudge' || x.hostile ? x.to : within(x.to, r, `"${x.what}" (whom it is with)`, ok);
    return by === x.by && to === x.to ? x : { ...x, by, to };
  }),
  // coming to know of an event, having seen an ability used: each of their own; making it public is for whoever
  // said the source is open
  learned: (list, r) => (r.open ? list : each(list, (l) => {
    const who = within(l.who, r, 'who came to know');
    if (who === l.who && !l.public) return l;
    const { public: _p, ...rest } = l;
    return who.length ? { ...rest, who } : undefined;
  })),
  witnessed: (list, r) => (r.open ? list : each(list, (w) => { const who = within(w.who, r, 'who saw it used'); return who === w.who ? w : who.length ? { ...w, who } : undefined; })),
} satisfies { [K in keyof typeof KERNEL_POLICY]: WritePolicy<K> };

/** A record as a source that reaches only some people may write it: every field held to the reach (KERNEL_GRANTS,
 *  and `more` for the fields a layer above adds — a field with none throws). null: nothing of what it said is left.
 *  A record that is within the reach comes back as it is. */
export function confine<R extends Partial<LedgerRecord>>(rec: R, r: Reach, more: Grants = {}): R | null {
  const policies = { ...more, ...KERNEL_GRANTS } as Record<string, WritePolicy<keyof LedgerRecord> | undefined>;
  const next: Record<string, unknown> = {};
  let changed = false;
  for (const [k, value] of Object.entries(rec)) {
    if (value === undefined || value === null) continue;
    const policy = policies[k];
    if (!policy) throw new EngineError('invalid_input', `a record field with no write policy: "${k}" (kernel/knowing.ts KERNEL_GRANTS, or the grants of the layer that writes it)`);
    const as = policy(value as never, r) as unknown;
    if (as !== value) changed = true;
    if (as !== undefined) next[k] = as;
  }
  if (!changed) return rec;
  if (!Object.keys(next).some((k) => (CONTENT as string[]).includes(k) ? filled(next[k]) : !(k in KERNEL_GRANTS) && filled(next[k])) && !filled(next.factsSetOrUnset)) return null;
  // (a record that tells one event is known as its event is)
  const told = next.occurrences as Occurrence[] | undefined;
  if (told?.length === 1 && next.visibility) next.visibility = told[0].visibility;
  return next as R;
}
