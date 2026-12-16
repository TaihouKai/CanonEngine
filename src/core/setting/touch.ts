// 设定: what a text of the story brings into play of the setting without writing its name ("puts a suggestion on
// him" for an entry named otherwise; magecraft worked before passers-by for the rule of secrecy), and which of the
// names in it are only words there ("our little angel"). A matter of what the words mean: one focused call
// (setting_touch) reads the text against the list of the setting's entries, and the code keeps what was offered with
// words that stand in the text (kernel/setting-touch.ts). The player's message is read beside its own reading and
// the answer kept with it; the reply is read beside its review.
import { type Id, HOLDER_ROOM, MEANT_ROOM, holderKnown, holderTurns, holderVerdict, joinTouched, meantTurns, namedNow, settleHolders, settleMeant, touchPassages, touchRoom, touchTurn, type HolderOut, type MeantOut, type TouchOut } from '../kernel';
import type { GameIndex } from '../game/game-index';
import { callFollowUp, callStructured, taskMessages, type ModelPort } from '../runtime/model';
import { PROMPTS } from '../runtime/prompts';

/** A node a text means, and the words that show it. */
export interface Touched { node: Id; words: string }
/** What a text brings into play beyond its names, and which of its names are not meant. */
export interface TouchRead { touched: Touched[]; unmeant: Id[]; notes: string[] }

/** What a text of the story (the player's message, or a reply) brings into play without its name, and which of the
 *  names in it stand there with another meaning. `owners`: those whose own things it may show (the scene). A long
 *  text is read a passage at a time, the passages beside each other (kernel/setting-touch.ts says why). A failed
 *  call gives nothing of its passage, and a note. */
export async function touchedByText(a: { port: ModelPort; index: GameIndex; text: string; owners: Id[]; signal?: AbortSignal; operationId: string; log?: (l: unknown) => void }): Promise<TouchRead> {
  const owners = a.owners.filter((id) => a.index.entityExists(id));
  const passages = touchPassages(a.text);
  const read = await Promise.all(passages.map((text) => touchedByPassage({ ...a, text, owners })));
  const all = joinTouched(read.map((r, i) => ({ named: namedNow(a.index, [passages[i]], owners), touched: r.touched, unmeant: r.unmeant })));
  return { touched: all.touched.map((t) => ({ node: t.node, words: t.words })), unmeant: all.unmeant, notes: read.flatMap((r) => r.notes) };
}

async function touchedByPassage(a: { port: ModelPort; index: GameIndex; text: string; owners: Id[]; signal?: AbortSignal; operationId: string; log?: (l: unknown) => void }): Promise<TouchRead> {
  const owners = a.owners;
  const named = namedNow(a.index, [a.text], owners);
  const turn = touchTurn({ index: a.index, text: a.text, owners, named });
  if (!turn) return { touched: [], unmeant: [], notes: [] };
  let out: TouchOut;
  try {
    out = await callStructured<TouchOut>(a.port, 'setting_touch', PROMPTS.setting_touch, turn.input, { signal: a.signal, operationId: a.operationId, log: a.log, maxTokens: touchRoom(a.text) });
  } catch (e) {
    if (a.signal?.aborted) throw e;
    return { touched: [], unmeant: [], notes: [`setting: what the text means of the setting without naming it was not read (${String((e as Error).message || e).slice(0, 160)})`] };
  }
  const got = turn.accept(out);
  // an id that is in no list is most often an entry's id written from its name instead of copied (live: "projection-
  // magecraft" for the entry "projection", among many ids that end so): the model is asked once which entry it meant
  const wrong = got.refused.filter((r) => r.why === 'not offered');
  if (wrong.length) {
    try {
      const again = turn.accept(await callFollowUp<TouchOut>(a.port, 'setting_touch', [...taskMessages('setting_touch', PROMPTS.setting_touch, turn.input), { role: 'assistant', content: JSON.stringify(out) }],
        `These ids are in none of the lists: ${wrong.map((r) => JSON.stringify(r.id)).join(', ')}. An id is the first field of an entry's line, copied as it stands. Answer again in the same SHAPE with only the entries you meant by them, each under its id from the lists; empty lists if there is none.`,
        { signal: a.signal, operationId: a.operationId, log: a.log, maxTokens: 600, maxAttempts: 1 }));
      for (const t of again.touched) if (!got.touched.some((x) => x.node === t.node)) got.touched.push(t);
      for (const id of again.unmeant) if (!got.unmeant.includes(id)) got.unmeant.push(id);
      got.refused = [...got.refused.filter((r) => r.why !== 'not offered'), ...again.refused];
    } catch (e) {
      if (a.signal?.aborted) throw e;
    }
  }
  // an ability is the doer's or it is not in play: each one the text is said to show is asked about by itself
  // (kernel/setting-touch.ts says why); a check that fails leaves the ability in
  const checks = holderTurns({ index: a.index, text: a.text, owners, touched: got.touched });
  const verdicts = await Promise.all(checks.map((c) => callStructured<HolderOut>(a.port, 'setting_holder', PROMPTS.setting_holder, c.input, { signal: a.signal, operationId: a.operationId, log: a.log, maxTokens: HOLDER_ROOM, maxAttempts: 1 })
    .then((o) => holderVerdict(o, holderKnown(a.index, a.text, o.who, c.known)), (e) => { if (a.signal?.aborted) throw e; return null; })));
  const settled = settleHolders(got.touched, checks, verdicts);
  // a name counts unless the text plainly means something else by it: each one said not to be meant is asked about
  // by itself too, and counts again when that check does not say the same (or fails)
  const asked = meantTurns({ index: a.index, text: a.text, named, unmeant: got.unmeant });
  const meant = await Promise.all(asked.map((c) => callStructured<MeantOut>(a.port, 'setting_meant', PROMPTS.setting_meant, c.input, { signal: a.signal, operationId: a.operationId, log: a.log, maxTokens: MEANT_ROOM, maxAttempts: 1 })
    .then((o) => o.meant === true, (e) => { if (a.signal?.aborted) throw e; return null; })));
  const names = settleMeant(got.unmeant, asked, meant);
  return { touched: settled.touched.map((t) => ({ node: t.node, words: t.words })), unmeant: names.unmeant,
    notes: [...got.refused.map((r) => `setting: "${r.id}" left out (${r.why})`), ...settled.dropped.map((id) => `setting: "${id}" left out (the one who does it in the text is not one who has it)`),
      ...names.restored.map((id) => `setting: "${id}" counts (said not to be meant; asked by itself, the text means it or the check gave no answer)`)] };
}

/** The nodes of the setting a text has in play by itself: those it names that are meant, and those it means. */
export function inText(index: GameIndex, text: string, owners: Id[], read: { touched?: Touched[]; unmeant?: Id[] } | null | undefined): Id[] {
  const not = new Set(read?.unmeant || []);
  return [...new Set([...namedNow(index, [text], owners.filter((id) => index.entityExists(id))).map((n) => n.node).filter((id) => !not.has(id)), ...(read?.touched || []).map((t) => t.node)])];
}
