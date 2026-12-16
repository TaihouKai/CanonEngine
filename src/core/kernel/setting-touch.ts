// What of the setting a text brings into play without naming it. A text seldom writes an entry's name: it says the
// thing in ordinary words ("puts a suggestion on him"), or shows a situation a rule is about (magecraft worked in
// front of passers-by). Which entries those are is a matter of what the words mean, so a model says it — from the
// whole list of the setting's entries, each with its line — and the code keeps only what holds: an entry that was
// offered, with words that stand in the text. What the text names outright needs no model (setting-read.ts
// namedInText) and counts without this step. But a name is also an ordinary word ("our little angel" is no angel):
// the names found are shown to the model, and one it says stands there with another meaning does not count.
// The list is the same for every text of a world (the world's own entries, in the world's order) and stands first in
// the request, so a provider that caches the start of a request reads it once.
import type { Id } from './types';
import type { WorldIndex } from './world-query';
import { linksOf, settingNodes } from './confrontation';
import { quoteInText, uniq } from './util';
import { normalizeName } from './values';
import type { NamedNode } from './setting-read';

/** The model's answer. */
export interface TouchOut { touched: { id: string; quote: string }[]; not_meant?: { id: string; quote: string }[] }

/** The names of the fields the caller's request uses for the text read. */
export interface TouchKeys { message: string }
export const TOUCH_KEYS: TouchKeys = { message: 'text' };
export interface TouchWords { Msg: string; msg: string }
export const TOUCH_WORDS: TouchWords = { Msg: 'The text', msg: 'the text' };

/** The task (tuned on live turns). */
export const touchTask = (w: TouchWords): string => `TASK: Say which entries of this world's setting ${w.msg} brings into play, whether it names them or not.
The input has: setting (every entry that is the world's own, one a line: id | kind | name | what it is); theirs, when there are any (entries that belong to someone in the scene: id | whose | name | what it is); named, when there are any (entries whose name stands in ${w.msg} as written: id | name | the words found); and ${w.msg}.
An entry is in play when ${w.msg} itself shows it:
- someone does, uses, attempts or undergoes the very thing the entry is — said in everyday words, by a part of its name, a nickname, or a description of what it does or how it looks; or
- ${w.msg} shows a situation the entry rules on: an act its rule forbids, demands, limits or puts a price on, a condition it says matters, whether or not anyone in the story thinks of the rule.
Match by meaning, not by shared words: read what the entry says it is before taking it. Take the entry that is exactly the thing, and not the wider ones it is a part or a kind of: what is wider comes along with it by itself. So the general entries — a kind of being, a class of people, a whole art or field, the system something belongs to — are not in play because someone of that kind acts or something of that field is done: a spell cast does not bring in the entry of the art as a whole, one of a kind fighting does not bring in the entry of that kind. Such an entry is in play only when ${w.msg} is about what the entry itself says: how one comes to be such, what all of them can or cannot do, what the system demands.
Not in play: what is only of the same field or loosely associated; the world's background in general; what someone is (their kind, rank, organization) when nothing of it is at work in ${w.msg}; an entry whose words stand in ${w.msg} with another meaning; what belongs to someone (theirs) unless ${w.msg} shows that person using it.
An ability, a skill or a power belongs to those who have it, and its entry says who: a kind of being, a class, a school, a bloodline, those who have learned it. It is in play only when the one who does the thing in ${w.msg} is such a one, or may well be: go by what ${w.msg} and the lists say they are. An ordinary act that only resembles what the ability does, done by someone who is not one of those, is not the ability: a person who holds their breath and keeps quiet is not using a spirit's skill of hiding its presence, someone on a motorbike not a rider-spirit's skill of riding, a sickly child has no skill by that name. When nothing says who or what they are, ask whether what happens is the ordinary thing anyone could do, or what only the ability does.
An entry of kind precedent tells what happened when certain things of the setting met. It is in play only when ${w.msg} shows that meeting or situation itself: the things it is about coming together as it tells. That one of them is mentioned or used is not enough.
A text of everyday life with nothing of the setting in it brings in none. A text that does show something of the setting brings in the entry for it also when it says it in the plainest everyday words: leaving it out is as wrong as adding one that is not there.
For each one in play: id (copied from the lists), quote (the words of ${w.msg} that show it: copied exactly, one short span).
The entries of named count as in play without your saying so: leave them out of touched. But a name is also an ordinary word. Where the words found are plainly not the entry — a nickname or a figure of speech ("our little angel" is no angel), an everyday word that only looks the same, part of another word or of someone's name — put the entry in not_meant, with quote: the words around it in ${w.msg} that show the other sense (copied exactly). When it could be the entry, it is: leave it out of not_meant.
HOW: Work from ${w.msg} to the lists, never from the lists to ${w.msg}. Read ${w.msg} once and note what is done, used or undergone in it and the situations it shows — a long text has more of them, not harder ones; then find, for each thing noted, the entry that is exactly it, if there is one. Do not go through the entries one by one asking whether each is in play, and do not check the entries of named one by one: they count already, and only one whose words plainly mean something else needs a line.
Decide each case once and do not come back to it.
SHAPE: {"touched":[{"id":"","quote":""}],"not_meant":[{"id":"","quote":""}]}`;

const line = (...parts: string[]) => parts.map((x) => String(x || '').replace(/\s+/g, ' ').trim()).join(' | ');

/** The request that says what of the setting a text brings into play, and what its answer gives. Null: the world has
 *  no setting, or the text is empty. owners: those whose own things the text may show (the scene). named: the
 *  entries the text names outright (namedInText): shown, so that one whose words mean something else there can be
 *  said not to be meant. */
export function touchTurn(a: { index: WorldIndex; text: string; owners?: readonly Id[]; named?: readonly NamedNode[]; keys?: TouchKeys }): {
  input: Record<string, unknown>; offered: Id[];
  accept(out: TouchOut): { touched: NamedNode[]; unmeant: Id[]; refused: { id: string; why: 'not offered' | 'words not in the text' | 'not a name in the text' | 'no other sense shown' }[] };
} | null {
  const index = a.index, L = index.world;
  const text = String(a.text || '');
  if (L.setting.none !== null || !text.trim()) return null;
  const N = settingNodes(L, index.state);
  const entry = (k: string) => k === 'concept' || k === 'rule' || k === 'ability';
  // (the precedents of the setting are entries like the rest; a fight of the story's people is not: it is theirs)
  const shared = [...N.values()].filter((n) => (entry(n.kind) || n.kind === 'precedent') && !n.owner);
  const own = new Set((a.owners || []).filter((id) => index.entityExists(id)));
  const theirs = [...N.values()].filter((n) => entry(n.kind) && n.owner && own.has(n.owner));
  if (!shared.length && !theirs.length) return null;
  const named = (a.named || []).filter((n) => N.has(n.node));
  const isNamed = new Set(named.map((n) => n.node));
  const offered = [...shared, ...theirs].map((n) => n.id);
  const input = {
    setting: shared.map((n) => line(n.id, n.kind, n.name, n.gist)),
    ...(theirs.length ? { theirs: theirs.map((n) => line(n.id, n.owner === n.id ? 'itself' : `of ${index.entityName(n.owner!)}`, n.name, n.gist)) } : {}),
    ...(named.length ? { named: named.map((n) => line(n.node, N.get(n.node)!.name, n.words)) } : {}),
    [(a.keys || TOUCH_KEYS).message]: text,
  };
  const can = new Set(offered);
  return {
    input, offered,
    accept(out) {
      const touched: NamedNode[] = [], unmeant: Id[] = [], refused: { id: string; why: 'not offered' | 'words not in the text' | 'not a name in the text' | 'no other sense shown' }[] = [];
      // (an id is the first field of an entry's line: a model that copies the whole line means that entry)
      const idOf = (raw: unknown): string => { const id = String(raw || '').trim(); const first = id.split('|')[0].trim(); return !can.has(id) && can.has(first) ? first : id; };
      for (const t of out?.touched || []) {
        const id = idOf(t?.id);
        if (!id) continue;
        if (!can.has(id)) { refused.push({ id, why: 'not offered' }); continue; }
        if (!quoteInText(String(t.quote || ''), text)) { refused.push({ id, why: 'words not in the text' }); continue; }
        if (!isNamed.has(id) && !touched.some((x) => x.node === id)) touched.push({ node: id, words: String(t.quote).trim(), meant: true });
      }
      for (const t of out?.not_meant || []) {
        const id = idOf(t?.id);
        if (!id) continue;
        if (!isNamed.has(id)) { refused.push({ id, why: 'not a name in the text' }); continue; }
        if (!quoteInText(String(t.quote || ''), text)) { refused.push({ id, why: 'words not in the text' }); continue; }
        // (the quote is to show the other sense: one that is only the name found says nothing against the entry)
        const bare = (x: string): string => normalizeName(x).replace(/\s+/g, '');
        const q = bare(String(t.quote)), found = named.find((n) => n.node === id);
        if ([found?.words, N.get(id)?.name].some((w) => !!w && bare(w).includes(q))) { refused.push({ id, why: 'no other sense shown' }); continue; }
        // (said both to be shown and not to be meant: it is meant)
        if (!unmeant.includes(id) && !(out?.touched || []).some((x) => idOf(x?.id) === id)) unmeant.push(id);
      }
      return { touched, unmeant, refused };
    },
  };
}

// ---- how much a model may write, and a long text in passages ------------------------------------------------------
// Measured on live calls (a small model that thinks before it answers, a setting of some 190 entries): how long the
// step takes is how much the model may write, not how long the text is. Given a large limit it goes through the
// entries one by one and weighs the doubtful ones again and again until the limit is spent (20,000 tokens and over a
// minute for one paragraph of narrative as for a whole script), and then often answers with nothing; given a limit
// that fits the text it reads the same text in seconds, with the same answer. And within such a limit one request
// cannot hold a long text: of a script of 10,000 characters it found a third of what was there. So the limit goes
// with the length of the text, and a long text is read a passage at a time, each its own request beside the others
// (the list of entries is the same in every request and is read from a provider's cache): the script then took 13
// seconds instead of 80, for as many tokens, and nothing was lost.

/** How long a passage of a long text is at most, in characters, when the caller gives none. */
export const TOUCH_PASSAGE_CHARS = 1200;
/** How many tokens the model may write for a text (its thinking, where it thinks, and its answer): what a sentence
 *  needs, and more with the length of the text, for a longer text has more in play to write down. */
export const touchRoom = (text: string): number => 1000 + Math.ceil(String(text || '').length * 1.5);

/** A text as passages of at most `chars` characters, cut where the text itself pauses: between paragraphs first,
 *  inside a long paragraph between sentences, inside a longer sentence at a clause, and only then anywhere. Short
 *  paragraphs that follow one another go together. Every passage is a span of the text as written. */
export function touchPassages(text: string, chars: number = TOUCH_PASSAGE_CHARS): string[] {
  const whole = String(text || '');
  if (!whole.trim()) return [];
  const most = Math.max(1, Math.floor(chars));
  if (whole.length <= most) return [whole];
  const cut = (s: string, re: RegExp): string[] => { const out: string[] = []; let at = 0; for (const m of s.matchAll(re)) { const end = m.index! + m[0].length; if (end > at) { out.push(s.slice(at, end)); at = end; } } if (at < s.length) out.push(s.slice(at)); return out; };
  const fit = (s: string, level: number): string[] => {
    if (s.length <= most) return [s];
    const pieces = level === 0 ? cut(s, /\n+/g) : level === 1 ? cut(s, /[。！？!?…]+["”’」』）)]*|\.(?=\s)/g) : level === 2 ? cut(s, /[，,；;：:、]+/g) : Array.from({ length: Math.ceil(s.length / most) }, (_, k) => s.slice(k * most, (k + 1) * most));
    return pieces.flatMap((p) => fit(p, level + 1));
  };
  const out: string[] = [];
  let now = '';
  for (const p of fit(whole, 0)) {
    if (now && now.length + p.length > most) { out.push(now); now = ''; }
    now += p;
  }
  if (now) out.push(now);
  return out.filter((x) => x.trim());
}

/** The readings of a text's passages as one reading of the text. A node is meant where any passage shows it; a name
 *  is not meant only when no passage in which it stands means it. `named`: what each passage names (namedInText). */
export function joinTouched(parts: readonly { named: readonly NamedNode[]; touched: readonly NamedNode[]; unmeant: readonly Id[] }[]): { touched: NamedNode[]; unmeant: Id[] } {
  const meantByName = new Set(parts.flatMap((p) => p.named.map((n) => n.node).filter((id) => !p.unmeant.includes(id))));
  const unmeant = uniq(parts.flatMap((p) => [...p.unmeant])).filter((id) => !meantByName.has(id));
  const touched: NamedNode[] = [];
  for (const p of parts) for (const t of p.touched) if (!meantByName.has(t.node) && !touched.some((x) => x.node === t.node)) touched.push(t);
  return { touched, unmeant };
}

// ---- whose an ability is ------------------------------------------------------------------------------------------
// An ability, skill or power belongs to those who have it: a human who holds her breath and keeps quiet is not using
// a spirit's skill of hiding its presence. Read against the whole list, a model that does not think before it answers
// takes the entry whose words are nearest (live: 9 times of 10 for that sentence, whatever the task said about it; a
// thinking one, never). Asked that one thing by itself — who does it there, what they are, who has the ability,
// whether anyone could do the same in the ordinary way — the same model answers it right. So each ability a text is
// said to show without its name is checked by a request of its own, and one that is not the doer's is left out.

/** The model's answer to the check: what it reads, one thing a field. Whether the ability is the doer's is then
 *  decided in code (holderVerdict): the answer's own `theirs` is one of the things it goes by, not the verdict. */
export interface HolderOut { who?: string; is?: string; has?: string; bound?: boolean; such?: string; ordinary?: boolean; theirs: boolean }

/** The task (tuned on live calls, with and without thinking). */
export const HOLDER_TASK = `TASK: Say whether what someone does in a piece of story text is a certain ability of this world's setting, or only something that resembles it.
The input has: ability (an ability, skill or power of the setting: its name, and what it is); people, when there are any (those of the scene or spoken of in the text, each with everything the world's records give them of the setting); text (the piece of story text); and words (the words of the text taken to show someone using that ability). Say, in this order:
- who: the one who does the thing in those words, as the text calls them;
- is: what the text or people say they are, their kind in a few words: someone who has a line in people is what that line shows (one who has those arts is a practitioner of them); "not said" only when neither the text nor people says anything of them;
- has: who has this ability, as its entry says, in a few words (a kind of being, a class, a school, a bloodline; or "anyone trained in it");
- bound: true when the ability belongs to what one is — a kind of being, a class, a bloodline, something one is born or made as — so that one either is such or is not; false when it is an art anyone of the trade can learn or work;
- such: whether the one who does it is one of those who have it: "yes" when the text or people say so (for an art that can be learned: they practise that trade), "no" when the text or people show they are something else, "not said" when nothing tells;
- ordinary: true when what those words describe is something a person could do in the ordinary way, with nothing of the ability's own working in it (keeping quiet and out of sight, holding back one's breath or presence, riding a vehicle or an animal, being sickly, being liked and listened to, losing one's temper); false when it is more than that;
- theirs: whether what they do there is this ability. False when ordinary is true and such is not "yes". False when such is "no". True when such is "yes" and they do what the ability is; true when such is "not said", nothing in people is about them, and ordinary is false.
SHAPE: {"who":"","is":"","has":"","bound":false,"such":"yes|no|not said","ordinary":false,"theirs":true}`;

/** Whether the ability is the doer's, from what the check read. The answer's fields are held to each other here, where
 *  a model did not (live, not thinking: "is": "not said" beside "theirs": true for a magus of the scene pressing her
 *  presence down, checked against a spirit class's skill of concealing it — her line in people listed her arts and no
 *  such class):
 *  - such "no": not theirs;
 *  - an ordinary act by one who is not said to be such: not theirs;
 *  - an ability bound to what one is, done by someone the records know (`known`: they have a line in people) and do
 *    not show as such: not theirs. The records say what they are; that they say nothing of this is the answer.
 *  Otherwise as the answer says. */
export function holderVerdict(out: HolderOut, known: boolean): boolean {
  const such = String(out.such || '').trim().toLowerCase();
  if (such === 'no') return false;
  if (out.ordinary === true && such !== 'yes') return false;
  if (out.bound === true && such !== 'yes' && known) return false;
  return out.theirs === true;
}

/** Whether the one a check names as the doer is among the people its input listed (those the records know). */
export function holderKnown(index: WorldIndex, text: string, who: unknown, known: readonly Id[]): boolean {
  const w = String(who || '').trim();
  if (!w || !known.length) return false;
  const id = index.whoOne(w, { text });
  return id ? known.includes(id) : known.some((k) => { const n = index.entityName(k); return n.includes(w) || w.includes(n); });
}

/** How many tokens the model may write for one check: its few words, and the thought of a model that thinks first. */
export const HOLDER_ROOM = 800;

/** The checks a reading of a text needs: one for each ability of the world's own that the text is said to show
 *  without its name (what belongs to someone of the scene was offered as theirs, and is not asked about). `people`:
 *  those of the scene and those the text speaks of, with what they are linked to in the setting; `known`: who they
 *  are (the verdict goes by whether the doer is one of them: holderVerdict). */
export function holderTurns(a: { index: WorldIndex; text: string; owners?: readonly Id[]; touched: readonly { node: Id; words: string }[] }): { node: Id; words: string; known: Id[]; input: Record<string, unknown> }[] {
  const index = a.index, L = index.world;
  const N = settingNodes(L, index.state);
  const asked = a.touched.filter((t) => { const n = N.get(t.node); return !!n && n.kind === 'ability' && !n.owner; });
  if (!asked.length) return [];
  const people = uniq([...(a.owners || []), ...index.scanEntities(a.text).map((m) => m.id)]).filter((id) => index.entityExists(id) && index.entityKind(id) === 'person')
    .map((id) => ({ id, are: uniq(linksOf(L, index.state, id).map((l) => N.get(l.node)).filter((n): n is NonNullable<typeof n> => !!n && (n.kind === 'concept' || n.kind === 'ability')).map((n) => n.name)) }))
    .filter((p) => p.are.length);
  const known = people.map((p) => p.id);
  const lines = people.map((p) => `${index.entityName(p.id)}: ${p.are.join(', ')}`);
  return asked.map((t) => { const n = N.get(t.node)!; return { node: t.node, words: t.words, known, input: { ability: { name: n.name, what: String(n.text || n.gist || '') }, ...(lines.length ? { people: lines } : {}), text: a.text, words: t.words } }; });
}

/** What the checks leave of a reading. `verdicts`: for each check, whether the ability is the doer's (true or false),
 *  or null when it could not be asked. An ability is left out only when every check of it says it is not theirs. */
export function settleHolders<T extends { node: Id }>(touched: readonly T[], checks: readonly { node: Id }[], verdicts: readonly (boolean | null)[]): { touched: T[]; dropped: Id[]; unasked: Id[] } {
  const by = new Map<Id, (boolean | null)[]>();
  checks.forEach((c, i) => by.set(c.node, [...(by.get(c.node) || []), verdicts[i] ?? null]));
  const dropped = [...by].filter(([, v]) => v.length > 0 && v.every((x) => x === false)).map(([id]) => id);
  const unasked = [...by].filter(([id, v]) => !dropped.includes(id) && !v.some((x) => x === true)).map(([id]) => id);
  return { touched: touched.filter((t) => !dropped.includes(t.node)), dropped, unasked };
}

// ---- whether a name is meant --------------------------------------------------------------------------------------
// A name that stands in a text counts by itself, unless the reading says the words mean something else there. Read
// against the whole list, a model that does not think before it answers says so too easily (live: of a script that
// spoke of magecraft, circuits and the Association throughout, one passage in six came back with half a dozen of
// them "not meant"), and what is lost is what the text plainly speaks of. Asked about one name by itself it answers
// right, with or without thinking. So a name said not to be meant is checked by a request of its own, and it is
// left out only when the check says so too.

/** The model's answer to the check. */
export interface MeantOut { says?: string; meant: boolean }

/** The task (tuned on live calls, with and without thinking). */
export const MEANT_TASK = `TASK: Say whether certain words in a piece of story text mean a certain entry of this world's setting, or only read like its name.
The input has: entry (an entry of the setting: its name, and what it is); text (the piece of story text); and words (the words of the text that are written like a name of that entry). Say, in this order:
- says: what those words say where they stand in the text, in a few words: read the whole sentence around them first;
- meant: true when there the text speaks of the thing the entry is — even in passing, in a question, denied, or as what someone is or has; false when the words are something else there: a figure of speech, an exaggeration, an idiom or a nickname, where nothing of the kind is really there ("our little angel" is no angel, "as if by magic" is no magecraft, a heart that "nearly stopped" at a fright is no wound), an everyday word that only looks the same, letters that belong to the words beside them, part of someone's or something's name. When the words stand in the text more than once, meant is true if any of them is the entry. When it could be the entry, it is: true.
SHAPE: {"says":"","meant":true}`;

/** How many tokens the model may write for one such check. */
export const MEANT_ROOM = 400;

/** The checks a reading's `unmeant` needs: one for each name the reading says is not meant. */
export function meantTurns(a: { index: WorldIndex; text: string; named: readonly NamedNode[]; unmeant: readonly Id[] }): { node: Id; words: string; input: Record<string, unknown> }[] {
  const N = settingNodes(a.index.world, a.index.state);
  return a.unmeant.map((id) => ({ n: N.get(id), words: a.named.find((x) => x.node === id)?.words || '' })).filter((x) => !!x.n && !!x.words)
    .map((x) => ({ node: x.n!.id, words: x.words, input: { entry: { name: x.n!.name, what: String(x.n!.gist || x.n!.text || '') }, text: a.text, words: x.words } }));
}

/** What the checks leave of a reading's `unmeant`. `verdicts`: for each check, whether the name is meant (true or
 *  false), or null when it could not be asked. A name stays out only when every check of it says it is not meant;
 *  one that was not checked, or could not be, counts again (`restored`). */
export function settleMeant(unmeant: readonly Id[], checks: readonly { node: Id }[], verdicts: readonly (boolean | null)[]): { unmeant: Id[]; restored: Id[] } {
  const by = new Map<Id, (boolean | null)[]>();
  checks.forEach((c, i) => by.set(c.node, [...(by.get(c.node) || []), verdicts[i] ?? null]));
  const out = unmeant.filter((id) => { const v = by.get(id); return !!v && v.length > 0 && v.every((x) => x === false); });
  return { unmeant: out, restored: unmeant.filter((id) => !out.includes(id)) };
}
