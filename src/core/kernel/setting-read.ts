// Reading the setting graph by what a text brings into play: which nodes of the setting a text names. Code, no
// model: a node is named when its name stands in the text. From the nodes named, the walk (confrontation.ts
// walkSetting, with `inward`) takes the part of the graph around them.
import type { Id } from './types';
import type { WorldIndex } from './world-query';
import { settingNodes } from './confrontation';

/** A node a text names, and the words of the text that name it. */
export interface NamedNode { node: Id; words: string }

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

/** The nodes of the setting a text names: concepts, rules and abilities whose name stands in it (precedents and
 *  dangers are not named this way: they come with the people and places they belong to). What belongs to one entity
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
    const names = n.owner === n.id ? [n.name, ...(index.world.entities.get(n.id)?.aliases || [])] : [n.name];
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
