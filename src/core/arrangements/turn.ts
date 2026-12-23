// 约定 for the GM: what the people of this scene have undertaken (with each other, with a player character), so that
// they keep to it, and so that one whose time has come is played when its people are together.
import { type Id, formatTick } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { arrangementsNow, notComing, type Elsewhere } from './review';

/** What was arranged with the people here and did not take place (the occurrences review.ts missedRecords wrote),
 *  for as long as nothing that happened since has them and a player character in it together: until then they have
 *  had no occasion to speak of it, and the GM must not depend on a search to learn of it. Afterwards it is history
 *  like any other. */
function notKept(index: GameIndex, here: readonly Id[], tick: number, when: (t: number) => string): string[] {
  const set = new Set(here), players = new Set(index.playerIds);
  const withPlayer = (ids: readonly Id[]) => ids.some((x) => players.has(x));
  const out: { at: number; line: string }[] = [];
  for (const [id, o] of index.state.occurrences) {
    if (!id.startsWith('missed:') || o.time.hi > tick) continue;
    const people = [...o.actors, ...o.affected].filter((x) => set.has(x) && !players.has(x));
    if (!people.length) continue;
    const since = (p: Id) => index.occurrencesForEntity(p).some((x) => { const y = index.state.occurrences.get(x); return !!y && !x.startsWith('missed:') && y.time.lo >= o.time.hi && y.time.lo <= tick && withPlayer([...y.actors, ...y.affected]); });
    if (people.every(since)) continue;
    out.push({ at: o.time.lo, line: `- ${o.account}` });
  }
  return out.sort((a, b) => a.at - b.at).map((x) => x.line);
}

/** What the people here (and the player characters) have arranged, the soonest first; '' when nothing. Only those an
 *  arrangement is by or with know of it: one between two people who are not here is not told. Someone the world has
 *  elsewhere at its time (elsewhere: a fixed event of the story) does not come: said once its time has come, or once
 *  they know of it themselves. */
export function arrangedSection(index: GameIndex, here: readonly Id[], tick: number, origin: { y: number; m: number; d: number } | null, elsewhere?: Elsewhere): string {
  const set = new Set<Id>([...here, ...index.playerIds]);
  const cal = index.pack.calendar, when = (t: number) => formatTick(t, origin, cal);
  const name = (id: Id) => (index.entityExists(id) ? index.entityName(id) : id);
  const players = new Set(index.playerIds);
  const lines = arrangementsNow(index, tick).filter((a) => [...a.by, ...a.to].some((x) => set.has(x))).map((a) => {
    const others = a.to.filter((x) => x !== a.place);
    // what a player character undertook themselves: theirs to keep
    if (a.by.every((x) => players.has(x))) return `- ${a.met ? 'UNDER WAY' : a.comes <= tick ? 'NOW' : when(a.comes)}${a.lapses !== undefined ? ` (until ${when(a.lapses)})` : ''}: ${a.what} — ${a.by.map(name).join(', ')} gave ${others.length ? others.map(name).join(', ') : 'their word'}${others.length ? ' their word for it' : ''}${a.place ? `, at ${name(a.place)}` : ''}. It is the player's to keep: nobody does it for ${a.by.map(name).join(', ')}.`;
    const due = a.comes <= tick;
    // whose time it does not take (they said yes and do not mean to come): theirs alone to know. With them in the
    // scene before its time, the narrator plays them so; at its time they are not there, unless the scene has them
    const hollow = (a.free || []).filter((p) => !players.has(p) && !a.met).map((p) => (due ? (here.includes(p) ? '' : ` ${name(p)} has not come and is not there. No word of it was sent.`)
      : here.includes(p) ? ` Privately, ${name(p)} does not mean to come, and keeps that to themselves: they do not call it off, and nothing they say or do gives it away.` : '')).join('');
    const out = notComing(a, tick, cal.scene, elsewhere).map((x) => {
      const at = `from ${when(x.from)} to ${when(x.to)} ${name(x.who)} is at "${x.what}", which takes place whatever is arranged`;
      return x.due ? ` ${name(x.who)} DOES NOT COME and is not there: ${at}. No word of it was sent, unless the story so far tells of one.`
        : ` ${name(x.who)} knows by now that this cannot be kept (${at}), and says so at the first chance.`;
    }).join('');
    return `- ${a.met ? 'UNDER WAY' : due ? 'NOW' : when(a.comes)}${a.lapses !== undefined ? ` (until ${when(a.lapses)})` : ''}: ${a.what} — undertaken by ${a.by.map(name).join(', ')}${others.length ? `, with ${others.map(name).join(', ')}` : ''}${a.place ? `, at ${name(a.place)}` : ''}.${out}${hollow}`;
  });
  const blocks: string[] = [];
  const broken = notKept(index, here, tick, when);
  if (broken.length) blocks.push([`NOT KEPT (arranged with someone here, and it did not take place; written down by the world when its time ran out. Those named know it, and have not been with the player character in anything since: it stands between them until the story has them speak of it. How they take it is theirs, by who they are.)`, ...broken].join('\n'));
  if (!lines.length) return blocks.join('\n\n');
  return [...blocks, [`ARRANGED (what people have undertaken, recorded when they agreed to it; those it is by or with know of it, others do not. They keep to it, and say so if they no longer can. One marked NOW has its time: when its people are in this scene it takes place here, as agreed, and nobody arranges it again or acts as if it were news; when the one who undertook it is not in this scene, they are where it was to be, waiting — unless its line says they do not come. UNDER WAY: they have come together for it. One a player character gave their word for is the player's to keep: those it is for count on it and may speak of it, and nobody acts it out for the player character.)`, ...lines].join('\n')].join('\n\n');
}
