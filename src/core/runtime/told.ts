// What a scene is written from.
//
// Whoever writes a scene or reads one — the story model, the plans of the people in it, the model that reviews the
// reply, the one that writes it again — is given the world through one index, made here and nowhere else
// (toldIndex). A program that says who is with the player character (Scene.with) has said who the scene is: the
// index is then the ledger as those people and the player characters have grounds to know it (kernel/knowing.ts),
// with every fact as it is — whoever tells a scene must know that the door is locked, not who locked it. A
// conversation says nothing of the kind (who is there is read from its texts), and its narrator has the whole
// world, each thing with who knows it.
//
// What the world itself decides — what a reply records, what the original story fixes, where people's days have
// them, how a fight goes — is decided on the world, never on this.
import { type Id, formatTick, project, query, uniq } from '../kernel';
import type { GameIndex } from '../game/game-index';

declare const TOLD: unique symbol;
/** The world as it is told for a scene: the only index a prompt is written from (context.ts buildPacket takes no
 *  other). There is one way to have one: toldIndex. */
export type ToldIndex = GameIndex & { readonly [TOLD]: true };

/** Those a scene is told to: the people the program said are with the player character, and the player characters. */
export const audienceOf = (index: GameIndex, company: readonly Id[]): Id[] => uniq([...company.filter((id) => index.entityExists(id)), ...index.playerIds]);

/** The index a scene is written from. company: who is with the player character as the program running the game
 *  told it (an empty list: nobody); undefined: it did not say, and the narrator has the world. */
export function toldIndex(index: GameIndex, company: readonly Id[] | undefined): ToldIndex {
  if (company === undefined || index.state.view) return index as ToldIndex;
  return project({ world: index.pack, _state: index.state, _index: index }, { as: audienceOf(index, company), facts: 'world' })._index as ToldIndex;
}

/** Who was with the player character at each entry of a record, as the program told it: at a player's message what
 *  it said then (or, where it said nothing that time, what it said last), at a reply what held for the message it
 *  answers. undefined: never told. */
export function companies(entries: readonly { role: string; scene?: { with?: readonly Id[] } }[]): (readonly Id[] | undefined)[] {
  let now: readonly Id[] | undefined;
  return entries.map((e) => { if (e.role === 'user' && e.scene?.with) now = e.scene.with; return now; });
}

/** Whether what was said in some company is something the scene's people now were there for: someone of them was
 *  there. The player character alone now: all of it is theirs. Where the company was never told, or is not told
 *  now, nothing is held back. */
export const wereThere = (then: readonly Id[] | undefined, now: readonly Id[] | undefined): boolean => then === undefined || now === undefined || !now.length || then.some((p) => now.includes(p));

/** Of a record, what the people of a scene were there for, as a story model is to be shown it (DraftRequest.history):
 *  the messages nobody now there was there for are left out, and a line stands before each message from which the
 *  company was another, or before which something was left out. undefined: the program did not say who is there,
 *  and nothing is held back. */
export function historyFor(entries: readonly { role: string; messageId: string; scene?: { with?: readonly Id[] } }[], now: readonly Id[] | undefined, name: (id: Id) => string): { unseen: string[]; notes: { before: string; text: string }[] } | undefined {
  if (now === undefined) return undefined;
  const was = companies(entries), unseen: string[] = [], notes: { before: string; text: string }[] = [];
  let last: string | null = null, gap = false;
  entries.forEach((e, i) => {
    if (e.role !== 'user' && e.role !== 'gm') return;
    // (something left out between two things shown: the second is later, and says so)
    if (!wereThere(was[i], now)) { unseen.push(e.messageId); gap = last !== null; return; }
    const then = was[i];
    if (e.role !== 'user' || then === undefined) return;
    const key = [...then].sort().join('|');
    if (key !== last || gap) notes.push({ before: e.messageId, text: `[${gap ? 'Later. ' : ''}With the player character from here on: ${then.length ? then.map(name).join(', ') : 'nobody'}.]` });
    last = key; gap = false;
  });
  return { unseen, notes };
}

/** What the people of the scene know about others that is not an event (the kernel's `knows` entries about someone
 *  who is not a player character: what is known about a player character is in the player's own section). Each line
 *  says whose it is: nobody else has it. '' when there is nothing. */
export function knowledgeSection(index: ToldIndex, here: readonly Id[], tick: number, origin: { y: number; m: number; d: number } | null): string {
  const players = new Set(index.playerIds), set = new Set<Id>([...here, ...index.playerIds]);
  const name = (id: Id) => (index.entityExists(id) ? index.entityName(id) : id);
  const items = query.knowledge({ world: index.pack, _state: index.state, _index: index }, { at: tick }).filter((k) => set.has(k.knower) && !players.has(k.subject));
  if (!items.length) return '';
  const lines = items.sort((a, b) => b.since - a.since).slice(0, 24).map((k) => `- ${name(k.knower)} knows of ${name(k.subject)}: ${k.about} (since ${formatTick(k.since, origin, index.pack.calendar)})`);
  return ['WHAT THOSE HERE KNOW OF OTHERS (each line is that one person\'s to know, as the world has it: they may speak and act from it; nobody else here has it unless a line of their own says so, and the narration does not give it to them):', ...lines].join('\n');
}
