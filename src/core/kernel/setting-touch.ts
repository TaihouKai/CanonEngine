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
The input has: setting (every entry that is the world's own, one a line: id | kind | name | what it is); theirs, when there are any (entries that belong to someone in the scene: id | whose | name | what it is); fights, when there are any (fights this world's story has, that may bear on ${w.msg}: id | name | what happened); named, when there are any (entries whose name stands in ${w.msg} as written: id | name | the words found); and ${w.msg}.
An entry is in play when ${w.msg} itself shows it:
- someone does, uses, attempts or undergoes the very thing the entry is — said in everyday words, by a part of its name, a nickname, or a description of what it does or how it looks; or
- ${w.msg} shows a situation the entry rules on: an act its rule forbids, demands, limits or puts a price on, a condition it says matters, whether or not anyone in the story thinks of the rule.
Match by meaning, not by shared words: read what the entry says it is before taking it. Prefer the entry that is exactly the thing over a wider one that contains it; take both only when ${w.msg} shows both.
Not in play: what is only of the same field or loosely associated; the world's background in general; what someone is (their kind, rank, organization) when nothing of it is at work in ${w.msg}; an entry whose words stand in ${w.msg} with another meaning; what belongs to someone (theirs) unless ${w.msg} shows that person using it.
A fight of fights is in play only when ${w.msg} speaks of that fight, or shows the same thing happening again (the technique or the situation that decided it). That its people or their kind are mentioned is not enough.
Most texts bring in few entries, many none: an empty list is a good answer.
For each one in play: id (copied from the lists), quote (the words of ${w.msg} that show it: copied exactly, one short span).
The entries of named count as in play without your saying so: leave them out of touched. But a name is also an ordinary word. Where the words found are plainly not the entry — a nickname or a figure of speech ("our little angel" is no angel), an everyday word that only looks the same, part of another word or of someone's name — put the entry in not_meant, with quote: the words around it in ${w.msg} that show the other sense (copied exactly). When it could be the entry, it is: leave it out of not_meant.
SHAPE: {"touched":[{"id":"","quote":""}],"not_meant":[{"id":"","quote":""}]}`;

const line = (...parts: string[]) => parts.map((x) => String(x || '').replace(/\s+/g, ' ').trim()).join(' | ');

/** The request that says what of the setting a text brings into play, and what its answer gives. Null: the world has
 *  no setting, or the text is empty. owners: those whose own things the text may show (the scene). fights: the
 *  precedents that may bear on the text (the caller's choice: fightsLike), offered beside the entries. named: the
 *  entries the text names outright (namedInText): shown, so that one whose words mean something else there can be
 *  said not to be meant. */
export function touchTurn(a: { index: WorldIndex; text: string; owners?: readonly Id[]; fights?: readonly Id[]; named?: readonly NamedNode[]; keys?: TouchKeys }): {
  input: Record<string, unknown>; offered: Id[];
  accept(out: TouchOut): { touched: NamedNode[]; unmeant: Id[]; refused: { id: string; why: 'not offered' | 'words not in the text' | 'not a name in the text' }[] };
} | null {
  const index = a.index, L = index.world;
  const text = String(a.text || '');
  if (L.setting.none !== null || !text.trim()) return null;
  const N = settingNodes(L, index.state);
  const entry = (k: string) => k === 'concept' || k === 'rule' || k === 'ability';
  const shared = [...N.values()].filter((n) => entry(n.kind) && !n.owner);
  const own = new Set((a.owners || []).filter((id) => index.entityExists(id)));
  const theirs = [...N.values()].filter((n) => entry(n.kind) && n.owner && own.has(n.owner));
  const fights = uniq([...(a.fights || [])]).map((id) => N.get(id)).filter((n): n is NonNullable<typeof n> => !!n && n.kind === 'precedent');
  if (!shared.length && !theirs.length && !fights.length) return null;
  const named = (a.named || []).filter((n) => N.has(n.node));
  const isNamed = new Set(named.map((n) => n.node));
  const offered = [...shared, ...theirs, ...fights].map((n) => n.id);
  const input = {
    setting: shared.map((n) => line(n.id, n.kind, n.name, n.gist)),
    ...(theirs.length ? { theirs: theirs.map((n) => line(n.id, n.owner === n.id ? 'itself' : `of ${index.entityName(n.owner!)}`, n.name, n.gist)) } : {}),
    ...(fights.length ? { fights: fights.map((n) => line(n.id, n.name, n.gist)) } : {}),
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

/** Character pairs of a text (letters and digits only). */
function pairs(s: string): Set<string> {
  const out = new Set<string>();
  for (const w of s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ')) for (let i = 0; i + 1 < w.length; i++) out.add(w.slice(i, i + 2));
  return out;
}

/** The precedents that may bear on a text, for touchTurn to offer (the model says which do): those that are a case of
 *  what the text names outright (`named`), and those whose own telling shares the most with the text's words (rarer
 *  pairs of characters count more) — the best `most` of both together. A choice of candidates, not of what is in
 *  play. */
export function fightsLike(index: WorldIndex, text: string, named: readonly Id[], most: number): Id[] {
  const L = index.world;
  if (L.setting.none !== null || most <= 0) return [];
  const P = [...settingNodes(L, index.state).values()].filter((n) => n.kind === 'precedent');
  if (!P.length) return [];
  const told = new Map(P.map((n) => [n.id, pairs(`${n.name} ${n.gist} ${n.text}`)]));
  const df = new Map<string, number>();
  for (const g of told.values()) for (const x of g) df.set(x, (df.get(x) || 0) + 1);
  const q = pairs(text);
  const is = new Set(named);
  // a case of something named counts as much as its rarest pair would: what many fights are a case of says little
  const caseOf = (id: Id) => (L.setting.caseOf.get(id) || []).filter((k) => is.has(k)).reduce((s, k) => s + Math.log(1 + P.length / (L.setting.casesOf.get(k)?.length || 1)), 0);
  return P.map((n) => {
    let s = caseOf(n.id);
    for (const x of q) if (told.get(n.id)!.has(x)) s += Math.log(1 + P.length / (df.get(x) || 1));
    return { id: n.id, s };
  }).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).slice(0, most).map((x) => x.id);
}
