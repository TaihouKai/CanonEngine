import { describe, expect, it } from 'vitest';
import { validatePack } from '../../src/core/game/pack';
import { demoRaw, unrelatedRaw } from './helpers';

const msgs = (raw: unknown) => { const r = validatePack(raw); return { ok: r.ok, errors: r.errors.map((e) => `${e.path} ${e.message}`), warnings: r.warnings.map((e) => `${e.path} ${e.message}`) }; };

describe('combat section of a pack', () => {
  it('CB1 the example packs: combat with nodes, or none with its reason; neither is an error', () => {
    const d = msgs(demoRaw());
    expect(d.ok).toBe(true);
    expect(d.warnings.filter((w) => /combat/.test(w))).toEqual([]);
    expect(msgs(unrelatedRaw()).ok).toBe(true);
    const r = validatePack(demoRaw());
    expect(r.loaded!.setting.none).toBe(null);
    // Mira's own ability is written on her (aspects) and is a node of the index, hers
    expect(r.loaded!.setting.nodes.get('cb-emergency-care')).toMatchObject({ kind: 'ability', owner: 'mira' });
    expect(r.loaded!.pack.setting.nodes!.some((n) => n.id === 'cb-emergency-care')).toBe(false);
    expect(r.loaded!.entities.get('mira')!.aspects!.setting).toEqual([{ node: 'cb-ordinary', label: 'is, in a fight' }]);
    expect(r.loaded!.setting.linksFrom.get('mira')).toBeUndefined();
    expect(r.loaded!.setting.precedentsOf.get('mira')).toEqual(['cb-ambush']);
    // the old format is refused with what to do
    expect(msgs({ ...demoRaw(), schema_version: '1.0.0' }).errors.join('\n')).toMatch(/old format \(schema_version 1\.0\.0\)[^]*Rebuild it/);
    // the format before this one: its setting graph was the section "combat"
    expect(msgs({ ...demoRaw(), schema_version: '2.0.0' }).errors.join(' ')).toMatch(/before 3[.]0[.]0[^]*section "setting" now/);
  });

  it('CB2 a pack without the section, or with none and nodes, or with no reason, is refused', () => {
    const p = demoRaw() as any; delete p.setting;
    expect(msgs(p).errors.join('\n')).toMatch(/required property 'setting'/);
    const q = demoRaw() as any; q.setting.none = 'nobody fights';
    expect(msgs(q).errors.join('\n')).toMatch(/setting.none gives no basis/);
    const r = unrelatedRaw() as any; r.setting.none = ' ';
    expect(msgs(r).errors.join('\n')).toMatch(/gives the reason/);
  });

  it('CB3 nodes and links that do not hold together are refused', () => {
    const p = demoRaw() as any;
    p.setting.nodes.push({ id: 'mira', kind: 'concept', name: 'x', gist: 'x', text: 'x', source_refs: ['example-source'] });
    p.setting.nodes.push({ id: 'cb-bad-ability', kind: 'ability', name: 'x', gist: 'x', text: 'x', parts: [{ part: 'cost', text: 'x' }], source_refs: [] });
    p.setting.nodes.push({ id: 'cb-bad-rule', kind: 'rule', name: 'x', gist: 'x', text: 'x', who: ['mira'], source_refs: ['nowhere'] });
    p.setting.links.push({ from: 'council', to: 'cb-ordinary', label: 'x' }, { from: 'cb-firearms', to: 'harbor', label: 'x' }, { from: 'ghost', to: 'cb-ordinary', label: 'x' });
    p.entities.find((e: any) => e.id === 'harbor').aspects = { setting: [{ node: 'council', label: 'x' }, { node: 'nowhere-node', label: 'x' }] };
    p.entities.find((e: any) => e.id === 'union').aspects = { abilities: [{ id: 'cb-emergency-care', name: 'x', gist: 'x', text: 'x', parts: [{ part: 'effect', text: 'x' }], source_refs: ['example-source'] }] };
    const e = msgs(p).errors.join('\n');
    expect(e).toMatch(/"mira" is also an entity id/);
    expect(e).toMatch(/an ability says what it does/);
    expect(e).toMatch(/says where it comes from/);
    expect(e).toMatch(/who and event_id are for precedents/);
    expect(e).toMatch(/unknown source "nowhere"/);
    expect(e).toMatch(/"council" is an entity: what it is linked to is written on it/);
    expect(e).toMatch(/"harbor" is an entity that says nothing of what it is in a fight[^\n]*a link goes to a node/);
    expect(e).toMatch(/unknown node "ghost"/);
    // an entity's own links go to nodes: an organization someone belongs to is a fact of the world, not a link
    expect(e).toMatch(/aspects\/setting\/0\/node "council" is an entity that says nothing of what it is in a fight \(aspects\.fighting\); what someone holds or belongs to is a fact/);
    expect(e).toMatch(/aspects\/setting\/1\/node unknown node "nowhere-node"/);
    // abilities share one space of ids: two entities cannot both have one
    expect(e).toMatch(/duplicate ability id "cb-emergency-care"/);
  });

  it('CB3b what an organization or object is in a fight (战斗中) is a node too: links may go to it, not from it', () => {
    const p = demoRaw() as any;
    p.entities.find((e: any) => e.id === 'union').aspects = { fighting: { gist: 'dock workers who fight in crowds', text: 'They fight with numbers and hooks.' } };
    p.setting.links.push({ from: 'cb-soldier', to: 'union', label: 'like' });
    p.entities.find((e: any) => e.id === 'mira').aspects.setting.push({ node: 'union', label: 'trained with' });
    const r = validatePack(p);
    expect(r.errors).toEqual([]);
    expect(r.loaded!.setting.nodes.get('union')).toMatchObject({ kind: 'concept', name: r.loaded!.entities.get('union')!.name, gist: 'dock workers who fight in crowds', owner: 'union' });
    p.setting.links.push({ from: 'union', to: 'cb-soldier', label: 'x' });
    expect(msgs(p).errors.join('\n')).toMatch(/"union" is an entity: what it is linked to is written on it/);
    // 战斗中 is not for a person
    p.entities.find((e: any) => e.id === 'mira').aspects.fighting = { gist: 'x', text: 'x' };
    expect(msgs(p).errors.join('\n')).toMatch(/战斗中 \(fighting\) is not for a person/);
  });

  it('CB4 every person has 对抗倾向; a person linked to nothing is a warning; a node no entity is linked to is none (a text names it)', () => {
    const p = demoRaw() as any;
    p.entities.push({ id: 'tomas', name: 'Tomas', aliases: [], kind: 'person', static_description: 'A docker.', source_refs: ['example-source'] });
    p.setting.nodes.push({ id: 'cb-lonely', kind: 'rule', name: 'x', gist: 'x', text: 'x', generated: true, source_refs: [] });
    const m = msgs(p);
    expect(m.errors.join('\n')).toMatch(/entities\/\d+\/aspects\/combat_style every person has 对抗倾向/);
    expect(m.warnings.join('\n')).not.toMatch(/cb-lonely/);
    // what must be so for a node to hold (premise): said, and for what a text names
    const q = demoRaw() as any;
    q.setting.nodes.push({ id: 'cb-cond', kind: 'rule', name: 'y', gist: 'y', text: 'y', premise: ' ', generated: true, source_refs: [] });
    q.setting.nodes.find((x: any) => x.kind === 'precedent').premise = 'only there';
    const pm = msgs(q).errors.join('\n');
    expect(pm).toMatch(/premise a premise says what must be so/);
    expect(pm).toMatch(/premise a premise is for a concept, a rule or an ability of the setting, not a precedent/);
    p.entities[p.entities.length - 1].aspects = { combat_style: [{ from_event: 'medic-ambush', start: 'a', force: 'a', response: 'a', limit: 'a', stop: 'a' }] };
    const n = msgs(p);
    expect(n.errors.join('\n')).toMatch(/the first version holds at the story start/);
    expect(n.warnings.join('\n')).toMatch(/"tomas" has no abilities and links to nothing of the setting/);
    // an aspect not for its kind of entity is refused
    p.entities.find((e: any) => e.id === 'harbor').aspects = { mind: { deliberation: 'rarely', sharpness: 'plain', approach: 'x' } };
    expect(msgs(p).errors.join('\n')).toMatch(/aspects\/mind 思考方式 \(mind\) is not for a place/);
  });
});

import { reduce } from '../../src/core/game/ledger';
import { fightNow, knowsNode, linksOf, statusesOf, styleOf, walkSetting } from '../../src/core/combat';
import type { LedgerRecord } from '../../src/core/kernel/types';
import { load, T } from './helpers';

let seq = 0;
const rec = (tick: number, extra: Partial<LedgerRecord>): LedgerRecord => ({
  recordId: `r${++seq}`, commitId: 'c', branchId: 'main', sequence: seq, kind: 'combat', storyTime: { lo: tick, hi: tick, precision: 'minute' },
  sourceRefs: [], factsSetOrUnset: [], eventOccurrenceIds: [], visibility: { mode: 'public', knower_ids: [] }, summary: '', evidenceKind: 'direct', ...extra,
});

describe('combat as this game has it', () => {
  it('CS1 links: the pack\'s, changed by play and the panel; what was filled in never stands against them', () => {
    const L = load(demoRaw());
    const st = reduce(L, [
      rec(T(0, 9), { combatLinks: [{ entity: 'mira', node: 'cb-emergency-care', label: 'has', removed: true, source: 'play', quote: 'her hands were broken' }] }),
      rec(T(0, 9), { combatLinks: [{ entity: 'mira', node: 'cb-emergency-care', label: 'has', source: 'fill' }, { entity: 'mira', node: 'cb-soldier', label: 'is', source: 'fill' }] }),
    ]);
    expect(linksOf(L, st, 'mira').map((l) => `${l.node}:${l.source}`)).toEqual(['cb-ordinary:pack', 'cb-soldier:fill']);
    const st2 = reduce(L, [rec(T(0, 9), { combatLinks: [{ entity: 'mira', node: 'cb-ordinary', label: 'is', removed: true, source: 'fill' }] })]);
    expect(linksOf(L, st2, 'mira').map((l) => l.node)).toContain('cb-ordinary');
  });

  it('CS2 states: the same text replaces, removed takes away, minutes and events end them; a state can bring a node', () => {
    const L = load(demoRaw());
    const st = reduce(L, [
      rec(T(0, 9), { statuses: [{ entity: 'mira', text: '流血', until: { minutes: 30 }, source: 'play' }, { entity: 'mira', text: 'Rifle', node: 'cb-firearms', source: 'play' }, { entity: 'mira', text: 'Bandages', count: 3, source: 'play' }] }),
      rec(T(0, 9, 5), { statuses: [{ entity: 'mira', text: 'bandages', count: 2, source: 'play' }] }),
    ]);
    const now = (t: number) => statusesOf(st, 'mira', t).map((s) => `${s.text}${s.count ? '×' + s.count : ''}`).sort();
    expect(now(T(0, 9, 10))).toEqual(['Rifle', 'bandages×2', '流血']);
    expect(now(T(0, 9, 40))).toEqual(['Rifle', 'bandages×2']);
    expect(linksOf(L, st, 'mira', T(0, 9, 10)).map((l) => l.node)).toContain('cb-firearms');
    const st2 = reduce(L, [...st.records, rec(T(0, 10), { statuses: [{ entity: 'mira', text: 'Rifle', removed: true, source: 'ui' }] })]);
    expect(statusesOf(st2, 'mira', T(0, 10)).map((s) => s.text)).toEqual(['bandages']);
  });

  it('CS2b a state that lasts while a thing at work goes on ends when it stops or the fight is over; a thing that stopped is out of the fight', () => {
    const L = load(demoRaw());
    const fight = (ongoing: boolean, extra = {}) => ({ fight: { ongoing, participants: ['mira', 'union'], source: 'engine' as const, ...extra } });
    const base = [
      rec(T(0, 9), fight(true, { things: [{ node: 'cb-firearms', why: 'x' }, { node: 'cb-ambush', why: 'y' }] })),
      rec(T(0, 9), { statuses: [{ entity: 'mira', text: 'deafened', until: 'lasting', while: 'cb-firearms', source: 'play' }, { entity: 'mira', text: 'pinned', until: 'lasting', while: 'cb-ambush', source: 'play' }] }),
    ];
    const st = reduce(L, [...base, rec(T(0, 9, 5), fight(true, { ended: ['cb-firearms'] }))]);
    expect(statusesOf(st, 'mira', T(0, 9, 3)).map((s) => s.text)).toEqual(['deafened', 'pinned']);
    expect(statusesOf(st, 'mira', T(0, 9, 6)).map((s) => s.text)).toEqual(['pinned']);
    expect(fightNow(st).things.map((t) => t.node)).toEqual(['cb-ambush']);
    // a later record bringing it in again: at work again
    const again = reduce(L, [...st.records, rec(T(0, 9, 7), fight(true, { things: [{ node: 'cb-firearms', why: 'z' }] }))]);
    expect(fightNow(again).things.map((t) => t.node).sort()).toEqual(['cb-ambush', 'cb-firearms']);
    const over = reduce(L, [...base, rec(T(0, 9, 8), fight(false))]);
    expect(statusesOf(over, 'mira', T(0, 9, 9)).map((s) => s.text)).toEqual([]);
  });

  it('CS3 对抗倾向: the panel over the pack over what was filled in; the fight is the latest change', () => {
    const L = load(demoRaw());
    const s = { start: 'x', force: 'x', response: 'x', limit: 'x', stop: 'x' };
    expect(styleOf(L, reduce(L, [rec(T(0, 9), { styles: [{ entity: 'mira', style: s, source: 'fill' }] })]), 'mira')!.source).toBe('pack');
    expect(styleOf(L, reduce(L, [rec(T(0, 9), { styles: [{ entity: 'mira', style: s, source: 'ui' }] })]), 'mira')!.style.start).toBe('x');
    expect(styleOf(L, reduce(L, []), 'nobody')).toBe(null);
    const st = reduce(L, [rec(T(0, 9), { fight: { ongoing: true, participants: ['mira', 'council'], source: 'player' } }), rec(T(0, 9, 3), { fight: { ongoing: false, participants: [], source: 'engine' } }), rec(T(0, 9, 3), { fight: { ongoing: true, participants: ['mira', 'council'], source: 'ui' } })]);
    expect(fightNow(st)).toMatchObject({ ongoing: true, participants: ['mira', 'council'], source: 'ui' });
  });

  it('CS4 who knows a hidden ability: its holder, the named knowers, and whoever saw it used', () => {
    const raw = demoRaw() as any;
    raw.entities.find((e: any) => e.id === 'mira').aspects.abilities.find((a: any) => a.id === 'cb-emergency-care').parts.find((p: any) => p.part === 'limits').visibility = { mode: 'secret', knower_ids: [] };
    const L = load(raw);
    const st = reduce(L, []);
    expect(knowsNode(L, st, 'council', 'cb-emergency-care', 'effect')).toBe(true);
    expect(knowsNode(L, st, 'council', 'cb-emergency-care', 'limits')).toBe(false);
    expect(knowsNode(L, st, 'mira', 'cb-emergency-care', 'limits')).toBe(true);
    const seen = reduce(L, [rec(T(0, 9), { witnessed: [{ node: 'cb-emergency-care', part: 'limits', who: ['council'] }] })]);
    expect(knowsNode(L, seen, 'council', 'cb-emergency-care', 'limits')).toBe(true);
  });

  it('CS5 the walk: from the fighters outward, never into another entity; near nodes whole, far ones as gist; the budget cuts the furthest', () => {
    const L = load(demoRaw());
    const st = reduce(L, []);
    const w = walkSetting(L, st, ['mira', 'union'], { maxDepth: 3, fullDepth: 1, budgetChars: 10000 });
    // the fighters' own links first, taking turns; then further out; an original fight of only one of them last
    expect(w.nodes.map((n) => `${n.node.id}@${n.depth}${n.full ? '' : '~'}`)).toEqual(['cb-ordinary@1', 'cb-soldier@1', 'cb-emergency-care@1', 'cb-firearms@2~', 'cb-ambush@1']);
    // a fight between two of the fighters comes right after their links
    expect(walkSetting(L, st, ['mira', 'council'], { maxDepth: 3, fullDepth: 1, budgetChars: 10000 }).nodes.map((n) => n.node.id).indexOf('cb-ambush')).toBeLessThanOrEqual(3);
    expect(walkSetting(L, st, ['mira'], { maxDepth: 1, fullDepth: 1, budgetChars: 10000 }).nodes.map((n) => n.node.id)).not.toContain('cb-firearms');
    const tight = walkSetting(L, st, ['mira', 'union'], { maxDepth: 3, fullDepth: 1, budgetChars: 400 });
    expect(tight.cut.length).toBeGreaterThan(0);
    expect(tight.cut).toContain('cb-firearms');
  });

  it('CS5b a long history does not crowd out another fighter: a few other fights each, past ones first, after the abilities of everyone', () => {
    const raw = demoRaw();
    const ev = raw.events.map((e) => e.id);
    for (let i = 0; i < 30; i++) raw.setting!.nodes!.push({ id: `cb-fight-${String(i).padStart(2, '0')}`, kind: 'precedent', name: `Fight ${i}`, gist: 'x'.repeat(40), text: 'y'.repeat(400), who: ['mira'], event_id: ev[i % ev.length], source_refs: ['example-source'] } as never);
    const L = load(raw);
    const st = reduce(L, []);
    const w = walkSetting(L, st, ['mira', 'union'], { maxDepth: 3, fullDepth: 1, budgetChars: 1800 });
    const ids = w.nodes.map((n) => n.node.id);
    expect(ids).toContain('cb-soldier');   // union's own, not crowded out by mira's thirty fights
    const all = walkSetting(L, st, ['mira', 'union'], { maxDepth: 3, fullDepth: 1, budgetChars: Infinity }).nodes.filter((n) => n.node.kind === 'precedent');
    expect(all.length).toBe(3);
  });

  it('CS5c many fights of the same two people: a few come first, the rest after what is further out (live: fights of allies cut the rules)', () => {
    const raw = demoRaw();
    const ev = raw.events.map((e) => e.id);
    raw.setting!.nodes!.push({ id: 'cb-triage', kind: 'rule', name: 'Triage', gist: 'The worst hurt first.', text: 'The worst hurt first.', source_refs: ['example-source'] } as never);
    raw.setting!.links!.push({ from: 'cb-emergency-care', to: 'cb-triage', label: 'follows' } as never);
    for (let i = 0; i < 8; i++) raw.setting!.nodes!.push({ id: `cb-pair-${i}`, kind: 'precedent', name: `Pair ${i}`, gist: 'x', text: 'y'.repeat(100), who: ['mira', 'council'], event_id: ev[i % ev.length], source_refs: ['example-source'] } as never);
    const L = load(raw);
    const w = walkSetting(L, reduce(L, []), ['mira', 'council'], { maxDepth: 3, fullDepth: 1, budgetChars: Infinity });
    const ids = w.nodes.map((n) => n.node.id);
    const pairs = ids.map((id, i) => [id, i] as const).filter(([id]) => id.startsWith('cb-pair-') || id === 'cb-ambush');
    // three right after the links, then depth 2 (the rule her care follows), then the rest
    expect(ids.indexOf('cb-triage')).toBeGreaterThan(pairs[2][1]);
    expect(ids.indexOf('cb-triage')).toBeLessThan(pairs[3][1]);
  });

  it('CS5d a fight of others of the same kind: a precedent is a case of what it is linked to and of what the people in it are; a meeting of people the world never wrote finds it', () => {
    const raw = demoRaw();
    const ev = raw.events.map((e) => e.id);
    // a fight of people the world does not have: no who, linked to what it is a case of
    raw.setting!.nodes!.push({ id: 'cb-siege', kind: 'precedent', name: 'The siege of the mill', gist: 'Soldiers with rifles held the mill against a crowd.', text: 'Soldiers with rifles held the mill against a crowd.', source_refs: ['example-source'] } as never);
    raw.setting!.links!.push({ from: 'cb-siege', to: 'cb-soldier', label: 'a case of' } as never);
    raw.setting!.nodes!.push({ id: 'cb-brawl', kind: 'precedent', name: 'A brawl', gist: 'x', text: 'y', who: ['mira'], event_id: ev[0], source_refs: ['example-source'] } as never);
    const r = validatePack(raw);
    expect(r.errors.map((e) => e.message)).toEqual([]);
    const L = r.loaded!;
    expect(L.setting.caseOf.get('cb-siege')).toEqual(['cb-soldier']);
    expect(L.setting.caseOf.get('cb-brawl')).toEqual(['cb-ordinary']);                       // what mira is
    expect(new Set(L.setting.caseOf.get('cb-ambush'))).toEqual(new Set(['cb-ordinary', 'cb-firearms']));   // what mira and the council are
    const st = reduce(L, []);
    const o = { maxDepth: 3, fullDepth: 2, budgetChars: Infinity };
    const pre = (starts: string[], more = {}) => walkSetting(L, st, starts, { ...o, ...more }).nodes.filter((n) => n.node.kind === 'precedent').map((n) => [n.node.id, n.alike || null]);
    // the union's soldiers were in no fight of the story: nothing without `alike`, the siege with it
    expect(pre(['union'])).toEqual([]);
    expect(pre(['union'], { alike: true })).toEqual([['cb-siege', ['cb-soldier']]]);
    // another's fight is no mechanism of this one
    expect(pre(['union'], { alike: true, objective: true })).toEqual([]);
    // someone who is an ordinary person (the node itself as the start): the fights of ordinary people, the one that
    // is of just that first (the ambush was of the council's guns too)
    expect(pre(['cb-ordinary'], { alike: true })).toEqual([['cb-brawl', ['cb-ordinary']], ['cb-ambush', ['cb-ordinary']]]);
    // those who were in a fight have it as their own, not as another's
    expect(pre(['mira'], { alike: true })).toEqual([['cb-ambush', null], ['cb-brawl', null]]);
    // only the few most alike
    const many = demoRaw();
    for (let i = 0; i < 9; i++) { many.setting!.nodes!.push({ id: `cb-s${i}`, kind: 'precedent', name: `S${i}`, gist: 'x', text: 'y', source_refs: ['example-source'] } as never); many.setting!.links!.push({ from: `cb-s${i}`, to: 'cb-soldier', label: 'a case of' } as never); }
    const M = load(many);
    expect(walkSetting(M, reduce(M, []), ['union'], { ...o, alike: true }).nodes.filter((n) => n.alike).length).toBe(3);
    // a precedent that names nobody of the world and is linked to nothing is brought by nothing: refused
    const bad = demoRaw();
    bad.setting!.nodes!.push({ id: 'cb-nowhere', kind: 'precedent', name: 'N', gist: 'x', text: 'y', source_refs: ['example-source'] } as never);
    expect(validatePack(bad).errors.map((e) => `${e.path} ${e.message}`).join('\n')).toMatch(/who a precedent names who of this world was in it \(who\), or is linked to what it is a case of/);
  });
});
