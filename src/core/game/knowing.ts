// The game's part of the ledger's projection (kernel/knowing.ts): what becomes of the fields a game adds to the
// kernel's records when the world is shown to some people as they have grounds to know it.
import { KERNEL_GRANTS, KERNEL_POLICY, type FieldPolicy, type Id, type LedgerRecord, type Occurrence, type ViewContext, type WritePolicy } from '../kernel';
import type { LoadedPack } from './pack';

const asIs = <T>(x: T): T => x;

/** Every field a record has beyond the kernel's, and what a projection makes of it. The type names every field of a
 *  record that the kernel's policies do not cover: one added to a record — here or in the kernel — with no policy
 *  does not compile. */
export const GAME_POLICY: { [K in Exclude<keyof Required<LedgerRecord>, keyof typeof KERNEL_POLICY>]: FieldPolicy<K> } = {
  // how an original event was settled: world state (what the story fixes holds whoever knows of it)
  packEventId: asIs, disposition: asIs, override: asIs, adjudicationId: asIs, triggerCommitId: asIs,
  // (why it went otherwise is told with what happened: with none of it known to those here, it is not theirs)
  dispositionReason: (text, c) => (c.dark ? undefined : text),
  // the player's own: what they decided and declined, the contacts that reached them, a correction they asked for,
  // which of their characters a Persona seeds
  declinedEventId: asIs, correction: asIs, protagonist: asIs, engagement: asIs, contact: asIs,
  // the telling: the plan steps a record enacted, the frame the scene is in, a danger that came to the player
  enactedStepIds: asIs, frameId: asIs, danger: asIs,
};

/** An event's own added fields: the story beats a canonical event was linked to by hand, those of them that
 *  someone here knows of with it. */
export const gameEvent = (o: Occurrence, c: ViewContext): Occurrence => (o.linkedFrom ? { ...o, linkedFrom: o.linkedFrom.filter((x) => c.shared(o.occurrenceId, x)) } : o);

/** The same fields, as a record read from something only some people were in reach of may write them (kernel/
 *  knowing.ts confine): none of them gives anyone grounds to know anything — how the story's events were settled is
 *  world state, the rest is the player's own or the telling's. One added to a record with no entry does not compile. */
export const GAME_GRANTS: { [K in Exclude<keyof Required<LedgerRecord>, keyof typeof KERNEL_GRANTS>]: WritePolicy<K> } = {
  packEventId: asIs, disposition: asIs, override: asIs, adjudicationId: asIs, triggerCommitId: asIs, dispositionReason: asIs,
  declinedEventId: asIs, correction: asIs, protagonist: asIs, engagement: asIs, contact: asIs,
  enactedStepIds: asIs, frameId: asIs, danger: asIs,
};

/** Who has grounds in an event by what it is, whoever was in reach of where it was shown (kernel Reach.beyond): an
 *  event of the original story played out — its people, and those the story says know of it; anyone, where the
 *  story has it public — or a beat of one that is under way or over (its people). */
export function storyGrounds(pack: LoadedPack, o: Occurrence): ReadonlySet<Id> | 'anyone' | undefined {
  const pe = o.packEventId ? pack.events.get(o.packEventId) : undefined;
  if (pe) return pe.visibility.mode === 'public' ? 'anyone' : new Set([...pe.entity_ids, ...pe.visibility.knower_ids]);
  const of = o.inProgressOf || o.afterOf;
  const part = of ? pack.events.get(of) : undefined;
  return part ? new Set(part.entity_ids) : undefined;
}
