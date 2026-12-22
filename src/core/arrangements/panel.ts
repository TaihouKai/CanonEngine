// 约定 as a panel shows it: what stands (who undertook what, with whom, where, from when to when; whether its time
// has come, whether its people are together for it), and the player's correction: take one away, a record like any
// other.
import { type Id, type StoryTime, formatTick, newId } from '../kernel';
import type { GameIndex } from '../game/game-index';
import type { RecordDraft } from '../runtime/types';
import { arrangementsNow } from './review';

export interface ArrangementsViewData {
  items: { id: string; what: string; by: string[]; with: string[]; place: string; comes: string; until: string; due: boolean; met: boolean }[];
}

export function arrangementsView(idx: GameIndex, origin: { y: number; m: number; d: number } | null): ArrangementsViewData {
  const tick = idx.state.clock.lo, cal = idx.pack.calendar;
  const name = (id: Id) => (idx.entityExists(id) ? idx.entityName(id) : id);
  return {
    items: arrangementsNow(idx, tick).map((a) => ({
      id: a.id, what: a.what, by: a.by.map(name), with: a.to.filter((x) => x !== a.place).map(name), place: a.place ? name(a.place) : '',
      comes: formatTick(a.comes, origin, cal), until: a.lapses !== undefined ? formatTick(a.lapses, origin, cal) : '', due: a.comes <= tick, met: !!a.met,
    })),
  };
}

/** A correction from the panel: this arrangement no longer stands (null: nothing standing by that id). */
export function arrangementPanelRecord(idx: GameIndex, id: string, tick: number): RecordDraft | null {
  const a = arrangementsNow(idx, tick).find((x) => x.id === id);
  if (!a) return null;
  const st: StoryTime = { lo: tick, hi: tick, precision: 'minute' };
  return {
    recordId: newId('rec'), kind: 'consequence', storyTime: st, sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [], visibility: { mode: 'public', knower_ids: [] },
    summary: `Arrangement taken away (CanonEngine panel): ${a.what}`.slice(0, 300), evidenceKind: 'direct',
    consequences: [{ id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, ...(a.lapses !== undefined ? { lapses: a.lapses } : {}), over: true, source: 'ui' }],
  };
}
