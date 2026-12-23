// Time moved by the host (a clock entry): how far the world lets it go at once. Everything of the original story in
// between is settled away from the player, as in any stretch of time the story crosses; but where the world has
// something for the player character within it, time stops there, so that it can be played instead of passed over.
import { type Id, comingAt } from '../kernel';
import type { GameIndex } from '../game/game-index';

/** Why time stopped before the time asked for. event: an original event the player character has taken up begins.
 *  coming: something that comes of what happened reaches a player character (a grudge acted on, a consequence), or
 *  the time has come of something a player character undertook themselves. */
export type Stop =
  | { why: 'event'; at: number; event: Id; title: string }
  | { why: 'coming'; at: number; id: string; what: string; by: Id[]; to: Id[]; hostile: boolean; /** from when it no longer comes: what is to be said of it (who came) is said before time is moved past this */ lapses?: number };

/** A clock entry as it was read: the time asked for, the time reached, and what stopped it there. */
export interface Advance { asked: number; reached: number; stopped?: Stop }

/** The first thing within (from, to] the world has for a player character, or null. Something that was already there
 *  at `from` does not stop time again: the host was told of it when time stopped there, and moving on is its answer. */
export function firstStop(index: GameIndex, from: number, to: number): Stop | null {
  const { state, pack } = index;
  const stops: Stop[] = [];
  // the latest stance on each original event: taken up, and not since put down
  const taken = new Map<string, boolean>();
  for (const e of state.engagements) if (e.scopeKind === 'event') taken.set(e.scopeRef, e.stance === 'accepted' || e.stance === 'joined');
  for (const t of pack.timeIndex) {
    if (t.lo > to) break;
    if (t.lo <= from || !taken.get(t.id) || state.settled.has(t.id)) continue;
    stops.push({ why: 'event', at: t.lo, event: t.id, title: pack.events.get(t.id)!.title });
  }
  const players = new Set(index.playerIds);
  // (what is in force now: one that comes within the stretch has not lapsed by the time it comes)
  for (const c of comingAt(state, from)) {
    if (c.comes <= from || c.comes > to || ![...c.to, ...c.by].some((x) => players.has(x))) continue;
    stops.push({ why: 'coming', at: c.comes, id: c.kind === 'grudge' ? c.key ?? c.id : c.id, what: c.what, by: c.by, to: c.to, hostile: !!c.hostile, ...(c.lapses !== undefined ? { lapses: c.lapses } : {}) });
  }
  stops.sort((a, b) => a.at - b.at || (a.why < b.why ? -1 : a.why > b.why ? 1 : 0));
  return stops[0] ?? null;
}
