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
import { settingNodes } from './confrontation';
import { quoteInText, uniq } from './util';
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
Most texts bring in few entries, many none: an empty list is a good answer.
For each one in play: id (copied from the lists), quote (the words of ${w.msg} that show it: copied exactly, one short span).
The entries of named count as in play without your saying so: leave them out of touched. But a name is also an ordinary word. Where the words found are plainly not the entry — a nickname or a figure of speech ("our little angel" is no angel), an everyday word that only looks the same, part of another word or of someone's name — put the entry in not_meant, with quote: the words around it in ${w.msg} that show the other sense (copied exactly). When it could be the entry, it is: leave it out of not_meant.
HOW: Work from ${w.msg} to the lists, never from the lists to ${w.msg}. Read ${w.msg} once and note what is done, used or undergone in it and the situations it shows — a long text has more of them, not harder ones; then find, for each thing noted, the entry that is exactly it, if there is one. Do not go through the entries one by one asking whether each is in play, and do not check the entries of named one by one: they count already, and only one whose words plainly mean something else needs a line.
Decide each case once and do not come back to it. Leaving out an entry that was in play costs little: the names in ${w.msg} and what is near the entries taken bring most of it anyway. Putting in one that was not is the worse mistake. So what is still doubtful after one look is not in play: leave it out and go on.
SHAPE: {"touched":[{"id":"","quote":""}],"not_meant":[{"id":"","quote":""}]}`;

const line = (...parts: string[]) => parts.map((x) => String(x || '').replace(/\s+/g, ' ').trim()).join(' | ');

/** The request that says what of the setting a text brings into play, and what its answer gives. Null: the world has
 *  no setting, or the text is empty. owners: those whose own things the text may show (the scene). named: the
 *  entries the text names outright (namedInText): shown, so that one whose words mean something else there can be
 *  said not to be meant. */
export function touchTurn(a: { index: WorldIndex; text: string; owners?: readonly Id[]; named?: readonly NamedNode[]; keys?: TouchKeys }): {
  input: Record<string, unknown>; offered: Id[];
  accept(out: TouchOut): { touched: NamedNode[]; unmeant: Id[]; refused: { id: string; why: 'not offered' | 'words not in the text' | 'not a name in the text' }[] };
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
      const touched: NamedNode[] = [], unmeant: Id[] = [], refused: { id: string; why: 'not offered' | 'words not in the text' | 'not a name in the text' }[] = [];
      for (const t of out?.touched || []) {
        const id = String(t?.id || '').trim();
        if (!id) continue;
        if (!can.has(id)) { refused.push({ id, why: 'not offered' }); continue; }
        if (!quoteInText(String(t.quote || ''), text)) { refused.push({ id, why: 'words not in the text' }); continue; }
        if (!isNamed.has(id) && !touched.some((x) => x.node === id)) touched.push({ node: id, words: String(t.quote).trim(), meant: true });
      }
      for (const t of out?.not_meant || []) {
        const id = String(t?.id || '').trim();
        if (!id) continue;
        if (!isNamed.has(id)) { refused.push({ id, why: 'not a name in the text' }); continue; }
        if (!quoteInText(String(t.quote || ''), text)) { refused.push({ id, why: 'words not in the text' }); continue; }
        // (said both to be shown and not to be meant: it is meant)
        if (!unmeant.includes(id) && !(out?.touched || []).some((x) => String(x?.id || '').trim() === id)) unmeant.push(id);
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
