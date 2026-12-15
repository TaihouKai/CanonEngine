// 设定: what the player's message brings into play of the setting without writing its name ("puts a suggestion on
// him" for an entry named otherwise; magecraft worked before passers-by for the rule of secrecy). A matter of what the
// words mean: one focused call (setting_touch) reads the message against the list of the setting's entries, and the
// code keeps what was offered with words that stand in the message (kernel/setting-touch.ts). Run beside the reading
// of the message, kept with the message: a reply written again reads the same.
import { type Id, fightsLike, namedNow, touchTurn, type TouchOut } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { callStructured, type ModelPort } from '../runtime/model';
import { PROMPTS } from '../runtime/prompts';

/** A node the message means, and the words that show it. */
export interface Touched { node: Id; words: string }
const KEYS = { message: 'message' };

/** What the message brings into play without its name. `owners`: those whose own things it may show (the scene).
 *  `fights`: how many of the story's fights are offered, at most. A failed call gives nothing, and a note. */
export async function touchedByMessage(a: { port: ModelPort; index: GameIndex; text: string; owners: Id[]; fights: number; signal?: AbortSignal; operationId: string; log?: (l: unknown) => void }): Promise<{ touched: Touched[]; notes: string[] }> {
  const owners = a.owners.filter((id) => a.index.entityExists(id));
  const named = namedNow(a.index, [a.text], owners).map((n) => n.node);
  const turn = touchTurn({ index: a.index, text: a.text, owners, fights: fightsLike(a.index, a.text, named, a.fights), keys: KEYS });
  if (!turn) return { touched: [], notes: [] };
  let out: TouchOut;
  try {
    out = await callStructured<TouchOut>(a.port, 'setting_touch', PROMPTS.setting_touch, turn.input, { signal: a.signal, operationId: a.operationId, log: a.log, maxTokens: 1000 });
  } catch (e) {
    if (a.signal?.aborted) throw e;
    return { touched: [], notes: [`setting: what the message means of the setting without naming it was not read (${String((e as Error).message || e).slice(0, 160)})`] };
  }
  const got = turn.accept(out);
  return {
    touched: got.touched.filter((t) => !named.includes(t.node)).map((t) => ({ node: t.node, words: t.words })),
    notes: got.refused.map((r) => `setting: "${r.id}" left out (${r.why})`),
  };
}
