// 约定 for the GM: what the people of this scene have undertaken (with each other, with a player character), so that
// they keep to it, and so that one whose time has come is played when its people are together.
import { type Id, formatTick, knowsEvent, outcomesAt } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { arrangementsNow, missedFor, missedId, notComing, type Elsewhere } from './review';

/** What was arranged with the people here and did not take place (the occurrences review.ts missedRecords wrote),
 *  for as long as nothing that happened since has them and a player character in it together: until then they have
 *  had no occasion to speak of it, and the GM must not depend on a search to learn of it. Afterwards it is history
 *  like any other.
 *  Each of those here is told with what they have of it, and no more: the world's account for whoever has grounds
 *  for the whole (kernel/knowing.ts: the one rule of who knows an event), their own for whoever has less (what they
 *  did and what they found — not what another did at another time, nor why another did not come), and for whoever
 *  has neither only that it was arranged. */
function notKept(index: GameIndex, here: readonly Id[], tick: number, when: (t: number) => string): string[] {
  const set = new Set(here), players = new Set(index.playerIds), name = (id: Id) => index.entityName(id), names = (ids: readonly Id[]) => ids.map(name).join(', ');
  const withPlayer = (ids: readonly Id[]) => ids.some((x) => players.has(x));
  const events = index.state.occurrences;
  // (what one of its people has of it for themselves is told with it, not as another thing that happened; the time
  // it was arranged for is the arrangement's, not the moment it was written down)
  const parts = new Set<string>(), arrangedFor = new Map(outcomesAt(index.state, tick).map((x) => [missedId(x), x.comes]));
  for (const [id, o] of events) if (id.startsWith('missed:')) for (const p of [...o.actors, ...o.affected]) if (events.has(missedFor(id, p))) parts.add(missedFor(id, p));
  const out: { at: number; line: string }[] = [];
  for (const [id, o] of events) {
    if (!id.startsWith('missed:') || parts.has(id) || o.time.hi > tick) continue;
    const all = [...new Set([...o.actors, ...o.affected])], people = all.filter((x) => set.has(x) && !players.has(x));
    if (!people.length) continue;
    const since = (p: Id) => index.occurrencesForEntity(p).some((x) => { const y = events.get(x); return !!y && !x.startsWith('missed:') && y.time.lo >= o.time.hi && y.time.lo <= tick && withPlayer([...y.actors, ...y.affected]); });
    if (people.every(since)) continue;
    // what each has of it: the world's account (they know it, or their own says the same), their own, or nothing
    const has = (p: Id): string | null => { if (knowsEvent(o, p, tick)) return o.account; const e = events.get(missedFor(id, p)); return e && e.time.lo <= tick && knowsEvent(e, p, tick) ? e.account : null; };
    const aware = people.filter((p) => has(p) === o.account), partly = people.filter((p) => has(p) !== null && has(p) !== o.account), unaware = people.filter((p) => has(p) === null);
    const without = all.filter((p) => has(p) !== o.account);
    const lines: string[] = [];
    if (aware.length) lines.push(`- ${o.account} [Known to ${names(aware)}${without.length ? `; NOT known to ${names(without)}, who is not told it by the narration as something they know, and hears of it only from someone who does` : ''}.]`);
    for (const p of partly) lines.push(`- ${lines.length ? 'Of the same, what' : 'What'} ${name(p)} has of it: ${has(p)} [Known to ${name(p)}: this, and no more of it — not where anyone else was at another time, nor why someone did not come.]`);
    if (unaware.length) lines.push(`- ${lines.length ? 'Of the same' : `"${o.title.split(': ').slice(1).join(': ') || o.title}" (${when(arrangedFor.get(id) ?? o.time.lo)}) did not take place`}: ${names(unaware)} knows only that it was arranged, and what ${names(unaware)} did at that time; ${names(unaware)} was not there for it, and does not know where anyone else was then or what anyone found. Nothing here says more to ${names(unaware)} than that.`);
    out.push({ at: o.time.lo, line: lines.join('\n') });
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.line);
}

/** What was arranged between someone here and a player character and took place (its people met for it, and its
 *  time is over): that they met is something both remember, whether a scene showed it or the program running the
 *  game said so with no words at all. Told for as long as nothing that happened since has them and a player
 *  character in it together — a meeting played out as a scene is such a thing itself, and is then history like any
 *  other; one the program only reported has left nothing else to remember it by. Only those who met are told of
 *  (it is theirs to know), and nothing of what was said or done at it: that is not known here. */
function keptOnes(index: GameIndex, here: readonly Id[], tick: number, when: (t: number) => string): string[] {
  const set = new Set(here), players = new Set(index.playerIds), name = (id: Id) => index.entityName(id);
  const person = (x: Id) => index.entityExists(x) && index.entityKind(x) === 'person';
  const out: { at: number; line: string }[] = [];
  for (const o of outcomesAt(index.state, tick)) {
    if (o.state !== 'met' || o.lapses === undefined || tick < o.lapses) continue;
    const its = [...new Set([...o.by, ...o.to])].filter(person), people = its.filter((x) => set.has(x) && !players.has(x));
    if (!people.length || !its.some((x) => players.has(x))) continue;
    const since = (p: Id) => index.occurrencesForEntity(p).some((x) => { const y = index.state.occurrences.get(x); return !!y && y.time.lo >= o.at && y.time.lo <= tick && [...y.actors, ...y.affected].some((z) => players.has(z)); });
    if (people.every(since)) continue;
    const place = o.to.find((x) => index.entityExists(x) && index.entityKind(x) === 'place');
    out.push({ at: o.comes, line: `- ${o.what} (${when(o.comes)}${place ? `, at ${name(place)}` : ''}): it took place — ${its.map(name).join(' and ')} met for it. [Known to ${its.map(name).join(', ')}, who were there; to nobody else by this.]` });
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.line);
}

/** What the people here (and the player characters) have arranged, the soonest first; '' when nothing. Only those an
 *  arrangement is by or with know of it: one between two people who are not here is not told. Someone the world has
 *  elsewhere at its time (elsewhere: a fixed event of the story) does not come: said once its time has come, or once
 *  they know of it themselves.
 *
 *  here: the people of the scene. exact: they are the ones the host said are with the player character, and nobody
 *  else is in the scene — then only what one of them (or a player character) is party to is told, and of a party who
 *  is not in the scene nothing but that: not what they mean privately, not what they know of their own days ahead,
 *  not where the world has them. Without it (a conversation: who is there is read from the texts) `here` is everyone
 *  the turn's texts concern, any of whom the reply may have to show; being among them is neither being there nor
 *  knowing, and the heading tells the narrator who knows what. */
export function arrangedSection(index: GameIndex, here: readonly Id[], tick: number, origin: { y: number; m: number; d: number } | null, elsewhere?: Elsewhere, exact = false): string {
  const set = new Set<Id>([...here, ...index.playerIds]);
  const cal = index.pack.calendar, when = (t: number) => formatTick(t, origin, cal);
  const name = (id: Id) => (index.entityExists(id) ? index.entityName(id) : id);
  const players = new Set(index.playerIds);
  const standing = arrangementsNow(index, tick);
  const lines = standing.filter((a) => [...a.by, ...a.to].some((x) => set.has(x))).map((a) => {
    const others = a.to.filter((x) => x !== a.place);
    // what a player character undertook themselves: theirs to keep
    if (a.by.every((x) => players.has(x))) return `- ${a.met ? 'UNDER WAY' : a.comes <= tick ? 'NOW' : when(a.comes)}${a.lapses !== undefined ? ` (until ${when(a.lapses)})` : ''}: ${a.what} — ${a.by.map(name).join(', ')} gave ${others.length ? others.map(name).join(', ') : 'their word'}${others.length ? ' their word for it' : ''}${a.place ? `, at ${name(a.place)}` : ''}. It is the player's to keep: nobody does it for ${a.by.map(name).join(', ')}.`;
    const due = a.comes <= tick;
    // Whose time it does not take (they said yes and do not mean to come): theirs alone to know, and a thing they
    // mean, not a thing that happened. With them in the scene before its time, the narrator plays them so. At its
    // time, and they are not in this scene: nothing follows from what they meant — the narrator is told only not to
    // show them waiting there (the general rule below would). Whether they came, and whether any word was sent, is
    // what was shown and what the story tells, not this.
    const absentNow = (p: Id) => due && !a.met && !players.has(p) && !here.includes(p);
    const hollow = (a.free || []).filter((p) => !players.has(p) && !a.met).map((p) => (absentNow(p) ? ` ${name(p)} is not in this scene, and is not shown waiting for it anywhere: where ${name(p)} is now is not told here.`
      : !due && here.includes(p) ? ` Privately, ${name(p)} does not mean to come, and keeps that to themselves: they do not call it off, and nothing they say or do gives it away.` : '')).join('')
      // (the same of someone it holds who was shown elsewhere within its time: they are not waiting there)
      + (a.away || []).filter((p) => a.by.includes(p) && !(a.free || []).includes(p) && absentNow(p)).map((p) => ` ${name(p)} is not in this scene, and is not shown waiting for it anywhere: where ${name(p)} is now is not told here.`).join('');
    const out = notComing(a, tick, cal.scene, elsewhere).map((x) => {
      const at = `from ${when(x.from)} to ${when(x.to)} ${name(x.who)} is at "${x.what}", which takes place whatever is arranged`;
      // (told who is in the scene, and it is not them: that they do not come is what the scene shows; where the
      // world has them, and what they know of it themselves, is nothing anyone here has)
      if (exact && !here.includes(x.who)) return x.due ? ` ${name(x.who)} DOES NOT COME and is not there; why is not told here, and nobody in this scene knows it. No word of it was sent, unless the story so far tells of one.` : '';
      return x.due ? ` ${name(x.who)} DOES NOT COME and is not there: ${at}. No word of it was sent, unless the story so far tells of one.`
        : ` ${name(x.who)} knows by now that this cannot be kept (${at}), and says so at the first chance.`;
    }).join('');
    // something of their own that gives way, where something else they undertook has them: they are at the other
    // for that time, and this keeps the rest of its time (it is not given up)
    const end = (x: { comes: number; lapses?: number }) => x.lapses ?? x.comes + cal.scene;
    const gives = !a.yields ? '' : a.by.flatMap((p) => standing.filter((o) => o.id !== a.id && !o.yields && o.by.includes(p) && !o.free?.includes(p) && o.comes < end(a) && a.comes < end(o))
      .map((o) => ` From ${when(Math.max(o.comes, a.comes))} to ${when(Math.min(end(o), end(a)))} ${name(p)} is at "${o.what}" instead; this is not given up, and has the rest of its time.`)).join('');
    return `- ${a.met ? 'UNDER WAY' : due ? 'NOW' : when(a.comes)}${a.lapses !== undefined ? ` (until ${when(a.lapses)})` : ''}: ${a.what} — undertaken by ${a.by.map(name).join(', ')}${others.length ? `, with ${others.map(name).join(', ')}` : ''}${a.place ? `, at ${name(a.place)}` : ''}.${out}${hollow}${gives}`;
  });
  const blocks: string[] = [];
  const broken = notKept(index, here, tick, when);
  if (broken.length) blocks.push([`NOT KEPT (arranged with someone here, and it did not take place; written down by the world when its time ran out. Each line says who of those here knows it: nobody speaks or acts from more than they know, and what one of them does not know is not told as common knowledge. They have not been with the player character in anything since: it stands between them until the story has them speak of it. How they take it is theirs, by who they are.)`, ...broken].join('\n'));
  const kept = keptOnes(index, here, tick, when);
  if (kept.length) blocks.push([`KEPT (arranged with someone here, and it took place as arranged: they met for it. Those who met remember that they did, and what it was for. What was said or done at it is not told here: nobody is made to recall words that are not in the story so far.)`, ...kept].join('\n'));
  if (!lines.length) return blocks.join('\n\n');
  return [...blocks, [`ARRANGED (what people have undertaken, recorded when they agreed to it; those it is by or with know of it, others do not. They keep to it, and say so if they no longer can. One marked NOW has its time: when its people are in this scene it takes place here, as agreed, and nobody arranges it again or acts as if it were news; when the one who undertook it is not in this scene, they are where it was to be, waiting — unless its line says they do not come. UNDER WAY: they have come together for it. One a player character gave their word for is the player's to keep: those it is for count on it and may speak of it, and nobody acts it out for the player character.)`, ...lines].join('\n')].join('\n\n');
}
