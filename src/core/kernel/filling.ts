// What the setting says nothing about: someone in a confrontation with no link to the setting graph, or with no
// written way of acting in one, gets it filled in from the setting's concepts by a model (the lowest source: it never
// stands against what the world, a source or a text says, and a ruling never stops a stated outcome by it).
// (moved from the session's fight module; its request is unchanged)
import type { CombatLinkChange, Id, StyleChange } from './types';
import type { World } from './world';
import type { WorldIndex } from './world-query';
import { settingNodes, linksOf, styleOf } from './confrontation';

/** The task (tuned on live fights). */
export const FILL_TASK = `TASK: The people listed are in a fight, and nothing in the setting says what they are as fighters. For each, choose from concepts (the setting's: id | name | gist) those that describe them in a fight — at most 3, with a short label ("是") — judging only by their description, the sources given for them and the scene. Choose nothing that nothing supports: an ordinary passer-by is an ordinary person, not a fighter. A concept only when they are what its gist says, not because something they do looks like it (live, a Level 5 who shapes light into armor-like shields was filled in as powered armor). Never two that contradict each other: whoever has an ability, magic or training is not one without any (live, a Level 5 was also filled in as an ordinary person). When needs_style is true, also write their 对抗倾向 from the same evidence, a sentence each: start (when they start a fight), force (how much strength they use, whether they kill), response (what they do when attacked), limit (whom or what they would risk their life for), stop (when they give up or stop); "照常人" where nothing sets them apart. needs_style false: style null.
SHAPE: {"people":[{"who":"","links":[{"node":"","label":""}],"style":{"start":"","force":"","response":"","limit":"","stop":""}}]}`;

export interface FillOut { people: { who: string; links: { node: string; label: string }[]; style?: { start: string; force: string; response: string; limit: string; stop: string } | null }[] }
/** The name of the field the caller's request gives the latest message in. */
export interface FillKeys { message: string }
export const FILL_KEYS: FillKeys = { message: 'message' };

/** Those of `who` the setting says nothing about: no link to the graph, or (not for someone played: their player
 *  decides how they act) no written way of acting in a confrontation. */
export function lacking(world: World, index: WorldIndex, who: readonly Id[], played: ReadonlySet<Id> | ReadonlyMap<Id, unknown>): Id[] {
  return who.filter((id) => !linksOf(world, index.state, id).length || (!played.has(id) && !styleOf(world, index.state, id)));
}

/** The request that fills in those of `who` who lack something, and what its answer gives (null: nobody lacks
 *  anything, or the setting has no concepts to choose from). played: those someone plays (name: how they are called);
 *  sources: the texts about each one, with a ref. */
export function fillTurn(a: {
  world: World; index: WorldIndex; who: readonly Id[]; played: ReadonlyMap<Id, { name: string }>;
  sources: (id: Id) => { ref: string; text: string }[]; recent: string; message: string; keys?: FillKeys;
}): { input: Record<string, unknown>; who: Id[]; accept(out: FillOut): { links: CombatLinkChange[]; styles: StyleChange[]; notes: string[] } } | null {
  const L = a.world, index = a.index, keys = a.keys || FILL_KEYS;
  const N = settingNodes(L, index.state);
  const lack = lacking(L, index, a.who, a.played);
  const concepts = [...N.values()].filter((n) => n.kind === 'concept');
  if (!lack.length || !concepts.length) return null;
  const name = (id: Id) => a.played.get(id)?.name || index.entityName(id);
  const describe = (id: Id) => (L.entities.get(id)?.static_description || index.state.runtimeEntities.get(id)?.description || '').slice(0, 600);
  const input = {
    concepts: concepts.map((n) => `${n.id} | ${n.name} | ${n.gist}`),
    people: lack.map((id) => ({
      who: id, name: name(id), description: describe(id),
      sources: a.sources(id),
      needs_style: !a.played.has(id) && !styleOf(L, index.state, id),
      has_links: linksOf(L, index.state, id).length > 0,
    })),
    scene: a.recent.slice(-1500), [keys.message]: a.message,
  };
  return {
    input, who: lack,
    accept(out) {
      const links: CombatLinkChange[] = [], styles: StyleChange[] = [], notes: string[] = [];
      for (const p of out.people || []) {
        if (!lack.includes(p.who)) continue;
        if (!linksOf(L, index.state, p.who).length) for (const l of (p.links || []).slice(0, 3)) {
          if (N.get(l.node)?.kind !== 'concept') { notes.push(`fill: "${l.node}" is not a concept of the setting (left out)`); continue; }
          links.push({ entity: p.who, node: l.node, label: String(l.label || '是').slice(0, 40), source: 'fill' });
        }
        const s = p.style;
        if (!a.played.has(p.who) && s && !styleOf(L, index.state, p.who) && [s.start, s.force, s.response, s.limit, s.stop].every((x) => typeof x === 'string' && x.trim()))
          styles.push({ entity: p.who, style: { start: s.start.trim(), force: s.force.trim(), response: s.response.trim(), limit: s.limit.trim(), stop: s.stop.trim() }, source: 'fill' });
      }
      return { links, styles, notes };
    },
  };
}
