// The game's part of the ledger's projection (kernel/knowing.ts): what becomes of the fields a game adds to the
// kernel's records when the world is shown to some people as they have grounds to know it.
import { KERNEL_POLICY, type FieldPolicy, type LedgerRecord, type Occurrence, type ViewContext } from '../kernel';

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

/** An event's own added fields: the story beats a canonical event was linked to by hand, those of them known here. */
export const gameEvent = (o: Occurrence, c: ViewContext): Occurrence => (o.linkedFrom ? { ...o, linkedFrom: o.linkedFrom.filter(c.kept) } : o);
