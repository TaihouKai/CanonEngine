// 战斗: the confrontation state is the kernel's (kernel/confrontation.ts). This game's side of it: a history pack's
// events hand objects over (an event under way now gives someone a thing before any fact says so), and its events
// have times (precedents are told in their order).
import { type ComingHolder, type Id, heldBy as heldNow, holderOf as holderNow, walkSetting as walk, type Walk } from '../kernel';
import type { LoadedPack } from '../game/pack';
import type { WorldState } from '../game/ledger';
import { eventsOfNow } from '../game/schedule';
import { eventTime } from '../game/pack';

export { applyCombat, settingNodes, emptyCombatState, fightNow, knowsNode, linksOf, statusesOf, styleOf, tiesOf, PRECEDENTS_EACH,
  type CombatState, type LinkNow, type Replayed, type StatusNow, type Style, type Walk, type WalkedNode } from '../kernel';

/** Whom the events of the story under way now, or about to be, hand an object to (live: at 15:30 the story was inside
 *  the window of the event that gives 滨面 the ladies' handgun, not yet settled, so the gun taken from him was nobody's). */
export function comingHolders(L: LoadedPack, state: WorldState): ComingHolder[] {
  return eventsOfNow(L, state).flatMap((id) => L.events.get(id)!.canonical_effects.flatMap((x) => (x.op === 'set' && 'fact' in x && x.fact.predicate === 'holder' && typeof x.fact.value === 'string' ? [{ object: x.fact.entity_id, holder: x.fact.value }] : [])));
}
/** Who holds an object in a fight now: the world's fact; while it does not say, whom an event under way hands it to. */
export function holderOf(L: LoadedPack, state: WorldState, obj: Id): Id | null { return holderNow(L, state, obj, comingHolders(L, state)); }
/** The objects someone holds in a fight now (holderOf of each). */
export function heldBy(L: LoadedPack, state: WorldState, who: Id): Id[] { return heldNow(L, state, who, comingHolders(L, state)); }
export function walkSetting(L: LoadedPack, state: WorldState, starts: Id[], opts: Omit<Parameters<typeof walk>[3], 'when'>): Walk {
  return walk(L, state, starts, { ...opts, when: (id) => eventTime(L, id) });
}
