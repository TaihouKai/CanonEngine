// PV: what the GM may write for the player character (settings: playerVoice). Live finding: the built-in rule
// "do not supply player dialogue or actions" made the reviewer send back drafts for "she takes the juice and drinks"
// and every line of the player character's dialogue, though the user wants the GM to voice their character.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick, at, occ } from './fake';
import { ROOT } from './helpers';
import { gmRulesFor, PROMPTS } from '../../src/core/runtime/prompts';
import { spokenLine } from '../../src/core/runtime/gate';
import { DEFAULT_PLAYER_VOICE, playerVoice, VOICE_KINDS } from '../../src/core/runtime/voice';
import { occurrenceTime, formatTick } from '../../src/core/kernel/time';
import { GameIndex } from '../../src/core/game/game-index';
import { WorldIndex } from '../../src/core/kernel/world-query';
import { currentGraph } from '../../src/core/ui/graph';

const demo = readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8');

async function setup(voice?: Partial<typeof DEFAULT_PLAYER_VOICE>) {
  const x = makeEngine();
  if (voice) x.engine.settings.playerVoice = playerVoice({ ...DEFAULT_PLAYER_VOICE, ...voice });
  await x.engine.bind(demo, { startTick: tick(1, 9, 30), mode: 'new' });
  await x.engine.reconcile('t');
  return x;
}
const act = (quote: string, category: string | null) => ({ quote, authorized_by_quote: null, category });

describe('what the GM may write for the player character', () => {
  it('PV-T trivial everyday matters (a small gift accepted) pass by default; with the toggle off they are sent back', async () => {
    // live: a reply was rewritten because the player character accepted a box of sweets from 上条刀夜
    const x = await setup();
    x.host.addUser('I give them directions.');
    x.model.draft('You take the box of sweets with a nod. [VT1]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[VT1]'), { player_actions: [act('You take the box of sweets', 'trivial')] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.model.tasks('draft')).toHaveLength(1);
    expect(String(x.model.tasks('evaluate').slice(-1)[0].messages![0].content)).toMatch(/trivial everyday matters that commit the character to nothing are trivial, never items or decisions/);
    const y = await setup({ trivial: false });
    y.host.addUser('I give them directions.');
    y.model.draft('You take the box of sweets with a nod. [VT2]', 'They hold out the box of sweets. [VT3]');
    y.model.on('evaluate', (i) => String(i.candidate).includes('[VT2]'), { player_actions: [act('You take the box of sweets', 'trivial')] });
    expect(await y.engine.runOperation('normal')).toBe(true);
    expect(y.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/\(trivial\)/);
  });

  it('PV1 the GM is told what it may write and what is left to the player; with nothing ticked, the old strict rule', () => {
    const r = gmRulesFor(DEFAULT_PLAYER_VOICE);
    expect(r).toMatch(/the player wants you to write these for their character[^]*dialogue — what the player character says[^]*small actions/);
    expect(r).toMatch(/Leave these to the player[^]*combat — attacking[^]*decisions — accepting or refusing/);
    expect(r).not.toMatch(/\{\{PLAYER_VOICE\}\}/);
    const none = gmRulesFor(playerVoice(Object.fromEntries(VOICE_KINDS.map((k) => [k, false]))));
    expect(none).toMatch(/Do not supply new voluntary player actions, decisions, dialogue/);
  });

  it('PV2 by default the player character\'s lines and small acts pass the review; combat, decisions and acts without a kind are sent back', async () => {
    const x = await setup();
    x.host.addUser('I sit with Mira.');
    x.model.draft('"Long day," you say, and sip your tea. [V1]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V1]'), { player_actions: [act('"Long day," you say', 'dialogue'), act('sip your tea', 'actions')] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.model.tasks('draft')).toHaveLength(1); // no repair
    expect(x.model.tasks('evaluate').slice(-1)[0].input.player_voice.gm_may_write).toEqual(['dialogue', 'reactions', 'actions', 'trivial']);
    expect(String(x.model.tasks('draft')[0].input.engineContext)).toMatch(/the player wants you to write these for their character/);

    x.host.addUser('I watch the dock.');
    x.model.draft('You punch the guard. [V2]', 'You watch the dock. [V3]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V2]'), { player_actions: [act('You punch the guard', 'combat')] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/did not write and leaves to themselves \(combat\): "You punch the guard"/);

    x.host.addUser('I wait.');
    x.model.draft('You agree to help. [V4]', 'You wait. [V5]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V4]'), { player_actions: [act('You agree to help', null)] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/did not write and leaves to themselves: "You agree to help"/);
  });

  it('PV4 the reviewer is shown category in its answer format; a line of speech it leaves unlabelled is dialogue (live: both lines sent back)', async () => {
    expect(String(PROMPTS.evaluate)).toMatch(/"player_actions":\[\{"quote":"","authorized_by_quote":null,"category":"dialogue"\}\]/);
    expect(spokenLine('“你吃我冰淇淋的时候怎么没想着慢一点。”')).toBe(true);
    expect(spokenLine('「少说两句，专心点。」她说')).toBe(true);
    expect(spokenLine('she draws her knife and stabs him')).toBe(false);
    const x = await setup();
    x.host.addUser('I sit with Mira.');
    x.model.draft('“你吃我冰淇淋的时候怎么没想着慢一点。” [V8]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V8]'), { player_actions: [{ quote: '“你吃我冰淇淋的时候怎么没想着慢一点。”', authorized_by_quote: null }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.model.tasks('draft')).toHaveLength(1); // no repair
  });

  it('PV5 an unlabelled act that is not speech is still left to the player', async () => {
    const x = await setup();
    x.host.addUser('I wait.');
    x.model.draft('You stab the guard. [V9]', 'You wait. [V10]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V9]'), { player_actions: [{ quote: 'You stab the guard', authorized_by_quote: null }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/leaves to themselves: "You stab the guard"/);
  });

  it('PV3 unticking dialogue makes the GM leave the player character\'s lines to the player again', async () => {
    const x = await setup({ dialogue: false });
    x.host.addUser('I sit with Mira.');
    x.model.draft('"Long day," you say. [V6]', 'Mira nods. [V7]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V6]'), { player_actions: [act('"Long day," you say', 'dialogue')] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/leaves to themselves \(dialogue\)/);
    expect(String(x.model.tasks('draft')[0].input.engineContext)).toMatch(/Leave these to the player[^]*dialogue — what the player character says/);
  });
  it('PV7 the player character lines also pass when the reply crosses offscreen events (live finding: the re-review after offscreen judgement forgot the setting and sent every line back)', async () => {
    const x = await setup();
    x.host.addUser('I shield Mira.');
    x.model.draft('The bolts miss. Mira survives. [V7a]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V7a]'), { scene_end: at(1, 10, 5), occurrences: [occ('o1', 'Ambush of Mira', 'Mira survives', { pack_event_id: 'medic-ambush', disposition: 'diverged', origin: 'player', actors: ['mira'] })], transitions: [{ op: 'set', entity_id: 'mira', predicate: 'alive', value: true, quote: 'Mira survives', occurrence_ref: 'o1' }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    x.model.on('adjudicate', (i) => i.candidate?.id === 'conflict-begins', { adjudications: [{ event_id: 'conflict-begins', decision: 'occurred', time: at(2, 9), account: 'Council militias attack Union docks.', actors: ['council', 'union'], causes: [], effects: [{ op: 'set', entity_id: 'conflict', predicate: 'active', value: true }], plan_step_ids: [], reason: 'alternate cause', extraordinary: false }] });
    x.host.addUser('I sleep until the next afternoon.');
    x.model.draft('Cannon fire wakes you. "Not again," you mutter. [V7b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V7b]'), { scene_end: at(2, 14), player_actions: [act('"Not again," you mutter', 'dialogue')] });
    const drafts = x.model.tasks('draft').length;
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.model.tasks('adjudicate').length).toBeGreaterThan(0); // the offscreen path ran
    expect(x.model.tasks('draft').length - drafts).toBe(1); // no repair
    expect(x.engine.lastTrace!.attempts.flatMap((a) => a.violations).join(' ')).not.toMatch(/leaves to themselves/);
  });

  it('PV8 the reviewer is told that a character\'s everyday account of someone\'s whereabouts is new detail, and an everyday favour touching a declined event is not pressure (live finding)', () => {
    const p = PROMPTS.evaluate;
    expect(p).toMatch(/new_detail \(compatible new detail;[^]*also a character's everyday account of another person's recent whereabouts/);
    expect(p).toMatch(/unsupported \(asserts a NOTABLE past[^)]*death, serious injury/);
    expect(p).toMatch(/Not a violation: the world going on around them, an everyday favour or remark that does not ask the player to go to, do or join the declined thing/);
  });

  it('PV10 small invented backstory is allowed and recorded at its past time; a notable past is still unsupported (live: 固法 recalls a bag-snatcher chase)', async () => {
    expect(gmRulesFor(DEFAULT_PLAYER_VOICE)).toMatch(/Small backstory that fits everything established[^]*may be invented/);
    expect(PROMPTS.evaluate).toMatch(/also small invented backstory that contradicts no record[^]*backstory=true/);
    expect(PROMPTS.evaluate).toMatch(/recollections whose claim check is unsupported \(a notable past; small compatible backstory is never a violation\)/);
    const x = await setup();
    x.host.addUser('I nap on the bench.');
    x.model.draft('Mira sighs: last time you chased a bag-snatcher, half a street of billboards burned. [B1]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[B1]'), { scene_end: at(1, 9, 40), occurrences: [occ('o1', 'Bag-snatcher chase', 'half a street of billboards burned', { actors: ['mira'], pack_event_id: 'medic-ambush', disposition: 'occurred', backstory: true } as any)].map((o) => ({ ...o, backstory: true })), transitions: [{ op: 'set', entity_id: 'mira', predicate: 'alive', value: false, quote: 'billboards burned', occurrence_ref: 'o1' }] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.model.tasks('draft')).toHaveLength(1);
    const st = x.engine.current!.replay.state;
    const o = [...st.occurrences.values()].find((v) => v.title === 'Bag-snatcher chase')!;
    expect(o.time.hi).toBeLessThan(tick(1, 9, 30));
    expect(o.packEventId).toBeUndefined();
    expect(st.settled.has('medic-ambush')).toBe(false); // a backstory never settles a canonical event
    expect(o.outcome).toEqual([]); // nor changes facts
    // no time given: undated, shown as some time before now — not as lasting the whole year it may be in (live:
    // "last time we went shopping" read D0 00:00 – D61 17:14); story time before day 0 is not clamped to it
    expect(o.undated).toBe(true);
    expect(o.time.lo).toBe(o.time.hi + 1 - 365 * 1440);
    expect(occurrenceTime(o)).toBe(`some time before ${formatTick(o.time.hi)} (when is not given)`);
    expect(occurrenceTime(o, null, 'zh')).toMatch(/之前某时（时间不详）$/);
    expect(x.engine.current!.index.historyView(o.occurrenceId)!.time).toBe(occurrenceTime(o, x.engine.current!.index.world.calendar.origin));
    const n = currentGraph(x.engine.current!.index.pack, st, null, true).nodes.find((v: any) => v.id === o.occurrenceId)!;
    expect([n.tick, n.tickHi, n.when]).toEqual([o.time.hi, o.time.hi, occurrenceTime(o, null, 'zh')]);
    // 重新分析 on a story beat (本局事件) examines again the reply that recorded it: here the reviewer now dates it
    expect(x.engine.occurrenceSources([o.occurrenceId])).toHaveLength(1);
    x.model.on('evaluate', (i) => String(i.candidate).includes('[B1]'), { scene_end: at(1, 9, 40), occurrences: [{ ...occ('o1', 'Bag-snatcher chase', 'half a street of billboards burned', { actors: ['mira'] } as any), backstory: true, time: { lo: { day: 0, minute: 600 }, hi: { day: 0, minute: 660 }, precision: 'approx' } }] });
    expect(await x.engine.reanalyzeOccurrences([o.occurrenceId])).toBe(1);
    const o2 = [...x.engine.current!.replay.state.occurrences.values()].find((v) => v.title === 'Bag-snatcher chase')!;
    expect([o2.undated, o2.time.lo]).toEqual([undefined, tick(0, 10, 0)]);
    await expect(x.engine.reanalyzeOccurrences(['nope'])).rejects.toThrow(/nothing to re-analyse/);
    // a backstory the reply dates is not undated
    x.host.addUser('I ask when.');
    x.model.draft('Mira: an umbrella was lost, early this morning. [B2]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[B2]'), { occurrences: [occ('o1', 'Lost umbrella', 'an umbrella was lost', { actors: ['mira'], backstory: true, time: { lo: { day: 1, minute: 6 * 60 }, hi: { day: 1, minute: 7 * 60 }, precision: 'approx' } } as any)] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect([...x.engine.current!.replay.state.occurrences.values()].find((v) => v.title === 'Lost umbrella')!.undated).toBeUndefined();
  });

  it('PV11 the player character stepping into what others are doing is always the player\'s, whatever the settings (live: 「扇子别乱扇」)', async () => {
    const all = playerVoice(Object.fromEntries(VOICE_KINDS.map((k) => [k, true])));
    expect(gmRulesFor(all)).toMatch(/Always leave to the player, whatever else you may write for them: intervention — the player character interrupting, stopping, preventing, exposing or redirecting a canonical event[^]*let it go on as it would; you may show what the player character notices or suspects/);
    expect(PROMPTS.evaluate).toMatch(/\|intervention — the most committing kind that fits[^]*cutting off or stopping what another character is doing[^]*is intervention; noticing or suspecting it is only a reaction/);
    const x = await setup(Object.fromEntries(VOICE_KINDS.map((k) => [k, true])));
    x.host.addUser('I watch the medic.');
    x.model.draft('"Stop that," you snap, slapping the guard\'s hand away. [PV11a]', 'You watch the medic work. [PV11b]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[PV11a]'), { player_actions: [act('"Stop that," you snap', 'intervention')] });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.engine.lastTrace!.attempts[0].violations.join(' ')).toMatch(/leaves to themselves \(intervention\)/);
    expect(x.model.tasks('evaluate').slice(-1)[0].input.player_voice.player_only).toContain('intervention');
  });

  it('PV9 how an authorized act is done (the spell, its incantation) is the player\'s act even when skills are player-only (live: "走一路烧一路魔法陷阱")', async () => {
    expect(PROMPTS.evaluate).toMatch(/and HOW it is done[^]*the spell, its incantation[^]*Never require the player to have specified such details/);
    expect(PROMPTS.evaluate).toMatch(/an act carrying out what the player wrote — with its means, incantation or exact words — is never a violation/);
    const x = await setup(); // default: skills and combat are left to the player
    x.engine.settings.debug = true; // keeps the non-blocking notes in the trace
    x.host.addUser('我往北走，走一路烧一路魔法陷阱。');
    x.model.draft('她抬起右手。“吾主在火中降临！”银白色的火焰烧过陷阱。 [V20]');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[V20]'), {
      player_actions: [{ quote: '“吾主在火中降临！”银白色的火焰烧过陷阱', authorized_by_quote: '走一路烧一路魔法陷阱', category: 'skills' }],
      violations: [{ code: 'player_voice', quote: '“吾主在火中降临！”', detail: '玩家只写了“走一路烧一路魔法陷阱”，未指定咏唱词；具体咏唱与施术描写属玩家专属的技能类，此处由 GM 代写。', blocking: true }],
    });
    expect(await x.engine.runOperation('normal')).toBe(true);
    expect(x.model.tasks('draft')).toHaveLength(1); // no repair
    expect(x.engine.lastTrace!.attempts[0].warnings!.join(' ')).toMatch(/the player's message authorizes \("走一路烧一路魔法陷阱"\) ignored/);
  });
});
