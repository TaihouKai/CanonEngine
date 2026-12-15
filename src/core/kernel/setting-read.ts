// Reading the setting graph by what texts bring into play. Code, no model.
// - namedInText: which nodes a text names (a node is named when its name, or one of its other names, stands in it).
//   What a text means without the name takes a model (setting-touch.ts): its answer is given to readSetting as
//   `touched` and starts the reading like a name does.
// - readSetting: the part of the graph a turn has in play. The nodes the texts name are where the walk starts
//   (confrontation.ts walkSetting, with `inward`): they come whole, what they are tied to — what they link to and
//   what links to them — as gists, within a budget. With them goes what the people acting are in this setting (those
//   given as acting, those the texts speak of: the concepts they are linked to, not their abilities) and the rules
//   those concepts come under: a rule often stands between the thing named and the one who touches it. The
//   precedents of what is named come as gists (a few of each thing); one comes whole when it is given as touched.
//   The fights of the story's people are not part of this reading: they come with those people, in a fight.
// - inPlayAfter: what stays in play for the next turn. What was named stays for the turns that follow without its
//   name, until so many replies in a row have gone by in which nobody named it; what a reply itself brings up by name
//   is in play for the turn after it.
// Any host reads the same way through these (kernel.ts query.inPlay, query.inPlayAfter); how many nodes, characters
// and turns is the caller's to say.
import type { Id } from './types';
import type { WorldIndex } from './world-query';
import { type WalkedNode, linksOf, settingNodes, walkSetting } from './confrontation';
import { uniq } from './util';

/** A node a text names, and the words of the text that name it. meant: the text does not write its name — the words
 *  are those that show it, as a model read them (setting-touch.ts). */
export interface NamedNode { node: Id; words: string; meant?: true }

const ASCII = /^[a-z0-9 _.'-]+$/;
/** The forms a node's name is written in: the whole name, and for "A（B／C）" each of A, B and C. */
function forms(name: string): string[] {
  const n = name.normalize('NFKC').toLowerCase().replace(/[「」『』"“”]/g, '').trim();
  const out = new Set<string>([n]);
  const m = n.match(/^(.*?)\s*\((.*)\)\s*$/);
  if (m) for (const x of [m[1], ...m[2].split(/[/、,]/)]) out.add(x.trim());
  // a form is told from ordinary words by its length: two characters, or three letters of a script written in words
  return [...out].filter((x) => (ASCII.test(x) ? x.length >= 3 : [...x].length >= 2));
}
/** Where a form stands in a text (a form written in letters: as a word of its own). */
function find(text: string, form: string, from = 0): number {
  if (!ASCII.test(form)) return text.indexOf(form, from);
  for (let i = text.indexOf(form, from); i >= 0; i = text.indexOf(form, i + 1)) {
    const before = i ? text[i - 1] : ' ', after = text[i + form.length] || ' ';
    if (!/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after)) return i;
  }
  return -1;
}

/** The nodes of the setting a text names: concepts, rules and abilities whose name (or one of their other names,
 *  `aliases`) stands in it (precedents, fights
 *  and dangers are not named this way: a precedent comes with what it is a case of, or when the text means it; fights
 *  and dangers come with the people and places they belong to). What belongs to one entity
 *  — its own abilities, what an organization or an object is — counts only when that entity is in play (`owners`:
 *  those in the scene, those the text speaks of): "reflection" names someone's power only where they are.
 *  A name inside a longer name that the text also has is not a naming of its own. In the order of the text. */
export function namedInText(index: WorldIndex, text: string, owners: readonly Id[] = []): NamedNode[] {
  const t = String(text || '').normalize('NFKC').toLowerCase();
  if (!t.trim()) return [];
  const own = new Set(owners);
  const hits: { node: Id; form: string; at: number; end: number }[] = [];
  for (const n of settingNodes(index.world, index.state).values()) {
    if (n.kind !== 'concept' && n.kind !== 'rule' && n.kind !== 'ability') continue;
    if (n.owner && !own.has(n.owner)) continue;
    const names = [n.name, ...(n.aliases || []), ...(n.owner === n.id ? index.world.entities.get(n.id)?.aliases || [] : [])];
    let best: { form: string; at: number; end: number } | null = null;
    for (const f of names.flatMap(forms)) {
      const at = find(t, f);
      if (at >= 0 && (!best || f.length > best.form.length)) best = { form: f, at, end: at + f.length };
    }
    if (best) hits.push({ node: n.id, ...best });
  }
  // the longer name first; one inside it (and shorter) is part of that name
  hits.sort((a, b) => (b.end - b.at) - (a.end - a.at));
  // (it may stand elsewhere in the text by itself: the first place where it does)
  const kept: typeof hits = [];
  for (const h of hits) {
    const inside = (at: number) => kept.some((k) => k.at <= at && at + h.form.length <= k.end && k.form.length > h.form.length);
    let at = h.at;
    while (at >= 0 && inside(at)) at = find(t, h.form, at + 1);
    if (at >= 0) kept.push({ ...h, at, end: at + h.form.length });
  }
  return kept.sort((a, b) => a.at - b.at).map((h) => ({ node: h.node, words: t.slice(h.at, h.end) }));
}

/** A thing still in play from the turns before: for how many replies it has gone unnamed. */
export interface Carried { node: Id; idle: number }
/** What a reading took of the setting, by id (to keep with the turn: what was named, what was taken, what did not fit). */
export interface SettingRead {
  named: NamedNode[];
  /** still in play from the turns before (the least idle first). */
  carried?: Carried[];
  /** what those acting are in the setting: the concept and whose it is. */
  are: { node: Id; who: Id }[];
  nodes: { id: Id; depth: number; inward?: true; from: Id }[];
  left: Id[];
  chars: number;
}
/** Why a node is in a reading: the texts name it; they mean it without its name (`touched`); it is still in play from before; it is what someone acting is; or
 *  it is tied to one of those (reached from `from` by the link `label`; inward: it links to `from`). */
export type SettingTie = { how: 'named'; words: string } | { how: 'meant'; words: string } | { how: 'carried' } | { how: 'is'; who: Id; label: string } | { how: 'link'; from: Id; label: string | null; inward?: true };
export interface SettingReading { nodes: (WalkedNode & { tie: SettingTie })[]; read: SettingRead }
/** A read that gave nothing (a turn with nothing in play whose reply brings something up). */
export const NO_READ: SettingRead = { named: [], are: [], nodes: [], left: [], chars: 0 };

const spokenOf = (index: WorldIndex, text: string): Id[] => uniq(index.scanEntities(text).map((m) => m.id)).filter((id) => index.entityExists(id));

/** The nodes some texts name. Owners in play: those given and whoever the texts themselves speak of. `most`: no more
 *  than so many, the first of the text (null: all). */
export function namedNow(index: WorldIndex, texts: readonly string[], owners: readonly Id[], most: number | null = null): NamedNode[] {
  const text = texts.filter(Boolean).join('\n');
  if (index.world.setting.none !== null || !text.trim()) return [];
  const named = namedInText(index, text, uniq([...owners.filter((id) => index.entityExists(id)), ...spokenOf(index, text)]));
  return most === null ? named : named.slice(0, most);
}

/** What the texts name and what they mean without the name, as one list in the order of the texts (a name before
 *  words that only show the same place; what is both is named). `most`: no more than so many. */
function withTouched(named: NamedNode[], touched: readonly { node: Id; words: string }[], texts: readonly string[], most: number | null): NamedNode[] {
  const has = new Set(named.map((n) => n.node));
  const meant: NamedNode[] = [];
  for (const t of touched) if (!has.has(t.node)) { has.add(t.node); meant.push({ node: t.node, words: t.words, meant: true }); }
  if (!meant.length) return most === null ? named : named.slice(0, most);
  const text = texts.filter(Boolean).join('\n').normalize('NFKC').toLowerCase();
  // (the words a model cites may be spans joined by an ellipsis: where the first of them stands)
  const at = (w: string) => { const q = w.normalize('NFKC').toLowerCase(); const i = text.indexOf(q); return i >= 0 ? i : Math.max(0, text.indexOf(q.split(/…+|\.{3,}/)[0].trim())); };
  const all = [...named.map((n, i) => ({ n, at: at(n.words), i })), ...meant.map((n, i) => ({ n, at: at(n.words), i: named.length + i }))].sort((x, y) => x.at - y.at || x.i - y.i).map((x) => x.n);
  return most === null ? all : all.slice(0, most);
}

/** The setting in play for some texts. `owners`: those whose own things the texts may name (the scene). `actors`:
 *  those acting whatever the texts say. `carried`: what was in play before (inPlayAfter of the reading before).
 *  `chars`: the budget. `most`: how many nodes named or carried a reading starts from at most (those the texts name
 *  first, then the carried ones, the least idle first; null: all). `touched`: what the texts bring into play without
 *  its name, with the words that show it (the answer of the touch step): each counts as named, in the order of the
 *  texts with the names; a node the texts also name is named. `unmeant`: nodes whose name stands in the texts with
 *  another meaning (the same step says it): not named by them. Null: nothing of the setting is in play. */
export function readSetting(index: WorldIndex, a: { texts: readonly string[]; owners?: readonly Id[]; actors?: readonly Id[]; carried?: readonly Carried[]; touched?: readonly { node: Id; words: string }[]; unmeant?: readonly Id[]; chars: number; most?: number | null }): SettingReading | null {
  if (index.world.setting.none !== null) return null;
  const most = a.most ?? null;
  const L = index.world, st = index.state;
  const N = settingNodes(L, st);
  const not = new Set(a.unmeant || []);
  const named = withTouched(namedNow(index, a.texts, a.owners || []).filter((n) => !not.has(n.node)), (a.touched || []).filter((t) => N.has(t.node)), a.texts, most);
  const now = uniq(named.map((n) => n.node));
  const waiting = [...(a.carried || [])].filter((c) => N.has(c.node) && !now.includes(c.node)).sort((x, y) => x.idle - y.idle);
  const carried = most === null ? waiting : waiting.slice(0, Math.max(0, most - now.length));
  const still = new Set(carried.map((c) => c.node));
  const starts = [...now, ...still];
  if (!starts.length) return null;
  // what those acting are: the concepts and rules of the setting they are linked to (their abilities come when named)
  const are = new Map<Id, { who: Id; label: string }>();
  for (const who of uniq([...(a.actors || []).filter((id) => index.entityExists(id)), ...spokenOf(index, a.texts.filter(Boolean).join('\n'))])) {
    if (index.entityKind(who) !== 'person') continue;
    for (const l of linksOf(L, st, who)) {
      const n = N.get(l.node);
      if (n && !n.owner && (n.kind === 'concept' || n.kind === 'rule') && !starts.includes(n.id) && !are.has(n.id)) are.set(n.id, { who, label: l.label });
    }
  }
  const walk = walkSetting(L, st, [...starts, ...are.keys()], { maxDepth: 2, fullDepth: 1, budgetChars: a.chars, inward: starts,
    // from what someone is, only the rules it comes under (and none of its precedents)
    follow: (start, n, inward) => (inward ? !are.has(start) : !are.has(start) || n.kind === 'rule'),
    // of what someone is, the gist: it is there for the rules; and of the precedents of what is in play, the gist
    gist: new Set([...are.keys(), ...starts.flatMap((id) => L.setting.casesOf.get(id) || []).filter((p) => !starts.includes(p))]) });
  if (!walk.nodes.length) return null;
  const words = new Map(named.map((n) => [n.node, n]));
  const tie = (w: WalkedNode): SettingTie => {
    const id = w.node.id;
    if (words.has(id)) return { how: words.get(id)!.meant ? 'meant' : 'named', words: words.get(id)!.words };
    if (still.has(id)) return { how: 'carried' };
    if (are.has(id) && w.depth === 1) return { how: 'is', who: are.get(id)!.who, label: are.get(id)!.label };
    return { how: 'link', from: w.viaFrom, label: w.viaLabel, ...(w.inward || w.caseOf ? { inward: true as const } : {}) };
  };
  return {
    nodes: walk.nodes.map((w) => ({ ...w, tie: tie(w) })),
    read: { named, ...(carried.length ? { carried } : {}), are: [...are].filter(([id]) => walk.nodes.some((w) => w.node.id === id)).map(([node, x]) => ({ node, who: x.who })),
      nodes: walk.nodes.map((w) => ({ id: w.node.id, depth: w.depth, ...(w.inward || w.caseOf ? { inward: true as const } : {}), from: w.viaFrom })), left: walk.cut, chars: walk.chars },
  };
}

/** What stays in play after a reply: what its turn named; what it carried that has not gone unnamed for `turns`
 *  replies in a row (named by the reply itself, `used`: idle again from 0); and what the reply brought up by name
 *  itself (`raised`): for the next turn only, unless it is named again. */
export function inPlayAfter(read: (SettingRead & { used?: readonly Id[]; raised?: readonly Id[] }) | null | undefined, turns: number): Carried[] {
  if (!read || turns < 1) return [];
  const used = new Set(read.used || []);
  const named = uniq(read.named.map((n) => n.node));
  const kept = [...named.map((node) => ({ node, idle: 0 })),
    ...(read.carried || []).filter((c) => !named.includes(c.node)).map((c) => ({ node: c.node, idle: used.has(c.node) ? 0 : c.idle + 1 })).filter((c) => c.idle < turns)];
  return [...kept, ...uniq([...(read.raised || [])]).filter((id) => !kept.some((c) => c.node === id)).map((node) => ({ node, idle: turns - 1 }))];
}
