// AN: 约定 — what someone of the world undertakes for a later time in a reply (src/core/arrangements): read by the
// reviewer, taken by code as a consequence of the ledger, kept to by the days of the world's people; refused, moved,
// called off; whether one with the player character took place decided by code. On the invented school of
// examples/runtime-host (lessons end at 16:00, boarders are in by 19:00; the Lantern Night is Friday 18:00).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, at, makeEngine, tick } from './fake';
import { demoRaw } from './helpers';
import { createGame, type Arranged, type DayOf, type DrawOption, type GameOptions, type HostEntry, type Stretch } from '../../src/core/runtime/api';
import { project, query } from '../../src/core/kernel/kernel';
import { arrange } from '../../src/core/kernel';

/** the example's pack as it ships: its casts say who knows of an event beforehand */
const SHIPPED = readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8');
/** the same with that left out, as a pack that does not say: the engine then has a model judge it (AN7…); AN7j is
 *  about the pack's own word */
const PACK = (() => { const p = JSON.parse(SHIPPED); for (const e of p.events) for (const c of e.cast || []) delete c.foreknown; return JSON.stringify(p); })();
const ME = { name: 'Yui Hara', description: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.' };
type Opt = DrawOption & { place?: string; text?: string; options?: Opt[] };
const STUDENTS = ['sora', 'rei'];
const H = 60;
/** every student would go far (the old mill, two hours and a half) whenever there is time for it */
const student = (_who: string, d: DayOf): Stretch<Opt>[] => [
  { id: 'lessons', from: d.from + 8 * H, to: d.from + 16 * H, options: [{ id: 'class', place: 'school', text: 'in lessons' }] },
  { id: 'afternoon', from: d.from + 16 * H, to: d.from + 19 * H, options: [
    { id: 'stay', weight: 1, options: [{ id: 'study', takes: 30, place: 'school', text: 'studying in the library' }, { id: 'room', takes: 10, place: 'dorm', text: 'in her room' }] },
    { id: 'far', weight: 100000, takes: 150, place: 'old-mill', text: 'out at the old mill' },
  ] },
  { id: 'night', from: d.from + 19 * H, to: d.from + 32 * H, options: [{ id: 'in', place: 'dorm', text: 'in the boarding house' }] },
];
const staff = (who: string, d: DayOf): Stretch<Opt>[] => [{ id: 'duty', from: d.from + 7 * H, to: d.from + 22 * H, options: [{ id: 'post', place: who === 'tobe' ? 'school' : 'dorm' }] }];
const DAYS = { people: [...STUDENTS, 'arai', 'tobe'], of: (who: string, d: DayOf) => (STUDENTS.includes(who) ? student(who, d) : staff(who, d)) };

function game(o: Partial<GameOptions> = {}) {
  const model = new ScriptedModel();
  const saves: string[] = [];
  const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), onSave: (s) => { saves.push(s); }, questionTimeoutMs: 5000, replyTimeoutMs: 5000, days: DAYS, ...o });
  return { g, model, saves };
}
async function begun(o: Partial<GameOptions> = {}, startAt = tick(2, 9, 0)) {
  const x = game(o);
  await x.g.start(PACK, { at: startAt, players: [ME], seed: 'seed-1' });
  x.model.calls.length = 0;
  return x;
}
const T = (t: number) => ({ day: Math.floor(t / 1440), minute: t % 1440 });
const drafts = (x: Awaited<ReturnType<typeof begun>>) => x.model.calls.filter((c) => c.task === 'draft').map((c) => JSON.stringify(c.input));
const SCENE = { place: 'school', with: ['sora'] };
const YES = '[yes] Sora thinks it over. "All right. Five o\'clock, in the hall. I will be there."';
/** the reviewer's reading of YES */
const meet = (me: string, at = tick(2, 17, 0), until: number | null = tick(2, 17, 45)) => ({ arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora'], with: [me], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: T(at), until: until === null ? null : T(until), quote: 'Five o\'clock, in the hall. I will be there.' }], present: ['sora'] });
/** Sora agrees to meet in the hall at five on Wednesday */
async function agreed(o: Partial<GameOptions> = {}) {
  const x = await begun(o);
  const me = x.g.players()[0];
  x.model.draft(YES);
  x.model.on('evaluate', (i) => String(i.candidate).includes('[yes]'), meet(me));
  const turn = await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
  return { ...x, me, turn, id: turn.arranged[0]?.id };
}
const afternoon = (x: { g: ReturnType<typeof createGame> }, who: string, at = tick(2, 17, 10)) => x.g.whereabouts({ who, at });

describe('约定: what people undertake for a later time', () => {
  it('AN1 agreed in a reply: it is kept as said, that person\'s afternoon follows it and nobody else\'s; said again, it is still one', async () => {
    const asked: any[] = [];
    const x = await agreed({ rule: (asks) => { asked.push(...asks); return asks.map(() => ({ ok: true })); } });
    expect(x.turn.arranged).toEqual([{ id: x.id, status: 'made', what: 'Sora meets Yui in the assembly hall', by: ['sora'], to: [x.me, 'hall'], place: 'hall', comes: tick(2, 17, 0), lapses: tick(2, 17, 45), quote: 'Five o\'clock, in the hall. I will be there.' }]);
    // the program was asked before the reply was kept, and gets it back to carry out
    expect(asked).toEqual([{ arrange: x.turn.arranged[0], by: 'reply' }]);
    expect(x.turn.asks).toEqual([{ arrange: x.turn.arranged[0], by: 'reply' }]);
    // her afternoon: free until five (too short now for the mill), in the hall for the meeting, then free again
    expect(afternoon(x, 'sora', tick(2, 16, 20))).toMatchObject({ by: 'draw', from: tick(2, 16, 0), to: tick(2, 17, 0) });
    expect(afternoon(x, 'sora', tick(2, 16, 20)).path).not.toEqual(['far']);
    expect(afternoon(x, 'sora')).toMatchObject({ by: 'commitment', place: 'hall', from: tick(2, 17, 0), to: tick(2, 17, 45), commitment: { id: x.id, what: 'Sora meets Yui in the assembly hall' } });
    expect(afternoon(x, 'sora', tick(2, 18, 0))).toMatchObject({ by: 'draw', from: tick(2, 17, 45), to: tick(2, 19, 0) });
    // nobody else's day, and none of her other days, is touched
    expect(afternoon(x, 'rei').path).toEqual(['far']);
    expect(afternoon(x, 'sora', tick(3, 17, 10)).path).toEqual(['far']);
    expect(x.g.present({ places: ['hall'], at: tick(2, 17, 10) }).map((w) => w.who)).toEqual(['sora']);
    // the next reply: the GM is told what stands, the reviewer too; confirmed in other words, it is not made twice
    x.model.draft('[again] "Five, in the hall," Sora says again. "I said I will be there."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[again]'), { ...meet(x.me), arrangements: [{ ...meet(x.me).arrangements[0], quote: 'I said I will be there.' }] });
    const again = await x.g.say({ id: 'm2', text: 'I ask her whether she will really come.', scene: SCENE });
    expect(again.arranged).toEqual([]);
    expect(again.asks).toEqual([]);
    expect(drafts(x)[1]).toContain('ARRANGED (what people have undertaken');
    expect(drafts(x)[1]).toContain('- D2 17:00 (until D2 17:45): Sora meets Yui in the assembly hall — undertaken by Sora Minami, with Yui Hara, at the assembly hall.');
    expect(x.model.calls.filter((c) => c.task === 'evaluate').at(-1)!.input.arrangements_now).toEqual([{ id: x.id, who: ['sora | Sora Minami'], what: 'Sora meets Yui in the assembly hall', at: 'D2 17:00', time: { day: 2, minute: 1020 }, until: 'D2 17:45' }]);
    // a save carries it
    const y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(afternoon(y, 'sora')).toMatchObject({ by: 'commitment', place: 'hall' });
  });

  it('AN2 refused: by the person (nothing is read, nothing changes), or by the program (the reply is written again without it)', async () => {
    const x = await begun();
    const before = afternoon(x, 'sora').path;
    x.model.draft('[no] Sora shakes her head. "Not today. I have things to do."');
    const no = await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    expect(no.arranged).toEqual([]);
    expect(afternoon(x, 'sora').path).toEqual(before);
    // what the reviewer returns without the words for it in the reply, for a time that is past, or for the player
    // character's own doing, is not taken
    const me = x.g.players()[0];
    x.model.draft('[odd] Sora shrugs. "We will see."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[odd]'), { arrangements: [
      { ...meet(me).arrangements[0], quote: 'I will be there.' },
      { ...meet(me).arrangements[0], quote: 'We will see.', at: T(tick(2, 8, 0)) },
      { ...meet(me).arrangements[0], quote: 'We will see.', who: [me] },
      { ...meet(me).arrangements[0], quote: 'We will see.', at: null },
      { ...meet(me).arrangements[0], quote: 'We will see.', answer: 'open' },
      { ...meet(me).arrangements[0], quote: 'We will see.', answer: undefined },
    ] });
    expect((await x.g.say({ id: 'm2', text: 'I ask again.', scene: SCENE })).arranged).toEqual([]);
    expect(afternoon(x, 'sora').path).toEqual(before);

    // the program knows why it cannot be: the reply is sent back with its reason
    const z = await begun({ rule: (asks) => asks.map((a) => ('arrange' in a && a.arrange.place === 'hall' ? { ok: false, why: 'the assembly hall is locked this week' } : { ok: true })) });
    const zme = z.g.players()[0];
    z.model.draft(YES, '[other] Sora frowns. "The hall is locked this week. Ask me another day."');
    z.model.on('evaluate', (i) => String(i.candidate).includes('[yes]'), meet(zme));
    const turn = await z.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    expect(turn.reply).toContain('[other]');
    expect(turn.arranged).toEqual([]);
    expect(drafts(z)[1]).toContain('Sora Minami undertakes this for D2 17:00 (\\"Five o\'clock, in the hall. I will be there.\\"), and cannot: the assembly hall is locked this week.');
    expect(afternoon(z, 'sora').path).toEqual(['far']);
  });

  it('AN3 moved by agreement, it is the same arrangement at its new time; called off, the afternoon is as it was before anything was agreed', async () => {
    const plain = await begun();
    const untouched = [tick(2, 16, 20), tick(2, 17, 10), tick(2, 18, 20)].map((t) => afternoon(plain, 'sora', t).path.join('/'));
    const x = await agreed();
    x.model.draft('[later] "Make it six instead," Sora says. "Six, in the hall."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[later]'), { arrangements: [{ id: x.id, status: 'changed', answer: 'yes', at: T(tick(2, 18, 0)), quote: 'Six, in the hall.' }], present: ['sora'] });
    const moved = await x.g.say({ id: 'm2', text: 'I ask whether six would do.', scene: SCENE });
    expect(moved.arranged).toEqual([{ id: x.id, status: 'changed', what: 'Sora meets Yui in the assembly hall', by: ['sora'], to: [x.me, 'hall'], place: 'hall', comes: tick(2, 18, 0), lapses: tick(2, 18, 45), quote: 'Six, in the hall.' }]);
    expect(afternoon(x, 'sora', tick(2, 17, 10)).by).toBe('draw');
    expect(afternoon(x, 'sora', tick(2, 18, 10))).toMatchObject({ by: 'commitment', place: 'hall', from: tick(2, 18, 0), to: tick(2, 18, 45) });
    x.model.draft('[off] Sora sighs. "I cannot come after all. Forget it."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[off]'), { arrangements: [{ id: x.id, status: 'called_off', quote: 'I cannot come after all.' }], present: ['sora'] });
    const off = await x.g.say({ id: 'm3', text: 'I tell her about the detention list.', scene: SCENE });
    expect(off.arranged).toMatchObject([{ id: x.id, status: 'called_off' }]);
    expect(off.asks).toEqual([]);
    expect([tick(2, 16, 20), tick(2, 17, 10), tick(2, 18, 20)].map((t) => afternoon(x, 'sora', t).path.join('/'))).toEqual(untouched);
    // time no longer stops for it
    expect((await x.g.advance({ id: 'c1', to: tick(2, 18, 30) })).stopped).toBeUndefined();
    expect(x.g.world()!._state.occurrences.size).toBe(plain.g.world()!._state.occurrences.size);
  });

  it('AN4 its time comes: time stops there; with its people together it takes place, and nothing is made of it afterwards', async () => {
    const x = await agreed();
    const stop = await x.g.advance({ id: 'c1', to: tick(2, 18, 30) });
    expect(stop).toMatchObject({ reached: tick(2, 17, 0), stopped: { why: 'coming', id: x.id, what: 'Sora meets Yui in the assembly hall', by: ['sora'], to: [x.me, 'hall'] } });
    expect(x.g.present({ places: ['hall'] }).map((w) => w.who)).toEqual(['sora']);
    x.model.calls.length = 0;
    x.model.draft('[there] Sora is already by the stage. "You came," she says.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[there]'), { present: ['sora'] });
    const there = await x.g.say({ id: 'm2', text: 'I walk up to her.', scene: { place: 'hall', with: ['sora'] } });
    expect(there.arranged).toEqual([]);
    expect(drafts(x)[0]).toContain('- NOW (until D2 17:45): Sora meets Yui in the assembly hall');
    x.model.draft('[talk] "So what did you want?" Sora asks.');
    await x.g.say({ id: 'm3', text: 'I tell her about the key.', scene: { place: 'hall', with: ['sora'] } });
    expect(drafts(x)[1]).toContain('- UNDER WAY (until D2 17:45): Sora meets Yui in the assembly hall');
    const events = x.g.world()!._state.occurrences.size;
    expect((await x.g.advance({ id: 'c2', to: tick(2, 18, 30) })).stopped).toBeUndefined();
    expect(x.g.world()!._state.occurrences.size).toBe(events);
    expect(afternoon(x, 'sora', tick(2, 18, 20)).by).toBe('draw');
  });

  it('AN5 its time runs out without the player character: she waited, and it is part of what happened — told the same the next day, and after a save', async () => {
    const x = await agreed();
    await x.g.advance({ id: 'c1', to: tick(2, 18, 30) });   // stops at five
    const past = await x.g.advance({ id: 'c2', to: tick(2, 18, 30) });
    expect(past).toMatchObject({ reached: tick(2, 18, 30) });
    expect(past.stopped).toBeUndefined();
    const occ = x.g.world()!._state.occurrences.get(`missed:${x.id}:${tick(2, 17, 0)}`)!;
    expect(occ).toMatchObject({ title: 'Sora Minami waited; Yui Hara did not come', actors: ['sora'], affected: [x.me], locations: ['hall'], time: { lo: tick(2, 17, 45), hi: tick(2, 17, 45) }, visibility: { mode: 'restricted', knower_ids: ['sora', x.me] } });
    // (it is so when its time has run out, and not before: looking back to a minute into it, nobody knows how it ended)
    expect(query.knowsOf(x.g.world()!, 'sora', occ.occurrenceId, tick(2, 17, 1))).toBe(false);
    expect(query.knowsOf(x.g.world()!, 'sora', occ.occurrenceId, tick(2, 17, 45))).toBe(true);
    expect(occ.account).toBe('It was arranged: Sora meets Yui in the assembly hall (D2 17:00). Sora Minami kept to it at the assembly hall until D2 17:45; Yui Hara did not come, and sent no word.');
    // where she was that afternoon stays what it was
    expect(afternoon(x, 'sora')).toMatchObject({ by: 'commitment', place: 'hall' });
    // the next day, in her company, the GM has it; it is not arranged any more
    await x.g.advance({ id: 'c3', to: tick(3, 16, 30) });
    x.model.calls.length = 0;
    x.model.draft('[next] Sora does not look up. "I waited three quarters of an hour."');
    await x.g.say({ id: 'm2', text: 'I say hello to Sora.', scene: SCENE });
    expect(drafts(x)[0]).toContain('Sora Minami waited; Yui Hara did not come');
    expect(drafts(x)[0]).not.toContain('ARRANGED (');
    // advancing again over the same stretch after a restart adds nothing
    const y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect([...y.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toEqual([`missed:${x.id}:${tick(2, 17, 0)}`]);
    expect(await y.g.advance({ id: 'c3', to: tick(3, 16, 30) })).toMatchObject({ reached: tick(3, 16, 30) });
    expect([...y.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toHaveLength(1);
  });

  it('AN5b a program with a map of its own says they came together (no word is spoken there): nobody waited in vain', async () => {
    const x = await agreed();
    await x.g.advance({ id: 'c1', to: tick(2, 18, 30) });   // stops at five
    // the player character walks into the hall, on the program's map: the arrangement, as `say` gave it, with `met`
    const a = x.g.world()!._state.consequences.find((c) => c.id === x.id)!;
    const receipt = { id: 'met-1', entries: [{ type: 'consequence' as const, id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, lapses: a.lapses, met: true }] };
    expect(await x.g.establish(receipt)).toMatchObject({ taken: true });
    expect(await x.g.establish(receipt)).toMatchObject({ taken: false });
    expect(afternoon(x, 'sora', tick(2, 17, 20))).toMatchObject({ by: 'commitment', place: 'hall' });
    const past = await x.g.advance({ id: 'c2', to: tick(2, 18, 30) });
    expect(past).toMatchObject({ reached: tick(2, 18, 30) });
    expect([...x.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toEqual([]);
  });

  it('AN6 she agreed, and could not get there: the program reports it once however often it says so; what was agreed and what happened both stay', async () => {
    const x = await agreed();
    await x.g.advance({ id: 'c1', to: tick(2, 16, 40) });
    const receipt = { id: 'blocked-1', entries: [
      { type: 'event' as const, id: 'sora-blocked', title: 'Sora could not reach the assembly hall: the corridor was closed off', actors: ['sora'], affected: [x.me], places: ['school'], knownTo: ['sora'] },
      { type: 'consequence' as const, id: x.id!, over: true },
    ] };
    await x.g.establish(receipt);
    const size = x.g.record().length, events = x.g.world()!._state.occurrences.size;
    await x.g.establish(receipt);
    expect(x.g.record().length).toBe(size);
    expect(x.g.world()!._state.occurrences.size).toBe(events);
    // she is not in the hall at five, and time does not stop for a meeting that is off
    expect(afternoon(x, 'sora').by).toBe('draw');
    expect((await x.g.advance({ id: 'c2', to: tick(2, 18, 30) })).stopped).toBeUndefined();
    expect([...x.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toEqual([]);
    // the past is not unmade: the record still has the reply in which she agreed, and what stopped her
    expect(x.g.record().filter((r) => r.role !== 'gm').map((r) => r.id)).toEqual(['m1', 'c1', 'blocked-1', 'c2']);
    expect(x.g.record().find((r) => r.role === 'gm')!.text).toContain('[yes]');
    expect(x.g.world()!._state.occurrences.get('sora-blocked')).toMatchObject({ title: 'Sora could not reach the assembly hall: the corridor was closed off' });
    x.model.calls.length = 0;
    x.model.draft('[sorry] "They had the corridor shut," Sora says. "I could not get through."');
    await x.g.say({ id: 'm2', text: 'I ask Sora where she was.', scene: { place: 'dorm', with: ['sora'] } });
    expect(drafts(x)[0]).toContain('Sora could not reach the assembly hall');
  });

  it('AN7 near a fixed event of the story: the Lantern Night has Rei whatever is arranged, so she cannot agree to be elsewhere then; and nobody undertakes two things for one time', async () => {
    const x = await begun({}, tick(4, 9, 0));
    const me = x.g.players()[0];
    const yes = '[rei-yes] Rei nods. "Ten past six in the house. I will come."';
    // she opens the night: she knows of it beforehand (asked once, for her and that event)
    x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }));
    x.model.draft(yes, '[rei-no] Rei shakes her head. "The Lantern Night is at six. After it, at seven, in the house."');
    const gateAt = (t: number, quote: string) => ({ arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(t), until: T(t + 30), quote }], present: ['rei'] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), gateAt(tick(4, 18, 10), 'Ten past six in the house. I will come.'));
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-no]'), gateAt(tick(4, 19, 0), 'After it, at seven, in the house.'));
    const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at ten past six.', scene: { place: 'school', with: ['rei'] } });
    expect(turn.reply).toContain('[rei-no]');
    expect(drafts(x)[1]).toContain('Rei Kanzaki undertakes this for D4 18:10 (\\"Ten past six in the house. I will come.\\"), and cannot: from D4 18:00 to D4 19:00 Rei Kanzaki is at \\"The Lantern Night\\", which takes place whatever is arranged.');
    expect(turn.arranged).toMatchObject([{ status: 'made', by: ['rei'], place: 'dorm', comes: tick(4, 19, 0) }]);
    expect(x.g.whereabouts({ who: 'rei', at: tick(4, 18, 20) })).toMatchObject({ by: 'commitment', place: 'hall', commitment: { id: 'event:lantern-night' } });
    expect(x.g.whereabouts({ who: 'rei', at: tick(4, 19, 10) })).toMatchObject({ by: 'commitment', place: 'dorm' });
    // a second thing for the same time
    x.model.draft('[two] "Seven, in the library, then," Rei says. "I will be there."', '[one] "At seven I am in the house for you," Rei says. "The library can wait."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[two]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: ['sora'], what: 'Rei meets Sora in the library', place: 'school', at: T(tick(4, 19, 10)), until: null, quote: 'I will be there.' }], present: ['rei'] });
    const second = await x.g.say({ id: 'm2', text: 'I tell Rei that Sora wants to see her in the library at seven.', scene: { place: 'school', with: ['rei'] } });
    expect(second.reply).toContain('[one]');
    expect(second.arranged).toEqual([]);
    expect(drafts(x).at(-1)).toContain('and has already undertaken \\"Rei meets Yui in the boarding house\\" for D4 19:00.');
  });

  it('AN8 a game with no days keeps arrangements all the same: the GM is told what stands, time stops for it, and one missed is part of what happened', async () => {
    const x = await agreed({ days: undefined });
    expect(x.turn.arranged).toMatchObject([{ status: 'made', by: ['sora'], place: 'hall', comes: tick(2, 17, 0) }]);
    expect(await x.g.advance({ id: 'c1', to: tick(2, 20, 0) })).toMatchObject({ reached: tick(2, 17, 0), stopped: { why: 'coming', id: x.id } });
    await x.g.advance({ id: 'c2', to: tick(2, 20, 0) });
    expect([...x.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toHaveLength(1);
    const made: Arranged = x.turn.arranged[0];
    expect(made.quote).toBe('Five o\'clock, in the hall. I will be there.');
  });

  it('AN5c a reply that passes over a day and a half, with events of the story settled on the way: the meeting whose time ran out within it is written down as missed', async () => {
    const x = await agreed();
    const end = { lo: T(tick(3, 20, 0)), hi: T(tick(3, 20, 0)), precision: 'minute' };
    x.model.draft('[later] Two days on, in the evening, Yui is alone in the room.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[later]'), { scene_end: end, present: [] });
    await x.g.say({ id: 'm2', text: 'I stay in bed with a cold for two days.', scene: { place: 'dorm', with: [] } });
    expect(x.g.world()!._state.clock.lo).toBe(tick(3, 20, 0));
    expect([...x.g.world()!._state.settled.keys()].length).toBeGreaterThan(0);
    expect([...x.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toEqual([`missed:${x.id}:${tick(2, 17, 0)}`]);
  });

  // ---- what a player character undertakes themselves ----
  const WORD = 'I tell Sora: "I will bring you my notes to the boarding house at eight tonight."';
  /** the reviewer's reading of WORD */
  const word = (me: string, o: Record<string, unknown> = {}) => ({ id: null, status: 'made', answer: 'own', who: [me], with: ['sora'], what: 'Yui brings Sora her notes in the boarding house', place: 'dorm', at: T(tick(2, 20, 0)), until: T(tick(2, 20, 30)), quote: 'I will bring you my notes to the boarding house at eight tonight.', ...o });
  async function gaveWord(o: Partial<GameOptions> = {}) {
    const x = await begun(o);
    const me = x.g.players()[0];
    x.model.draft('[word] Sora shrugs. "If you say so."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[word]'), { arrangements: [word(me)], present: ['sora'] });
    const turn = await x.g.say({ id: 'm1', text: WORD, scene: SCENE });
    return { ...x, me, turn, id: turn.arranged[0]?.id };
  }
  const missedIds = (x: { g: ReturnType<typeof createGame> }) => [...x.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'));

  it('AN11 a player character is held to their word like anyone: what they undertake in the player\'s own words is kept, time stops for it, and when its time runs out without them it is written down that they did not come', async () => {
    const x = await gaveWord();
    expect(x.turn.arranged).toMatchObject([{ status: 'made', by: [x.me], to: ['sora', 'dorm'], place: 'dorm', comes: tick(2, 20, 0), lapses: tick(2, 20, 30), what: 'Yui brings Sora her notes in the boarding house' }]);
    // it is the player character's: nobody of the world goes anywhere for it
    expect(afternoon(x, 'sora', tick(2, 20, 10)).by).toBe('draw');
    expect(await x.g.held({ who: x.me, from: tick(2, 20, 0) })).toMatchObject([{ id: x.id, what: 'Yui brings Sora her notes in the boarding house', place: 'dorm', known: true }]);
    // the GM is told whose it is to keep
    x.model.draft('[later] Sora goes back to her book.');
    await x.g.say({ id: 'm2', text: 'I sit down next to her.', scene: SCENE });
    expect(drafts(x).at(-1)).toContain('- D2 20:00 (until D2 20:30): Yui brings Sora her notes in the boarding house — Yui Hara gave Sora Minami their word for it, at the boarding house. It is the player\'s to keep: nobody does it for Yui Hara.');
    // its time: time stops there, as for anything that comes for the player character
    const stop = await x.g.advance({ id: 'c1', to: tick(2, 22, 0) });
    expect(stop).toMatchObject({ reached: tick(2, 20, 0), stopped: { why: 'coming', id: x.id, by: [x.me], to: ['sora', 'dorm'] } });
    // and it runs out without them
    expect((await x.g.advance({ id: 'c2', to: tick(2, 22, 0) })).stopped).toBeUndefined();
    const occ = x.g.world()!._state.occurrences.get(`missed:${x.id}:${tick(2, 20, 0)}`)!;
    expect(occ).toMatchObject({ title: 'Yui Hara did not keep to it: Yui brings Sora her notes in the boarding house', actors: ['sora'], affected: [x.me], locations: ['dorm'], visibility: { mode: 'restricted', knower_ids: [x.me, 'sora'] } });
    expect(occ.account).toBe('Yui Hara had undertaken, for Sora Minami: Yui brings Sora her notes in the boarding house (D2 20:00). Until D2 20:30 Yui Hara did not come to Sora Minami, and sent no word.');
    // the next day she has it
    await x.g.advance({ id: 'c3', to: tick(3, 16, 30) });
    x.model.calls.length = 0;
    x.model.draft('[next] "You said eight," Sora says.');
    await x.g.say({ id: 'm3', text: 'I say hello to Sora.', scene: SCENE });
    // (told by the world, not left to a search: she knows it, and they have not been together since)
    expect(drafts(x)[0]).toContain('NOT KEPT (arranged with someone here, and it did not take place');
    expect(drafts(x)[0]).toContain('- Yui Hara had undertaken, for Sora Minami: Yui brings Sora her notes in the boarding house (D2 20:00). Until D2 20:30 Yui Hara did not come to Sora Minami, and sent no word.');
    expect(drafts(x)[0]).not.toContain('ARRANGED (');
    // after a restart, advancing over the same stretch adds nothing
    const y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(missedIds(y)).toEqual([`missed:${x.id}:${tick(2, 20, 0)}`]);
  });

  it('AN11b kept: with those it was for in its time it takes place (a reply that has them together, or the program saying so), and nothing is made of it afterwards; called off by the player character\'s word, it is gone', async () => {
    const x = await gaveWord();
    await x.g.advance({ id: 'c1', to: tick(2, 22, 0) });
    x.model.draft('[notes] Sora takes the notes. "Thanks."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[notes]'), { present: ['sora'] });
    await x.g.say({ id: 'm2', text: 'I knock and hand her the notes.', scene: { place: 'dorm', with: ['sora'] } });
    expect(x.g.world()!._state.consequences.filter((c) => c.id === x.id).at(-1)).toMatchObject({ met: true });
    expect((await x.g.advance({ id: 'c2', to: tick(2, 22, 0) })).stopped).toBeUndefined();
    expect(missedIds(x)).toEqual([]);
    // the program says so, on a map of its own
    const y = await gaveWord();
    const a = y.g.world()!._state.consequences.find((c) => c.id === y.id)!;
    await y.g.advance({ id: 'c1', to: tick(2, 22, 0) });
    await y.g.establish({ id: 'kept-1', entries: [{ type: 'consequence', id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, lapses: a.lapses, met: true }] });
    await y.g.advance({ id: 'c2', to: tick(2, 22, 0) });
    expect(missedIds(y)).toEqual([]);
    // taken back in the player's own words before its time
    const z = await gaveWord();
    z.model.draft('[off] "Fine," Sora says.');
    z.model.on('evaluate', (i) => String(i.candidate).includes('[off]'), { arrangements: [{ id: z.id, status: 'called_off', quote: 'I cannot bring the notes tonight after all.' }], present: ['sora'] });
    const off = await z.g.say({ id: 'm2', text: 'I tell Sora: "I cannot bring the notes tonight after all."', scene: SCENE });
    expect(off.arranged).toMatchObject([{ id: z.id, status: 'called_off' }]);
    expect((await z.g.advance({ id: 'c1', to: tick(2, 22, 0) })).stopped).toBeUndefined();
    expect(missedIds(z)).toEqual([]);
  });

  it('AN11c only the player\'s own words make it, and what is asked of someone is not also undertaken apart from them', async () => {
    const x = await begun();
    const me = x.g.players()[0];
    // the words are the reply's, not the player's: not taken
    x.model.draft('[echo] "You will bring them at eight, then," Sora says.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[echo]'), { arrangements: [word(me, { quote: 'You will bring them at eight, then' })], present: ['sora'] });
    expect((await x.g.say({ id: 'm1', text: 'I talk with Sora about the notes.', scene: SCENE })).arranged).toEqual([]);
    // a request read twice: as asked of Sora (who does not say yes) and as undertaken by the player character
    x.model.draft('[hm] "At eight? What for?" Sora asks.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[hm]'), { arrangements: [
      { id: null, status: 'made', answer: 'open', who: ['sora'], with: [me], what: 'Sora meets Yui in the boarding house', place: 'dorm', at: T(tick(2, 20, 0)), until: null, quote: '' },
      word(me, { what: 'Yui meets Sora in the boarding house', quote: 'Meet me in the boarding house at eight?' })], present: ['sora'] });
    expect((await x.g.say({ id: 'm2', text: 'I ask Sora: "Meet me in the boarding house at eight?"', scene: SCENE })).arranged).toEqual([]);
    expect(x.g.world()!._state.consequences).toEqual([]);
    // she says yes, and the reading names the player character beside her: one arrangement, hers, with the player character in it
    x.model.draft('[both] "Eight, in the house. I will be there," Sora says.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[both]'), { arrangements: [
      { id: null, status: 'made', answer: 'yes', who: ['sora', me], with: [], what: 'Sora and Yui meet in the boarding house', place: 'dorm', at: T(tick(2, 20, 0)), until: T(tick(2, 20, 30)), quote: 'Eight, in the house. I will be there' },
      word(me, { what: 'Yui meets Sora in the boarding house', quote: 'Eight it is, I will be there.' })], present: ['sora'] });
    const both = await x.g.say({ id: 'm3', text: 'I tell Sora: "Eight it is, I will be there."', scene: SCENE });
    expect(both.arranged).toMatchObject([{ by: ['sora'], to: [me, 'dorm'], comes: tick(2, 20, 0) }]);
    expect(both.arranged).toHaveLength(1);
    // said once more on her own, it is the one that stands
    x.model.draft('[again] Sora nods.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[again]'), { arrangements: [word(me, { answer: 'yes', quote: 'I will be at the house at eight, promise.' })], present: ['sora'] });
    expect((await x.g.say({ id: 'm4', text: 'I say: "I will be at the house at eight, promise."', scene: SCENE })).arranged).toEqual([]);
    await x.g.advance({ id: 'c1', to: tick(2, 22, 0) });
    await x.g.advance({ id: 'c2', to: tick(2, 22, 0) });
    expect(missedIds(x)).toHaveLength(1);
    expect(x.g.world()!._state.occurrences.get(missedIds(x)[0])!.title).toBe('Sora Minami waited; Yui Hara did not come');
  });

  it('AN11d nobody was let down who was not there to be: one a fixed event of the story had then, one who had died; and a program\'s own entries count the same', async () => {
    // a program establishes the word given, to Rei for the hour of the Lantern Night and to Sora
    const x = await begun({}, tick(4, 9, 0));
    const me = x.g.players()[0];
    x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }));
    const given = (who: string) => ({ type: 'consequence' as const, id: `word-${who}`, what: `Yui brings ${who} the key`, by: [me], to: [who, 'dorm'], comes: tick(4, 18, 10), lapses: tick(4, 18, 40) });
    await x.g.establish({ id: 'e1', entries: [given('rei'), given('sora')] });
    const stop = await x.g.advance({ id: 'c1', to: tick(4, 21, 0) });
    expect(stop).toMatchObject({ reached: tick(4, 18, 10), stopped: { why: 'coming', by: [me] } });
    await x.g.advance({ id: 'c2', to: tick(4, 21, 0) });
    expect(missedIds(x)).toEqual([`missed:word-sora:${tick(4, 18, 10)}`]);
    expect(x.g.world()!._state.occurrences.get(missedIds(x)[0])).toMatchObject({ actors: ['sora'], affected: [me] });
    // and one who died before its time
    const y = await begun({}, tick(4, 9, 0));
    const me2 = y.g.players()[0];
    await y.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'word-sora', what: 'Yui brings Sora the key', by: [me2], to: ['sora', 'dorm'], comes: tick(4, 12, 0), lapses: tick(4, 12, 30) }] });
    await y.g.establish({ id: 'e2', entries: [{ type: 'facts', note: 'Sora dies', changes: [{ entity: 'sora', predicate: 'alive', set: false }] }] });
    await y.g.advance({ id: 'c1', to: tick(4, 13, 0) });
    await y.g.advance({ id: 'c2', to: tick(4, 13, 0) });
    expect(missedIds(y)).toEqual([]);
  });

  it('AN7h a program that decides by itself what its people do asks the same rule before it offers them to agree: what has her then, and whether she knows', async () => {
    const x = await begun({}, tick(4, 9, 0));
    const me = x.g.players()[0];
    x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }));
    // free at five; at ten past six the Lantern Night has her, and she knows (the model is asked once, for her and that event)
    expect(await x.g.held({ who: 'rei', from: tick(4, 17, 0), to: tick(4, 17, 30) })).toEqual([]);
    expect(x.model.calls).toEqual([]);
    const night = await x.g.held({ who: 'rei', from: tick(4, 18, 10), to: tick(4, 18, 40) });
    expect(night).toEqual([{ id: 'event:lantern-night', from: tick(4, 18, 0), to: tick(4, 19, 0), what: 'The Lantern Night', place: 'hall', firm: true, known: true }]);
    expect(await x.g.held({ who: 'rei', from: tick(4, 18, 30) })).toMatchObject([{ id: 'event:lantern-night', known: true }]);
    expect(x.model.calls.map((c) => c.task)).toEqual(['foreknow']);
    // the answer is kept with the game: a game continued from its save does not ask again
    const y = game();
    y.model.on('foreknow', null, () => { throw new Error('asked again'); });
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(await y.g.held({ who: 'rei', from: tick(4, 18, 10) })).toMatchObject([{ id: 'event:lantern-night', known: true }]);
    // nobody else is held by it
    expect(await x.g.held({ who: 'sora', from: tick(4, 18, 10) })).toEqual([]);
    // what she undertook before has her too, and she knows: the program said so itself (no reply, no review)
    await x.g.establish({ id: 'agree', entries: [{ type: 'consequence', id: 'meet-rei', what: 'Rei meets Yui in the boarding house', by: ['rei'], to: [me, 'dorm'], comes: tick(4, 19, 0), lapses: tick(4, 19, 30) }] });
    expect(await x.g.held({ who: 'rei', from: tick(4, 19, 10), to: tick(4, 19, 40) })).toEqual([{ id: 'meet-rei', from: tick(4, 19, 0), to: tick(4, 19, 30), what: 'Rei meets Yui in the boarding house', place: 'dorm', made: tick(4, 9, 0), known: true }]);
    // across both: what cannot be otherwise first
    expect((await x.g.held({ who: 'rei', from: tick(4, 18, 30), to: tick(4, 19, 10) })).map((h) => [h.id, h.known])).toEqual([['event:lantern-night', true], ['meet-rei', true]]);
    await expect(x.g.held({ who: 'ghost', from: tick(4, 18, 0) })).rejects.toThrow(/unknown entity "ghost"/);
    await expect(x.g.held({ who: 'rei', from: tick(4, 18, 0), to: tick(4, 17, 0) })).rejects.toThrow(/a later one/);
  });

  it('AN7i how far ahead she knows, asked by a program: held and not known days ahead, known when the day has come; with no days told the event has her all the same; no answer is no verdict', async () => {
    // known from the day before only: on Wednesday she does not know of Friday's night; on Friday morning she does
    const x = await begun({}, tick(2, 9, 0));
    x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'day', how: 'told the evening before' })) }));
    expect(await x.g.held({ who: 'rei', from: tick(4, 18, 10) })).toMatchObject([{ id: 'event:lantern-night', firm: true, known: false }]);
    await x.g.advance({ id: 'c1', to: tick(4, 9, 0) });
    expect(await x.g.held({ who: 'rei', from: tick(4, 18, 10) })).toMatchObject([{ id: 'event:lantern-night', firm: true, known: true }]);
    expect(x.model.calls.filter((c) => c.task === 'foreknow')).toHaveLength(1);
    // it comes on her without warning: held, and never known beforehand
    const z = await begun({}, tick(4, 17, 50));
    z.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: false, how: 'comes without warning' })) }));
    expect(await z.g.held({ who: 'rei', from: tick(4, 18, 10) })).toMatchObject([{ id: 'event:lantern-night', known: false }]);
    // a program that tells no days: the fixed event has her by its own time
    const n = await begun({ days: undefined }, tick(4, 9, 0));
    n.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }));
    expect(await n.g.held({ who: 'rei', from: tick(4, 18, 10) })).toMatchObject([{ id: 'event:lantern-night', firm: true, known: true }]);
    expect(await n.g.held({ who: 'rei', from: tick(4, 16, 0), to: tick(4, 17, 0) })).toEqual([]);
    // the model gives no answer: the call fails (nothing is taken for "does not know"), and the same call again asks again
    const f = await begun({}, tick(4, 9, 0));
    let fail = true;
    f.model.on('foreknow', null, (i: any) => { if (fail) throw new Error('no answer'); return { judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }; });
    await expect(f.g.held({ who: 'rei', from: tick(4, 18, 10) })).rejects.toMatchObject({ kind: 'provider_failure' });
    fail = false;
    expect(await f.g.held({ who: 'rei', from: tick(4, 18, 10) })).toMatchObject([{ known: true }]);
  });

  it('AN7j the pack says who knows of a fixed event beforehand: nothing is asked of a model, for a program\'s question and for a reply alike', async () => {
    const packSaying = (foreknown: string) => { const p = JSON.parse(PACK); p.events.find((e: any) => e.id === 'lantern-night').cast[0].foreknown = foreknown; return JSON.stringify(p); };
    const on = async (foreknown: string, startAt: number) => { const x = game(); await x.g.start(packSaying(foreknown), { at: startAt, players: [ME], seed: 'seed-1' }); x.model.calls.length = 0; return x; };
    const evening = { who: 'rei', from: tick(4, 18, 10), to: tick(4, 18, 40) };
    // she opens it: known days ahead
    const x = await on('long', tick(2, 9, 0));
    expect(await x.g.held(evening)).toMatchObject([{ id: 'event:lantern-night', firm: true, known: true }]);
    // from the day before: not on Wednesday, on Friday morning
    const y = await on('day', tick(2, 9, 0));
    expect(await y.g.held(evening)).toMatchObject([{ id: 'event:lantern-night', known: false }]);
    await y.g.advance({ id: 'c1', to: tick(4, 9, 0) });
    expect(await y.g.held(evening)).toMatchObject([{ known: true }]);
    // it comes on her without warning
    const z = await on('none', tick(4, 9, 0));
    expect(await z.g.held(evening)).toMatchObject([{ id: 'event:lantern-night', known: false }]);
    for (const g of [x, y, z]) expect(g.model.calls.filter((c) => c.task === 'foreknow')).toEqual([]);
    expect(JSON.parse(x.saves.at(-1)!).campaign?.foreknowledge ?? {}).toEqual({});
    // a reply in which she agrees all the same is sent back, with no question about it either
    const me = x.g.players()[0];
    await x.g.advance({ id: 'c1', to: tick(4, 9, 0) });
    x.model.calls.length = 0;
    x.model.draft('[rei-yes] Rei nods. "Ten past six in the house. I will come."', '[rei-no] Rei shakes her head. "The Lantern Night is at six."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six in the house. I will come.' }], present: ['rei'] });
    const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at ten past six.', scene: { place: 'school', with: ['rei'] } });
    expect(turn.reply).toContain('[rei-no]');
    expect(x.model.calls.filter((c) => c.task === 'foreknow')).toEqual([]);
    // the example's pack as it ships says it for Rei: known days ahead, nothing asked
    const w = game();
    await w.g.start(SHIPPED, { at: tick(2, 9, 0), players: [ME], seed: 'seed-1' });
    expect(await w.g.held(evening)).toMatchObject([{ id: 'event:lantern-night', known: true }]);
    expect(w.model.calls.filter((c) => c.task === 'foreknow')).toEqual([]);
    // a value the format does not know is refused when the pack is read
    await expect(game().g.start(packSaying('always'), { at: tick(2, 9, 0), players: [ME] })).rejects.toMatchObject({ kind: 'invalid_pack' });
  });

  it('AN7b a fixed event she does not see coming: she agrees in good faith; when the hour comes the event has her, and it is written down who did not come and why', async () => {
    for (const days of [true, false]) {
      const x = await begun(days ? {} : { days: undefined }, tick(4, 9, 0));
      const me = x.g.players()[0];
      x.model.draft('[rei-yes] Rei nods. "Ten past six in the house. I will come."');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six in the house. I will come.' }], present: ['rei'] });
      x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: false, how: 'comes without warning' })) }));
      const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at ten past six.', scene: { place: 'school', with: ['rei'] } });
      expect(turn.reply).toContain('[rei-yes]');
      expect(turn.arranged).toMatchObject([{ status: 'made', by: ['rei'], comes: tick(4, 18, 10) }]);
      const asked = x.model.calls.filter((c) => c.task === 'foreknow');
      expect(asked).toHaveLength(1);
      expect(asked[0].input.pairs).toMatchObject([{ person: 'Rei Kanzaki', event: 'The Lantern Night' }]);
      // the event has her all the same (where the program tells days, her day shows it)
      if (days) expect(x.g.whereabouts({ who: 'rei', at: tick(4, 18, 20) })).toMatchObject({ by: 'commitment', place: 'hall', commitment: { id: 'event:lantern-night' } });
      // the time is stopped at for the player character; she goes on, the night takes place, and the meeting did not
      const stop = await x.g.advance({ id: 't1', to: tick(4, 20, 0) });
      const end = stop.stopped ? await x.g.advance({ id: 't2', to: tick(4, 20, 0) }) : stop;
      expect(end.now).toBe(tick(4, 20, 0));
      const missed = [...x.g.world()!._state.occurrences.values()].filter((o: any) => String(o.occurrenceId).startsWith('missed:')) as any[];
      // (the world's account says why, and that is hers to know; the player character has that she did not come)
      expect(missed).toHaveLength(2);
      expect(missed[0].title).toBe('Rei Kanzaki did not come: Rei meets Yui in the boarding house');
      expect(missed[0].account).toContain('It did not take place. Rei Kanzaki did not come: at that time Rei Kanzaki was at "The Lantern Night".');
      expect(missed[0]).toMatchObject({ actors: ['rei'], visibility: { knower_ids: ['rei'] } });
      expect(missed[1].occurrenceId).toBe(`${missed[0].occurrenceId}:${me}`);
      expect(missed[1]).toMatchObject({ title: missed[0].title, actors: [], visibility: { knower_ids: [me] } });
      expect(missed[1].account).toContain('It did not take place. Rei Kanzaki did not come. Rei Kanzaki sent no word beforehand.');
      expect(missed[1].account).not.toContain('Lantern');
      // asked once: a second reading of the same pair asks nothing
      x.model.draft('[again] "I said I would come," Rei says.');
      await x.g.say({ id: 'm2', text: 'I ask her again.', scene: { place: 'school', with: ['rei'] } });
      expect(x.model.calls.filter((c) => c.task === 'foreknow')).toHaveLength(1);
    }
  });

  it('AN7c with no days told by the program, a fixed event she knows of has her all the same', async () => {
    const x = await begun({ days: undefined }, tick(4, 9, 0));
    const me = x.g.players()[0];
    x.model.draft('[rei-yes] Rei nods. "Ten past six in the house. I will come."', '[rei-no] Rei shakes her head. "The Lantern Night is at six. I cannot."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six in the house. I will come.' }], present: ['rei'] });
    x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }));
    const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at ten past six.', scene: { place: 'school', with: ['rei'] } });
    expect(turn.reply).toContain('[rei-no]');
    expect(turn.arranged).toEqual([]);
    expect(drafts(x)[1]).toContain('and cannot: from D4 18:00 to D4 21:00 Rei Kanzaki is at \\"The Lantern Night\\", which takes place whatever is arranged.');
  });

  it('AN7d how far ahead she knows: what she knows of only as it comes about, or from the day before, does not stop a meeting agreed days ahead; a judgement with no word on it is asked again', async () => {
    const ask = async (ahead: string | null, now: number) => {
      const x = await begun({ days: undefined }, now);
      const me = x.g.players()[0];
      x.model.draft('[rei-yes] Rei nods. "Ten past six on Friday, in the house. I will come."', '[rei-no] Rei shakes her head. "I cannot, that evening."');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six on Friday, in the house. I will come.' }], present: ['rei'] });
      x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ...(ahead ? { ahead } : {}), how: 'x' })) }));
      const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house on Friday at ten past six.', scene: { place: 'school', with: ['rei'] } });
      return { x, kept: turn.arranged.length === 1 };
    };
    // two days before: only what stands days ahead stops her
    expect((await ask('long', tick(2, 9, 0))).kept).toBe(false);
    expect((await ask('day', tick(2, 9, 0))).kept).toBe(true);
    expect((await ask('moment', tick(2, 9, 0))).kept).toBe(true);
    // that morning: what she knows from the day before does; what comes about only then still does not
    expect((await ask('day', tick(4, 9, 0))).kept).toBe(false);
    expect((await ask('moment', tick(4, 9, 0))).kept).toBe(true);
    // within the scene before it she knows
    expect((await ask('moment', tick(4, 17, 0))).kept).toBe(false);
    // an answer that says she knows and not from when: taken as only as it comes about
    const none = await ask(null, tick(2, 9, 0));
    expect(none.kept).toBe(true);
    const fore = (g: typeof none.x.g) => (JSON.stringify(JSON.parse(g.saved()!)).match(/"foreknowledge":(\{[^}]*\}\})/) || [])[1];
    expect(JSON.parse(fore(none.x.g)!)).toEqual({ 'lantern-night|rei': { knows: true, how: 'x', ahead: 'moment' } });
    // a judgement kept from before this was asked (knows, no word on how far ahead) is asked again
    const old = game({ days: undefined });
    await old.g.resume(PACK, none.x.g.saved()!.replace(/("lantern-night\|rei":\{[^}]*?),"ahead":"moment"/, '$1'));
    expect(JSON.parse(fore(old.g)!)).toEqual({ 'lantern-night|rei': { knows: true, how: 'x' } });
    old.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'long', how: 'her duty' })) }));
    old.model.draft('[rei-yes2] Rei nods. "Twenty past six on Friday, by the gate. I will come."', '[rei-no2] Rei shakes her head. "The Lantern Night. I cannot."');
    old.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes2]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [old.g.players()[0]], what: 'Rei meets Yui by the gate', place: 'school', at: T(tick(4, 18, 20)), until: T(tick(4, 18, 50)), quote: 'Twenty past six on Friday, by the gate. I will come.' }], present: ['rei'] });
    const again = await old.g.say({ id: 'm2', text: 'I ask Rei once more, by the gate this time.', scene: { place: 'school', with: ['rei'] } });
    expect(again.reply).toContain('[rei-no2]');
    expect(JSON.parse(fore(old.g)!)).toEqual({ 'lantern-night|rei': { knows: true, how: 'her duty', ahead: 'long' } });
  });

  it('AN7e when the hour comes and a fixed event has her, the narrator and the reviewer are told she does not come; before that, only once she knows it herself', async () => {
    for (const days of [true, false]) {
      // she could not see it coming: nothing is said of it until the hour
      const x = await begun(days ? {} : { days: undefined }, tick(4, 9, 0));
      const me = x.g.players()[0];
      const made = { id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six in the house. I will come.' };
      x.model.draft('[rei-yes] Rei nods. "Ten past six in the house. I will come."');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [made], present: ['rei'] });
      x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: false, how: 'comes without warning' })) }));
      await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at ten past six.', scene: { place: 'school', with: ['rei'] } });
      x.model.draft('[later] Rei goes back to her notes.');
      await x.g.say({ id: 'm2', text: 'I thank her.', scene: { place: 'school', with: ['rei'] } });
      expect(drafts(x).at(-1)).toContain('Rei meets Yui in the boarding house');
      expect(drafts(x).at(-1)).not.toContain('cannot be kept');
      expect(drafts(x).at(-1)).not.toContain('DOES NOT COME');
      let at = await x.g.advance({ id: 't1', to: tick(4, 18, 15) });
      if (at.now < tick(4, 18, 10)) at = await x.g.advance({ id: 't2', to: tick(4, 18, 15) });
      expect(at.now).toBeGreaterThanOrEqual(tick(4, 18, 10));
      x.model.calls.length = 0;
      x.model.draft('[alone] The hall of the boarding house is empty. Nobody comes.');
      await x.g.say({ id: 'm3', text: 'I wait for Rei in the hall of the boarding house.', scene: { place: 'dorm', with: [] } });
      // (the program said who is in the scene, and it is not her: that she does not come is told; where the world has her is not — nobody there knows it)
      expect(drafts(x)[0]).toContain('Rei Kanzaki DOES NOT COME and is not there; why is not told here, and nobody in this scene knows it. No word of it was sent, unless the story so far tells of one.');
      expect(drafts(x)[0]).not.toContain('Rei Kanzaki is at');
      const seen = x.model.calls.find((c) => c.task === 'evaluate')!.input.arrangements_now;
      // (and the review is given the same: what it writes of a problem goes back to whoever writes the reply)
      expect(seen).toMatchObject([{ what: 'Rei meets Yui in the boarding house', not_coming: ['Rei Kanzaki: does not come; why is not known in this scene'] }]);
      expect(JSON.stringify(seen)).not.toContain('Lantern Night');
    }
    // the player writes that nobody came: that is the world's own doing here, not what the message made so (live: a
    // reply that showed Mikoto kept away by the fight was sent back three times). The reviewer says which arrangement
    // the statement is about; whether someone does not come to it is the code's.
    for (const about of ['hers', 'another']) {
      const x = await begun({ days: undefined }, tick(4, 9, 0));
      const me = x.g.players()[0];
      x.model.draft('[rei-yes] Rei nods. "Ten past six in the house. I will come."');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six in the house. I will come.' }], present: ['rei'] });
      x.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: false, how: 'comes without warning' })) }));
      const made = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at ten past six.', scene: { place: 'school', with: ['rei'] } });
      const id = about === 'hers' ? made.arranged[0].id : 'arr.0000000000';
      let at = await x.g.advance({ id: 't1', to: tick(4, 18, 15) });
      if (at.now < tick(4, 18, 10)) at = await x.g.advance({ id: 't2', to: tick(4, 18, 15) });
      x.model.on('extract_user', (i) => String(i.message).includes('Nobody comes'), { statements: [{ kind: 'asserted_fact', quote: 'Nobody comes', summary: 'Nobody comes', entities: [], facts: [], event_id: null, time: null, ambiguous: false }] });
      x.model.draft('[empty] The hall of the boarding house stays empty; Rei does not come.', '[open] The hall of the boarding house is quiet.');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[empty]'), { asserted_checks: [{ n: 1, shown_so: true, by_attempt: false, already: false, not_coming: id, quote: 'Rei does not come' }] });
      const turn = await x.g.say({ id: 'm3', text: 'I wait in the hall of the boarding house. Nobody comes.', scene: { place: 'dorm', with: [] } });
      expect(turn.reply).toContain(about === 'hers' ? '[empty]' : '[open]');
    }
    // she comes to know of it the day before: two days ahead she agrees, and on the day she says she cannot
    const y = await begun({ days: undefined }, tick(2, 9, 0));
    const me = y.g.players()[0];
    y.model.draft('[rei-yes] Rei nods. "Ten past six on Friday, in the house. I will come."');
    y.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(tick(4, 18, 10)), until: T(tick(4, 18, 40)), quote: 'Ten past six on Friday, in the house. I will come.' }], present: ['rei'] });
    y.model.on('foreknow', null, (i: any) => ({ judgements: i.pairs.map((p: any) => ({ id: p.id, knows: true, ahead: 'day', how: 'told the evening before' })) }));
    await y.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house on Friday at ten past six.', scene: { place: 'school', with: ['rei'] } });
    y.model.draft('[later] Rei goes back to her notes.');
    await y.g.say({ id: 'm2', text: 'I thank her.', scene: { place: 'school', with: ['rei'] } });
    expect(drafts(y).at(-1)).not.toContain('cannot be kept');
    let at = await y.g.advance({ id: 't1', to: tick(4, 9, 0) });
    for (let n = 2; at.now < tick(4, 9, 0) && n < 6; n++) at = await y.g.advance({ id: `t${n}`, to: tick(4, 9, 0) });
    expect(at.now).toBe(tick(4, 9, 0));
    y.model.draft('[morning] Rei looks up.');
    await y.g.say({ id: 'm3', text: 'I say good morning to Rei.', scene: { place: 'school', with: ['rei'] } });
    expect(drafts(y).at(-1)).toContain('Rei Kanzaki knows by now that this cannot be kept (from D4 18:00 to D4 21:00 Rei Kanzaki is at \\"The Lantern Night\\", which takes place whatever is arranged), and says so at the first chance.');
  });

  it('AN9b taken back by the player before it was answered: "okay, off it is" is no yes, even when the request about what is open reads one', async () => {
    const x = await begun();
    const me = x.g.players()[0];
    const open = { ...meet(me).arrangements[0], answer: 'open', quote: '' };
    x.model.draft('[back] Sora frowns. "At five? In the hall? What did you find?"');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[back]'), { arrangements: [open], present: ['sora'] });
    await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    // the review reads the calling off (of something that never stood: its id is nothing known); the request reads a yes
    x.model.draft('[off] Sora shrugs. "Okay," she says. "Off it is."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[off]'), { arrangements: [{ id: 'arr_occ_3d357bbc', status: 'called_off', answer: 'no', who: ['sora'], with: [me], what: 'Yui and Sora meet in the hall', place: 'hall', at: { day: 2, minute: 1020 }, until: null, quote: 'I tell Sora I cannot come after all; it is off.' }], present: ['sora'] });
    x.model.on('proposal_answer', (i) => String(i.reply).includes('[off]'), (i: any) => ({ answers: [{ id: i.open[0].id, answer: 'yes', quote: '"Okay," she says. "Off it is."', at: null }] }));
    const second = await x.g.say({ id: 'm2', text: 'I tell Sora I cannot come after all; it is off.', scene: SCENE });
    expect(second.arranged).toEqual([]);
    expect(afternoon(x, 'sora').path).toEqual(['far']);
    // and it is answered: nothing is open, nothing is asked again
    x.model.draft('[end] Sora goes back to her book.');
    await x.g.say({ id: 'm3', text: 'I thank her.', scene: SCENE });
    expect(x.model.calls.filter((c) => c.task === 'proposal_answer')).toHaveLength(1);
  });

  it('AN9c the yes to what was open, read a second time by the review as something new: the same words make one arrangement', async () => {
    const x = await begun();
    const me = x.g.players()[0];
    const open = { ...meet(me).arrangements[0], answer: 'open', quote: '' };
    x.model.draft('[back] Sora frowns. "At five? In the hall? What did you find?"');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[back]'), { arrangements: [open], present: ['sora'] });
    await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    // the review is not told what was open: it takes the yes for a new meeting, at the boarding house, on another day
    x.model.draft('[door] Sora decides. "Fine. Five, by the side door. If Tobe is about, we wait him out."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[door]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora'], with: [me], what: 'Sora meets Yui by the side door of the boarding house', place: 'dorm', at: { day: 3, minute: 1020 }, until: { day: 3, minute: 1080 }, quote: '"Fine. Five, by the side door."' }], present: ['sora'] });
    x.model.on('proposal_answer', (i) => String(i.reply).includes('[door]'), (i: any) => ({ answers: [{ id: i.open[0].id, answer: 'yes', quote: '"Fine. Five, by the side door. If Tobe is about, we wait him out."', at: null }] }));
    const second = await x.g.say({ id: 'm2', text: 'I tell her I waited for her to open it.', scene: SCENE });
    expect(second.arranged).toMatchObject([{ status: 'made', by: ['sora'], place: 'hall', comes: tick(2, 17, 0), what: 'Sora meets Yui in the assembly hall' }]);
    expect(second.arranged).toHaveLength(1);
  });

  it('AN9 asked back first, yes two messages later: what was proposed is kept while they are together, and the yes — which repeats neither time nor place — makes it', async () => {
    const x = await begun();
    const me = x.g.players()[0];
    const open = { ...meet(me).arrangements[0], answer: 'open', quote: '' };
    x.model.draft('[back] Sora frowns. "At five? In the hall? What did you find?"');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[back]'), { arrangements: [open], present: ['sora'] });
    const first = await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    expect(first.arranged).toEqual([]);
    expect(afternoon(x, 'sora').path).toEqual(['far']);
    // with the next reply it is asked, by its own request, whether what is open is answered now; she still has not
    x.model.draft('[more] "A tin under the floor," Sora repeats. "Whose?"');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[more]'), { present: ['sora'] });
    await x.g.say({ id: 'm2', text: 'I tell her about the tin under the floorboard.', scene: SCENE });
    const asked = x.model.calls.filter((c) => c.task === 'proposal_answer');
    expect(asked).toHaveLength(1);
    const told = asked[0].input.open;
    expect(told).toMatchObject([{ who: ['sora | Sora Minami'], what: 'Sora meets Yui in the assembly hall', at: 'D2 17:00', place: 'hall' }]);
    expect(asked[0].input).toMatchObject({ player_message: 'I tell her about the tin under the floorboard.', reply: '[more] "A tin under the floor," Sora repeats. "Whose?"', current_time: { day: 2, minute: 540 } });
    // the yes names nothing: by the id of what was open
    x.model.draft('[fine] Sora closes her book. "Fine. I will come."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[fine]'), { present: ['sora'] });
    x.model.on('proposal_answer', (i) => String(i.reply).includes('[fine]'), { answers: [{ id: told[0].id, answer: 'yes', quote: 'Fine. I will come.', at: null }] });
    const third = await x.g.say({ id: 'm3', text: 'I tell her I do not know whose it is; that is why I want her there.', scene: SCENE });
    expect(third.arranged).toMatchObject([{ status: 'made', by: ['sora'], to: [me, 'hall'], place: 'hall', comes: tick(2, 17, 0), lapses: tick(2, 17, 45), what: 'Sora meets Yui in the assembly hall', quote: 'Fine. I will come.' }]);
    expect(afternoon(x, 'sora')).toMatchObject({ by: 'commitment', place: 'hall' });
    // nothing is open any more: nothing is asked
    x.model.draft('[end] Sora goes back to her book.');
    await x.g.say({ id: 'm4', text: 'I thank her.', scene: SCENE });
    expect(x.model.calls.filter((c) => c.task === 'proposal_answer')).toHaveLength(2);

    // a yes the review itself reads, which gives neither id nor time, finds the one thing open with her; a no by the
    // request ends it, and a yes with another time moves it; and it does not outlast the conversation: once she is
    // no longer with the player character nothing is open
    for (const [answer, taken] of [['yes', 1], ['no', 0]] as const) {
      const y = await begun();
      const yme = y.g.players()[0];
      y.model.draft('[back] Sora frowns. "At five? In the hall? What did you find?"', '[ans] Sora shrugs. "If you say so."');
      y.model.on('evaluate', (i) => String(i.candidate).includes('[back]'), { arrangements: [{ ...meet(yme).arrangements[0], answer: 'open', quote: '' }], present: ['sora'] });
      y.model.on('evaluate', (i) => String(i.candidate).includes('[ans]'), { arrangements: [{ id: null, answer, who: ['sora'], what: 'Sora will come', at: null, quote: 'If you say so.' }], present: ['sora'] });
      await y.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
      const r = await y.g.say({ id: 'm2', text: 'I ask her to trust me.', scene: SCENE });
      expect(r.arranged.map((a) => [a.comes, a.place])).toEqual(taken ? [[tick(2, 17, 0), 'hall']] : []);
    }
    for (const [answer, at, taken] of [['no', null, []], ['yes', T(tick(2, 18, 0)), [[tick(2, 18, 0), 'hall']]]] as const) {
      const y = await begun();
      const yme = y.g.players()[0];
      y.model.draft('[back] Sora frowns. "At five? In the hall? What did you find?"', '[ans] Sora shrugs. "If you say so."', '[after] Sora yawns.');
      y.model.on('evaluate', (i) => String(i.candidate).includes('[back]'), { arrangements: [{ ...meet(yme).arrangements[0], answer: 'open', quote: '' }], present: ['sora'] });
      y.model.on('proposal_answer', (i) => String(i.reply).includes('[ans]'), (i) => ({ answers: [{ id: i.open[0].id, answer, quote: 'If you say so.', at }] }));
      await y.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
      const r = await y.g.say({ id: 'm2', text: 'I ask her to trust me.', scene: SCENE });
      expect(r.arranged.map((a) => [a.comes, a.place])).toEqual(taken);
      await y.g.say({ id: 'm3', text: 'I say good night.', scene: SCENE });
      expect(y.model.calls.filter((c) => c.task === 'proposal_answer')).toHaveLength(1);
    }
    const z = await begun();
    const zme = z.g.players()[0];
    z.model.draft('[back] Sora frowns. "At five? In the hall? What did you find?"', '[alone] The corridor is empty.', '[late] "Fine," Sora says. "I will come."');
    z.model.on('evaluate', (i) => String(i.candidate).includes('[back]'), { arrangements: [{ ...meet(zme).arrangements[0], answer: 'open', quote: '' }], present: ['sora'] });
    z.model.on('evaluate', (i) => String(i.candidate).includes('[alone]'), { present: [] });
    z.model.on('evaluate', (i) => String(i.candidate).includes('[late]'), { arrangements: [{ id: null, answer: 'yes', who: ['sora'], what: 'Sora will come', at: null, quote: 'I will come.' }], present: ['sora'] });
    await z.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    await z.g.say({ id: 'm2', text: 'I walk out into the corridor.', scene: { place: 'dorm', with: [] } });
    expect((await z.g.say({ id: 'm3', text: 'I go back in and ask Sora again whether she will come.', scene: SCENE })).arranged).toEqual([]);
  });
});

/** a game as a chat keeps it (replies move the time): Ash at the harbor of the demo pack, day 1 06:30 */
async function chat(who = 'tam') {
  const raw = demoRaw();
  raw.entities.push({ ...raw.entities.find((e) => e.id === 'mira')!, id: 'tam', name: 'Tam', aliases: [], static_description: 'A net-mender of the harbor.', aspects: { combat_style: [{ from_event: null, start: '照常人', force: '照常人', response: '照常人', limit: '照常人', stop: '照常人' }] } });
  const Who = who === 'tam' ? 'Tam' : 'Mira';
  const x = makeEngine();
  (x.host as any).persona = () => ({ name: 'Ash', description: 'Ash, a dock worker. Boxed as a youth.' });
  x.model.on('profile', null, { player: { name: 'Ash', aliases: [], summary: 'a dock worker', public_identity: 'works the piers' }, affiliations: [], places: [], resources: [], goals: [], relationships: [], knowers: [], uncertain: [] });
  await x.engine.bind(JSON.stringify(raw), { startTick: tick(1, 6, 0), mode: 'new' });
  await x.engine.reconcile('test');
  const turn = async (user: string, text: string, evaluate: object) => {
    x.host.addUser(user);
    x.model.draft(text);
    x.model.on('evaluate', (i) => String(i.candidate) === text, { scene_entities: ['harbor'], player_places: ['harbor'], ...evaluate });
    return x.engine.runOperation('normal');
  };
  await turn('I look around the harbor.', `The harbor at dawn. ${Who} is mending a net.`, { scene_end: at(1, 6, 30), present: [who] });
  const me = x.engine.playerProfile()!.profile.playerId;
  await turn(`I ask ${Who} to meet me here tomorrow at noon.`, `${Who} ties off the knot. "Noon tomorrow, here. I will come."`, { scene_end: at(1, 7, 0), present: [who],
    arrangements: [{ id: null, status: 'made', answer: 'yes', who: [who], with: [me], what: `${Who} meets Ash at the harbor`, place: 'harbor', at: { day: 2, minute: 720 }, until: { day: 2, minute: 780 }, quote: 'Noon tomorrow, here. I will come.' }] });
  return { ...x, me, turn, occurrences: () => [...x.engine.current!.replay.state.occurrences.values()], context: () => String(x.model.tasks('draft').at(-1)!.input.engineContext) };
}

describe('约定 in a game kept as a chat (replies move the time)', () => {
  it('AN10 the panel shows what stands; a reply in its time with them together is the meeting; one that passes its time without them has them wait in vain; taken away in the panel, it is gone', async () => {
    const x = await chat();
    const view = () => x.engine.arrangementsView()!.items;
    expect(view()).toEqual([{ id: view()[0].id, what: 'Tam meets Ash at the harbor', by: ['Tam'], with: ['Ash'], place: 'Harbor', comes: 'D2 12:00', until: 'D2 13:00', due: false, met: false }]);
    // kept: the reply tells the next day's noon with her there
    await x.turn('I wait at the harbor the next day at noon.', 'Noon. Tam comes along the pier, right on time.', { scene_end: at(2, 12, 10), present: ['tam'] });
    expect(x.context()).toContain('- D2 12:00 (until D2 13:00): Tam meets Ash at the harbor — undertaken by Tam, with Ash, at Harbor.');
    expect(view()).toMatchObject([{ due: true, met: true }]);
    await x.turn('We talk until the evening.', 'The light goes. Tam heads home.', { scene_end: at(2, 18, 0), present: [] });
    expect(view()).toEqual([]);
    expect(x.occurrences().filter((o) => o.occurrenceId.startsWith('missed:'))).toEqual([]);

    // missed: the story goes past it somewhere else
    const y = await chat();
    await y.turn('I sleep through the next day.', 'You wake in the late afternoon of the next day.', { scene_end: at(2, 16, 0), present: [] });
    expect(y.occurrences().filter((o) => o.occurrenceId.startsWith('missed:'))).toMatchObject([{ title: 'Tam waited; Ash did not come', actors: ['tam'], affected: [y.me], locations: ['harbor'], time: { lo: tick(2, 13, 0), hi: tick(2, 13, 0) } }]);
    expect(y.engine.arrangementsView()!.items).toEqual([]);
    await y.turn('I go and find Tam.', 'Tam looks up from her nets and says nothing.', { scene_end: at(2, 16, 30), present: ['tam'] });
    expect(y.context()).toContain('Tam waited; Ash did not come');

    // taken away by the player in the panel: nothing stands, and nothing is made of its time
    const z = await chat();
    expect(await z.engine.endArrangement('nothing')).toBe(false);
    expect(await z.engine.endArrangement(z.engine.arrangementsView()!.items[0].id)).toBe(true);
    expect(z.engine.arrangementsView()!.items).toEqual([]);
    await z.turn('I sleep through the next day.', 'You wake in the late afternoon of the next day.', { scene_end: at(2, 16, 0), present: [] });
    expect(z.occurrences().filter((o) => o.occurrenceId.startsWith('missed:'))).toEqual([]);
    // one who died on the way (Mira, in the unchanged history of that morning) did not wait
    const w = await chat('mira');
    expect(w.engine.arrangementsView()!.items).toMatchObject([{ what: 'Mira meets Ash at the harbor' }]);
    await w.turn('I sleep through the next day.', 'You wake in the late afternoon of the next day.', { scene_end: at(2, 16, 0), present: [] });
    expect(w.occurrences().filter((o) => o.occurrenceId.startsWith('missed:'))).toEqual([]);
    expect(w.engine.arrangementsView()!.items).toEqual([]);
  });

  // ---- that an event is settled and that it has its people are two things (1.86.2): one with a single time is
  // settled at that time, and has them after it until its time is over ----
  const SIX = tick(4, 18, 0);
  /** on to a time, through whatever stops on the way */
  const onTo = async (x: Awaited<ReturnType<typeof begun>>, to: number) => { for (let i = 0; i < 6; i++) { const a = await x.g.advance({ id: `on-${to}-${i}`, to }); if (a.now >= to) return a; } throw new Error('did not get there'); };
  const lanternOf = <T extends { id: string }>(hs: T[]) => hs.filter((h) => h.id === 'event:lantern-night');

  it('AN7k a fixed event that has taken place still has its people until its time is over: asked by a program or agreed in a reply she cannot be elsewhere, nobody is asked whether she knew, and a save keeps it so', async () => {
    for (const days of [true, false]) {
      // (with days the night has her to the end of the afternoon, 19:00; with none, a scene long)
      const x = await begun(days ? {} : { days: undefined }, tick(4, 17, 0));
      const me = x.g.players()[0];
      const moved = await onTo(x, SIX + 10);
      expect(moved.settled).toMatchObject([{ event: 'lantern-night', disposition: 'occurred' }]);
      const end = days ? tick(4, 19, 0) : SIX + x.g.world()!.world.calendar.scene;
      const check = async (g: typeof x.g) => {
        expect(lanternOf(await g.held({ who: 'rei', from: SIX + 20, to: SIX + 30 }))).toMatchObject([{ firm: true, known: true, from: SIX, to: end, place: 'hall' }]);
        expect(lanternOf(await g.held({ who: 'rei', from: end, to: end + 10 }))).toEqual([]);
        if (days) expect(g.whereabouts({ who: 'rei', at: SIX + 20 })).toMatchObject({ by: 'commitment', place: 'hall', to: end });
      };
      await check(x.g);
      // in a reply: she does not agree to be in the house at twenty past six
      x.model.draft('[rei-yes] Rei nods. "Twenty past six in the house. I will come."', '[rei-no] Rei shakes her head. "Not while the lanterns are being lit."');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei meets Yui in the boarding house', place: 'dorm', at: T(SIX + 20), until: T(SIX + 40), quote: 'Twenty past six in the house. I will come.' }], present: ['rei'] });
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-no]'), { arrangements: [], present: ['rei'] });
      const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to meet me in the house at twenty past six.', scene: { place: 'hall', with: ['rei'] } });
      expect(turn.reply).toContain('[rei-no]');
      expect(turn.arranged).toEqual([]);
      expect(drafts(x)[1]).toContain(`and cannot: from D4 18:00 to ${days ? 'D4 19:00' : 'D4 21:00'} Rei Kanzaki is at \\"The Lantern Night\\", which takes place whatever is arranged. Rei Kanzaki knows it`);
      // the pack here does not say who knows of it beforehand: for one that has begun nobody is asked
      expect(x.model.calls.filter((c) => c.task === 'foreknow')).toHaveLength(0);
      const y = game(days ? {} : { days: undefined });
      await y.g.resume(PACK, x.saves.at(-1)!);
      await check(y.g);
      expect(y.model.calls.filter((c) => c.task === 'foreknow')).toHaveLength(0);
    }
  });

  it('AN7l an event under way that is not settled yet has its people too: who it comes on without warning knows of it once it has begun, and who did not come to a meeting is told by it', async () => {
    // the night as something that runs from 18:00 to 19:30 and comes on Rei without warning
    const pack = (() => { const p = JSON.parse(PACK); const ev = p.events.find((e: any) => e.id === 'lantern-night');
      ev.when = { ...ev.when, precision: 'range', latest: { day: 4, minute: 19 * 60 + 30 } }; for (const c of ev.cast) c.foreknown = 'none'; return JSON.stringify(p); })();
    for (const days of [true, false]) {
      const x = game(days ? {} : { days: undefined });
      await x.g.start(pack, { at: tick(4, 17, 0), players: [ME], seed: 'seed-1' });
      const me = x.g.players()[0];
      // before it begins she does not know: it has her, and she would agree in good faith
      expect(lanternOf(await x.g.held({ who: 'rei', from: SIX + 20, to: SIX + 30 }))).toMatchObject([{ firm: true, known: false, from: SIX, to: tick(4, 19, 30) }]);
      await x.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'meet-rei', what: 'Rei meets Yui in the boarding house', by: ['rei'], to: [me, 'dorm'], comes: SIX + 10, lapses: SIX + 40 }] });
      // under way, not settled: she is in it and knows
      const at = await onTo(x, SIX + 15);
      expect(at.settled).toEqual([]);
      expect(lanternOf(await x.g.held({ who: 'rei', from: SIX + 20, to: SIX + 30 }))).toMatchObject([{ firm: true, known: true }]);
      // the meeting's time runs out while the night is still under way: it is the night that had her
      expect((await onTo(x, SIX + 45)).settled).toEqual([]);
      const missed = [...x.g.world()!._state.occurrences.values()].filter((o: any) => String(o.occurrenceId).startsWith('missed:')) as any[];
      // (the world's account says why, and that is hers to know; the player character has that she did not come)
      expect(missed).toHaveLength(2);
      expect(missed[0].title).toBe('Rei Kanzaki did not come: Rei meets Yui in the boarding house');
      expect(missed[0].account).toContain('It did not take place. Rei Kanzaki did not come: at that time Rei Kanzaki was at "The Lantern Night".');
      expect(missed[0]).toMatchObject({ actors: ['rei'], visibility: { knower_ids: ['rei'] } });
      expect(missed[1].occurrenceId).toBe(`${missed[0].occurrenceId}:${me}`);
      expect(missed[1]).toMatchObject({ title: missed[0].title, actors: [], visibility: { knower_ids: [me] } });
      expect(missed[1].account).toContain('It did not take place. Rei Kanzaki did not come. Rei Kanzaki sent no word beforehand.');
      expect(missed[1].account).not.toContain('Lantern');
      expect(x.model.calls.filter((c) => c.task === 'foreknow')).toHaveLength(0);
    }
  });

  // ---- several fixed events within one time (1.86.3): what the world has someone at is one thing, what they know
  // another. Any one they know of is enough for them not to agree, wherever it stands among the others ----
  /** Friday: the council's inquiry as a fixed event from 17:30 to 17:45, then the Lantern Night at 18:00, each with
   *  what the pack says Rei knows of it beforehand (undefined: the pack does not say) */
  const twoFixed = (inquiry: string | undefined, lantern: string | undefined) => {
    const p = JSON.parse(PACK), a = p.events.find((e: any) => e.id === 'council-inquiry'), b = p.events.find((e: any) => e.id === 'lantern-night');
    Object.assign(a, { classification: 'HARD', required_description: 'Rei asks the boarders where each was during the blackout.', outcomes: [{ entity_id: 'council', predicate: 'exists', value: true }],
      canonical_effects: [{ op: 'set', fact: { entity_id: 'council', predicate: 'exists', value: true }, until: 'lasting' }] });
    a.when = { ...a.when, precision: 'range', earliest: T(tick(4, 17, 30)), latest: T(tick(4, 17, 45)), label: 'Friday, 17:30 to 17:45' };
    a.cast[0].at = T(tick(4, 17, 30));
    if (inquiry) a.cast[0].foreknown = inquiry;
    if (lantern) b.cast[0].foreknown = lantern;
    return JSON.stringify(p);
  };
  const INQUIRY = 'event:council-inquiry', LANTERN = 'event:lantern-night';
  /** Yui asks Rei to stay in town with her from `from` until half past six; the first draft has her agree */
  async function invited(pack: string, from: number, o: Partial<GameOptions> = {}) {
    const x = game(o);
    // (Friday noon: the events are further off than what someone with the player is asked about at the start of a
    // turn — integration.ts companionEvents — so what is asked here is asked for the agreement)
    await x.g.start(pack, { at: tick(4, 12, 0), players: [ME], seed: 'seed-1' });
    x.model.calls.length = 0;
    const me = x.g.players()[0], quote = 'I will go to town with you and stay until half past six.';
    x.model.draft(`[rei-yes] Rei nods. "${quote}"`, '[rei-no] Rei shakes her head. "Sorry, I cannot."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei stays in town with Yui', place: 'town', at: T(from), until: T(tick(4, 18, 30)), quote }], present: ['rei'] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-no]'), { arrangements: [], present: ['rei'] });
    const ask = () => x.g.say({ id: 'm1', text: 'I ask Rei to stay in town with me until half past six.', scene: { place: 'school', with: ['rei'] } });
    const known = async () => (await x.g.held({ who: 'rei', from, to: tick(4, 18, 30) })).filter((h) => h.firm).map((h) => [h.id, h.known]);
    const foreknow = () => x.model.calls.filter((c) => c.task === 'foreknow');
    /** what the draft that agreed was sent back with */
    const sentBack = () => (drafts(x)[1] || '').split('undertakes this for').slice(1).join('');
    return { ...x, ask, known, foreknow, sentBack };
  }

  it('AN7m two fixed events within the time asked: she refuses for one she knows of whichever comes first, agrees in good faith when she knows of neither, and is never told of the one she does not know', async () => {
    const F = tick(4, 17, 30), S6 = tick(4, 18, 0);
    for (const days of [true, false]) for (const [inquiry, lantern, from, refusedFor] of [
      ['long', 'long', F, 'The council\'s inquiry'], ['none', 'none', F, null], ['long', 'none', F, 'The council\'s inquiry'],
      ['none', 'long', S6, 'The Lantern Night'], ['none', 'long', F, 'The Lantern Night'], ['moment', 'day', F, 'The Lantern Night'],
    ] as [string, string, number, string | null][]) {
      const x = await invited(twoFixed(inquiry, lantern), from, days ? {} : { days: undefined });
      const turn = await x.ask();
      const label = `${inquiry}/${lantern} from ${from - tick(4, 0, 0)} ${days ? 'days' : 'no days'}`;
      if (refusedFor) {
        expect(turn.reply, label).toContain('[rei-no]');
        expect(turn.arranged, label).toEqual([]);
        expect(x.sentBack(), label).toContain(`Rei Kanzaki is at \\"${refusedFor}\\", which takes place whatever is arranged. Rei Kanzaki knows it`);
        // the one she does not know of is no part of why
        for (const other of ['The council\'s inquiry', 'The Lantern Night']) if (other !== refusedFor) expect(x.sentBack(), label).not.toContain(other);
      } else {
        expect(turn.reply, label).toContain('[rei-yes]');
        expect(turn.arranged, label).toMatchObject([{ by: ['rei'], comes: from, lapses: tick(4, 18, 30) }]);
      }
      // a program's question says the same of each, and the reply was held to exactly that
      const known = await x.known();
      expect(known.map(([id]) => id), label).toEqual(from === F ? [INQUIRY, LANTERN] : [LANTERN]);
      expect(known.some(([, k]) => k), label).toBe(!!refusedFor);
      // the pack says what she knows: nothing was asked of a model
      expect(x.foreknow(), label).toHaveLength(0);
    }
  });

  it('AN7n where the pack does not say who knows of them: a reply and a program\'s question ask the same judgement, once, about every one of them; nothing more is asked where one known already decides it', async () => {
    const F = tick(4, 17, 30);
    const judge = (knows: Record<string, boolean>) => (i: any) => ({ judgements: i.pairs.map((p: any) => (knows[p.event] ? { id: p.id, knows: true, ahead: 'long', how: 'her duty' } : { id: p.id, knows: false, how: 'comes without warning' })) });
    const asked = (x: Awaited<ReturnType<typeof invited>>) => x.foreknow().map((c) => c.input.pairs.map((p: any) => p.event));
    // the first is not known and the second is: the reply first, then the program's question
    let x = await invited(twoFixed(undefined, undefined), F);
    x.model.on('foreknow', null, judge({ 'The Lantern Night': true }));
    expect((await x.ask()).reply).toContain('[rei-no]');
    expect(x.sentBack()).toContain('Rei Kanzaki is at \\"The Lantern Night\\"');
    expect(x.sentBack()).not.toContain('inquiry');
    expect(asked(x)).toEqual([['The council\'s inquiry', 'The Lantern Night']]);
    expect(await x.known()).toEqual([[INQUIRY, false], [LANTERN, true]]);
    expect(asked(x)).toHaveLength(1);
    // the other way round: the program's question first, then the reply — the same answers, asked once
    x = await invited(twoFixed(undefined, undefined), F);
    x.model.on('foreknow', null, judge({ 'The Lantern Night': true }));
    expect(await x.known()).toEqual([[INQUIRY, false], [LANTERN, true]]);
    expect((await x.ask()).reply).toContain('[rei-no]');
    expect(asked(x)).toEqual([['The council\'s inquiry', 'The Lantern Night']]);
    // she knows of neither: she agrees in good faith, and both were asked about in the one request
    x = await invited(twoFixed(undefined, undefined), F);
    x.model.on('foreknow', null, judge({}));
    expect((await x.ask()).arranged).toMatchObject([{ by: ['rei'], comes: F }]);
    expect(asked(x)).toEqual([['The council\'s inquiry', 'The Lantern Night']]);
    expect(await x.known()).toEqual([[INQUIRY, false], [LANTERN, false]]);
    // the pack says she knows of the second: that decides it, and a reply asks nothing about the first; a program
    // that wants to know of each asks about the one left
    x = await invited(twoFixed(undefined, 'long'), F);
    x.model.on('foreknow', null, judge({}));
    expect((await x.ask()).reply).toContain('[rei-no]');
    expect(asked(x)).toEqual([]);
    expect(await x.known()).toEqual([[INQUIRY, false], [LANTERN, true]]);
    expect(asked(x)).toEqual([['The council\'s inquiry']]);
  });

  it('AN7o an arrangement that stands across two fixed events: the narrator is told she cannot keep it by the one she knows of, before its time', async () => {
    const x = game();
    await x.g.start(twoFixed('none', 'long'), { at: tick(4, 15, 0), players: [ME], seed: 'seed-1' });
    const me = x.g.players()[0];
    await x.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'in-town', what: 'Rei stays in town with Yui', by: ['rei'], to: [me, 'town'], comes: tick(4, 17, 30), lapses: tick(4, 18, 30) }] });
    x.model.draft('[later] Rei looks at the clock.');
    await x.g.say({ id: 'm1', text: 'I ask Rei about this evening.', scene: { place: 'school', with: ['rei'] } });
    const told = drafts(x).at(-1)!;
    expect(told).toContain('Rei Kanzaki knows by now that this cannot be kept (from D4 18:00 to D4 19:00 Rei Kanzaki is at \\"The Lantern Night\\", which takes place whatever is arranged), and says so at the first chance.');
    expect(told.split('Rei stays in town with Yui')[1].split('\\n')[0]).not.toContain('inquiry');
  });

  it('AN7p whether she knows could not be judged (the request failed, or answered for some only): that is not "she does not know" — nothing is agreed in that reply, no event is named, and once the judgement is had she answers', async () => {
    const F = tick(4, 17, 30);
    for (const mode of ['fails', 'empty', 'partial']) {
      const x = await invited(twoFixed(undefined, undefined), F);
      let working = false;
      x.model.on('foreknow', null, (i: any) => {
        if (!working && mode === 'fails') throw new Error('HTTP 503');
        const pairs = working ? i.pairs : mode === 'partial' ? i.pairs.filter((p: any) => p.event !== 'The Lantern Night') : [];
        return { judgements: pairs.map((p: any) => ({ id: p.id, knows: false, how: 'comes without warning' })) };
      });
      const turn = await x.ask();
      expect(turn.reply, mode).toContain('[rei-no]');
      expect(turn.arranged, mode).toEqual([]);
      expect(x.sentBack(), mode).toContain('says neither yes nor no');
      // what the world has her at is not hers to know: neither event is named
      expect(x.sentBack(), mode).not.toContain('inquiry');
      expect(x.sentBack(), mode).not.toContain('Lantern Night');
      // a program's question does not guess either
      if (mode !== 'fails') await expect(x.g.held({ who: 'rei', from: F, to: tick(4, 18, 30) }), mode).rejects.toMatchObject({ kind: 'provider_failure' });
      // the judgement is had the next time: she knows of neither, and agrees in good faith
      working = true;
      const me = x.g.players()[0], quote = 'All right: town, until half past six.';
      x.model.draft(`[rei-then] Rei nods. "${quote}"`);
      x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-then]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei stays in town with Yui', place: 'town', at: T(F), until: T(tick(4, 18, 30)), quote }], present: ['rei'] });
      const next = await x.g.say({ id: 'm2', text: 'I ask Rei again whether she can stay in town with me.', scene: { place: 'school', with: ['rei'] } });
      expect(next.reply, mode).toContain('[rei-then]');
      expect(next.arranged, mode).toMatchObject([{ by: ['rei'], comes: F }]);
      expect(await x.known(), mode).toEqual([[INQUIRY, false], [LANTERN, false]]);
    }
    // one she knows of decides it whatever could not be judged of the other: she refuses, for that one
    const x = await invited(twoFixed(undefined, 'long'), F);
    x.model.on('foreknow', null, () => ({ judgements: [] }));
    expect((await x.ask()).reply).toContain('[rei-no]');
    expect(x.sentBack()).toContain('Rei Kanzaki is at \\"The Lantern Night\\"');
    expect(x.foreknow()).toHaveLength(0);
  }, 60000);

  // ---- an arrangement takes place at its place (1.86.5): its people together somewhere else are not meeting ----
  /** Wednesday 17:00: an arrangement by Sora with Yui from 17:00 to 17:30 (place: where, or none) has come */
  async function due(place: string | null, o: Partial<GameOptions> = {}) {
    const x = await begun(o, tick(2, 16, 45));
    const me = x.g.players()[0];
    await x.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'meet', what: 'Sora meets Yui', by: ['sora'], to: [me, ...(place ? [place] : [])], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) }] });
    await x.g.advance({ id: 't0', to: tick(2, 17, 0) });
    const met = () => !!x.g.world()!._state.consequences.filter((c) => c.id === 'meet').at(-1)?.met;
    /** a few words with Sora: where the program says the scene is (null: it does not say), and the places the
     *  reviewer reads from the reply */
    const hello = (id: string, at: string | null, read?: string[], more: object = {}) => {
      x.model.draft(`[${id}] Sora nods. "Hi."`);
      x.model.on('evaluate', (i) => String(i.candidate).includes(`[${id}]`), { present: ['sora'], ...(read ? { player_places: read } : {}), ...more });
      return x.g.say({ id, text: 'Hello.', scene: { ...(at ? { place: at } : {}), with: ['sora'] } });
    };
    const missed = () => [...x.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'));
    expect(met()).toBe(false);
    return { ...x, me, met, hello, missed };
  }

  it('AN12 the program says where the scene is: talking in town is not meeting in the hall; within the place counts, the place around it does not; it still takes place once they are there', async () => {
    for (const days of [true, false]) for (const [arrangedAt, sceneAt, expected] of [
      ['hall', 'town', false], ['hall', 'hall', true], ['school', 'hall', true], ['hall', 'school', false], [null, 'town', true],
    ] as [string | null, string, boolean][]) {
      const x = await due(arrangedAt, days ? {} : { days: undefined });
      await x.hello('m1', sceneAt);
      expect(x.met(), `${arrangedAt} / ${sceneAt}`).toBe(expected);
      // after a save too
      const y = game(days ? {} : { days: undefined });
      await y.g.resume(PACK, x.saves.at(-1)!);
      expect(!!y.g.world()!._state.consequences.filter((c) => c.id === 'meet').at(-1)?.met).toBe(expected);
      if (expected) continue;
      // it stands, and takes place when they are at its place within its time
      expect(x.missed()).toEqual([]);
      await x.hello('m2', 'hall');
      expect(x.met(), `${arrangedAt} / ${sceneAt}, then the hall`).toBe(true);
    }
  });

  it('AN12b the reply itself takes them there: that is where it ends; one that only names what lies around them has not moved them', async () => {
    let x = await due('hall');
    const turn = await x.hello('m1', 'town', ['hall']);
    expect(x.met()).toBe(true);
    expect(turn.asks).toEqual([expect.objectContaining({ to: ['hall'], by: 'reply' })]);
    // from the hall into town: they have left its place
    x = await due('hall');
    await x.hello('m1', 'hall', ['town']);
    expect(x.met()).toBe(false);
    // in the hall, and the reply speaks of the school around it: still the hall
    x = await due('hall');
    expect((await x.hello('m1', 'hall', ['school'])).asks).toEqual([]);
    expect(x.met()).toBe(true);
  });

  it('AN12c nobody says where the scene is (a chat): what is read from the reply can show they are elsewhere, and cannot show less than that — no place read, or the place around it, and it takes place as before', async () => {
    for (const [read, expected] of [[undefined, true], [['hall'], true], [['school'], true], [['town'], false], [['school', 'hall'], true]] as [string[] | undefined, boolean][]) {
      const x = await due('hall', { days: undefined });
      await x.hello('m1', null, read);
      expect(x.met(), String(read)).toBe(expected);
    }
    // a place a reply brought in without saying where it lies: nothing says it is not in the hall
    const x = await due('hall', { days: undefined });
    await x.g.establish({ id: 'e-cafe', entries: [{ type: 'entity', entity: { id: 'corner', name: 'The corner by the stage', kind: 'place' } }] });
    await x.hello('m1', null, ['corner']);
    expect(x.met()).toBe(true);
  });

  it('AN12d never at its place: it runs out as any arrangement nobody came to; its time running out in a reply that has them together elsewhere writes down neither a meeting nor a wait in vain; one the program said took place stays so', async () => {
    let x = await due('hall');
    await x.hello('m1', 'town');
    await x.g.advance({ id: 't1', to: tick(2, 18, 0) });
    expect(x.met()).toBe(false);
    expect(x.missed()).toHaveLength(1);
    x = await due('hall');
    await x.hello('m1', 'town', undefined, { scene_end: T(tick(2, 17, 40)) });
    expect(x.met()).toBe(false);
    expect(x.missed()).toEqual([]);
    // the program's own word (its map had them come together)
    x = await due('hall');
    const a = x.g.world()!._state.consequences.find((c) => c.id === 'meet')!;
    await x.g.establish({ id: 'e2', entries: [{ type: 'consequence', id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, lapses: a.lapses, met: true }] });
    await x.hello('m1', 'town');
    expect(x.met()).toBe(true);
    await x.g.advance({ id: 't1', to: tick(2, 18, 0) });
    expect(x.missed()).toEqual([]);
  });

  // ---- who came (1.87.0): an arrangement whose time runs out is settled by what was shown, the same whoever it is ----
  /** what the world wrote down of it when its time ran out; and what one of its people has of that for themselves */
  const settled = (x: Awaited<ReturnType<typeof due>>) => { const k = x.missed(); return k.length ? x.g.world()!._state.occurrences.get(k[0])! : null; };
  const found = (x: Awaited<ReturnType<typeof due>>, who: string) => x.g.world()!._state.occurrences.get(`${x.missed()[0]}:${who}`);
  const standing = (x: Awaited<ReturnType<typeof due>>) => query.consequences(x.g.world()!, {}).find((c) => c.id === 'meet');
  const cameOf = (x: Awaited<ReturnType<typeof due>>) => standing(x)?.came || [];
  /** the program's own word of who was there (its map): the arrangement as it stands, with `came` */
  const reports = (x: Awaited<ReturnType<typeof due>>, id: string, came: string[], more: { away?: string[]; free?: string[] } = {}) => {
    const a = x.g.world()!._state.consequences.filter((c) => c.id === 'meet').at(-1)!;
    return x.g.establish({ id, entries: [{ type: 'consequence', id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, lapses: a.lapses, ...(came.length ? { came } : {}), ...more }] });
  };

  it('AN13 the player character alone at its place in its time did come: what is written down says who was shown there and who was not found, and not that anyone stayed away or waited the time out', async () => {
    for (const days of [true, false]) {
      const x = await due('hall', days ? {} : { days: undefined });
      x.model.draft('[alone] The hall is empty. The clock ticks.');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[alone]'), { present: [] });
      await x.g.say({ id: 'm1', text: 'I am here in the hall.', scene: { place: 'hall', with: [] } });
      expect(cameOf(x)).toEqual([x.me]);
      expect(x.met()).toBe(false);
      await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
      const e = settled(x)!;
      expect(e.title).toBe('Yui Hara came; Sora Minami was not there: Sora meets Yui');
      expect(e.account).toBe('It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it within its time; Sora Minami was not found there. They did not meet.');
      // (she saw it, and has it as her own; what Sora did is Sora's to know. The world's account is nobody's by this)
      expect(e).toMatchObject({ actors: [], affected: [x.me, 'sora'], visibility: { mode: 'restricted', knower_ids: [] } });
      expect(found(x, x.me)).toMatchObject({ title: e.title, account: e.account, actors: [x.me], affected: ['sora'], visibility: { mode: 'restricted', knower_ids: [x.me] } });
      expect(found(x, 'sora')).toBeUndefined();
      // once, however often time is moved over it, and the same after a save
      await x.g.advance({ id: 't2', to: tick(2, 18, 0) });
      expect(x.missed()).toHaveLength(2);
      const y = game(days ? {} : { days: undefined });
      await y.g.resume(PACK, x.saves.at(-1)!);
      expect([...y.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toEqual(x.missed());
    }
    // somewhere else, or only known to be in the school around the hall: that does not show her there
    for (const at of ['town', 'school']) {
      const x = await due('hall');
      x.model.draft('[alone] Nobody is about.');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[alone]'), { present: [] });
      await x.g.say({ id: 'm1', text: 'I look around.', scene: { place: at, with: [] } });
      expect(cameOf(x)).toEqual([]);
    }
    // its time runs out within the reply that has her there
    const x = await due('hall');
    x.model.draft('[alone] She waits in the empty hall until the light goes.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[alone]'), { present: [], scene_end: { lo: T(tick(2, 17, 40)), hi: T(tick(2, 17, 40)), precision: 'minute' } });
    await x.g.say({ id: 'm1', text: 'I wait in the hall.', scene: { place: 'hall', with: [] } });
    expect(settled(x)!.title).toBe('Yui Hara came; Sora Minami was not there: Sora meets Yui');
  });

  it('AN13b the same facts are settled the same whoever they are of: the program says who was there (no word is spoken); each alone, both at different moments, nothing shown', async () => {
    // she was there and the player character was not shown there
    let x = await due('hall');
    await reports(x, 'c1', ['sora']);
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)).toMatchObject({ title: 'Sora Minami came; Yui Hara was not there: Sora meets Yui', account: 'It was arranged: Sora meets Yui (D2 17:00). Sora Minami was at the assembly hall for it within its time; Yui Hara did not come.' });
    // the player character was there, by the program's word alone
    x = await due('hall');
    await reports(x, 'c1', [x.me]);
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)!.title).toBe('Yui Hara came; Sora Minami was not there: Sora meets Yui');
    // both were there, and never together
    x = await due('hall');
    // (one report for each: what was shown adds up, the second takes nothing back of the first)
    await reports(x, 'c1', [x.me]);
    await reports(x, 'c2', ['sora']);
    expect(cameOf(x)).toEqual([x.me, 'sora']);
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)).toMatchObject({ title: 'They did not meet: Sora meets Yui', account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it within its time; Sora Minami was at the assembly hall for it within its time. They did not meet.' });
    // they came together after all: nothing is missed
    x = await due('hall');
    await reports(x, 'c1', [x.me]);
    await x.hello('m1', 'hall');
    expect(x.met()).toBe(true);
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)).toBeNull();
    // what the kernel answers of it
    x = await due('hall');
    await reports(x, 'c1', [x.me]);
    expect(query.consequences(x.g.world()!, {}).find((c) => c.id === 'meet')).toMatchObject({ came: [x.me] });
    await expect(reports(x, 'c2', ['nobody-here'])).rejects.toMatchObject({ kind: 'invalid_input' });
  });

  it('AN13c what the player character undertook themselves: there for it, and the one it was for not found — they did not break their word', async () => {
    const x = await begun({}, tick(2, 16, 45));
    const me = x.g.players()[0];
    await x.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'meet', what: 'Yui brings Sora the notes', by: [me], to: ['sora', 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) }] });
    await x.g.advance({ id: 't0', to: tick(2, 17, 0) });
    x.model.draft('[alone] The hall is empty.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[alone]'), { present: [] });
    await x.g.say({ id: 'm1', text: 'I bring the notes to the hall.', scene: { place: 'hall', with: [] } });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    const k = [...x.g.world()!._state.occurrences.keys()].filter((i) => i.startsWith('missed:'));
    expect(x.g.world()!._state.occurrences.get(k[0])).toMatchObject({ title: 'Yui Hara came; Sora Minami was not there: Yui brings Sora the notes', account: 'Yui Hara had undertaken, for Sora Minami: Yui brings Sora the notes (D2 17:00). Yui Hara was at the assembly hall for it within its time; Sora Minami was not found there. They did not meet.', actors: [], affected: [me, 'sora'] });
    expect(x.g.world()!._state.occurrences.get(k[1])).toMatchObject({ occurrenceId: `${k[0]}:${me}`, account: x.g.world()!._state.occurrences.get(k[0])!.account, actors: [me], affected: ['sora'], visibility: { knower_ids: [me] } });
  });

  // ---- there, away, or nothing shown (1.88.0): what is taken for granted never goes against what was shown ----
  it('AN14 nothing shown of anyone (a chat): the people of the world keep their word, and a player character who gave theirs and did not come is remembered for it; shown, each side is told as shown, the same whichever side it is', async () => {
    // a chat: no place told, she sleeps through it
    let x = await due('hall', { days: undefined });
    await x.g.advance({ id: 't1', to: tick(2, 18, 0) });
    expect(settled(x)).toMatchObject({ title: 'Sora Minami waited; Yui Hara did not come', account: 'It was arranged: Sora meets Yui (D2 17:00). Sora Minami kept to it at the assembly hall until D2 17:30; Yui Hara did not come, and sent no word.' });
    expect(settled(x)!.visibility.knower_ids).toEqual(expect.arrayContaining(['sora', x.me]));
    // a program that saw the whole time: neither was there. Nobody waited, nobody is told of the other
    x = await due('hall');
    await reports(x, 'c1', [], { away: [x.me, 'sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)).toMatchObject({ title: 'It did not take place: Sora meets Yui', account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not at the assembly hall: within its time Yui Hara was elsewhere; Sora Minami was not at the assembly hall: within its time Sora Minami was elsewhere. It did not take place.', actors: [] });
    expect(settled(x)!.visibility.knower_ids).toEqual([]);
    // she there and Sora not; Sora there and she not: the same words with the names changed
    const told = async (came: string, away: string) => {
      const y = await due('hall');
      const id = (p: string) => (p === 'me' ? y.me : p);
      await reports(y, 'c1', [id(came)], { away: [id(away)] });
      await y.g.advance({ id: 't1', to: tick(2, 17, 31) });
      // (what the one who was there has of it: told in one report with the other being elsewhere, it says that too.
      // The world's account is nobody's by this)
      expect(settled(y)).toMatchObject({ actors: [], visibility: { knower_ids: [] } });
      const e = found(y, id(came))!;
      expect(e).toMatchObject({ title: settled(y)!.title, account: settled(y)!.account });
      return { title: e.title, account: e.account, actors: e.actors.map((p) => (p === y.me ? 'me' : p)), knows: e.visibility.knower_ids.map((p: string) => (p === y.me ? 'me' : p)) };
    };
    const a = await told('me', 'sora'), b = await told('sora', 'me');
    expect(a).toEqual({ title: 'Yui Hara came; Sora Minami was not there: Sora meets Yui', account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it within its time; Sora Minami was not at the assembly hall: within its time Sora Minami was elsewhere. They did not meet.', actors: ['me'], knows: ['me'] });
    const swap = (t: string) => t.replace(/Yui Hara|Sora Minami/g, (n) => (n === 'Yui Hara' ? 'Sora Minami' : 'Yui Hara'));
    expect(b.title.split(':')[0]).toBe(swap(a.title.split(':')[0]));
    expect(b.account).toBe('It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not at the assembly hall: within its time Yui Hara was elsewhere; Sora Minami was at the assembly hall for it within its time. They did not meet.');
    expect(b).toMatchObject({ actors: ['sora'], knows: ['sora'] });
    // the same of what the player character undertook herself
    const y = await begun({}, tick(2, 16, 45));
    const me = y.g.players()[0], own = { type: 'consequence' as const, id: 'meet', what: 'Yui brings Sora the notes', by: [me], to: ['sora', 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) };
    await y.g.establish({ id: 'e1', entries: [own] });
    await y.g.establish({ id: 'e2', entries: [{ ...own, came: ['sora'], away: [me] }] });
    await y.g.advance({ id: 't0', to: tick(2, 17, 0) });
    await y.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(y.g.world()!._state.occurrences.get(`missed:meet:${tick(2, 17, 0)}`)).toMatchObject({ title: 'Sora Minami came; Yui Hara was not there: Yui brings Sora the notes', actors: [] });
    expect(y.g.world()!._state.occurrences.get(`missed:meet:${tick(2, 17, 0)}:sora`)).toMatchObject({ title: 'Sora Minami came; Yui Hara was not there: Yui brings Sora the notes', actors: ['sora'], visibility: { knower_ids: ['sora'] } });
  });

  it('AN14b what is taken for granted does not go against what was shown: Sora talking with the player character in town a minute before its end did not wait in the hall until its end', async () => {
    for (const first of [true, false]) {
      const x = await due('hall');
      if (first) await reports(x, 'c1', ['sora']);   // 17:00, the program: Sora is in the hall
      await x.g.advance({ id: 't1', to: tick(2, 17, 29) });
      await x.hello('m1', 'town');   // 17:29, the program: the scene is in town, with Sora
      expect(standing(x)).toMatchObject({ away: ['sora', x.me], ...(first ? { came: ['sora'] } : {}) });
      await x.g.advance({ id: 't2', to: tick(2, 17, 31) });
      const e = settled(x)!;
      expect(e.account).not.toMatch(/kept to it|until|waited|sent no word/);
      expect(e.title).toBe(first ? 'Sora Minami came; Yui Hara was not there: Sora meets Yui' : 'It did not take place: Sora meets Yui');
      expect(e.account).toBe(first
        ? 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not at the assembly hall: within its time Yui Hara was elsewhere; Sora Minami was at the assembly hall for it for a part of its time. They did not meet.'
        : 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not at the assembly hall: within its time Yui Hara was elsewhere; Sora Minami was not at the assembly hall: within its time Sora Minami was elsewhere. It did not take place.');
      // Who has it: nobody the whole. Sora, who was in the hall at five, has what she did and found — not that the
      // player character "was elsewhere" as something the hall showed her (that they talked in town is the scene's)
      expect(e).toMatchObject({ actors: [], visibility: { knower_ids: [] } });
      const hers = x.g.world()!._state.occurrences.get(`${e.occurrenceId}:sora`);
      if (first) expect(hers).toMatchObject({ actors: ['sora'], visibility: { knower_ids: ['sora'] }, title: e.title,
        account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not found there; Sora Minami was at the assembly hall for it for a part of its time. They did not meet.' });
      else expect(hers).toBeUndefined();
      // once, and the same after a save
      await x.g.advance({ id: 't3', to: tick(2, 18, 0) });
      expect(x.missed()).toHaveLength(first ? 2 : 1);
      const y = game();
      await y.g.resume(PACK, x.saves.at(-1)!);
      expect(y.g.world()!._state.occurrences.get(x.missed()[0])!.account).toBe(e.account);
    }
    // the player character shown elsewhere and nothing shown of Sora: she kept her word, as far as anything says
    const x = await due('hall');
    x.model.draft('[town] The square is busy.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[town]'), { present: [] });
    await x.g.say({ id: 'm1', text: 'I stroll through town.', scene: { place: 'town', with: [] } });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)!.title).toBe('Sora Minami waited; Yui Hara did not come');
  });

  // ---- what was said, and where someone will be (1.88.0): an arrangement can stand and take none of someone's time ----
  it('AN15 an arrangement that does not take her time stands as what was said: her day goes on as it would, she is not found at its place, nothing holds her; said when it is made or later, and taken back; it is settled by what happens', async () => {
    const x = await begun({}, tick(2, 16, 45));
    const me = x.g.players()[0];
    // (her afternoon as it would be: the same draw, kept)
    const was = afternoon(x, 'sora'), before = { by: was.by, place: was.place, path: was.path, stretch: was.stretch };
    expect(before.by).toBe('draw');
    const meet = { type: 'consequence' as const, id: 'meet', what: 'Sora meets Yui', by: ['sora'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) };
    const hers = () => query.consequences(x.g.world()!, {}).find((c) => c.id === 'meet');
    // she says yes and does not mean to go
    await x.g.establish({ id: 'e1', entries: [{ ...meet, free: ['sora'] }] });
    expect(hers()).toMatchObject({ by: ['sora'], free: ['sora'] });
    expect(afternoon(x, 'sora')).toMatchObject(before);
    expect(x.g.present({ places: ['hall'], at: tick(2, 17, 10) }).map((w) => w.who)).not.toContain('sora');
    expect((await x.g.held({ who: 'sora', from: tick(2, 17, 0), to: tick(2, 17, 30) })).map((h) => h.id)).not.toContain('meet');
    // she changes her mind and means to go; and back again. What was shown meanwhile stays, and a report that does
    // not speak of it leaves it as it is
    await x.g.establish({ id: 'e2', entries: [{ ...meet, free: [] }] });
    expect(afternoon(x, 'sora')).toMatchObject({ by: 'commitment', place: 'hall' });
    expect((await x.g.held({ who: 'sora', from: tick(2, 17, 0), to: tick(2, 17, 30) })).map((h) => h.id)).toContain('meet');
    await x.g.establish({ id: 'e3', entries: [{ ...meet, free: ['sora'] }] });
    await x.g.establish({ id: 'e4', entries: [{ ...meet, away: ['sora'] }] });
    expect(hers()).toMatchObject({ free: ['sora'], away: ['sora'] });
    expect(afternoon(x, 'sora')).toMatchObject(before);
    // only someone it is by can be free of it
    await expect(x.g.establish({ id: 'e5', entries: [{ ...meet, free: ['rei'] }] })).rejects.toMatchObject({ kind: 'invalid_input' });
    // none of this asked a model anything
    expect(x.model.calls).toHaveLength(0);
    // it still comes for the player character, and says until when
    expect((await x.g.advance({ id: 't0', to: tick(2, 18, 0) })).stopped).toMatchObject({ why: 'coming', id: 'meet', lapses: tick(2, 17, 30) });
    // the narrator: at its time she is not there
    x.model.draft('[alone] The hall is empty.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[alone]'), { present: [] });
    await x.g.say({ id: 'm1', text: 'I wait in the hall.', scene: { place: 'hall', with: [] } });
    expect(drafts(x).at(-1)).toContain('Sora Minami is not in this scene, and is not shown waiting for it anywhere');
    expect(drafts(x).at(-1)).not.toMatch(/has not come|No word of it was sent/);
    await x.g.advance({ id: 't1', to: tick(2, 18, 0) });
    const e = x.g.world()!._state.occurrences.get(`missed:meet:${tick(2, 17, 0)}`)!;
    expect(e).toMatchObject({ title: 'Yui Hara came; Sora Minami was not there: Sora meets Yui', account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it within its time; Sora Minami was not at the assembly hall: within its time Sora Minami was elsewhere. They did not meet.' });
    // what she meant is nowhere in what happened. That Sora was elsewhere was told apart from the player character
    // being in the hall (another telling, of another moment): the world has it, and the player character has what
    // she found — nobody there
    expect(JSON.stringify(e)).not.toMatch(/mean|free|privately/i);
    expect(e).toMatchObject({ actors: [], visibility: { knower_ids: [] } });
    const found = x.g.world()!._state.occurrences.get(`missed:meet:${tick(2, 17, 0)}:${me}`)!;
    expect(found).toMatchObject({ title: e.title, actors: [me], visibility: { knower_ids: [me] }, account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it within its time; Sora Minami was not found there. They did not meet.' });
    expect(JSON.stringify(found)).not.toMatch(/mean|free|privately|elsewhere/i);
  });

  it('AN15b she did not mean to come, and nothing is shown of anyone: nobody waited and nobody is blamed; she did not mean to come and is there after all: it takes place; before its time the narrator knows it is hers alone', async () => {
    let x = await due('hall');
    await reports(x, 'c1', [], { free: ['sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)).toMatchObject({ title: 'It did not take place: Sora meets Yui', account: 'It was arranged: Sora meets Yui (D2 17:00). It did not take place.' });
    expect(settled(x)!.visibility.knower_ids).toEqual([]);
    // something else brings her to the hall
    x = await due('hall');
    await reports(x, 'c1', [], { free: ['sora'] });
    await x.hello('m1', 'hall');
    expect(x.met()).toBe(true);
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(settled(x)).toBeNull();
    // with her before its time: the narrator plays her as someone who has not said it
    const y = await begun({}, tick(2, 15, 0));
    const me = y.g.players()[0];
    await y.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'meet', what: 'Sora meets Yui', by: ['sora'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30), free: ['sora'] }] });
    y.model.draft('[chat] Sora hums.');
    y.model.on('evaluate', (i) => String(i.candidate).includes('[chat]'), { present: ['sora'] });
    await y.g.say({ id: 'm1', text: 'I chat with Sora.', scene: SCENE });
    expect(drafts(y).at(-1)).toContain('Privately, Sora Minami does not mean to come, and keeps that to themselves');
    y.model.draft('[rei] Rei looks up.');
    y.model.on('evaluate', (i) => String(i.candidate).includes('[rei]'), { present: ['rei'] });
    await y.g.say({ id: 'm2', text: 'I greet Rei.', scene: { place: 'school', with: ['rei'] } });
    expect(drafts(y).at(-1)).not.toContain('does not mean to come');
  });

  it('AN16 the program decides she says yes knowing what else she has: it stands as said, what she has stays hers, she is in one place; with no such word from the program she cannot agree, as before', async () => {
    for (const assents of [false, true]) {
      const x = await begun();
      const me = x.g.players()[0];
      // what she has, and has not told: five o'clock in town
      await x.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'hers', what: 'Sora sees someone in Lower Linden', by: ['sora'], to: ['town'], comes: tick(2, 17, 0), lapses: tick(2, 17, 45) }] });
      x.model.calls.length = 0;
      x.model.draft(YES, '[no] Sora shakes her head. "Not today."');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[yes]'), meet(me));
      x.model.on('evaluate', (i) => String(i.candidate).includes('[no]'), { arrangements: [], present: ['sora'] });
      const turn = await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: { ...SCENE, ...(assents ? { assents: ['sora'] } : {}) } });
      if (!assents) {
        expect(turn.reply).toContain('[no]');
        expect(turn.arranged).toEqual([]);
        expect(drafts(x)[0]).not.toContain('says yes in so many words');
        expect(drafts(x)[1]).toContain('has already undertaken');
        continue;
      }
      expect(turn.reply).toContain('[yes]');
      expect(drafts(x)).toHaveLength(1);
      expect(drafts(x)[0]).toContain('As the program running this game has decided: asked in this reply to meet, come or do something at a later time, Sora Minami says yes in so many words');
      expect(turn.arranged).toMatchObject([{ by: ['sora'], comes: tick(2, 17, 0), free: ['sora'] }]);
      // both stand; her afternoon is the one she had
      expect(query.consequences(x.g.world()!, {}).map((c) => c.id).sort()).toEqual(['hers', turn.arranged[0].id].sort());
      expect(afternoon(x, 'sora')).toMatchObject({ by: 'commitment', place: 'town' });
      expect((await x.g.held({ who: 'sora', from: tick(2, 17, 0), to: tick(2, 17, 30) })).map((h) => h.id)).toEqual(['hers']);
      // the same after a save
      const y = game();
      await y.g.resume(PACK, x.saves.at(-1)!);
      expect(afternoon(y, 'sora')).toMatchObject({ by: 'commitment', place: 'town' });
      expect(query.consequences(y.g.world()!, {}).find((c) => c.id === turn.arranged[0].id)).toMatchObject({ free: ['sora'] });
    }
    // a fixed event she knows of: she says yes all the same, and the Lantern Night has her; nothing is asked of a
    // model about what she knows (it is not what decides this)
    const x = game();
    await x.g.start(twoFixed('none', 'long'), { at: tick(4, 12, 0), players: [ME], seed: 'seed-1' });
    const me = x.g.players()[0], quote = 'I will go to town with you and stay until half past six.';
    x.model.calls.length = 0;
    x.model.draft(`[rei-yes] Rei nods. "${quote}"`);
    x.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei stays in town with Yui', place: 'town', at: T(tick(4, 17, 30)), until: T(tick(4, 18, 30)), quote }], present: ['rei'] });
    const turn = await x.g.say({ id: 'm1', text: 'I ask Rei to stay in town with me until half past six.', scene: { place: 'school', with: ['rei'], assents: ['rei'] } });
    expect(turn.arranged).toMatchObject([{ by: ['rei'], free: ['rei'] }]);
    expect((await x.g.held({ who: 'rei', from: tick(4, 17, 30), to: tick(4, 18, 30) })).map((h) => h.id)).toEqual([INQUIRY, LANTERN]);
    expect(x.g.whereabouts({ who: 'rei', at: tick(4, 18, 10) })).toMatchObject({ place: 'hall' });
    // a program's own entry is its word: one written for a time she is held, with her free of it, is taken as it is
    expect(await x.g.establish({ id: 'e-own', entries: [{ type: 'consequence', id: 'also', what: 'Rei meets Yui at the gate', by: ['rei'], to: [me], comes: tick(4, 18, 0), lapses: tick(4, 18, 30), free: ['rei'] }] })).toMatchObject({ taken: true });
    // a player character answers for themselves; someone unknown is nobody
    for (const who of [me, 'nobody']) await expect(x.g.say({ id: 'm2', text: 'Hello.', scene: { place: 'school', with: ['rei'], assents: [who] } })).rejects.toMatchObject({ kind: 'invalid_input' });
  });

  // ---- 1.88.1: what a reply is told keeps to who knows what; what someone means is not what happened; a change
  // holds from when it is made ----
  /** the reply's instructions for a few words in town after the arrangement's time (with: who is there) */
  const toldAfter = async (x: Awaited<ReturnType<typeof due>>, withWhom: string[], text = 'Hello.') => {
    x.model.draft('[after] The square is quiet.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[after]'), { present: withWhom });
    await x.g.say({ id: 'after', text, scene: { place: 'town', with: withWhom } });
    return JSON.parse(drafts(x).at(-1)!).messages.map((m: any) => m.content).join('\n') as string;
  };
  it('AN17 after its time the reply is told who knows what: someone named in what was written down and not there for it is not told it as theirs; those who do know are; a promise simply not kept stays between them as before', async () => {
    // Yui was there and Sora was not: Yui knows what she found; Sora knows what she did herself
    let x = await due('hall');
    await reports(x, 'c1', [x.me], { away: ['sora'], free: ['sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    let e = settled(x)!, told = await toldAfter(x, ['sora']);
    expect(e.visibility.knower_ids).toEqual([]);
    expect(found(x, x.me)!.visibility.knower_ids).toEqual([x.me]);
    expect(told).toContain('NOT KEPT');
    expect(told).not.toContain(e.account);
    expect(told).not.toContain('Yui Hara was at the assembly hall');
    expect(told).toContain('Sora Minami knows only that it was arranged, and what Sora Minami did at that time; Sora Minami was not there for it, and does not know where anyone else was then or what anyone found.');
    expect(told).not.toContain('does not mean to come');
    // she hears of it afterwards (the program's word): from then on it is hers to know too
    x = await due('hall');
    await reports(x, 'c1', [x.me], { away: ['sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    e = settled(x)!;
    await x.g.establish({ id: 'heard', entries: [{ type: 'learn', who: ['sora'], event: x.missed()[0] }] });
    expect(await toldAfter(x, ['sora'])).toContain(`- ${e.account} [Known to Sora Minami.]`);
    // neither was there: nobody is handed where the other was
    x = await due('hall');
    await reports(x, 'c1', [], { away: [x.me, 'sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    e = settled(x)!; told = await toldAfter(x, ['sora']);
    expect(told).not.toContain(e.account);
    expect(told).not.toContain('within its time Yui Hara was elsewhere');
    expect(told).toContain('Sora Minami knows only that it was arranged');
    // Sora was there and Yui was not: it is Sora's to know, and not told as something Yui knows
    x = await due('hall');
    await reports(x, 'c1', ['sora'], { away: [x.me] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    e = settled(x)!; told = await toldAfter(x, ['sora']);
    expect(told).toContain(`- ${e.account} [Known to Sora Minami; NOT known to Yui Hara, who is not told it by the narration as something they know`);
    // both there by one report (together, and no meeting said): both know
    x = await due('hall');
    await reports(x, 'c1', [x.me, 'sora']);
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    e = settled(x)!; told = await toldAfter(x, ['sora']);
    expect(told).toContain(`- ${e.account} [Known to Sora Minami.]`);
    // nothing shown of anyone (a chat): she waited, the player character did not come, and both know it
    x = await due('hall', { days: undefined });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    e = settled(x)!; told = await toldAfter(x, ['sora']);
    expect(e.account).toContain('Sora Minami kept to it at the assembly hall until D2 17:30; Yui Hara did not come, and sent no word.');
    expect(told).toContain(`- ${e.account} [Known to Sora Minami.]`);
    // someone who was no part of it is told nothing of it
    x = await due('hall');
    await reports(x, 'c1', [x.me], { away: ['sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 31) });
    expect(await toldAfter(x, ['rei'])).not.toContain('NOT KEPT');
  });

  it('AN17b what she means is not told as what happened: free of it and shown there, or not in the scene now, nothing says she has not come or sent no word; someone shown elsewhere is not told as waiting', async () => {
    const during = async (x: Awaited<ReturnType<typeof due>>, place: string, withWhom: string[]) => {
      x.model.draft('[now] A clock strikes.');
      x.model.on('evaluate', (i) => String(i.candidate).includes('[now]'), { present: withWhom });
      await x.g.say({ id: 'now', text: 'I look around.', scene: { place, with: withWhom } });
      return JSON.parse(drafts(x).at(-1)!).messages.map((m: any) => m.content).join('\n') as string;
    };
    // she did not mean to come and something else brought her to the hall; ten minutes on the player character is in town
    let x = await due('hall');
    await reports(x, 'c1', ['sora'], { free: ['sora'] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 10) });
    let told = await during(x, 'town', []);
    expect(cameOf(x)).toContain('sora');
    expect(told).not.toMatch(/has not come|No word of it was sent|does not mean to come/);
    expect(told).toContain('Sora Minami is not in this scene, and is not shown waiting for it anywhere: where Sora Minami is now is not told here.');
    // nothing shown of anyone, she is free of it, and the player character waits in the hall: she is not played as
    // waiting there, and nothing is said of why
    x = await due('hall');
    await reports(x, 'c1', [], { free: ['sora'] });
    told = await during(x, 'hall', []);
    expect(told).toContain('Sora Minami is not in this scene, and is not shown waiting for it anywhere');
    expect(told).not.toMatch(/has not come|No word of it was sent|does not mean to come/);
    // it holds her and she was shown elsewhere: not told as waiting either
    x = await due('hall');
    await reports(x, 'c1', [], { away: ['sora'] });
    told = await during(x, 'hall', []);
    expect(told).toContain('Sora Minami is not in this scene, and is not shown waiting for it anywhere');
    // it holds her and nothing is shown: the usual course, she is where it was to be
    x = await due('hall');
    told = await during(x, 'town', []);
    expect(told).not.toContain('is not shown waiting');
    // free of it and there with the player character after all: it takes place, and nothing private is said of it
    x = await due('hall');
    await reports(x, 'c1', [], { free: ['sora'] });
    told = await during(x, 'hall', ['sora']);
    expect(x.met()).toBe(true);
    expect(told).not.toMatch(/does not mean to come|is not shown waiting/);
  });

  it('AN18 a change holds from when it is made: freed of it at ten past, she was in the hall at five past, and held again at twenty past she was not there in between; the same after a save, for who is in the hall, and with no model asked', async () => {
    const x = await begun({}, tick(2, 16, 45));
    const me = x.g.players()[0];
    const meet = { type: 'consequence' as const, id: 'meet', what: 'Sora meets Yui', by: ['sora'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) };
    const at = (g: typeof x.g, m: number) => g.whereabouts({ who: 'sora', at: tick(2, 17, m) }), inHall = (g: typeof x.g, m: number) => g.present({ places: ['hall'], at: tick(2, 17, m) }).some((w) => w.who === 'sora');
    const own = at(x.g, 5).place;   // her afternoon as it would be
    expect(own).not.toBe('hall');
    // before its time, a change of mind changes all of it: nothing of it has happened yet
    await x.g.establish({ id: 'e1', entries: [{ ...meet, free: ['sora'] }] });
    expect(at(x.g, 5).place).toBe(own);
    await x.g.establish({ id: 'e2', entries: [meet, { ...meet, free: [] }] });
    expect(at(x.g, 5)).toMatchObject({ by: 'commitment', place: 'hall' });
    // 17:00 to 17:10 she is held; at 17:10 she is freed of it
    await x.g.advance({ id: 't0', to: tick(2, 17, 0) });
    await x.g.advance({ id: 't1', to: tick(2, 17, 10) });
    await x.g.establish({ id: 'e3', entries: [{ ...meet, came: ['sora'] }] });   // (a report changes nothing of it)
    expect(at(x.g, 5)).toMatchObject({ by: 'commitment', place: 'hall', commitment: { from: tick(2, 17, 0), to: tick(2, 17, 30) } });
    await x.g.establish({ id: 'e4', entries: [{ ...meet, free: ['sora'] }] });
    expect(at(x.g, 5)).toMatchObject({ by: 'commitment', place: 'hall' });
    expect(inHall(x.g, 5)).toBe(true);
    // (from ten past her time is her own again: what she does with what is left of the afternoon)
    const then = at(x.g, 15).place;
    expect(then).not.toBe('hall');
    expect(inHall(x.g, 15)).toBe(false);
    // at 17:20 she is held again: the ten minutes between stay hers
    await x.g.advance({ id: 't2', to: tick(2, 17, 20) });
    await x.g.establish({ id: 'e5', entries: [{ ...meet, free: [] }] });
    const all = (g: typeof x.g) => [5, 15, 25].map((m) => at(g, m).place);
    expect(all(x.g)).toEqual(['hall', then, 'hall']);
    expect((await x.g.held({ who: 'sora', from: tick(2, 17, 0), to: tick(2, 17, 30) })).filter((h) => h.id === 'meet').map((h) => [h.from, h.to])).toEqual([[tick(2, 17, 0), tick(2, 17, 10)], [tick(2, 17, 20), tick(2, 17, 30)]]);
    const y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(all(y.g)).toEqual(['hall', then, 'hall']);
    expect(x.model.calls).toHaveLength(0);
    // the other way round: free of it from the start, held from ten past
    const z = await begun({}, tick(2, 16, 45));
    const zme = z.g.players()[0], zmeet = { ...meet, to: [zme, 'hall'] };
    await z.g.establish({ id: 'e1', entries: [{ ...zmeet, free: ['sora'] }] });
    await z.g.advance({ id: 't0', to: tick(2, 17, 0) });
    await z.g.advance({ id: 't1', to: tick(2, 17, 10) });
    await z.g.establish({ id: 'e2', entries: [{ ...zmeet, away: ['sora'] }] });
    await z.g.establish({ id: 'e3', entries: [{ ...zmeet, free: [] }] });
    expect([5, 15].map((m) => at(z.g, m).place)).toEqual([own, 'hall']);
    // moved to another time while under way: what its time had taken stays, the rest goes with it
    const w = await begun({}, tick(2, 16, 45));
    const wme = w.g.players()[0], wmeet = { ...meet, to: [wme, 'hall'] };
    await w.g.establish({ id: 'e1', entries: [wmeet] });
    await w.g.advance({ id: 't0', to: tick(2, 17, 0) });
    await w.g.advance({ id: 't1', to: tick(2, 17, 10) });
    await w.g.establish({ id: 'e2', entries: [{ ...wmeet, comes: tick(2, 18, 0), lapses: tick(2, 18, 30) }] });
    expect(at(w.g, 5).place).toBe('hall');
    expect(at(w.g, 15).place).not.toBe('hall');
    expect(w.g.whereabouts({ who: 'sora', at: tick(2, 18, 10) })).toMatchObject({ by: 'commitment', place: 'hall' });
  });

  // ---- 1.89.0: something of their own that gives way (yields), decided by the program's ruling ----
  const ERRAND = { type: 'consequence' as const, id: 'ink', what: 'Sora goes to Lower Linden for ink', by: ['sora'], to: ['town'], comes: tick(2, 16, 30), lapses: tick(2, 17, 30), yields: true };
  type Rule = NonNullable<GameOptions['rule']>;
  /** Sora has an errand of her own from half past four to half past five, and is asked to meet in the hall at five */
  const asked = async (rule: Rule | undefined, more: HostEntry[] = [], scene: Record<string, unknown> = SCENE) => {
    const seen: string[] = [];
    const x = await begun(rule ? { rule: async (asks) => { for (const a of asks) if ('arrange' in a) seen.push(JSON.stringify(a.arrange.inTheWay ?? null)); return rule(asks); } } : {});
    const me = x.g.players()[0];
    await x.g.establish({ id: 'e1', entries: [ERRAND, ...more] });
    const before = [tick(2, 16, 40), tick(2, 17, 10)].map((t) => x.g.whereabouts({ who: 'sora', at: t }).place);
    x.model.calls.length = 0;
    x.model.draft(YES, '[no] Sora shakes her head. "Not today."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[yes]'), meet(me));
    x.model.on('evaluate', (i) => String(i.candidate).includes('[no]'), { arrangements: [], present: ['sora'] });
    const turn = await x.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene });
    const where = (g = x.g) => [tick(2, 16, 40), tick(2, 17, 10)].map((t) => g.whereabouts({ who: 'sora', at: t }).place);
    return { ...x, me, turn, seen, before, where, ids: () => query.consequences(x.g.world()!, {}).map((c) => c.id).sort() };
  };
  const WAY = [{ who: 'sora', id: 'ink', what: ERRAND.what, from: tick(2, 17, 0), to: tick(2, 17, 30), place: 'town' }];

  it('AN19 an errand of her own that gives way: the program is asked with what is in the way, and decides — she comes and the errand gives way for that time, she says yes and keeps to her errand, or she refuses; nothing of it without the reply that is kept', async () => {
    // she comes: the errand has her until five and the meeting from then; the errand stands, not given up
    let x = await asked((asks) => asks.map(() => ({ ok: true })));
    expect(x.before).toEqual(['town', 'town']);
    expect(x.turn.reply).toContain('[yes]');
    expect(drafts(x)).toHaveLength(1);
    expect(x.seen).toEqual([JSON.stringify(WAY)]);
    expect(x.turn.arranged).toMatchObject([{ by: ['sora'], comes: tick(2, 17, 0), inTheWay: WAY }]);
    expect(x.turn.arranged[0].free).toBeUndefined();
    expect(x.where()).toEqual(['town', 'hall']);
    expect(x.ids()).toEqual([x.turn.arranged[0].id, 'ink'].sort());
    expect(query.consequences(x.g.world()!, {}).find((c) => c.id === 'ink')).toMatchObject({ yields: true, comes: ERRAND.comes, lapses: ERRAND.lapses });
    expect(x.g.whereabouts({ who: 'sora', at: tick(2, 16, 40) })).toMatchObject({ by: 'commitment', from: tick(2, 16, 30), to: tick(2, 17, 0), commitment: { id: 'ink' } });
    expect((await x.g.held({ who: 'sora', from: tick(2, 17, 0), to: tick(2, 17, 30) })).map((h) => [h.id, !!h.yields])).toEqual([['ink', true], [x.turn.arranged[0].id, false]]);
    expect(x.g.present({ places: ['town'], at: tick(2, 17, 10) }).some((w) => w.who === 'sora')).toBe(false);
    let y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(x.where(y.g)).toEqual(['town', 'hall']);
    // the next reply is told the errand is hers still, and where she is instead
    x.model.draft('[later] Sora turns a page.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[later]'), { arrangements: [], present: ['sora'] });
    await x.g.say({ id: 'm2', text: 'I sit down beside her.', scene: SCENE });
    expect(drafts(x).at(-1)).toContain('is at \\"Sora meets Yui in the assembly hall\\" instead; this is not given up, and has the rest of its time.');

    // she says yes and keeps to her errand: it stands as said and takes none of her time
    x = await asked((asks) => asks.map((a) => ('arrange' in a ? { ok: true, free: ['sora', 'rei', 'nobody'] } : { ok: true })));
    expect(x.turn.reply).toContain('[yes]');
    expect(x.turn.arranged).toMatchObject([{ by: ['sora'], free: ['sora'], inTheWay: WAY }]);
    expect(x.where()).toEqual(['town', 'town']);
    expect(query.consequences(x.g.world()!, {}).find((c) => c.id === x.turn.arranged[0].id)).toMatchObject({ free: ['sora'] });
    y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(x.where(y.g)).toEqual(['town', 'town']);

    // she refuses: the reply is written again with the program's reason, and nothing is arranged; the errand is as it was
    x = await asked((asks) => asks.map((a) => ('arrange' in a ? { ok: false, why: 'she has something of her own to see to then' } : { ok: true })));
    expect(x.turn.reply).toContain('[no]');
    expect(x.turn.arranged).toEqual([]);
    expect(drafts(x)).toHaveLength(2);
    expect(drafts(x)[1]).toContain('and cannot: she has something of her own to see to then');
    expect(drafts(x)[1]).not.toContain('has already undertaken');
    expect(x.ids()).toEqual(['ink']);
    expect(x.where()).toEqual(['town', 'town']);
  });

  it('AN19b only what gives way is the program\'s to decide: with no ruling program, with something else she undertook, or with a fixed event she knows of, she cannot agree, as before; a program that said beforehand she says yes is not asked again', async () => {
    // no program that rules: the errand stands in the way like anything she undertook
    let x = await asked(undefined);
    expect(x.turn.reply).toContain('[no]');
    expect(drafts(x)[1]).toContain('has already undertaken');
    expect(x.ids()).toEqual(['ink']);
    // an errand and a promise at that hour: the promise refuses it, and the program is not asked about it
    x = await asked((asks) => asks.map(() => ({ ok: true, free: ['sora'] })), [{ type: 'consequence', id: 'duty', what: 'Sora helps Rei with the lanterns', by: ['sora'], to: ['rei'], comes: tick(2, 17, 10), lapses: tick(2, 17, 25) }]);
    expect(x.turn.reply).toContain('[no]');
    expect(x.seen).toEqual([]);
    expect(drafts(x)[1]).toContain('has already undertaken \\"Sora helps Rei with the lanterns\\"');
    expect(x.ids()).toEqual(['duty', 'ink']);
    // not marked as giving way: as before, whatever the program would say
    const firm = await begun({ rule: (asks) => asks.map(() => ({ ok: true })) });
    await firm.g.establish({ id: 'e1', entries: [{ ...ERRAND, yields: false }] });
    firm.model.calls.length = 0;
    firm.model.draft(YES, '[no] Sora shakes her head. "Not today."');
    firm.model.on('evaluate', (i) => String(i.candidate).includes('[yes]'), meet(firm.g.players()[0]));
    firm.model.on('evaluate', (i) => String(i.candidate).includes('[no]'), { arrangements: [], present: ['sora'] });
    expect((await firm.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE })).reply).toContain('[no]');
    // said beforehand (scene.assents): free of it, and nothing is in the way to decide
    x = await asked((asks) => asks.map(() => ({ ok: true })), [], { ...SCENE, assents: ['sora'] });
    expect(x.turn.arranged).toMatchObject([{ free: ['sora'] }]);
    expect(x.turn.arranged[0].inTheWay).toBeUndefined();
    expect(x.seen).toEqual(['null']);
    expect(x.where()).toEqual(['town', 'town']);
    // a fixed event she knows of has her: refused before the program is asked
    const z = game({ rule: (asks) => asks.map(() => ({ ok: true, free: ['rei'] })) });
    await z.g.start(twoFixed('none', 'long'), { at: tick(4, 12, 0), players: [ME], seed: 'seed-1' });
    const me = z.g.players()[0], quote = 'I will go to town with you and stay until half past six.';
    await z.g.establish({ id: 'e1', entries: [{ type: 'consequence', id: 'walk', what: 'Rei walks by the river', by: ['rei'], to: ['town'], comes: tick(4, 17, 30), lapses: tick(4, 18, 30), yields: true }] });
    z.model.calls.length = 0;
    z.model.draft(`[rei-yes] Rei nods. "${quote}"`, '[rei-no] Rei shakes her head. "I cannot."');
    z.model.on('evaluate', (i) => String(i.candidate).includes('[rei-yes]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['rei'], with: [me], what: 'Rei stays in town with Yui', place: 'town', at: T(tick(4, 17, 30)), until: T(tick(4, 18, 30)), quote }], present: ['rei'] });
    z.model.on('evaluate', (i) => String(i.candidate).includes('[rei-no]'), { arrangements: [], present: ['rei'] });
    const turn = await z.g.say({ id: 'm1', text: 'I ask Rei to stay in town with me until half past six.', scene: { place: 'school', with: ['rei'] } });
    expect(turn.reply).toContain('[rei-no]');
    expect(turn.arranged).toEqual([]);
    expect(drafts(z)[1]).toContain('which takes place whatever is arranged');
  });

  it('AN19c the ruling takes effect with the reply that is kept, and only then: a draft written again, a reply that fails, and the same turn said again leave one arrangement or none; two who undertake it are decided each for themselves', async () => {
    // two things are arranged in one draft: Sora's is let stand (she keeps to her errand), Rei's is refused, and the
    // reply is written again arranging nothing — nothing of the first draft's ruling is left
    const two = await begun({ rule: (asks) => asks.map((a) => ('arrange' in a ? (a.arrange.by.includes('rei') ? { ok: false, why: 'the gate is shut by then' } : { ok: true, free: ['sora'] }) : { ok: true })) });
    const p0 = two.g.players()[0], q1 = "Five o'clock, in the hall. I will be there.", q2 = 'And I will be at the gate at six.';
    await two.g.establish({ id: 'e1', entries: [ERRAND] });
    two.model.calls.length = 0;
    two.model.draft(`[two] Sora nods. "${q1}" Rei adds: "${q2}"`, '[no] Sora shakes her head. "Not today."');
    two.model.on('evaluate', (i) => String(i.candidate).includes('[two]'), { arrangements: [
      { id: null, status: 'made', answer: 'yes', who: ['sora'], with: [p0], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: T(tick(2, 17, 0)), until: T(tick(2, 17, 45)), quote: q1 },
      { id: null, status: 'made', answer: 'yes', who: ['rei'], with: [p0], what: 'Rei meets Yui at the school', place: 'school', at: T(tick(2, 18, 0)), until: T(tick(2, 18, 30)), quote: q2 }], present: ['sora', 'rei'] });
    two.model.on('evaluate', (i) => String(i.candidate).includes('[no]'), { arrangements: [], present: ['sora', 'rei'] });
    const t2 = await two.g.say({ id: 'm1', text: 'I ask them both.', scene: { place: 'school', with: ['sora', 'rei'] } });
    expect(drafts(two)).toHaveLength(2);
    expect(t2.reply).toContain('[no]');
    expect(t2.arranged).toEqual([]);
    expect(query.consequences(two.g.world()!, {}).map((c) => c.id)).toEqual(['ink']);
    expect(two.g.whereabouts({ who: 'sora', at: tick(2, 17, 10) }).place).toBe('town');
    // the reply cannot be written at all: nothing is arranged, and the same turn said again arranges it once
    const failing = await begun({ rule: (asks) => asks.map(() => ({ ok: true })) });
    const me = failing.g.players()[0];
    await failing.g.establish({ id: 'e1', entries: [ERRAND] });
    failing.model.on('evaluate', (i) => String(i.candidate).includes('[yes]'), meet(me));
    failing.model.failTask.draft = 50;
    await expect(failing.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE })).rejects.toThrow();
    expect(query.consequences(failing.g.world()!, {}).map((c) => c.id)).toEqual(['ink']);
    failing.model.failTask.draft = 0;
    failing.model.draft(YES);
    const again = await failing.g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall at five.', scene: SCENE });
    expect(again.arranged).toHaveLength(1);
    expect(query.consequences(failing.g.world()!, {}).map((c) => c.id).sort()).toEqual([again.arranged[0].id, 'ink'].sort());
    expect(failing.g.whereabouts({ who: 'sora', at: tick(2, 17, 10) }).place).toBe('hall');
    // Sora and Rei both undertake it, each with an errand of her own: Rei says yes and keeps to hers, Sora comes
    const both = await begun({ rule: (asks) => asks.map((a) => ('arrange' in a ? { ok: true, free: ['rei'] } : { ok: true })) });
    const mine = both.g.players()[0], quote = 'We will both be in the hall at five.';
    await both.g.establish({ id: 'e1', entries: [ERRAND, { type: 'consequence', id: 'post', what: 'Rei takes a letter to the post', by: ['rei'], to: ['town'], comes: tick(2, 16, 45), lapses: tick(2, 17, 15), yields: true }] });
    both.model.draft(`[both] Sora glances at Rei. "${quote}"`);
    both.model.on('evaluate', (i) => String(i.candidate).includes('[both]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora', 'rei'], with: [mine], what: 'Sora and Rei meet Yui in the assembly hall', place: 'hall', at: T(tick(2, 17, 0)), until: T(tick(2, 17, 45)), quote }], present: ['sora', 'rei'] });
    const turn = await both.g.say({ id: 'm1', text: 'I ask them both to meet me in the hall at five.', scene: { place: 'school', with: ['sora', 'rei'] } });
    expect(turn.arranged).toMatchObject([{ by: ['sora', 'rei'], free: ['rei'] }]);
    expect(turn.arranged[0].inTheWay!.map((i) => [i.who, i.id, i.from, i.to])).toEqual([['sora', 'ink', tick(2, 17, 0), tick(2, 17, 30)], ['rei', 'post', tick(2, 17, 0), tick(2, 17, 15)]]);
    expect(['sora', 'rei'].map((w) => both.g.whereabouts({ who: w, at: tick(2, 17, 10) }).place)).toEqual(['hall', 'town']);
  });

  it('AN19d with no reply at all: what gives way has the rest of its time around what does not, whichever was written first, and what cannot be otherwise is over both; looked back at, it is as it was', async () => {
    const x = await begun({}, tick(2, 16, 0));
    const me = x.g.players()[0];
    const meetAt = { type: 'consequence' as const, id: 'meet', what: 'Sora meets Yui', by: ['sora'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 15) };
    const place = (m: number) => x.g.whereabouts({ who: 'sora', at: tick(2, 16, m) }).place;   // (minutes after four)
    await x.g.establish({ id: 'e1', entries: [meetAt, ERRAND] });
    expect([40, 65, 80].map(place)).toEqual(['town', 'hall', 'town']);
    expect(x.g.whereabouts({ who: 'sora', at: tick(2, 17, 20) })).toMatchObject({ by: 'commitment', from: tick(2, 17, 15), to: tick(2, 17, 30), commitment: { id: 'ink' } });
    // the errand is no longer one that gives way, from twenty to five on: the one that began first has her, and the
    // ten minutes before that are as they were
    await x.g.advance({ id: 't1', to: tick(2, 16, 40) });
    await x.g.establish({ id: 'e2', entries: [{ ...ERRAND, yields: false }] });
    expect([35, 65, 80].map(place)).toEqual(['town', 'town', 'town']);
    await x.g.establish({ id: 'e3', entries: [{ ...ERRAND, yields: true }] });
    expect([35, 65, 80].map(place)).toEqual(['town', 'hall', 'town']);
    expect(x.model.calls).toHaveLength(0);
    await expect(x.g.establish({ id: 'bad', entries: [{ ...ERRAND, yields: 'yes' as unknown as boolean }] })).rejects.toThrow(/"yields" is true or false/);
  });

  // ---- 1.89.1: what one reply arranges, taken together; and an arrangement that took place, remembered ----
  /** in one reply Sora agrees to two things: `first` in the hall at five, and `second` */
  const twoIn = async (second: Record<string, unknown>, o: Partial<GameOptions> = {}, scene: Record<string, unknown> = SCENE, who2 = ['sora']) => {
    const x = await begun(o);
    const me = x.g.players()[0], q1 = "Five o'clock, in the hall. I will be there.", q2 = 'And the other thing as well.';
    x.model.draft(`[two] Sora nods. "${q1}" "${q2}"`, '[one] Sora shakes her head. "One thing at a time."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[two]'), { arrangements: [
      { id: null, status: 'made', answer: 'yes', who: ['sora'], with: [me], what: 'Sora meets Yui in the assembly hall', place: 'hall', at: T(tick(2, 17, 0)), until: T(tick(2, 17, 45)), quote: q1 },
      { id: null, status: 'made', answer: 'yes', who: who2, with: [me], what: 'the other thing', place: 'town', at: T(tick(2, 17, 15)), until: T(tick(2, 18, 0)), quote: q2, ...second }], present: ['sora', 'rei'] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[one]'), { arrangements: [], present: ['sora', 'rei'] });
    const turn = await x.g.say({ id: 'm1', text: 'I ask for both.', scene: { ...scene, with: ['sora', 'rei'] } });
    return { ...x, me, turn, standing: () => query.consequences(x.g.world()!, {}).length };
  };

  it('AN20 in one reply nobody of the world agrees to be at two places at once: the reply is written again and neither is dropped by code; what does not exclude each other is kept — one of them takes none of her time, they follow each other, they are at one place, they are two people\'s', async () => {
    // two places, times that overlap, both would have her: written again
    let x = await twoIn({});
    expect(drafts(x)).toHaveLength(2);
    expect(drafts(x)[1]).toContain('undertakes two things for the same time at two places');
    expect(drafts(x)[1]).toContain('agrees to one of them only');
    expect(x.turn.reply).toContain('[one]');
    expect(x.turn.arranged).toEqual([]);
    expect(x.standing()).toBe(0);
    // the same with a program that lets everything stand
    x = await twoIn({}, { rule: (asks) => asks.map(() => ({ ok: true })) });
    expect(x.turn.reply).toContain('[one]');
    expect(x.standing()).toBe(0);
    // the program has her say yes to the second and keep her time: both stand, and she is in the hall
    x = await twoIn({}, { rule: (asks) => asks.map((a) => ('arrange' in a && a.arrange.place === 'town' ? { ok: true, free: ['sora'] } : { ok: true })) });
    expect(x.turn.reply).toContain('[two]');
    expect(x.turn.arranged.map((a) => a.free ?? null)).toEqual([null, ['sora']]);
    expect(afternoon(x, 'sora', tick(2, 17, 20)).place).toBe('hall');
    // said beforehand that she says yes whatever she has (assents): neither takes her time
    x = await twoIn({}, {}, { ...SCENE, assents: ['sora'] });
    expect(x.turn.arranged.map((a) => a.free)).toEqual([['sora'], ['sora']]);
    // one ends as the other begins
    x = await twoIn({ at: T(tick(2, 17, 45)), until: T(tick(2, 18, 30)) });
    expect(x.turn.reply).toContain('[two]');
    expect(x.standing()).toBe(2);
    expect([tick(2, 17, 20), tick(2, 17, 50)].map((t) => afternoon(x, 'sora', t).place)).toEqual(['hall', 'town']);
    // both in the hall: one stay serves both
    x = await twoIn({ place: 'hall' });
    expect(x.turn.reply).toContain('[two]');
    expect(x.standing()).toBe(2);
    // the second has no place said
    x = await twoIn({ place: null });
    expect(x.standing()).toBe(2);
    // the second is Rei's
    x = await twoIn({}, {}, SCENE, ['rei']);
    expect(x.turn.reply).toContain('[two]');
    expect(x.standing()).toBe(2);
    expect(['sora', 'rei'].map((w) => afternoon(x, w, tick(2, 17, 20)).place)).toEqual(['hall', 'town']);
  });

  it('AN21 an arrangement the program said took place, with no scene of it: the next reply with her is told that they met and what for, as theirs to know — not while it is under way, not to someone who was no part of it, and no longer once something they both lived since is on record', async () => {
    const told = async (x: Awaited<ReturnType<typeof begun>>, id: string, withWhom: string[]) => {
      x.model.draft(`[${id}] The hall is quiet.`);
      x.model.on('evaluate', (i) => String(i.candidate).includes(`[${id}]`), { arrangements: [], present: withWhom });
      await x.g.say({ id, text: 'Did we meet as planned this afternoon?', scene: { place: 'hall', with: withWhom } });
      return JSON.parse(drafts(x).at(-1)!).messages.map((m: any) => m.content).join('\n') as string;
    };
    const x = await begun({ keepsTime: true }, tick(2, 16, 45));
    const me = x.g.players()[0];
    const meetAt = { type: 'consequence' as const, id: 'meet', what: 'Sora meets Yui about the Cobalt ledger', by: ['sora'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) };
    await x.g.establish({ id: 'e1', entries: [meetAt] });
    await x.g.advance({ id: 't0', to: tick(2, 17, 0) });
    await x.g.establish({ id: 'e2', entries: [{ ...meetAt, met: true }] });
    // under way: it is in what is arranged, not in what took place
    expect(await told(x, 'during', ['sora'])).not.toContain('KEPT (');
    await x.g.advance({ id: 't1', to: tick(2, 17, 40) });
    expect(query.outcomes(x.g.world()!, { id: 'meet' })[0].state).toBe('met');
    const line = '- Sora meets Yui about the Cobalt ledger (D2 17:00, at the assembly hall): it took place — Sora Minami and Yui Hara met for it. [Known to Sora Minami, Yui Hara, who were there; to nobody else by this.]';
    const after = await told(x, 'after', ['sora']);
    expect(after).toContain('KEPT (');
    expect(after).toContain(line);
    expect(after).not.toContain('NOT KEPT');
    // someone who was no part of it is told nothing of it
    expect(await told(x, 'rei', ['rei'])).not.toContain('Cobalt ledger');
    // the program writes down what they both lived since (its own memory of the meeting): that is then what is
    // remembered, and this line is not said beside it
    await x.g.establish({ id: 'e3', entries: [{ type: 'event', id: 'kept', title: 'They went through the Cobalt ledger', account: 'Sora and Yui went through the Cobalt ledger in the hall.', actors: [me, 'sora'], places: ['hall'], knownTo: [me, 'sora'] }] });
    expect(await told(x, 'later', ['sora'])).not.toContain('KEPT (');
  });

  it('AN22 a place within another is not another place: in one reply the hall and the school it is in are both kept, and she is in the hall while both hold — whichever was written first; two places apart still exclude each other; what cannot be otherwise still has her', async () => {
    // one reply: the hall at five, the school (the hall is in it) at a quarter past
    let x = await twoIn({ place: 'school' });
    expect(drafts(x)).toHaveLength(1);
    expect(x.standing()).toBe(2);
    expect([tick(2, 17, 5), tick(2, 17, 20), tick(2, 17, 50)].map((t) => afternoon(x, 'sora', t).place)).toEqual(['hall', 'hall', 'school']);
    // the dormitory is not in the school: written again
    x = await twoIn({ place: 'dorm' });
    expect(drafts(x)).toHaveLength(2);
    expect(x.standing()).toBe(0);
    // written by the program, in either order, the wider one beginning first or second: the same answer
    const span = (id: string, place: string, from: number, to: number) => ({ type: 'consequence' as const, id, what: `be at ${place}`, by: ['sora'], to: [place], comes: from, lapses: to });
    const hall = span('h', 'hall', tick(2, 17, 0), tick(2, 17, 45)), school = span('s', 'school', tick(2, 16, 30), tick(2, 18, 0));
    for (const order of [[hall, school], [school, hall]]) {
      const y = await begun();
      for (const [i, e] of order.entries()) await y.g.establish({ id: `e${i}`, entries: [e] });
      const at = (t: number) => afternoon(y, 'sora', t);
      expect([tick(2, 16, 40), tick(2, 17, 0), tick(2, 17, 44), tick(2, 17, 45)].map((t) => at(t).place)).toEqual(['school', 'hall', 'hall', 'school']);
      // (and each answer says from when to when it holds)
      expect([at(tick(2, 16, 40)).to, at(tick(2, 17, 20)).from, at(tick(2, 17, 20)).to, at(tick(2, 17, 50)).from]).toEqual([tick(2, 17, 0), tick(2, 17, 0), tick(2, 17, 45), tick(2, 17, 45)]);
    }
    // two places side by side (neither in the other): as before, the one that began first
    const y = await begun();
    await y.g.establish({ id: 'e', entries: [span('d', 'dorm', tick(2, 17, 10), tick(2, 17, 40)), hall] });
    expect(afternoon(y, 'sora', tick(2, 17, 20)).place).toBe('hall');
    // what cannot be otherwise has her at the school: something undertaken in its hall does not take her from it
    const firm = { id: 'assembly', what: 'the assembly', from: tick(2, 16, 30), to: tick(2, 18, 0), place: 'school', firm: true };
    const z = await begun();
    await z.g.establish({ id: 'e', entries: [hall] });
    const w = arrange.at(z.g.world()!, { who: 'sora', at: tick(2, 17, 20), seed: 's', stretches: [], commitments: [firm] });
    expect([w.place, w.commitment?.id]).toEqual(['school', 'assembly']);
  });

  // ---- 1.95.2: what is written down when its time runs out is so at that moment, and each of its people has of it
  // what they were in a position to see; being in reach of a scene is not being in it ----
  /** the player character in the hall at five, gone by ten past; Sora — where `late` — alone in the hall at twenty past */
  const apart = async (late: boolean) => {
    const x = await due('hall');
    await reports(x, 'c1', [x.me]);
    await x.g.advance({ id: 'a1', to: tick(2, 17, 10) });
    await reports(x, 'c2', [], { away: [x.me] });
    await x.g.advance({ id: 'a2', to: tick(2, 17, 20) });
    if (late) await reports(x, 'c3', ['sora']);
    await x.g.advance({ id: 'a3', to: tick(2, 17, 31) });
    return x;
  };
  const eventsOf = (s: ReturnType<typeof project>) => [...s._state.occurrences.values()].filter((o) => o.occurrenceId.startsWith('missed:'));

  it('AN23 two who came at two times were never there together: the world has both; each has what they did and found, from when its time ran out — not the other\'s coming, and not before', async () => {
    const x = await apart(true), w = x.g.world()!, base = `missed:meet:${tick(2, 17, 0)}`, END = tick(2, 17, 30);
    // the world: what was shown, all of it, and how it ended
    expect(query.outcomes(w, { id: 'meet' })).toMatchObject([{ state: 'lapsed', at: END, came: [x.me, 'sora'], away: [x.me] }]);
    const whole = w._state.occurrences.get(base)!;
    expect(whole).toMatchObject({ title: 'They did not meet: Sora meets Yui', time: { lo: END, hi: END }, actors: [], affected: [x.me, 'sora'], visibility: { mode: 'restricted', knower_ids: [] },
      account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it for a part of its time; Sora Minami was at the assembly hall for it within its time. They did not meet.' });
    // each has their own, and it says nothing of the other's coming
    const mine = w._state.occurrences.get(`${base}:${x.me}`)!, hers = w._state.occurrences.get(`${base}:sora`)!;
    expect(mine).toMatchObject({ title: 'Yui Hara came; Sora Minami was not there: Sora meets Yui', time: { lo: END, hi: END }, actors: [x.me], affected: ['sora'], visibility: { mode: 'restricted', knower_ids: [x.me] },
      account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was at the assembly hall for it for a part of its time; Sora Minami was not found there. They did not meet.' });
    expect(hers).toMatchObject({ title: 'Sora Minami came; Yui Hara was not there: Sora meets Yui', actors: ['sora'], affected: [x.me], visibility: { mode: 'restricted', knower_ids: ['sora'] },
      account: 'It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not found there; Sora Minami was at the assembly hall for it within its time. They did not meet.' });
    expect(x.missed()).toEqual([base, `${base}:${x.me}`, `${base}:sora`]);
    for (const [who, own, other] of [[x.me, mine, hers], ['sora', hers, mine]] as const) {
      // now: their own, and neither the whole nor the other's
      expect(query.knowsOf(w, who, base)).toBe(false);
      expect(query.knowsOf(w, who, own.occurrenceId)).toBe(true);
      expect(query.knowsOf(w, who, other.occurrenceId)).toBe(false);
      const now = project(w, { as: who });
      expect(eventsOf(now).map((o) => o.occurrenceId)).toEqual([own.occurrenceId]);
      expect(query.outcomes(now, { id: 'meet' })).toMatchObject([{ state: 'lapsed', came: [who] }]);
      expect(query.recall(w, { about: [x.me, 'sora'], viewer: who }).filter((e) => e.id.startsWith('missed:')).map((e) => e.id)).toEqual([own.occurrenceId]);
      // looking back, with all that is written down today: a minute into it nobody knew how it would end, and at
      // the last minute before its end neither
      for (const then of [tick(2, 17, 1), END - 1]) {
        expect(query.knowsOf(w, who, own.occurrenceId, then)).toBe(false);
        const back = project(w, { as: who, at: then });
        expect(eventsOf(back)).toEqual([]);
        expect(query.outcomes(back, { id: 'meet' })).toMatchObject([{ state: 'standing' }]);
      }
      expect(query.knowsOf(w, who, own.occurrenceId, END)).toBe(true);
    }
    // the same after a save, and nothing is written twice
    const y = game();
    await y.g.resume(PACK, x.saves.at(-1)!);
    await y.g.advance({ id: 'a4', to: tick(2, 18, 0) });
    expect([...y.g.world()!._state.occurrences.keys()].filter((k) => k.startsWith('missed:'))).toEqual(x.missed());
    expect(y.g.world()!._state.occurrences.get(`${base}:${x.me}`)).toEqual(mine);
    expect(query.knowsOf(y.g.world()!, x.me, `${base}:${x.me}`, END - 1)).toBe(false);
    // that they met is not said afterwards, as before
    await expect(reports(y as any, 'late', [], { met: true } as any)).rejects.toMatchObject({ kind: 'contradiction' });
  });

  it('AN23b what someone knows does not change with what another did where they could not see it: the same knowledge and the same words to a third person, whether or not she came after they had left; having heard of it, or having met, is another matter', async () => {
    const a = await apart(false), b = await apart(true);
    // (as it is, but for what is drawn anew in every game: the player character's id, the ids of records and of the
    // original events as they took place, and the number a record has in the ledger)
    const plain = (x: Awaited<ReturnType<typeof due>>, v: unknown) => JSON.stringify(v).split(x.me).join('ME').replace(/"(recordId|commitId|branchId)":"[^"]*"/g, '"$1":""').replace(/"seq":\d+/g, '"seq":0').replace(/occ_[0-9a-f]+/g, 'occ');
    // the world differs
    expect(query.outcomes(a.g.world()!, { id: 'meet' })[0].came).toEqual([a.me]);
    expect(query.outcomes(b.g.world()!, { id: 'meet' })[0].came).toEqual([b.me, 'sora']);
    expect(settled(a)!.account).not.toBe(settled(b)!.account);
    // what the player character has of it does not: the events she knows of, and the arrangement as she has it
    const knowsOf = (x: Awaited<ReturnType<typeof due>>) => { const v = project(x.g.world()!, { as: x.me }); return plain(x, { events: eventsOf(v), outcomes: query.outcomes(v, { id: 'meet' }), recall: query.recall(x.g.world()!, { about: [x.me, 'sora'], viewer: x.me }) }); };
    expect(knowsOf(a)).toBe(knowsOf(b));
    expect(knowsOf(a)).toContain('Sora Minami was not found there');
    // and neither does what the next reply is told, with someone who had no part in it
    const ASK = 'Rei, what happened when Sora was to meet Yui in the assembly hall?';
    const [toRei, toReiToo] = [plain(a, await toldAfter(a, ['rei'], ASK)), plain(b, await toldAfter(b, ['rei'], ASK))];
    expect(toRei).toBe(toReiToo);
    expect(toRei).toContain('Yui Hara was at the assembly hall for it for a part of its time; Sora Minami was not found there. They did not meet.');
    expect(toRei).not.toMatch(/Sora Minami was at the assembly hall|NOT KEPT/);
    // with Sora herself: each is told with what they have, and the whole is told as nobody's
    const c = await apart(true), withSora = await toldAfter(c, ['sora']);
    expect(withSora).toContain('NOT KEPT');
    expect(withSora).toContain('- What Sora Minami has of it: It was arranged: Sora meets Yui (D2 17:00). Yui Hara was not found there; Sora Minami was at the assembly hall for it within its time. They did not meet. [Known to Sora Minami: this, and no more of it');
    expect(withSora).not.toContain(settled(c)!.account);
    // she hears the whole of it afterwards (the program's word): from then on, and not before, she knows it
    const d = await apart(true), base = d.missed()[0];
    await d.g.advance({ id: 'a4', to: tick(2, 17, 40) });
    await d.g.establish({ id: 'heard', entries: [{ type: 'learn', who: [d.me], event: base }] });
    expect(query.knowsOf(d.g.world()!, d.me, base)).toBe(true);
    expect(query.knowsOf(d.g.world()!, d.me, base, tick(2, 17, 35))).toBe(false);
    expect(eventsOf(project(d.g.world()!, { as: d.me })).map((o) => o.account)).toContain(settled(d)!.account);
    expect(query.knowsOf(d.g.world()!, 'sora', base)).toBe(false);
    // and where they did meet, nothing of the kind is written, and both have that they met
    const m = await due('hall');
    await reports(m, 'c1', [m.me, 'sora'], { met: true } as any);
    await m.g.advance({ id: 'a3', to: tick(2, 17, 31) });
    expect(m.missed()).toEqual([]);
    for (const who of [m.me, 'sora']) expect(query.outcomes(project(m.g.world()!, { as: who }), { id: 'meet' })).toMatchObject([{ state: 'met', came: [m.me, 'sora'] }]);
  });

  it('AN23c a scene shows its people there together: who was already shown there and is in the scene is told with the others, so that those in it have each other\'s being there — and not that of someone who came apart from them', async () => {
    const x = await begun({}, tick(2, 16, 45)), me = x.g.players()[0];
    const trio = { type: 'consequence' as const, id: 'trio', what: 'Sora and Rei meet Yui', by: ['sora', 'rei'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 30) };
    await x.g.establish({ id: 'e1', entries: [trio] });
    await x.g.advance({ id: 't0', to: tick(2, 17, 0) });
    // the program: Yui is in the hall (alone, at five); at ten past a scene there with Sora; Rei alone at twenty past
    await x.g.establish({ id: 'c1', entries: [{ ...trio, came: [me] }] });
    await x.g.advance({ id: 't1', to: tick(2, 17, 10) });
    x.model.draft('[two] Sora looks round the hall. "No Rei yet."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[two]'), { present: ['sora'] });
    await x.g.say({ id: 'm1', text: 'We wait.', scene: { place: 'hall', with: ['sora'] } });
    expect(x.g.world()!._state.consequences.filter((c) => c.id === 'trio').at(-1)).toMatchObject({ came: ['sora', me] });   // (one telling, of both)
    await x.g.advance({ id: 't2', to: tick(2, 17, 20) });
    await x.g.establish({ id: 'c2', entries: [{ ...trio, came: ['rei'] }] });
    await x.g.advance({ id: 't3', to: tick(2, 17, 31) });
    const base = `missed:trio:${tick(2, 17, 0)}`, of = (who: string) => x.g.world()!._state.occurrences.get(`${base}:${who}`)!.account;
    const HALL = 'was at the assembly hall for it within its time';
    expect(x.g.world()!._state.occurrences.get(base)!.account).toBe(`It was arranged: Sora and Rei meet Yui (D2 17:00). Yui Hara ${HALL}; Sora Minami ${HALL}; Rei Kanzaki ${HALL}. They did not meet.`);
    expect(of(me)).toBe(`It was arranged: Sora and Rei meet Yui (D2 17:00). Yui Hara ${HALL}; Sora Minami ${HALL}; Rei Kanzaki was not found there. They did not meet.`);
    expect(of('sora')).toBe(of(me));
    expect(of('rei')).toBe(`It was arranged: Sora and Rei meet Yui (D2 17:00). Yui Hara was not found there; Sora Minami was not found there; Rei Kanzaki ${HALL}. They did not meet.`);
    expect(query.outcomes(project(x.g.world()!, { as: 'sora' }), { id: 'trio' })).toMatchObject([{ came: ['sora', me] }]);
    expect(query.outcomes(project(x.g.world()!, { as: 'rei' }), { id: 'trio' })).toMatchObject([{ came: ['rei'] }]);
  });

  it('AN24 being in reach of a scene is not being in it: someone the program named as knowing what a scene shows, who acts in it from elsewhere, did not come — what they do and say is kept, and only being there settles what was to be in person', async () => {
    const CALL = '[call] From the telephone, Sora says: "I am calling from the dorm."', TALK = '[talk] Rei looks up. "The code is 7412."';
    const called = { ref: 'o1', title: 'Sora calls from the dorm', account: 'On the telephone, Sora says she is calling from the dorm.', actors: ['sora'], affected: [], locations: [], quote: 'I am calling from the dorm', origin: 'gm' };
    const said = { ref: 'o1', title: 'Rei says the code', account: 'Rei says the code.', actors: ['rei', 'sora'], affected: [], locations: [], quote: 'The code is 7412', origin: 'gm' };
    const turn = async (o: { reply: string; read: object; scene?: object; options?: Partial<GameOptions> }) => {
      const x = await due('hall', o.options);
      x.model.draft(o.reply);
      x.model.on('evaluate', (i) => String(i.candidate).includes(o.reply.slice(0, 6)), o.read);
      const r = await x.g.say({ id: 'm1', text: 'What is the news?', ...(o.scene ? { scene: o.scene as any } : {}) });
      const w = x.g.world()!, e = w._state.occurrences.get(r.events[0].id)!;
      return { x, r, actors: e.actors, knows: query.knowsOf(w, 'sora', e.occurrenceId), state: query.outcomes(w, { id: 'meet' })[0].state, came: cameOf(x), here: r.asks.filter((a: any) => a.here === true).map((a: any) => a.who) };
    };
    const hall = (more: object = {}) => ({ place: 'hall', with: ['rei'], ...more });
    // not named at all: she does nothing in it and knows nothing of it
    expect(await turn({ reply: TALK, read: { present: ['rei'], occurrences: [said] }, scene: hall() })).toMatchObject({ actors: ['rei'], knows: false, state: 'standing', here: [] });
    // named as knowing, and only hearing: she knows, and did not come
    expect(await turn({ reply: TALK, read: { present: ['rei'], occurrences: [{ ...said, actors: ['rei'] }] }, scene: hall({ knownTo: ['sora'] }) })).toMatchObject({ actors: ['rei'], knows: true, state: 'standing', here: [] });
    // everyone knows: that names nobody as in reach to act
    expect(await turn({ reply: TALK, read: { present: ['rei'], occurrences: [said] }, scene: hall({ knownTo: 'public' }) })).toMatchObject({ actors: ['rei'], knows: true, state: 'standing', here: [] });
    // on the telephone: what she does is hers and she knows it; she is not in the hall, and the player character is
    const phone = await turn({ reply: CALL, read: { present: ['rei'], occurrences: [called] }, scene: hall({ knownTo: ['sora'] }) });
    expect(phone).toMatchObject({ actors: ['sora'], knows: true, state: 'standing', here: [] });
    expect(phone.came).toEqual([phone.x.me]);
    // (and when its time runs out, it is as it was shown: the player character came, and she was not found there)
    await phone.x.g.advance({ id: 'p1', to: tick(2, 17, 31) });
    expect(found(phone.x, phone.x.me)).toMatchObject({ title: 'Yui Hara came; Sora Minami was not there: Sora meets Yui', visibility: { knower_ids: [phone.x.me] } });
    expect(found(phone.x, 'sora')).toBeUndefined();
    // (the same when the reviewer leaves out who is there: a list left out is no word of where anyone is)
    expect(await turn({ reply: CALL, read: { occurrences: [called] }, scene: hall({ knownTo: ['sora'] }) })).toMatchObject({ actors: ['sora'], state: 'standing' });
    // what she undertakes on the telephone is her own word, and kept; someone not named as in reach undertakes nothing
    const LATER = '[later] From the telephone, Sora says: "Six o\'clock, by the gate. I will be there."';
    const agrees = (me: string) => ({ present: ['rei'], occurrences: [{ ...called, title: 'Sora says she will come at six', account: 'On the telephone, Sora says she will come at six.', quote: 'Six o\'clock, by the gate' }],
      arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora'], with: [me], what: 'Sora meets Yui by the gate', place: 'school', at: T(tick(2, 18, 0)), until: T(tick(2, 18, 30)), quote: 'Six o\'clock, by the gate. I will be there.' }] });
    const byPhone = await due('hall');
    byPhone.model.draft(LATER);
    byPhone.model.on('evaluate', (i) => String(i.candidate).includes('[later]'), agrees(byPhone.me));
    expect((await byPhone.g.say({ id: 'm1', text: 'When, then?', scene: hall({ knownTo: ['sora'] }) as any })).arranged).toMatchObject([{ status: 'made', by: ['sora'], comes: tick(2, 18, 0) }]);
    expect(byPhone.met()).toBe(false);
    const unnamed = await due('hall');
    unnamed.model.draft(LATER);
    unnamed.model.on('evaluate', (i) => String(i.candidate).includes('[later]'), agrees(unnamed.me));
    expect((await unnamed.g.say({ id: 'm1', text: 'When, then?', scene: hall() as any })).arranged).toEqual([]);
    // really there: the program said so
    expect(await turn({ reply: TALK, read: { present: ['rei', 'sora'], occurrences: [said] }, scene: { place: 'hall', with: ['rei', 'sora'] } })).toMatchObject({ actors: ['rei', 'sora'], state: 'met', here: [] });
    // the reply brings her in, and the program is asked: let in, she is there; (asked and nothing said against it, the same)
    const asked: any[] = [];
    const letIn = await turn({ reply: TALK, read: { present: ['rei', 'sora'], occurrences: [said] }, scene: hall(), options: { rule: (asks) => { asked.push(...asks); return asks.map(() => ({ ok: true })); } } });
    expect(letIn).toMatchObject({ actors: ['rei', 'sora'], state: 'met', here: ['sora'] });
    expect(asked.filter((a) => a.here === true)).toMatchObject([{ who: 'sora' }]);
    expect(await turn({ reply: TALK, read: { present: ['rei', 'sora'], occurrences: [said] }, scene: hall() })).toMatchObject({ state: 'met', here: ['sora'] });
    // a conversation, where nobody said who is there: who acts in the reply is read as there, as before
    expect(await turn({ reply: CALL, read: { occurrences: [called] } })).toMatchObject({ actors: ['sora'], state: 'met' });
  }, 60000);
});
