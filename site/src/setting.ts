// The home page's "setting graph" section, on the engine's own code: the part of a pack's setting graph taken from a
// person or a thing (walkSetting, as a fight reads it; from a node also against the links), or from a sentence
// (settingInPlay, as any turn reads it), with what the budget left out. Nothing here reads the pack's format by itself.
import { validatePackText, buildBootstrap, reduce, GameIndex, settingInPlay, walkSetting, settingNodes, linksOf, type LoadedPack, type WorldState, type LedgerRecord } from '../../src/core';

export interface SgNode {
  id: string; name: string;
  /** a node's kind (concept, rule, ability, precedent, fight, danger) or an entity's (person, organization, place…). */
  kind: string;
  /** whose it is, for an entity's own ability. */
  owner?: string;
  /** steps from where the reading starts. */
  level: number;
  /** start: where the reading starts (an entity, or a node named); whole: given with its whole text; gist: given
   *  as one line; cut: reached, left out for the budget. */
  how: 'start' | 'whole' | 'gist' | 'cut';
  /** an entity the reading starts from (it is not a node of the graph). */
  entity?: true;
  /** reached against a link's direction. */
  inward?: true;
  /** the words of the sentence that name it. */
  named?: string;
  /** what it was reached from, and by which link. */
  parent?: string; label?: string;
  /** the text as given (whole or the gist); for a node left out, its gist. */
  text: string;
  /** what must be so for it to hold: given with it. */
  premise?: string;
}
export interface SgEdge { from: string; to: string; label: string; /** a link the reading went along (the others only hold between nodes shown). */ walked?: true }
export interface SgView { nodes: SgNode[]; edges: SgEdge[]; chars: number; budget: number; cut: number; /** the section the narrator is given (from a sentence). */ section?: string; named?: { node: string; words: string }[] }
export interface SettingDemo {
  title: string;
  /** Of these ids, those the pack has (entities with something in the graph, or nodes), with their names. */
  known(ids: string[]): { id: string; name: string }[];
  /** People, things and nodes by a part of their name. */
  search(q: string): { id: string; name: string; kind: string }[];
  /** The graph around an entity or a node. */
  around(id: string, budget: number): SgView | null;
  /** The graph a sentence brings into play (null: it names nothing of the setting). */
  say(text: string, budget: number): SgView | null;
}

export function settingDemo(L: LoadedPack, state: WorldState): SettingDemo {
  const index = new GameIndex(L, state);
  const N = settingNodes(L, state);
  const S = L.setting;
  const free = (id: string) => { const n = N.get(id); return !!n && !n.owner; };
  const nameOf = (id: string) => N.get(id)?.name || (index.entityExists(id) ? index.entityName(id) : id);
  const textOf = (id: string, whole: boolean) => {
    const n = N.get(id);
    if (!n) return '';
    return whole ? [n.text, ...(n.parts || []).filter((p) => p.text.trim()).map((p) => `${p.part}: ${p.text}`)].join('\n') : n.gist;
  };
  const kindOf = (id: string) => (N.has(id) && N.get(id)!.owner !== id ? N.get(id)!.kind : index.entityKind(id) || 'concept');

  // the view of a walk: the nodes taken with what each was reached from, those left out, and every link among them
  const view = (taken: { id: string; depth: number; inward?: true; from: string; label?: string | null }[], left: string[], roots: Map<string, { entity?: true; parent?: string; label?: string; named?: string }>, gists: Set<string>, chars: number, budget: number): SgView => {
    const nodes = new Map<string, SgNode>();
    const add = (n: SgNode) => { if (!nodes.has(n.id)) nodes.set(n.id, N.get(n.id)?.premise && !n.entity ? { ...n, premise: N.get(n.id)!.premise } : n); };
    for (const [id, r] of roots) if (r.entity) add({ id, name: nameOf(id), kind: index.entityKind(id) || 'person', level: 0, how: 'start', entity: true, text: '' });
    const pending = [...taken];
    for (let pass = 0; pending.length && pass < 6; pass++) {
      for (const w of [...pending]) {
        const r = roots.get(w.id);
        const parent = r ? r.parent : w.from !== w.id ? w.from : undefined;
        if (parent && !nodes.has(parent)) continue;
        pending.splice(pending.indexOf(w), 1);
        const n = N.get(w.id)!;
        const owner = n.owner && n.owner !== n.id ? index.entityName(n.owner) : undefined;
        add({ id: w.id, name: n.name, kind: kindOf(w.id), ...(owner ? { owner } : {}), level: parent ? nodes.get(parent)!.level + 1 : 0,
          how: !parent ? 'start' : gists.has(w.id) || w.depth > 1 ? 'gist' : 'whole', ...(w.inward ? { inward: true as const } : {}), ...(r?.named ? { named: r.named } : {}),
          ...(parent ? { parent, label: (r ? r.label : w.label) || '' } : {}), text: textOf(w.id, !(gists.has(w.id) || w.depth > 1)) });
      }
    }
    // what the budget left out: hung on the first node shown it is linked with
    for (const id of left) {
      const n = N.get(id);
      if (!n || nodes.has(id)) continue;
      const out = (S.linksFrom.get(id) || []).find((l) => nodes.has(l.to));
      const inn = (S.linksTo.get(id) || []).find((l) => nodes.has(l.from));
      // an entity the reading starts from comes first: its own ability, a fight it was in, what it is linked to
      const own = n.owner && nodes.has(n.owner) ? n.owner : n.who?.find((w) => nodes.has(w)) || [...roots].find(([r, x]) => x.entity && linksOf(L, state, r).some((l) => l.node === id))?.[0];
      const parent = own || inn?.from || out?.to || [...nodes.keys()][0];
      const owner = n.owner && n.owner !== n.id ? index.entityName(n.owner) : undefined;
      add({ id, name: n.name, kind: kindOf(id), ...(owner ? { owner } : {}), level: nodes.get(parent)!.level + 1, how: 'cut', ...(!own && out && !inn ? { inward: true as const } : {}), parent, label: own ? (linksOf(L, state, own).find((l) => l.node === id)?.label || '') : inn?.label || out?.label || '', text: n.gist });
    }
    const edges: SgEdge[] = [];
    const seen = new Set<string>();
    for (const n of nodes.values()) if (n.parent) {
      const [from, to] = n.inward ? [n.id, n.parent] : [n.parent, n.id];
      seen.add(`${from}>${to}`);
      edges.push({ from, to, label: n.label || '', walked: true });
    }
    for (const id of nodes.keys()) for (const l of S.linksFrom.get(id) || []) if (nodes.has(l.to) && !seen.has(`${l.from}>${l.to}`)) { seen.add(`${l.from}>${l.to}`); edges.push({ from: l.from, to: l.to, label: l.label }); }
    return { nodes: [...nodes.values()], edges, chars, budget, cut: left.length };
  };

  return {
    title: L.pack.title,
    known: (ids) => ids.filter((id) => (free(id) || index.entityExists(id)) && !!walkSetting(L, state, [id], { maxDepth: 1, fullDepth: 1, budgetChars: 400 }).nodes.length).map((id) => ({ id, name: nameOf(id) })),
    search(q) {
      const s = q.normalize('NFKC').toLowerCase().trim();
      if (!s) return [];
      const hit: { id: string; name: string; kind: string; at: number }[] = [];
      for (const n of N.values()) if (!n.owner && n.kind !== 'fight') { const at = n.name.normalize('NFKC').toLowerCase().indexOf(s); if (at >= 0) hit.push({ id: n.id, name: n.name, kind: n.kind, at }); }
      for (const e of L.entities.values()) {
        const at = Math.min(...[e.name, ...(e.aliases || [])].map((x) => { const i = x.normalize('NFKC').toLowerCase().indexOf(s); return i < 0 ? 999 : i; }));
        if (at < 999) hit.push({ id: e.id, name: e.name, kind: e.kind, at });
      }
      return hit.sort((a, b) => a.at - b.at || a.name.length - b.name.length).slice(0, 40)
        .filter((h) => N.has(h.id) && free(h.id) ? true : !!walkSetting(L, state, [h.id], { maxDepth: 1, fullDepth: 1, budgetChars: 400 }).nodes.length).slice(0, 8).map(({ id, name, kind }) => ({ id, name, kind }));
    },
    around(id, budget) {
      const node = free(id);
      if (!node && !index.entityExists(id)) return null;
      const w = walkSetting(L, state, [id], { maxDepth: 2, fullDepth: 1, budgetChars: budget, ...(node ? { inward: true } : {}) });
      if (!w.nodes.length && !w.cut.length) return null;
      const roots = new Map<string, { entity?: true }>(node ? [] : [[id, { entity: true as const }]]);
      return view(w.nodes.map((x) => ({ id: x.node.id, depth: x.depth, ...(x.inward ? { inward: true as const } : {}), from: x.viaFrom, label: x.viaLabel ?? '' })), w.cut, roots, new Set(), w.chars, budget);
    },
    say(text, budget) {
      const r = settingInPlay(index, { texts: [text], owners: [], settings: { budgetChars: budget } });
      if (!r) return null;
      const roots = new Map<string, { entity?: true; parent?: string; label?: string; named?: string }>();
      for (const n of r.read.named) roots.set(n.node, { named: n.words });
      const linkLabel = (from: string, to: string) => (S.linksFrom.get(from) || []).find((l) => l.to === to)?.label || (S.linksFrom.get(to) || []).find((l) => l.to === from)?.label || '';
      for (const a of r.read.are) { roots.set(a.who, { entity: true }); roots.set(a.node, { parent: a.who, label: linksOf(L, state, a.who).find((l) => l.node === a.node)?.label || '' }); }
      const v = view(r.read.nodes.map((x) => ({ ...x, label: linkLabel(x.from, x.id) })), r.read.left, roots, new Set(r.read.are.map((a) => a.node)), r.read.chars, budget);
      return { ...v, section: r.section, named: r.read.named };
    },
  };
}

/** Another example pack's setting graph, as a game at the end of its story would have it. */
export async function loadSetting(url: string): Promise<SettingDemo> {
  const r = validatePackText(await (await fetch(url)).text());
  if (!r.ok || !r.loaded) throw new Error('example pack failed validation');
  const L = r.loaded;
  const state = reduce(L, buildBootstrap(L, L.coverage.end).records.map((x, i) => ({ ...x, sequence: i + 1, branchId: 'demo', commitId: 'demo' }) as LedgerRecord));
  return settingDemo(L, state);
}
