// RD: the days of the world's people in a game driven by a program (createGame's `days`, src/core/runtime/days.ts),
// on the invented school of examples/runtime-host: lessons end at 16:00, boarders are in the house by 19:00.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, tick } from './fake';
import { createGame, type DayOf, type DrawOption, type GameOptions, type Stretch } from '../../src/core/runtime/api';

const PACK = readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8');
const ME = { name: 'Yui Hara', description: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.' };
type Opt = DrawOption & { place?: string; text?: string; options?: Opt[] };
const STUDENTS = ['sora', 'rei'];
const H = 60;
/** a boarder's day; the far trip (the old mill, two hours and a half all told) is rare */
const student = (far = 6) => (_who: string, d: DayOf): Stretch<Opt>[] => [
  { id: 'lessons', from: d.from + 8 * H, to: d.from + 16 * H, options: [{ id: 'class', place: 'school', text: 'in lessons' }] },
  { id: 'afternoon', from: d.from + 16 * H, to: d.from + 19 * H, options: [
    { id: 'stay', weight: 50, options: [{ id: 'study', takes: 30, place: 'school', text: 'studying in the library' }, { id: 'room', takes: 10, place: 'dorm', text: 'in her room' }] },
    { id: 'town', weight: 44, takes: 60, place: 'town', text: 'down in Lower Linden', needs: { fact: ['gate', 'open'], is: true } },
    { id: 'far', weight: far, takes: 150, place: 'old-mill', text: 'out at the old mill', needs: { fact: ['gate', 'open'], is: true } },
  ] },
  { id: 'night', from: d.from + 19 * H, to: d.from + 32 * H, options: [{ id: 'in', place: 'dorm', text: 'in the boarding house' }] },
];
const staff = (who: string, d: DayOf): Stretch<Opt>[] => [{ id: 'duty', from: d.from + 7 * H, to: d.from + 22 * H, options: [{ id: 'post', place: who === 'tobe' ? 'school' : 'dorm' }] }];
const days = (far = 6) => ({ people: [...STUDENTS, 'arai', 'tobe'], of: (who: string, d: DayOf) => (STUDENTS.includes(who) ? student(far)(who, d) : staff(who, d)) });

function game(o: Partial<GameOptions> = {}) {
  const model = new ScriptedModel();
  const saves: string[] = [];
  const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), onSave: (s) => { saves.push(s); }, questionTimeoutMs: 5000, replyTimeoutMs: 5000, days: days(), ...o });
  return { g, model, saves };
}
async function begun(o: Partial<GameOptions> = {}, startAt = tick(0, 8, 0), seed = 'seed-1') {
  const x = game(o);
  await x.g.start(PACK, { at: startAt, players: [ME], seed });
  x.model.calls.length = 0;
  return x;
}
const open = { id: 'open', entries: [{ type: 'facts' as const, changes: [{ entity: 'gate', predicate: 'open', set: true }] }] };

describe('the days of the world\'s people', () => {
  it('RD1 an ordinary afternoon: asked by person or by place, in any order, the same; no model is asked; another seed is another afternoon', async () => {
    const x = await begun();
    await x.g.establish(open);
    await x.g.advance({ id: 'c1', to: tick(0, 16, 30) });
    const byPlace = Object.fromEntries(['school', 'dorm', 'town', 'old-mill'].map((p) => [p, x.g.present({ places: [p] }).map((w) => w.who)]));
    const byPerson = Object.fromEntries(['sora', 'rei', 'arai', 'tobe'].map((who) => [who, x.g.whereabouts({ who }).place]));
    for (const [who, place] of Object.entries(byPerson)) expect(byPlace[place!], who).toContain(who);
    expect(Object.values(byPlace).flat().sort()).toEqual(['arai', 'rei', 'sora', 'tobe']);
    // asked again, in the other order, the same
    for (const who of ['tobe', 'arai', 'rei', 'sora']) expect(x.g.whereabouts({ who }).place).toBe(byPerson[who]);
    expect(x.g.present().map((w) => [w.who, w.place])).toEqual(['sora', 'rei', 'arai', 'tobe'].map((who) => [who, byPerson[who]]));
    expect(byPerson.arai).toBe('dorm'); expect(byPerson.tobe).toBe('school');
    expect(x.g.whereabouts({ who: 'sora' })).toMatchObject({ by: 'draw', stretch: 'afternoon', from: tick(0, 16, 0), to: tick(0, 19, 0) });
    // a stretch that runs past midnight is found from the day it began in
    expect(x.g.whereabouts({ who: 'sora', at: tick(1, 3, 0) })).toMatchObject({ by: 'draw', stretch: 'night', place: 'dorm', from: tick(0, 19, 0), to: tick(1, 8, 0) });
    expect(x.g.whereabouts({ who: 'sora', at: tick(1, 8, 0) })).toMatchObject({ stretch: 'lessons', place: 'school' });
    expect(x.model.calls).toHaveLength(0);
    // the same seed in another game gives the same afternoons; another seed does not give all of them
    const afternoons = async (seed: string) => { const y = await begun({}, tick(0, 8, 0), seed); await y.g.establish(open); return Array.from({ length: 12 }, (_, d) => STUDENTS.map((who) => y.g.whereabouts({ who, at: tick(d, 17, 0) }).path.join('/')).join(' ')); };
    expect(await afternoons('seed-1')).toEqual(await afternoons('seed-1'));
    expect(await afternoons('seed-2')).not.toEqual(await afternoons('seed-1'));
    // without days the game does not answer
    const none = await begun({ days: undefined });
    expect(() => none.g.whereabouts({ who: 'sora' })).toThrow(/no "days"/);
  });

  it('RD2 the original story has its people where it needs them: Rei is in the hall for the Lantern Night, and the afternoon before it is too short to go far', async () => {
    const x = await begun({ days: days(100000) }, tick(4, 9, 0));   // every student would go far if there were time
    await x.g.establish(open);
    expect(x.g.whereabouts({ who: 'sora', at: tick(4, 16, 30) })).toMatchObject({ path: ['far'], place: 'old-mill', to: tick(4, 19, 0) });
    const rei = x.g.whereabouts({ who: 'rei', at: tick(4, 16, 30) });
    expect(rei.path).not.toEqual(['far']);
    expect([rei.from, rei.to]).toEqual([tick(4, 16, 0), tick(4, 18, 0)]);
    expect(rei.layers[0].options.find((o) => o.id === 'far')).toMatchObject({ open: false, why: 'time', takes: 150 });
    expect(x.g.whereabouts({ who: 'rei', at: tick(4, 18, 20) })).toMatchObject({ by: 'commitment', place: 'hall', commitment: { id: 'event:lantern-night', what: 'The Lantern Night' }, from: tick(4, 18, 0), to: tick(4, 19, 0) });
    expect(x.g.present({ places: ['hall'], at: tick(4, 18, 20) }).map((w) => w.who)).toEqual(['rei']);
    // once it has happened it is still where she was
    await x.g.advance({ id: 'fri', to: tick(4, 21, 0) });
    expect(x.g.whereabouts({ who: 'rei', at: tick(4, 18, 20) })).toMatchObject({ by: 'commitment', place: 'hall' });
    expect(x.g.whereabouts({ who: 'rei' }).place).toBe('dorm');
    expect(x.model.calls).toHaveLength(0);
  });

  it('RD3 an event of the story that will not happen binds nobody: with the gate shut Sora does not slip out, and is in the house', async () => {
    const x = await begun({}, tick(1, 9, 0));
    await x.g.establish(open);
    expect(x.g.whereabouts({ who: 'sora', at: tick(1, 20, 0) })).toMatchObject({ by: 'commitment', place: 'town', commitment: { id: 'event:sora-slips-out' }, from: tick(1, 19, 30) });
    expect(x.g.whereabouts({ who: 'sora', at: tick(1, 19, 10) })).toMatchObject({ by: 'draw', place: 'dorm', to: tick(1, 19, 30) });
    await x.g.establish({ id: 'shut', entries: [{ type: 'facts', note: 'the gate is locked early', changes: [{ entity: 'gate', predicate: 'open', set: false }] }] });
    expect(x.g.whereabouts({ who: 'sora', at: tick(1, 20, 0) })).toMatchObject({ by: 'draw', place: 'dorm' });
    // and it is settled so when time passes it: nobody was in the town that night
    await x.g.advance({ id: 'tue', to: tick(1, 23, 0) });
    expect(x.g.present({ places: ['town'], at: tick(1, 20, 0) })).toEqual([]);
    expect(x.g.whereabouts({ who: 'sora', at: tick(1, 20, 0) }).place).toBe('dorm');
  });

  it('RD4 a meeting agreed changes that person\'s afternoon and nobody else\'s; called off, the afternoon is as it was', async () => {
    const x = await begun({ days: days(100000) }, tick(2, 9, 0));
    await x.g.establish(open);
    const before = STUDENTS.map((who) => x.g.whereabouts({ who, at: tick(2, 17, 0) }).path.join('/'));
    expect(before).toEqual(['far', 'far']);
    const me = x.g.players()[0];
    await x.g.establish({ id: 'agree', entries: [{ type: 'consequence', id: 'meet-sora', what: 'Sora meets Yui in the hall', by: ['sora'], to: [me, 'hall'], comes: tick(2, 17, 0), lapses: tick(2, 17, 45) }] });
    expect(x.g.whereabouts({ who: 'sora', at: tick(2, 17, 10) })).toMatchObject({ by: 'commitment', place: 'hall', commitment: { id: 'meet-sora' } });
    expect(x.g.whereabouts({ who: 'sora', at: tick(2, 16, 20) }).path).not.toEqual(['far']);
    expect(x.g.whereabouts({ who: 'rei', at: tick(2, 17, 0) }).path).toEqual(['far']);
    await x.g.establish({ id: 'off', entries: [{ type: 'consequence', id: 'meet-sora', over: true }] });
    expect(STUDENTS.map((who) => x.g.whereabouts({ who, at: tick(2, 17, 0) }).path.join('/'))).toEqual(before);
    // time stops for the player at a meeting that is kept
    await x.g.establish({ id: 'agree2', entries: [{ type: 'consequence', id: 'meet-rei', what: 'Rei meets Yui at the gate', by: ['rei'], to: [me], comes: tick(2, 16, 30), lapses: tick(2, 17, 0) }] });
    const moved = await x.g.advance({ id: 'wed', to: tick(2, 18, 0) });
    expect(moved.stopped).toMatchObject({ why: 'coming', at: tick(2, 16, 30), what: 'Rei meets Yui at the gate' });
    expect(x.model.calls).toHaveLength(0);
  });

  it('RD5 what was looked at once it had begun is kept in the save: a later version of the program that weighs the options differently does not undo it', async () => {
    const x = await begun({}, tick(0, 8, 0));
    await x.g.establish(open);
    await x.g.advance({ id: 'c1', to: tick(0, 16, 30) });
    const seen = x.g.whereabouts({ who: 'sora' });
    const ahead = x.g.whereabouts({ who: 'sora', at: tick(1, 17, 0) });
    await x.g.advance({ id: 'c2', to: tick(0, 16, 40) });   // the next save carries what was looked at
    const saved = JSON.parse(x.saves.at(-1)!);
    expect(saved.seed).toBe('seed-1');
    expect(saved.kept).toEqual({ [seen.key!]: seen.path });
    // every option weighed the other way round
    const flipped = (who: string, d: DayOf): Stretch<Opt>[] => (STUDENTS.includes(who) ? student()(who, d).map((s) => ({ ...s, options: s.options.map((o) => ({ ...o, weight: seen.path[0] === o.id ? 0.0001 : 100000 })) })) : staff(who, d));
    const y = game({ days: { people: days().people, of: flipped } });
    await y.g.resume(PACK, x.saves.at(-1)!);
    expect(y.g.whereabouts({ who: 'sora' })).toMatchObject({ path: seen.path, place: seen.place });
    expect(y.g.whereabouts({ who: 'sora', at: tick(1, 17, 0) }).path[0]).not.toBe(seen.path[0]);
    void ahead;
    // the same program continues the same days
    const z = game();
    await z.g.resume(PACK, x.saves.at(-1)!);
    expect(z.g.whereabouts({ who: 'sora', at: tick(1, 17, 0) }).path).toEqual(ahead.path);
    expect(z.g.present().map((w) => [w.who, w.place])).toEqual(x.g.present().map((w) => [w.who, w.place]));
  });

  it('RD6 the scene told with a message: the world writes into it, with what the people there are about; whom the reply brings in or sends away is asked of the program', async () => {
    const asked: any[] = [];
    const x = await begun({ rule: (asks) => { asked.push(asks); return asks.map((a) => ('who' in a && a.who === 'rei' && a.here ? { ok: false, why: 'Rei is down in the town, half an hour away' } : { ok: true })); } }, tick(0, 8, 0));
    await x.g.establish(open);
    await x.g.advance({ id: 'c1', to: tick(0, 16, 30) });
    const sora = x.g.whereabouts({ who: 'sora' }), rei = x.g.whereabouts({ who: 'rei' });
    const text = (w: typeof sora) => (w.doing.at(-1) as Opt).text!;
    x.model.draft('[RD6a] Sora looks up from her book. The door opens and Rei walks in.', '[RD6b] Sora looks up from her book. "Rei? In town, I think."');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RD6a]'), { present: ['sora', 'rei'] });
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RD6b]'), { present: ['sora'] });
    const turn = await x.g.say({ id: 'm1', text: 'I ask Sora whether she has seen Rei.', scene: { place: sora.place!, with: ['sora'] } });
    expect(turn.reply).toContain('[RD6b]');
    expect(turn.asks).toEqual([]);
    expect(asked).toEqual([[{ who: 'rei', here: true, by: 'reply' }]]);
    const stories = x.model.calls.filter((c) => c.task === 'draft').map((c) => JSON.stringify(c.input));
    expect(stories).toHaveLength(2);
    // the GM is told the scene and the days: Sora here, Rei (named by the player) where her day has her
    expect(stories[0]).toContain('with the player character: Sora Minami, and nobody else');
    expect(stories[0]).toContain(`Sora Minami (here): ${text(sora)}, until D0 19:00. Before that, since D0 08:00: in lessons.`);
    expect(stories[0]).toContain(`Rei Kanzaki (not here): ${text(rei)}`);
    expect(stories[1]).toContain('The reply brings Rei Kanzaki to the player character, and it cannot: Rei is down in the town, half an hour away');
    // the reviewer is told who was there
    const review = x.model.calls.find((c) => c.task === 'evaluate')!.input;
    expect(review.scene_before.with).toEqual([{ id: 'sora', name: 'Sora Minami' }]);
    expect(review.scene_before.place.id).toBe(sora.place);
    expect(x.g.record().find((r) => r.id === 'm1')).toMatchObject({ scene: { place: sora.place, with: ['sora'] } });
    // what the GM was told is kept
    const lessons = (who: string) => x.g.whereabouts({ who, at: tick(0, 10, 0) }).key!;
    expect(Object.keys(JSON.parse(x.saves.at(-1)!).kept).sort()).toEqual([sora.key!, rei.key!, lessons('sora'), lessons('rei')].sort());

    // someone leaves, and the program lets it stand: it comes back as an ask to carry out
    x.model.draft('[RD6c] Sora shuts her book and goes out without a word.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RD6c]'), { present: [] });
    const second = await x.g.say({ id: 'm2', text: 'I tell Sora I know about the gate key.', scene: { place: sora.place!, with: ['sora'] } });
    expect(second.asks).toEqual([{ who: 'sora', here: false, by: 'reply' }]);
    // told nobody is there, the scene is empty whatever the last reply left
    x.model.draft('[RD6d] The room is empty.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RD6d]'), { present: [] });
    const third = await x.g.say({ id: 'm3', text: 'I look around.', scene: { place: 'dorm', with: [] } });
    expect(third.asks).toEqual([]);
    expect(JSON.stringify(x.model.calls.filter((c) => c.task === 'draft').at(-1)!.input)).toContain('the scene is at the boarding house; nobody is with the player character');
    // the reply takes the player character somewhere else: asked, refused, written again where the scene is
    const places: any[] = [];
    const y = await begun({ rule: (asks) => { places.push(asks); return asks.map((a) => ('to' in a ? { ok: false, why: 'the player walks there on the map, not in a reply' } : { ok: true })); } }, tick(0, 16, 30));
    y.model.draft('[RD6f] You say goodbye and cross the yard to the assembly hall.', '[RD6g] You say goodbye and step to the door.');
    y.model.on('evaluate', (i) => String(i.candidate).includes('[RD6f]'), { present: [], player_places: ['hall', 'school'] });
    y.model.on('evaluate', (i) => String(i.candidate).includes('[RD6g]'), { present: ['sora'], player_places: ['dorm'] });
    const moved = await y.g.say({ id: 'm1', text: 'I say goodbye to Sora and go over to the hall.', scene: { place: 'dorm', with: ['sora'] } });
    expect(moved.reply).toContain('[RD6g]');
    expect(places[0]).toEqual([{ who: 'sora', here: false, by: 'reply' }, { to: ['hall', 'school'], by: 'reply' }]);
    expect(JSON.stringify(y.model.calls.filter((c) => c.task === 'draft').at(-1)!.input)).toContain('The reply takes the player character to the assembly hall, and it cannot: the player walks there on the map, not in a reply. The player character is still at the boarding house when this reply ends');
    // a reply that ends in a place the told one lies in has not moved them
    y.model.draft('[RD6h] The school is quiet.');
    y.model.on('evaluate', (i) => String(i.candidate).includes('[RD6h]'), { present: [], player_places: ['hall', 'school'] });
    expect((await y.g.say({ id: 'm2', text: 'I listen.', scene: { place: 'school', with: [] } })).asks).toEqual([]);
    // without a scene told, nothing is asked about who came
    x.model.draft('[RD6e] Rei comes in.');
    x.model.on('evaluate', (i) => String(i.candidate).includes('[RD6e]'), { present: ['rei'] });
    expect((await x.g.say({ id: 'm4', text: 'I wait.' })).asks).toEqual([]);
    await expect(x.g.say({ id: 'm5', text: 'x', scene: { place: 'sora' } })).rejects.toThrow(/not a place/);
    await expect(x.g.say({ id: 'm6', text: 'x', scene: { with: ['nobody'] } })).rejects.toThrow(/not a person/);
    expect(x.g.record().some((r) => r.id === 'm5' || r.id === 'm6')).toBe(false);
  });
});
