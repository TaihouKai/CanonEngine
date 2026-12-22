// 约定 for the GM: what the people of this scene have undertaken (with each other, with a player character), so that
// they keep to it, and so that one whose time has come is played when its people are together.
import { type Id, formatTick } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { arrangementsNow, notComing, type Elsewhere } from './review';

/** What the people here (and the player characters) have arranged, the soonest first; '' when nothing. Only those an
 *  arrangement is by or with know of it: one between two people who are not here is not told. Someone the world has
 *  elsewhere at its time (elsewhere: a fixed event of the story) does not come: said once its time has come, or once
 *  they know of it themselves. */
export function arrangedSection(index: GameIndex, here: readonly Id[], tick: number, origin: { y: number; m: number; d: number } | null, elsewhere?: Elsewhere): string {
  const set = new Set<Id>([...here, ...index.playerIds]);
  const cal = index.pack.calendar, when = (t: number) => formatTick(t, origin, cal);
  const name = (id: Id) => (index.entityExists(id) ? index.entityName(id) : id);
  const lines = arrangementsNow(index, tick).filter((a) => [...a.by, ...a.to].some((x) => set.has(x))).map((a) => {
    const others = a.to.filter((x) => x !== a.place);
    const due = a.comes <= tick;
    const out = notComing(a, tick, cal.scene, elsewhere).map((x) => {
      const at = `from ${when(x.from)} to ${when(x.to)} ${name(x.who)} is at "${x.what}", which takes place whatever is arranged`;
      return x.due ? ` ${name(x.who)} DOES NOT COME and is not there: ${at}. No word of it was sent, unless the story so far tells of one.`
        : ` ${name(x.who)} knows by now that this cannot be kept (${at}), and says so at the first chance.`;
    }).join('');
    return `- ${a.met ? 'UNDER WAY' : due ? 'NOW' : when(a.comes)}${a.lapses !== undefined ? ` (until ${when(a.lapses)})` : ''}: ${a.what} — undertaken by ${a.by.map(name).join(', ')}${others.length ? `, with ${others.map(name).join(', ')}` : ''}${a.place ? `, at ${name(a.place)}` : ''}.${out}`;
  });
  if (!lines.length) return '';
  return [`ARRANGED (what people have undertaken, recorded when they agreed to it; those it is by or with know of it, others do not. They keep to it, and say so if they no longer can. One marked NOW has its time: when its people are in this scene it takes place here, as agreed, and nobody arranges it again or acts as if it were news; when the one who undertook it is not in this scene, they are where it was to be, waiting — unless its line says they do not come. UNDER WAY: they have come together for it.)`, ...lines].join('\n');
}
