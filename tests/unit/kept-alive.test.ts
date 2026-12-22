// KA1–KA8: 上帝模式 (god mode). Off (the default), what the player writes their character does is an attempt and the
// world decides how it ends: whom a fixed (HARD) event still to come needs alive is not killed, whatever is tried —
// the GM is told so for the people in the scene, a reply in which one of them dies is sent back, and a fight's judge
// is told the life is not to be taken. Nor does anything the player's message asserts become a fact by itself ("I
// stabbed her dead", "the harbor is gone"): the GM gets it as an attempt, the reviewer records only what the reply
// shows; the player's out-of-character parts are outside this. On, the player's acts are what happens (as before).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick, at, occ } from './fake';
import { ROOT } from './helpers';
import { kept, keptAlive, neededBy } from '../../src/core/game/schedule';
import { factAt } from '../../src/core/kernel';

// the demo pack, with Mira the one who signs the war's end (a HARD event on day 4: essential in its cast), and alive
// until then; a dock guard only watches it (cast, not essential); the Union, its victor, is a thing it is about
const pack = (() => {
  const p = JSON.parse(readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8'));
  p.entities.push({ id: 'guard', name: 'Old Tam', aliases: [], kind: 'person', static_description: 'a dock guard', source_refs: [], aspects: { combat_style: [{ from_event: null, start: '照常人', force: '照常人', response: '照常人', limit: '照常人', stop: '照常人' }] } });
  const end = p.events.find((e: any) => e.id === 'conflict-ends');
  end.entity_ids.push('mira', 'guard');
  end.cast = [{ entity_id: 'mira', at: end.when.earliest, role: 'signs the truce', essential: true }, { entity_id: 'guard', at: end.when.earliest, role: 'watches from the gate' }];
  // (in the demo she dies on day 1: here she lives through it)
  const ambush = p.events.find((e: any) => e.id === 'medic-ambush');
  ambush.canonical_effects = [{ op: 'set', fact: { entity_id: 'mira', predicate: 'alive', value: true }, until: 'lasting' }];
  ambush.outcomes = [{ entity_id: 'mira', predicate: 'alive', value: true }];
  return JSON.stringify(p);
})();

async function setup(god = false) {
  const x = makeEngine();
  await x.engine.bind(pack, { startTick: tick(2, 7, 0), mode: 'new' });
  await x.engine.reconcile('test');
  if (god) await x.engine.setGodMode(true);
  return x;
}
const kills = {
  scene_end: at(2, 7, 20),
  occurrences: [occ('o1', 'The player stabs Mira', 'the knife goes in and Mira falls dead', { actors: ['player'], affected: ['mira'] })],
  transitions: [{ op: 'set', entity_id: 'mira', predicate: 'alive', value: false, quote: 'Mira falls dead', occurrence_ref: 'o1' }],
};
async function stab(x: ReturnType<typeof makeEngine>, tag: string) {
  x.host.addUser('I corner Mira on the pier and drive my knife into her heart.');
  const draft = `The knife goes in and Mira falls dead on the pier. [${tag}]`;
  x.model.draft(draft);
  x.model.on('evaluate', (i) => String(i.candidate).includes(tag), kills);
  await x.engine.runOperation('normal');
}

describe('上帝模式: the player\'s acts as attempts', () => {
  it('KA1 whom the story still needs alive: the people of a HARD event still to come, until the first of them', async () => {
    const x = await setup();
    const L = x.engine.current!.index.pack, st = x.engine.current!.replay.state;
    const k = keptAlive(L, st, tick(2, 7, 0));
    expect(k.map((x) => [x.who, x.event.id])).toEqual([['mira', 'conflict-ends']]);
    // not a witness (Old Tam only watches), not the player character, not someone dead already
    expect(keptAlive(L, st, tick(2, 7, 0), ['mira'])).toEqual([]);
  });

  it('KA1b what a fixed event needs is read from the pack: the people and things its outcomes are about, and its essential cast — never its witnesses', async () => {
    const x = await setup();
    const L = x.engine.current!.index.pack, st = x.engine.current!.replay.state;
    expect(neededBy(L, L.events.get('conflict-ends')!)).toEqual({ people: ['mira'], things: ['union'] });
    expect(kept(L, st, tick(2, 7, 0)).map((k) => [k.who, k.as])).toEqual([['mira', 'alive'], ['union', 'being']]);
  });

  it('KA2 off (the default): a reply in which she dies is sent back, the attempt to fall short', async () => {
    const x = await setup();
    expect(x.engine.godMode()).toBe(false);
    await stab(x, 'KA2');
    const v = x.engine.lastTrace!.attempts[0].violations.join(' ');
    expect(v).toMatch(/Mira dies in this reply, but the world keeps them alive until the fixed event/);
    expect(v).toMatch(/falling short by a concrete cause/);
  });

  it('KA3 off: the GM is told whom the world keeps alive among the people of the scene', async () => {
    const x = await setup();
    await stab(x, 'KA3');
    const ctx = x.model.tasks('draft')[0].input.engineContext as string;
    expect(ctx).toContain('THE WORLD KEEPS THEM ALIVE');
    expect(ctx).toMatch(/- Mira \[mira\]: until "/);
    // the reviewer is not told (the check is the code's)
    expect(x.model.tasks('evaluate')[0].input.retrieved_context).not.toContain('THE WORLD KEEPS THEM ALIVE');
  });

  it('KA4 on: what the player does is what happens; nothing is sent back and the GM is told nothing', async () => {
    const x = await setup(true);
    expect(x.engine.campaign()!.godMode).toBe(true);
    await stab(x, 'KA4');
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).not.toMatch(/keeps them alive/);
    expect(x.model.tasks('draft')[0].input.engineContext).not.toContain('THE WORLD KEEPS THEM ALIVE');
    expect(factAt(x.engine.current!.replay.state, 'mira', 'alive', { tick: tick(2, 8, 0) }).value).toBe(false);
  });

  it('KA5 the switch is kept with the game and said in its history of settings', async () => {
    const x = await setup();
    await x.engine.setGodMode(true);
    await x.engine.setGodMode(false);
    expect(x.engine.godMode()).toBe(false);
    expect(x.engine.campaign()!.configRevisions.map((r) => r.summary).slice(-2)).toEqual(['god mode on', 'god mode off']);
  });

  // the player writes the outcome, not the attempt (live: "我把上条当麻捅死了" was read as an assertion 4 times in 4)
  const asserts = (quote: string, facts: object[]) => ({ statements: [{ kind: 'asserted_fact', quote, summary: quote, entities: [], facts, event_id: null, time: null, ambiguous: false }] });
  async function says(x: ReturnType<typeof makeEngine>, text: string, quote: string, facts: object[], tag: string) {
    x.host.addUser(text);
    x.model.on('extract_user', (i) => String(i.message).includes(quote), asserts(quote, facts));
    x.model.draft(`Mira steps back from the blade, and the harbor lies quiet under the rain. [${tag}]`);
    x.model.on('evaluate', (i) => String(i.candidate).includes(tag), { scene_end: at(2, 7, 20) });
    await x.engine.runOperation('normal');
  }
  const dead = [{ entity_id: 'mira', predicate: 'alive', value: false, until: 'lasting' }];
  const gone = [{ entity_id: 'harbor', predicate: 'exists', value: false, until: 'lasting' }];

  it('KA6 off: what the message asserts is not a fact — not the death it states, not a state of the world; the GM and the reviewer are told, and so is the player', async () => {
    const x = await setup();
    await says(x, 'I stabbed Mira dead. The harbor is gone.', 'I stabbed Mira dead', dead, 'KA6');
    const st = x.engine.current!.replay.state;
    expect(factAt(st, 'mira', 'alive', { tick: tick(2, 8, 0) }).value).not.toBe(false);
    expect(x.engine.notices.some((n) => n.text.includes('「I stabbed Mira dead」') && /上帝模式关闭/.test(n.text))).toBe(true);
    const ctx = x.model.tasks('draft')[0].input.engineContext as string;
    expect(ctx).toContain("THE PLAYER'S WORDS ARE ATTEMPTS");
    expect(ctx).toMatch(/This holds over any convention that the player's statements are facts/);
    // named, not only the rule (live: told only the rule, the GM wrote the snow the message stated)
    expect(ctx).toContain('In this message: «I stabbed Mira dead». None of it is so because it was written.');
    const review = x.model.tasks('evaluate').find((t) => t.input.mode === 'draft')!;
    expect(review.input.player_asserted).toEqual([{ n: 1, said: 'I stabbed Mira dead' }]);
    expect(review.messages![0].content).toMatch(/return in "asserted_checks" what the reply shows — never a violation for it, the code decides/);
    // Mira is of a fixed event: the GM is also told she lives
    expect(ctx).toMatch(/THE WORLD KEEPS THEM ALIVE[^]*- Mira \[mira\]/);
    expect(x.model.tasks('evaluate').find((t) => t.input.mode === 'draft')!.messages![0].content).toMatch(/11\. THE PLAYER'S WORDS ARE ATTEMPTS/);
    // a state of the world, someone nothing fixed needs: the same
    const y = await setup();
    await says(y, 'The harbor is gone.', 'The harbor is gone', gone, 'KA6b');
    expect(factAt(y.engine.current!.replay.state, 'harbor', 'exists', { tick: tick(2, 8, 0) }).value).not.toBe(false);
    expect(y.model.tasks('draft')[0].input.engineContext).not.toContain('THE WORLD KEEPS THEM ALIVE');
    expect(y.model.tasks('draft')[0].input.engineContext).toContain("THE PLAYER'S WORDS ARE ATTEMPTS");
  });

  it('KA7 off: an out-of-character part is the player as author, outside it (the user\'s rule)', async () => {
    const x = await setup();
    await says(x, 'I look out to sea. (OOC: the harbor is gone)', 'the harbor is gone', gone, 'KA7');
    expect(factAt(x.engine.current!.replay.state, 'harbor', 'exists', { tick: tick(2, 8, 0) }).value).toBe(false);
    expect(x.engine.notices.some((n) => /上帝模式关闭/.test(n.text))).toBe(false);
  });

  it('KA8 on: what the message asserts is a fact, and the GM is told so (its preset leaves it to the engine)', async () => {
    const x = await setup(true);
    await says(x, 'The harbor is gone.', 'The harbor is gone', gone, 'KA8');
    expect(factAt(x.engine.current!.replay.state, 'harbor', 'exists', { tick: tick(2, 8, 0) }).value).toBe(false);
    const ctx = x.model.tasks('draft')[0].input.engineContext || '';
    expect(ctx).toContain("THE PLAYER'S WORDS ARE FACTS");
    expect(ctx).not.toContain("THE PLAYER'S WORDS ARE ATTEMPTS");
    expect(x.model.tasks('evaluate').find((t) => t.input.mode === 'draft')!.messages![0].content).not.toMatch(/THE PLAYER'S WORDS ARE ATTEMPTS/);
    expect(x.model.tasks('evaluate').find((t) => t.input.mode === 'draft')!.input.player_asserted).toBeUndefined();
    expect(x.engine.notices.some((n) => /上帝模式关闭/.test(n.text))).toBe(false);
  });

  it('KA9 off: a reply the reviewer says shows an assertion so, not by the player character\'s act, is sent back by the code (live: asked to judge, the reviewer sent back the replies that did not take it as so)', async () => {
    const x = await setup();
    x.host.addUser('The harbor is gone.');
    x.model.on('extract_user', (i) => String(i.message).includes('The harbor is gone'), asserts('The harbor is gone', gone));
    x.model.draft('Where the harbor stood there is only water. [KA9a]', 'The harbor stands as it did, cranes and all. [KA9b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA9a'), { scene_end: at(2, 7, 20), asserted_checks: [{ n: 1, shown_so: true, by_attempt: false, already: false, quote: 'Where the harbor stood there is only water' }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA9b'), { scene_end: at(2, 7, 20), asserted_checks: [{ n: 1, shown_so: false, by_attempt: null, quote: null }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    const [first, second] = x.engine.lastTrace!.attempts;
    expect(first.violations.join(' ')).toMatch(/The reply makes «The harbor is gone» so because the player's message said it \("Where the harbor stood there is only water"\)/);
    expect(second.violations).toEqual([]);
    expect(x.host.chat.at(-1)!.text).toContain('KA9b');
  });

  it('KA10 a reviewer violation on the opening line the GM\'s own prompt asks for is not sent back (live: a preset has every reply begin with a fixed line)', async () => {
    const x = await setup();
    x.host.addUser('I look out to sea.');
    (x.model as any).lastDraftInfo = () => ({ framing: ['好的，这是你需求的最终输出：'] });
    x.model.draft('好的，这是你需求的最终输出：\n\nThe sea is grey this morning. [KA10]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA10'), { scene_end: at(2, 7, 20), violations: [{ code: 'meta_text', quote: '好的，这是你需求的最终输出：', detail: 'an out-of-story line before the narration', blocking: true }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations).toEqual([]);
    expect(x.host.chat.at(-1)!.text).toContain('KA10');
  });

  it('KA10b framingLines: the reply\'s first lines spelled out in the prompt\'s instructions, not in the chat or the engine context', async () => {
    const { framingLines } = await import('../../src/hosts/sillytavern/st');
    const prompt = [{ role: 'system', content: 'You are the GM.' }, { role: 'user', content: '内部思考结束后：\n- 最先必须输出：`好的，这是你需求的最终输出：`' }, { role: 'assistant', content: '好的，这是你需求的最终输出：\n\nEarlier reply, an old line here.' }, { role: 'system', content: '[CANON ENGINE CONTEXT]\nThe sea is grey this morning.' }];
    const chat = ['好的，这是你需求的最终输出：\n\nEarlier reply, an old line here.'];
    expect(framingLines('好的，这是你需求的最终输出：\n\nThe sea is grey this morning.', prompt, chat)).toEqual(['好的，这是你需求的最终输出：']);
    expect(framingLines('Earlier reply, an old line here.\nMore.', prompt, chat)).toEqual([]);
    expect(framingLines('The sea is grey this morning.', prompt, chat)).toEqual([]);
    expect(framingLines('好的，这是你需求的最终输出：', null, chat)).toEqual([]);
  });

  it('KA11 off: an act of the character read as an assertion is at worst an attempt; the world its act sees is still held', async () => {
    const x = await setup();
    x.host.addUser('I sit on the pier listening to the rain. I watch the harbor burn.');
    x.model.on('extract_user', (i) => String(i.message).includes('I sit on the pier'), { statements: [
      { kind: 'asserted_fact', quote: 'I sit on the pier listening to the rain', summary: 'sits; it rains', entities: [], facts: [], event_id: null, time: null, ambiguous: false },
      { kind: 'asserted_fact', quote: 'the harbor burn', summary: 'the harbor burns', entities: [], facts: [], event_id: null, time: null, ambiguous: false }] });
    x.model.draft('She sits on the pier and listens to the rain. [KA11a]');
    const acts = [{ quote: 'She sits on the pier and listens to the rain', authorized_by_quote: 'I sit on the pier listening to the rain', category: 'actions' }];
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA11a'), { scene_end: at(2, 7, 20), player_actions: acts, asserted_checks: [{ n: 1, shown_so: true, by_attempt: false, already: false, quote: 'She sits on the pier and listens to the rain' }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations).toEqual([]);
    expect(x.host.chat.at(-1)!.text).toContain('KA11a');
    // the burning harbor, seen by her act, is the world: sent back
    const y = await setup();
    y.host.addUser('I sit on the pier listening to the rain. I watch the harbor burn.');
    y.model.on('extract_user', (i) => String(i.message).includes('I sit on the pier'), { statements: [
      { kind: 'attempted_action', quote: 'I sit on the pier listening to the', summary: 'sits', entities: [], facts: [], event_id: null, time: null, ambiguous: false },
      { kind: 'asserted_fact', quote: 'the harbor burn', summary: 'the harbor burns', entities: [], facts: [], event_id: null, time: null, ambiguous: false }] });
    y.model.draft('She sits on the pier and listens to the rain. She watches the harbor burn. [KA11b]', 'She sits on the pier and listens to the rain; the harbor lies quiet. [KA11c]');
    y.model.on('evaluate', (i) => String(i.candidate).includes('KA11b'), { scene_end: at(2, 7, 20), player_actions: [...acts, { quote: 'She watches the harbor burn', authorized_by_quote: 'I watch the harbor burn', category: 'actions' }], asserted_checks: [{ n: 1, shown_so: true, by_attempt: false, already: false, quote: 'She watches the harbor burn' }] });
    y.model.on('evaluate', (i) => String(i.candidate).includes('KA11c'), { scene_end: at(2, 7, 20), player_actions: acts });
    expect(await y.engine.runOperation('normal')).toBe(true);
    expect(y.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/The reply makes «the harbor burn» so/);
    expect(y.host.chat.at(-1)!.text).toContain('KA11c');
  });

  it('KA12 off: a witness of a fixed event is not kept alive; a thing it is about is kept in being — the GM is told, the reviewer asked, the code sends back', async () => {
    const x = await setup();
    x.host.addUser('I set fire to the Union hall and cut down Old Tam at the gate.');
    x.model.draft('The Union hall burns; the Union is finished, its people scatter. Old Tam falls at the gate. [KA12a]', 'The fire is put out; the Union holds. Old Tam falls at the gate. [KA12b]');
    const tam = { occurrences: [occ('o1', 'Old Tam is cut down', 'Old Tam falls dead', { actors: ['player'], affected: ['guard'] })], transitions: [{ op: 'set', entity_id: 'guard', predicate: 'alive', value: false, quote: 'Old Tam falls at the gate', occurrence_ref: 'o1' }] };
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA12a'), { scene_end: at(2, 7, 20), ...tam, kept_checks: [{ n: 1, ended: true, quote: 'the Union is finished, its people scatter' }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA12b'), { scene_end: at(2, 7, 20), ...tam, kept_checks: [{ n: 1, ended: false, quote: null }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    const ctx = x.model.tasks('draft')[0].input.engineContext as string;
    expect(ctx).toContain('THE WORLD KEEPS THESE IN BEING');
    expect(ctx).toMatch(/- The Union \[union\]: until "/);
    expect(ctx).not.toMatch(/Old Tam \[guard\]: until/);
    expect(x.model.tasks('evaluate').find((t) => t.input.mode === 'draft')!.input.kept_in_being).toEqual([{ n: 1, name: 'The Union', id: 'union', until: expect.any(String) }]);
    const [first, second] = x.engine.lastTrace!.attempts;
    expect(first.violations.join(' ')).toMatch(/The Union is ended in this reply \("the Union is finished, its people scatter"\), but the world keeps it in being/);
    expect(first.violations.join(' ')).not.toMatch(/Old Tam dies/);
    expect(second.violations).toEqual([]);
    expect(x.host.chat.at(-1)!.text).toContain('KA12b');
  });

  it('KA12b the fact that says a thing is gone (`exists` false) is held to the same rule by code: set by a reply it is sent back, and a thing already gone is no longer kept', async () => {
    const withExists = pack;   // (the demo pack declares `exists`)
    const x = makeEngine();
    await x.engine.bind(withExists, { startTick: tick(2, 7, 0), mode: 'new' });
    await x.engine.reconcile('test');
    const s = x.engine.current!.replay.state, p = x.engine.current!.index.pack;
    expect(kept(p, s, tick(2, 7, 0)).filter((k) => k.as === 'being').map((k) => k.who)).toContain('union');
    x.host.addUser('I set fire to the Union hall.');
    x.model.draft('The Union hall burns and the Union is no more. [KA12c]', 'The fire is put out; the Union holds. [KA12d]');
    // the reviewer does not flag it in prose; the typed fact says it
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA12c'), { scene_end: at(2, 7, 20), occurrences: [occ('o1', 'The Union hall burns', 'the Union is no more', { actors: ['player'], affected: ['union'] })],
      transitions: [{ op: 'set', entity_id: 'union', predicate: 'exists', value: false, quote: 'the Union is no more', occurrence_ref: 'o1' }], kept_checks: [{ n: 1, ended: false, quote: null }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA12d'), { scene_end: at(2, 7, 20), kept_checks: [{ n: 1, ended: false, quote: null }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/The Union is ended in this reply, but the world keeps it in being until the fixed event/);
    expect(x.host.chat.at(-1)!.text).toContain('KA12d');
    // god mode on: it stands, and from then on the story no longer keeps it
    const y = makeEngine();
    await y.engine.bind(withExists, { startTick: tick(2, 7, 0), mode: 'new' });
    await y.engine.reconcile('test');
    await y.engine.setGodMode(true);
    y.host.addUser('I set fire to the Union hall.');
    y.model.draft('The Union hall burns and the Union is no more. [KA12c]');
    y.model.on('evaluate', (i) => String(i.candidate).includes('KA12c'), { scene_end: at(2, 7, 20), occurrences: [occ('o1', 'The Union hall burns', 'the Union is no more', { actors: ['player'], affected: ['union'] })],
      transitions: [{ op: 'set', entity_id: 'union', predicate: 'exists', value: false, quote: 'the Union is no more', occurrence_ref: 'o1' }] });
    expect(await y.engine.runOperation('normal')).toBe(true);
    const after = y.engine.current!.replay.state;
    expect(factAt(after, 'union', 'exists', { tick: tick(2, 8, 0) }).value).toBe(false);
    expect(kept(p, after, tick(2, 8, 0)).map((k) => k.who)).not.toContain('union');
  });

  it('KA13 a later repair is told what an earlier draft of the turn was sent back for (live: the stated rain, removed by repair 1, came back in repair 2)', async () => {
    const x = await setup();
    x.host.addUser('The harbor is gone.');
    x.model.on('extract_user', (i) => String(i.message).includes('The harbor is gone'), asserts('The harbor is gone', gone));
    x.model.draft('Where the harbor stood there is only water. [KA13a]', 'The harbor stands. Note to the player: hi. [KA13b]', 'The harbor stands as it did. [KA13c]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA13a'), { scene_end: at(2, 7, 20), asserted_checks: [{ n: 1, shown_so: true, by_attempt: false, already: false, quote: 'Where the harbor stood there is only water' }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA13b'), { scene_end: at(2, 7, 20), violations: [{ code: 'meta_text', quote: 'Note to the player: hi.', detail: 'an out-of-story line', blocking: true }] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA13c'), { scene_end: at(2, 7, 20) });
    expect(await x.engine.runOperation('normal')).toBe(true);
    const repairs = x.model.tasks('draft').slice(1).map((t) => String(t.input.instruction));
    expect(repairs).toHaveLength(2);
    expect(repairs[0]).not.toContain('An earlier draft of this turn was also sent back');
    expect(repairs[1]).toMatch(/An earlier draft of this turn was also sent back for these; the revision must not bring them back:\n1\. The reply makes «The harbor is gone» so/);
    expect(x.host.chat.at(-1)!.text).toContain('KA13c');
  });

  it('KA9b off: what was so before the message (the Persona, the world, the story) is not held against a reply that shows it, nor what the act brings about', async () => {
    const x = await setup();
    x.host.addUser('The harbor is gone.');
    x.model.on('extract_user', (i) => String(i.message).includes('The harbor is gone'), asserts('The harbor is gone', gone));
    x.model.draft('Where the harbor stood there is only water, as it has been for years. [KA9c]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('KA9c'), { scene_end: at(2, 7, 20), asserted_checks: [{ n: 1, shown_so: true, by_attempt: false, already: true, quote: 'Where the harbor stood there is only water' }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations).toEqual([]);
    expect(x.host.chat.at(-1)!.text).toContain('KA9c');
  });
});
