// 设定图: the pack's setting graph — the setting's nodes (concepts, rules, shared abilities, precedents, fights, dangers) joined
// by links, and what the entities are written to have (their aspects: own abilities, links into the setting, what an
// organization or object is in a fight) — and each person's 对抗倾向. Lint and indexes; the walk that takes what a
// fight needs is in state.ts.
import type { WorldSource, SettingNodeLink, SettingNode, Id } from './types';
import { ABILITY_PARTS } from './types';
import { packAbilities, packSetting } from './aspects';

export interface SettingIndex {
  /** none: the world's reason it has no confrontations worth judging (nothing is judged). */
  none: string | null;
  basis: string;
  /** The setting's nodes, every entity's abilities (owner: the entity) and what an entity is in a fight (id and
   *  owner: the entity itself). */
  nodes: Map<Id, SettingNode>;
  /** Links between nodes by where they start (the setting's links and an ability's links into the setting). */
  linksFrom: Map<Id, SettingNodeLink[]>;
  /** The same links by where they end. */
  linksTo: Map<Id, SettingNodeLink[]>;
  /** Fights by the people in them. */
  fightsOf: Map<Id, Id[]>;
  /** Precedents by what they are a case of (the concepts, rules and abilities a precedent is linked to — an entity's
   *  own ability among them): whatever has such a thing in play finds them (confrontation.ts walkSetting). */
  casesOf: Map<Id, Id[]>;
  /** The same the other way: what each precedent is a case of. */
  caseOf: Map<Id, Id[]>;
}
/** A node of the setting that belongs to no one entity and is a thing of the world: a concept, a rule or an ability. */
export const isShared = (n: SettingNode | undefined): boolean => !!n && !n.owner && (n.kind === 'concept' || n.kind === 'rule' || n.kind === 'ability');
/** What a precedent can be a case of: a concept, a rule or an ability — the setting's, or an entity's own ability. */
export const isCaseable = (n: SettingNode | undefined): boolean => !!n && (n.kind === 'concept' || n.kind === 'rule' || n.kind === 'ability') && n.owner !== n.id;

export function indexSetting(pack: WorldSource): SettingIndex {
  const c = pack.setting || { none: '' };
  const nodes = new Map((c.nodes || []).map((n) => [n.id, n]));
  const linksFrom = new Map<Id, SettingNodeLink[]>();
  const link = (l: SettingNodeLink) => linksFrom.set(l.from, [...(linksFrom.get(l.from) || []), l]);
  for (const l of c.links || []) link(l);
  if (c.none === undefined) {
    for (const { owner, ability: a } of packAbilities(pack)) {
      nodes.set(a.id, { id: a.id, kind: 'ability', name: a.name, ...(a.aliases?.length ? { aliases: a.aliases } : {}), gist: a.gist, text: a.text, parts: a.parts, ...(a.visibility ? { visibility: a.visibility } : {}), source_refs: a.source_refs, ...(a.generated ? { generated: true } : {}), owner, from_event: a.from_event ?? null, until_event: a.until_event ?? null, ...(a.of ? { of: a.of } : {}) });
      for (const l of a.links || []) link({ from: a.id, to: l.to, label: l.label });
    }
    const ents = new Map(pack.entities.map((e) => [e.id, e]));
    for (const { owner, fighting } of packSetting(pack)) {
      if (!fighting) continue;
      const e = ents.get(owner)!;
      nodes.set(owner, { id: owner, kind: 'concept', name: e.name, gist: fighting.gist, text: fighting.text, ...(fighting.visibility ? { visibility: fighting.visibility } : {}), source_refs: e.source_refs, owner });
    }
  }
  const fightsOf = new Map<Id, Id[]>();
  for (const n of c.nodes || []) if (n.kind === 'fight') for (const w of n.who || []) fightsOf.set(w, [...(fightsOf.get(w) || []), n.id]);
  const linksTo = new Map<Id, SettingNodeLink[]>();
  for (const ls of linksFrom.values()) for (const l of ls) linksTo.set(l.to, [...(linksTo.get(l.to) || []), l]);
  const casesOf = new Map<Id, Id[]>(), caseOf = new Map<Id, Id[]>();
  for (const n of c.nodes || []) {
    if (n.kind !== 'precedent') continue;
    const of = [...new Set((linksFrom.get(n.id) || []).map((l) => l.to).filter((to) => isCaseable(nodes.get(to))))];
    for (const k of of) casesOf.set(k, [...(casesOf.get(k) || []), n.id]);
    caseOf.set(n.id, of);
  }
  return { none: c.none !== undefined ? c.none : null, basis: c.basis || '', nodes, linksFrom, linksTo, fightsOf, casesOf, caseOf };
}

type Report = (p: string, m: string) => void;

/** The setting section: either none (with its reason) or basis + the setting's nodes and links that hold together
 *  with what the entities have; every person has 对抗倾向 when the pack has a setting graph. */
export function lintSetting(pack: WorldSource, err: Report, warn: Report): void {
  const c = pack.setting;
  if (!c) { err('/setting', 'the pack has its setting graph: setting.none with the reason it has none, or setting.basis with nodes and links'); return; }
  const ents = new Map(pack.entities.map((e) => [e.id, e]));
  const evs = new Set((pack.events || []).map((e) => e.id));
  const sources = new Set((pack.sources || []).map((s) => s.id));
  const people = pack.entities.map((e, i) => ({ e, i })).filter((x) => x.e.kind === 'person');
  const withCombat = pack.entities.map((e, i) => ({ e, i })).filter((x) => x.e.aspects && (x.e.aspects.combat_style || x.e.aspects.abilities || x.e.aspects.setting || x.e.aspects.fighting));
  if (c.none !== undefined) {
    if (!c.none.trim()) err('/setting/none', 'none gives the reason the pack has no setting graph (e.g. the story has no fighting worth judging and no powers to keep straight)');
    if (c.basis !== undefined || c.nodes?.length || c.links?.length) err('/setting', 'a pack with setting.none gives no basis, nodes or links');
    for (const { i } of withCombat) warn(`/entities/${i}/aspects`, 'aspects of the setting graph (对抗倾向, 能力, 设定归属, 战斗中) in a pack without one (setting.none)');
    return;
  }
  if (!c.basis?.trim()) err('/setting/basis', 'basis says what the world runs on by default (e.g. real-world physics)');
  const nodes = c.nodes || [];
  if (!nodes.length) err('/setting/nodes', 'a setting graph has nodes (or the pack says setting.none)');
  const ids = new Set<string>();
  nodes.forEach((n, i) => {
    const at = `/setting/nodes/${i}`;
    if (ids.has(n.id)) err(`${at}/id`, `duplicate node id "${n.id}"`);
    if (ents.has(n.id)) err(`${at}/id`, `"${n.id}" is also an entity id: what belongs to one entity is written on it (aspects), and nodes need their own ids`);
    ids.add(n.id);
    if (n.parts && n.kind !== 'ability') err(`${at}/parts`, `parts are for abilities, not a ${n.kind}`);
    if (n.kind === 'ability') {
      const parts = (n.parts || []).map((p) => p.part);
      if (!parts.includes('effect')) err(`${at}/parts`, 'an ability says what it does (a part "effect")');
      if (new Set(parts).size < parts.length) err(`${at}/parts`, 'the same part twice');
      for (const p of parts) if (!ABILITY_PARTS.includes(p)) err(`${at}/parts`, `unknown part "${p}"`);
    }
    if (n.premise !== undefined && !n.premise.trim()) err(`${at}/premise`, 'a premise says what must be so for the node to hold (leave it out for what holds everywhere)');
    if (n.premise !== undefined && (n.kind === 'fight' || n.kind === 'danger')) err(`${at}/premise`, `a premise is for a concept, a rule, an ability or a precedent of the setting, not a ${n.kind} (a fight is of its event, a danger of its place)`);
    if ((n.who || n.event_id) && n.kind !== 'fight') err(`${at}`, n.kind === 'precedent'
      ? 'who and event_id are for fights. A precedent is told of the things of the setting, not of the people, and is linked to what it is a case of; a fight of this world\'s people is a node of kind "fight"'
      : `who and event_id are for fights, not a ${n.kind}`);
    if (n.kind === 'fight' && (n.who?.length || 0) < 1) err(`${at}/who`, 'a fight names who of this world was in it (who): it comes with them, and nothing else brings it');
    if ((n.hours || n.frequency) && n.kind !== 'danger') err(`${at}`, `hours and frequency are for dangers, not a ${n.kind}`);
    if (n.kind === 'danger' && !n.frequency) err(`${at}/frequency`, 'a danger says how often someone there meets it (common, occasional, rare)');
    if (n.hours && n.hours.from === n.hours.to) err(`${at}/hours`, 'hours from and to are the same: leave hours out for any time of day');
    for (const w of n.who || []) if (!ents.has(w)) err(`${at}/who`, `unknown entity "${w}"`);
    if (n.event_id && !evs.has(n.event_id)) err(`${at}/event_id`, `unknown event "${n.event_id}"`);
    const vis = [n.visibility, ...(n.parts || []).map((p) => p.visibility)].filter(Boolean);
    for (const v of vis) for (const k of v!.knower_ids) if (!ents.has(k)) err(`${at}`, `visibility names an unknown entity "${k}"`);
    for (const s of n.source_refs) if (!sources.has(s)) err(`${at}/source_refs`, `unknown source "${s}"`);
    if (!n.source_refs.length && !n.generated) err(`${at}/source_refs`, 'a node says where it comes from (source_refs), or that a model wrote it (generated: true)');
  });
  // what the entities have: their abilities are nodes too (ids unique with the setting's), their links go to nodes
  const abilities = packAbilities(pack);
  const abilityIds = new Set(abilities.map((x) => x.ability.id));
  for (const id of abilityIds) if (ids.has(id)) err('/setting/nodes', `"${id}" is both a node of the setting and an entity's ability`);
  // what an organization, object or other entity is in a fight (战斗中) is a node too: its id is the entity's
  const fighting = new Set(pack.entities.filter((e) => e.aspects?.fighting).map((e) => e.id));
  const isNode = (id: Id) => ids.has(id) || abilityIds.has(id) || fighting.has(id);
  const seen = new Set<string>();
  (c.links || []).forEach((l, i) => {
    const at = `/setting/links/${i}`;
    if (!isNode(l.from) || fighting.has(l.from)) err(`${at}/from`, ents.has(l.from) ? `"${l.from}" is an entity: what it is linked to is written on it (aspects.setting)` : `unknown node "${l.from}"`);
    if (!isNode(l.to)) err(`${at}/to`, ents.has(l.to) ? `"${l.to}" is an entity that says nothing of what it is in a fight (aspects.fighting): a link goes to a node` : `unknown node "${l.to}"`);
    if (l.from === l.to) err(`${at}`, 'a link to itself');
    const key = `${l.from}>${l.to}`;
    if (seen.has(key)) warn(`${at}`, `a second link ${l.from} → ${l.to}`);
    seen.add(key);
  });
  // a precedent is a case of something: the links from it say of what (they bring it wherever that is in play)
  const kindOf = new Map<Id, string>(nodes.map((n) => [n.id, n.kind]));
  nodes.forEach((n, i) => {
    if (n.kind !== 'precedent') return;
    if (!(c.links || []).some((l) => l.from === n.id && (abilityIds.has(l.to) || ['concept', 'rule', 'ability'].includes(kindOf.get(l.to) || ''))))
      err(`/setting/nodes/${i}`, `the precedent "${n.id}" is linked to nothing it is a case of (a link from it to a concept, a rule or an ability): nothing brings it into play`);
  });
  (c.links || []).forEach((l, i) => { if (kindOf.get(l.from) === 'fight' || kindOf.get(l.to) === 'fight') err(`/setting/links/${i}`, 'a fight has no links: it comes with the people in it (who)'); });
  const fromEntities = new Set<Id>();
  pack.entities.forEach((e, i) => {
    (e.aspects?.setting || []).forEach((l, j) => {
      if (!isNode(l.node)) err(`/entities/${i}/aspects/setting/${j}/node`, ents.has(l.node) ? `"${l.node}" is an entity that says nothing of what it is in a fight (aspects.fighting); what someone holds or belongs to is a fact of the world (holder, members)` : `unknown node "${l.node}"`);
      if (l.node === e.id) err(`/entities/${i}/aspects/setting/${j}/node`, 'a link to itself');
      fromEntities.add(l.node);
    });
    (e.aspects?.abilities || []).forEach((a, j) => {
      (a.links || []).forEach((l, k) => { if (!isNode(l.to)) err(`/entities/${i}/aspects/abilities/${j}/links/${k}/to`, `unknown node "${l.to}"`); });
    });
  });
  nodes.forEach((n, i) => { if (n.kind === 'danger' && !fromEntities.has(n.id)) err(`/setting/nodes/${i}`, `the danger "${n.id}" is linked from no place or organization: nobody ever meets it`); });
  // (a concept, a rule or an ability no entity is linked to is still read: whenever a text names it — setting-read.ts)
  for (const { e, i } of people) {
    if (!e.aspects?.combat_style) err(`/entities/${i}/aspects/combat_style`, 'every person has 对抗倾向 in a pack with a setting graph (start, force, response, limit, stop; "照常人" when nothing sets them apart)');
    if (!e.aspects?.setting?.length && !e.aspects?.abilities?.length) warn(`/entities/${i}`, `"${e.id}" has no abilities and links to nothing of the setting: a fight knows nothing of what they are (link at least what kind of person they are)`);
  }
}
