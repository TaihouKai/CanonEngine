// A program with no screen and no conversation of its own, driving a game on Canon Engine: the kind of host a 2D
// game or a simulation is. The world is a small invented one (linden-hall.canon.json: a boarding school and one week
// of its term); the program keeps its own clock and its own things (whether the gate stands open, who has the key),
// and the engine keeps the story true, has the world answer what the player writes, and settles what time crosses.
//
// It uses the public interface only (the one built file) and walks eleven paths:
//   1. a day and a half with nobody writing: the original story runs its course, and no model is asked anything;
//   2. the player talks the watchman into opening the gate: the reply would open it, the program rules that the key
//      breaks, the reply is written again; the program's receipt of the failure, sent twice, counts once;
//   3. the game is saved, the program "starts again", and the game goes on where it was;
//   4. a reply lets time pass: the program is asked, moves its clock, and the story's next event is settled.
//   5. something is coming for the player: time asked past it stops there, the program plays it and goes on;
//   6. what the story still needs: the program asks before its own simulation ends someone, and is refused if it tries.
//   7. an ordinary afternoon (days.mjs): where everyone is, asked by place and by person, with no model; the day of a
//      far trip under this seed; an afternoon the story cuts short; a meeting agreed and called off;
//   8. the program tells the scene with the player's message; the reply brings in someone who is elsewhere, the
//      program says no by looking up where she is, and the reply is written again;
//   9. what people agree to: a meeting agreed in a reply is kept by the game; moved by agreement; a change the
//      program's house rule refuses; the one who agreed cannot get there (the program's receipt, counted once);
//      someone a fixed event needs cannot agree to be elsewhere; and a meeting the player character misses.
//  10. the program decides for its people, and no reply is written: it asks what has someone at a time (the rule of
//      path 9, with no text to read), offers them only what they could do, has them choose, gets the line they say,
//      and establishes what came of it.
//  11. the player character is held to her word like anyone, and the program to the world's rules: what she undertook
//      herself stops time when it comes due and is written down when she does not keep it; and an entry that would
//      undo a fixed event, or have the dead act, is refused.
//
// Run:  node examples/runtime-host/host.mjs        (what it prints with the written answers: expected.txt)
// By default the model is a table of written answers (answers.mjs: no network, no cost, the same every run). To play
// it with a real model, set MODEL_URL (an OpenAI-compatible API's base address), MODEL_KEY and MODEL_NAME.
import { readFileSync } from 'node:fs';
import { createGame, chatCompletions, choose, speak, query, API_VERSION } from '../../dist/canon-runtime.mjs';
import { writtenAnswers } from './answers.mjs';
import { days } from './days.mjs';

const pack = readFileSync(new URL('./linden-hall.canon.json', import.meta.url), 'utf8');
const real = !!process.env.MODEL_URL;
const written = writtenAnswers();
const complete = real ? chatCompletions({ story: { url: process.env.MODEL_URL, key: process.env.MODEL_KEY, model: process.env.MODEL_NAME } }) : written.complete;

const t = (day, h, m = 0) => day * 1440 + h * 60 + m;                    // this world counts minutes from Monday 00:00
const say = (...a) => console.log(...a);
const fact = (game, entity, predicate) => query.fact(game.world(), entity, predicate).value;

// ---- the program's side: what it decides, and where it keeps the game -------------------------------------------
let disk = null;                                                         // stands for a file
let keyWhole = true;                                                     // the program's own state of the gate key
let scenePlace = null;                                                   // where the program has the player character
const options = {
  complete,
  owns: ['open', 'holder'],                                              // the gate and the key are the program's
  keepsTime: true,                                                       // and so is the clock
  // asked before a reply is kept: can what it shows of my things come about?
  rule: (asks) => asks.map((ask) => {
    // someone the reply brings to the player: only if this program's map has them where the scene is
    if ('who' in ask && ask.here) {
      const w = game.whereabouts({ who: ask.who });
      return w.place === scenePlace ? { ok: true } : { ok: false, why: `${query.entity(game.world(), ask.who).name} is ${w.doing.at(-1)?.text || 'elsewhere'}` };
    }
    if ('change' in ask && ask.change.entity === 'gate' && ask.change.set === true && query.now(game.world()) >= t(1, 20, 0)) {
      keyWhole = false;                                                  // this program's rule: the worn key does not survive a night opening
      return { ok: false, why: 'the old key breaks in the lock as he turns it, and the gate stays shut' };
    }
    // what someone undertakes for a later time: this program's house rule has boarders in from seven
    if ('arrange' in ask && ask.arrange.comes % 1440 >= 19 * 60) return { ok: false, why: 'boarders are in the boarding house from seven, when the roll is called' };
    return { ok: true };
  }),
  onSave: (saved) => { disk = saved; },
  replyLength: 'about 80 words',
  days,                                                                  // the days of the school's people (days.mjs)
};
let game = createGame(options);

say(`Canon Engine runtime ${API_VERSION} — ${real ? `model ${process.env.MODEL_NAME}` : 'written answers'}\n`);

// ---- 1. a day and a half with nobody writing ----------------------------------------------------------------------
await game.start(pack, { at: t(0, 8), players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.' }] });
const me = game.players()[0];
say(`1. Monday 08:00. The player character is in the world: ${query.entity(game.world(), me).name}.`);
const before = written.asked.length;
// the program's own day: the watchman locks the gate at 20:00 and opens it at 06:30
await game.advance({ id: 'mon-2000', to: t(0, 20) });
await game.establish({ id: 'mon-lock', entries: [{ type: 'facts', note: 'Mr. Tobe locks the gate for the night', changes: [{ entity: 'gate', predicate: 'open', set: false }] }] });
await game.advance({ id: 'tue-0630', to: t(1, 6, 30) });
await game.establish({ id: 'tue-open', entries: [{ type: 'facts', note: 'Mr. Tobe opens the gate', changes: [{ entity: 'gate', predicate: 'open', set: true }] }] });
let moved = await game.advance({ id: 'tue-2000', to: t(1, 20) });
await game.establish({ id: 'tue-lock', entries: [{ type: 'facts', note: 'Mr. Tobe locks the gate for the night', changes: [{ entity: 'gate', predicate: 'open', set: false }] }] });
say(`   Tuesday 20:00. Settled on the way: ${moved.settled.map((s) => `${s.title} — ${s.disposition}`).join('; ')}.`);
say(`   Sora is out after hours: ${fact(game, 'sora', 'out_after_hours')}. The gate is open: ${fact(game, 'gate', 'open')}.`);
if (!real) say(`   Asked of the model on the way: ${written.asked.length - before} things.`);

// ---- 2. the watchman, the gate and the key --------------------------------------------------------------------------
await game.advance({ id: 'tue-2030', to: t(1, 20, 30) });
const turn = await game.say({ id: 'ask-tobe', text: 'I find Mr. Tobe at the gate and beg him to let me out for ten minutes: Sora is down in the town, and the warden is already on her round.' });
say(`\n2. Tuesday 20:30. Yui asks the watchman to open the gate.\n   The world answers: ${turn.reply}`);
say(`   The gate is open: ${fact(game, 'gate', 'open')}. Left for the program to carry out: ${turn.asks.length} things.`);
if (!keyWhole) {
  // the program carried the failure out in its own state, and says so; a receipt sent twice counts once
  const receipt = { id: 'key-broke', entries: [{ type: 'state', who: 'gate-key', text: 'broken off in the lock of the school gate' }] };
  const first = await game.establish(receipt), second = await game.establish(receipt);
  say(`   The program's receipt "the key broke": taken ${first.taken}, sent again: taken ${second.taken}.`);
  say(`   The key now: ${query.states(game.world(), 'gate-key').map((s) => s.text).join('; ')}.`);
}
say(`   What the world remembers of it: ${query.recall(game.world(), { text: 'gate key Tobe' }).slice(0, 2).map((e) => e.title).join('; ')}.`);

// ---- 3. saved, and continued by a program that has just started ---------------------------------------------------
const saved = disk;
game = createGame(options);
await game.resume(pack, saved);
say(`\n3. Saved and continued: it is ${query.time(game.world()).label}, the record has ${game.record().length} entries, the gate is open: ${fact(game, 'gate', 'open')}.`);

// ---- 4. a reply lets time pass: the clock is the program's --------------------------------------------------------
const wait = await game.say({ id: 'wait', text: 'There is nothing for it. I wait by the gate with Mr. Tobe until Sora comes back up the road.' });
say(`\n4. Yui waits.\n   The world answers: ${wait.reply}`);
for (const ask of wait.asks) {
  if (!('time' in ask)) continue;
  say(`   The reply reaches a later time ("${ask.quote}"); it is still ${query.time(game.world()).label} until the program moves its clock.`);
  moved = await game.advance({ id: 'after-wait', to: ask.time });
  say(`   Moved to ${query.time(game.world()).label}. Settled on the way: ${moved.settled.map((s) => `${s.title} — ${s.disposition}`).join('; ') || 'nothing'}.`);
}
moved = await game.advance({ id: 'wed-2100', to: t(2, 21) });
say(`   On to Wednesday 21:00: ${moved.settled.map((s) => `${s.title} — ${s.disposition}`).join('; ')}. The school has power: ${fact(game, 'school', 'power')}.`);

// ---- 5. time stops at what the world has for the player ------------------------------------------------------------
// the program's own simulation has the warden send for Yui; told to the engine, it is something that is coming
await game.establish({ id: 'summons', entries: [
  { type: 'consequence', id: 'summons', what: 'Ms. Arai has Yui come to her office about the night at the gate', by: ['arai'], to: [me], comes: t(3, 8) },
] });
moved = await game.advance({ id: 'thu-1800', to: t(3, 18) });
say(`\n5. The program asks for Thursday 18:00. Time stops at ${query.time(game.world()).label}: ${moved.stopped?.why === 'coming' ? moved.stopped.what : 'nothing'}.`);
// the program plays it by its own means (a scene, a choice on a screen), says what came of it, and goes on
await game.establish({ id: 'summons-done', entries: [
  { type: 'event', id: 'arai-office', title: 'Ms. Arai hears Yui out about the night at the gate', actors: ['arai', me], places: ['school'] },
  { type: 'consequence', id: 'summons', over: true },
] });
moved = await game.advance({ id: 'thu-1800-on', to: t(3, 18) });
say(`   Played, and on to ${query.time(game.world()).label}. Settled on the way: ${moved.settled.map((s) => `${s.title} — ${s.disposition}`).join('; ') || 'nothing'}. Still coming for Yui: ${query.due(game.world()).filter((c) => c.to.includes(me)).length} things.`);

// ---- 6. what the story still needs ----------------------------------------------------------------------------------
// Friday's Lantern Night is fixed whatever the player does. Before the program's own simulation ends someone or
// something, it asks what the story still needs; a death it must not have is refused, and nothing is added.
const name = (id) => query.entity(game.world(), id).name;
say(`\n6. The story still needs: ${game.needs().map((n) => `${name(n.id)} (${n.as === 'alive' ? 'alive' : 'there'}) for "${n.title}"`).join('; ')}.`);
try {
  await game.establish({ id: 'rei-falls', entries: [{ type: 'facts', note: 'Rei falls from the bell tower', changes: [{ entity: 'rei', predicate: 'alive', set: false }] }] });
} catch (e) { say(`   The program's simulation has Rei die: refused (${e.kind}). ${e.message}`); }
moved = await game.advance({ id: 'fri-2000', to: t(4, 20) });
say(`   On to ${query.time(game.world()).label}: ${moved.settled.map((s) => `${s.title} — ${s.disposition}`).join('; ')}. The story still needs ${game.needs().length} things.`);

// ---- 7. an ordinary afternoon ------------------------------------------------------------------------------------------
// Another game, from Monday again, started with a seed: the same seed gives the same days on any machine.
game = createGame(options);
await game.start(pack, { at: t(0, 8), players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall, new this term; shares a room with Sora Minami.' }], seed: 'linden-hall-1' });
const asked7 = written.asked.length;
await game.advance({ id: 'mon-1630', to: t(0, 16, 30) });
const clock = (tick) => query.time(game.world(), tick).label.replace(/^D\d+ /, '');
const about = (w) => (w.by === 'commitment' ? w.commitment.what : w.doing.at(-1)?.text || 'nothing arranged');
say(`\n7. Monday 16:30, a game with the seed "linden-hall-1". By place:`);
for (const place of ['school', 'dorm', 'town', 'old-mill']) say(`   ${place}: ${game.present({ places: [place] }).map((w) => name(w.who)).join(', ') || 'nobody'}`);
say('   By person:');
for (const who of days.people) { const w = game.whereabouts({ who }); say(`   ${name(who)}: ${about(w)} (${w.place}), ${clock(w.from)} to ${clock(w.to)}`); }
// a day of a far trip under this seed (looking ahead draws nobody again: tomorrow's answer is tomorrow's whoever asks today)
let far = 0;
while (game.whereabouts({ who: 'sora', at: t(far, 17) }).path[0] !== 'far') far++;
say(`   Sora's first afternoon out at the old mill: day ${far}.`);
// Friday: the Lantern Night at 18:00 needs Rei, so her afternoon is two hours, and the mill (two and a half) is out
const fri = game.whereabouts({ who: 'rei', at: t(4, 16, 30) });
const closed = fri.layers[0].options.filter((o) => !o.open).map((o) => `${o.id} (${o.why}: takes ${o.takes})`).join(', ');
say(`   Friday, Rei: ${about(fri)}, ${clock(fri.from)} to ${clock(fri.to)}; not open to her: ${closed || 'nothing'}. At 18:10: ${about(game.whereabouts({ who: 'rei', at: t(4, 18, 10) }))} (${game.whereabouts({ who: 'rei', at: t(4, 18, 10) }).place}).`);
// the assembly hall is part of the school (its entity's `within` in the pack): who is in the school counts who is in its hall
const there = (place) => game.present({ places: [place], at: t(4, 18, 10) }).map((w) => name(w.who)).join(', ') || 'nobody';
say(`   The assembly hall lies within: ${query.place(game.world(), 'hall').within.map(name).join(', ')}. Friday 18:10, in the hall: ${there('hall')}; in the school: ${there('school')}.`);
// a meeting agreed changes that one person's afternoon; called off, it is as it was
const tue = () => { const w = game.whereabouts({ who: 'sora', at: t(1, 17, 10) }); return `${about(w)} (${w.place})`; };
const plain = tue();
await game.establish({ id: 'agree', entries: [{ type: 'consequence', id: 'meet-sora', what: 'Sora meets Yui in the hall', by: ['sora'], to: [game.players()[0], 'hall'], comes: t(1, 17), lapses: t(1, 17, 45) }] });
const agreed = tue();
await game.establish({ id: 'call-off', entries: [{ type: 'consequence', id: 'meet-sora', over: true }] });
say(`   Tuesday 17:10, Sora: ${plain}. With a meeting agreed: ${agreed}. Called off: ${tue()}.`);
say(`   Asked of the model for all of this: ${written.asked.length - asked7} things.`);

// ---- 8. the scene, told by the program -----------------------------------------------------------------------------------
// The program knows where the player character stands on its map and who is there: it says so with the message.
const sora = game.whereabouts({ who: 'sora' });
scenePlace = sora.place;
const talk = await game.say({ id: 'ask-sora', text: 'I ask Sora whether she has seen Rei this afternoon.', scene: { place: scenePlace, with: ['sora'] } });
say(`\n8. Monday 16:30, ${name(scenePlace)}; with Yui: Sora (${about(sora)}).\n   The world answers: ${talk.reply}`);
say(`   Left for the program to carry out: ${talk.asks.length} things.`);

// ---- 9. what people agree to ---------------------------------------------------------------------------------------------
// When someone agrees in a reply to do something at a later time, the game keeps it: nothing is set up for it. It is
// a consequence of the ledger, so that person's day follows it, time stops for it, and the program can rule on it.
const me2 = game.players()[0];
const when = (tick) => query.time(game.world(), tick).label;
const soraAt = (tick) => { const w = game.whereabouts({ who: 'sora', at: tick }); return `${about(w)} (${w.place})`; };
const told = (list) => list.map((x) => `${x.what}, ${when(x.comes)} to ${clock(x.lapses)} (${x.status})`).join('; ') || 'nothing';
const standing = () => query.consequences(game.world(), { by: 'sora' }).filter((c) => c.kind === 'consequence');
const stands = () => standing().map((c) => `${c.what}, ${when(c.comes)}`).join('; ') || 'nothing';
const waited = () => query.recall(game.world(), { about: ['sora'], viewer: 'sora' }).filter((e) => /waited/.test(e.title));
const withSora = { place: scenePlace, with: ['sora'] };
let said = await game.say({ id: 'meet', text: 'I ask Sora to meet me in the assembly hall tomorrow at five: there is something I want to show her.', scene: withSora });
say(`\n9. Yui asks Sora to meet her in the hall tomorrow at five.\n   The world answers: ${said.reply}`);
say(`   Kept by the game: ${told(said.arranged)}. Tuesday 17:10, Sora: ${soraAt(t(1, 17, 10))}.`);
// moved by agreement: the same arrangement at its new time, and only that part of her day changes
said = await game.say({ id: 'six', text: 'I ask Sora whether six would do instead.', scene: withSora });
say(`   Yui asks for six instead. The world answers: ${said.reply}`);
say(`   Kept: ${told(said.arranged)}. Tuesday 17:10, Sora: ${soraAt(t(1, 17, 10))}; 18:10: ${soraAt(t(1, 18, 10))}.`);
// the program rules on what someone undertakes: its house rule has boarders in from seven (rule, above)
said = await game.say({ id: 'nine', text: 'I ask Sora to make it nine in the evening instead.', scene: withSora });
say(`   Yui asks for nine in the evening; the program's house rule has boarders in from seven. The world answers: ${said.reply}`);
say(`   Kept: ${told(said.arranged)}. What stands: ${stands()}.`);
// Tuesday. The program's map has the corridor to the hall roped off: Sora cannot get there. It says what happened and
// settles the arrangement in one receipt, which counts once however often it is sent.
await game.advance({ id: 'tue-1750', to: t(1, 17, 50) });
const due = standing()[0];
if (due) {
  const blocked = { id: 'sora-blocked', entries: [
    { type: 'event', id: 'sora-blocked', title: 'Sora could not reach the assembly hall: the corridor was roped off', actors: ['sora'], affected: [me2], places: ['school'], knownTo: ['sora'] },
    { type: 'consequence', id: due.id, over: true },
  ] };
  const first = await game.establish(blocked), again = await game.establish(blocked);
  await game.advance({ id: 'tue-1910', to: t(1, 19, 10) });
  say(`   Tuesday 17:50: on the program's map the corridor is roped off, and Sora cannot get to the hall. Its receipt, sent twice: taken ${first.taken}, then ${again.taken}.`);
  say(`   On to ${when(query.now(game.world()))}. What stands: ${stands()}. Anyone who waited in vain: ${waited().length}.`);
}
// that evening, in the boarding house
said = await game.say({ id: 'thursday', text: 'I tell Sora I am sorry about the corridor, and ask her to meet me in the hall on Thursday at five instead.', scene: { place: 'dorm', with: ['sora'] } });
say(`   The world answers: ${said.reply}\n   Kept: ${told(said.arranged)}.`);
// near a fixed event of the story: the Lantern Night has Rei on Friday at six, whatever anyone arranges
said = await game.say({ id: 'friday', text: 'I ask Rei to come down to the town with me on Friday at six.', scene: { place: 'dorm', with: ['rei'] } });
say(`   Yui asks Rei to come down to the town on Friday at six. The world answers: ${said.reply}\n   Kept: ${told(said.arranged)}.`);
// Thursday: time stops when the meeting comes; the player character does not go
moved = await game.advance({ id: 'thu-1830', to: t(3, 18, 30) });
say(`   The program asks for Thursday 18:30. Time stops at ${when(query.now(game.world()))}: ${moved.stopped?.why === 'coming' ? moved.stopped.what : 'nothing'}.`);
moved = await game.advance({ id: 'thu-1830-on', to: t(3, 18, 30) });
say(`   Yui does not go. On to ${when(query.now(game.world()))}. Written down by the game: ${waited().map((e) => `${e.title}. ${e.account}`).join(' ') || 'nothing'}`);
await game.advance({ id: 'fri-0730', to: t(4, 7, 30) });
said = await game.say({ id: 'morning', text: 'I say good morning to Sora.', scene: { place: 'dorm', with: ['sora'] } });
say(`   ${when(query.now(game.world()))}. The world answers: ${said.reply}`);

// ---- 10. the program decides for its people, and no reply is written ------------------------------------------------
// A game that shows its scenes itself does not have the world write a reply. It lists what someone could do, has them
// choose (the kernel's choose), gets the line they say for it (speak), and establishes what came of it. Before it
// offers someone to agree to a time it asks what has them then (held): the rule a reply is held to in path 9.
const meYui = game.players()[0];
const step = async (X, input) => {                                         // one step of the kernel: the call is the program's
  let s = X.prepare(game.world(), input);
  for (let tries = 0; tries < 3; tries++) {
    const out = await complete(s.messages, { task: s.task, maxTokens: s.maxTokens });
    const r = X.accept(game.world(), s, typeof out === 'string' ? out : out.text);
    if (r.ok) return r;
    s = { ...s, messages: r.retry };
  }
  throw new Error(`no usable answer for ${s.task}`);
};
const asked = async (who, what, place, span) => {
  const has = (await game.held({ who, ...span })).filter((h) => h.known);   // what has them then, that they know of
  const options = [
    ...(has.length ? [] : [{ id: 'agree', text: `${name(who)} agrees: ${what}` }]),
    { id: 'refuse', text: has.length ? `${name(who)} says she cannot: at that time she is at ${has[0].what}` : `${name(who)} says no` },
  ];
  const open = choose.offer(game.world(), { options }).open;
  const moment = `Yui asks ${name(who)}: ${what}?`;
  const choice = open.length > 1 ? (await step(choose, { who, options, text: moment })).choice : open[0].id;   // one thing open: nothing to ask
  const line = (await step(speak, { who, to: [meYui], act: options.find((o) => o.id === choice).text, text: moment, leave: [meYui] })).line;
  if (choice === 'agree') await game.establish({ id: `agreed-${who}`, entries: [{ type: 'consequence', id: `meet-${who}`, what, by: [who], to: [meYui, place], comes: span.from, lapses: span.to }] });
  return `held by ${has.map((h) => h.what).join(', ') || 'nothing'}; offered: ${open.map((o) => o.id).join(', ')}; ${name(who)}: "${line}"`;
};
const evening = { from: t(4, 18, 10), to: t(4, 18, 40) };
say(`\n10. Friday 07:30, no reply written. Yui asks each of them to meet her at the bakery in Lower Linden at ten past six.`);
say(`   Rei — ${await asked('rei', 'Rei meets Yui at the bakery at ten past six', 'town', evening)}`);
say(`   Sora — ${await asked('sora', 'Sora meets Yui at the bakery at ten past six', 'town', evening)}`);
say(`   Friday 18:20, Rei: ${about(game.whereabouts({ who: 'rei', at: t(4, 18, 20) }))}; Sora: ${about(game.whereabouts({ who: 'sora', at: t(4, 18, 20) }))}.`);

// ---- 11. the player character is held to her word, and the program to the world's rules ------------------------------
// What a player character undertakes herself is an arrangement by her: in a reply it is read from the player's own
// words; here the program establishes it (on a screen of its own the player picked "I will bring it back by eight").
// Nobody acts it out for her. When its time comes, time stops; when it runs out without her, the game writes it down.
await game.establish({ id: 'yui-word', entries: [{ type: 'consequence', id: 'yui-key', what: 'Yui brings Ms. Arai the storeroom key back', by: [meYui], to: ['arai', 'dorm'], comes: t(4, 8, 0), lapses: t(4, 8, 20) }] });
say(`\n11. Yui tells Ms. Arai she will bring the storeroom key back at eight. Held, Friday 08:00, Yui: ${(await game.held({ who: meYui, from: t(4, 8, 0) })).map((h) => h.what).join('; ')}.`);
moved = await game.advance({ id: 'fri-0900', to: t(4, 9, 0) });
say(`   The program asks for Friday 09:00. Time stops at ${when(query.now(game.world()))}: ${moved.stopped?.why === 'coming' ? moved.stopped.what : 'nothing'}.`);
moved = await game.advance({ id: 'fri-0900-on', to: t(4, 9, 0) });
const notKept = query.recall(game.world(), { about: ['arai'], viewer: 'arai' }).filter((e) => /did not keep/.test(e.title));
say(`   Yui does not go. On to ${when(query.now(game.world()))}. Written down by the game, and known to Ms. Arai: ${notKept.map((e) => e.account).join(' ') || 'nothing'}`);
// The program's own entries are what happened, by its word; three things the world does not take all the same.
const tried = (id, entries) => game.establish({ id, entries }).then(() => 'taken', (e) => `${e.kind}: ${e.message}`);
say(`   The program has the Lantern Night held this morning (the hall is "held"): ${await tried('held-early', [{ type: 'facts', note: 'the lanterns are lit early', changes: [{ entity: 'hall', predicate: 'held', set: true }] }])}`);
say(`   The program has the hall burn down: ${await tried('hall-burns', [{ type: 'facts', note: 'the hall burns down', changes: [{ entity: 'hall', predicate: 'exists', set: false }] }])}`);
say(`   In one receipt, Mr. Tobe dies in the night and locks the gate in the morning: ${await tried('tobe', [{ type: 'facts', note: 'Mr. Tobe dies in his sleep', changes: [{ entity: 'tobe', predicate: 'alive', set: false }] }, { type: 'event', title: 'Mr. Tobe locks the gate', actors: ['tobe'], places: ['gate'] }])}`);
say(`   Mr. Tobe is alive: ${query.fact(game.world(), 'tobe', 'alive').value !== false}.`);

// ---- 12. who came --------------------------------------------------------------------------------------------------
// Coming is each person's own; meeting is theirs together. On a map of its own the program says who was at an
// arrangement's place within its time (`came`; `away`: shown not there; what was shown adds up), and when they stood together
// (`met`). When the time runs out without the meeting, the game writes down what was shown and no more.
const noon = { id: 'meet-noon', what: 'Sora meets Yui in the assembly hall at noon', by: ['sora'], to: [meYui, 'hall'], comes: t(4, 12, 0), lapses: t(4, 12, 30) };
await game.establish({ id: 'noon', entries: [{ type: 'consequence', ...noon }] });
moved = await game.advance({ id: 'fri-1300', to: t(4, 13, 0) });
say(`\n12. Sora is to meet Yui in the hall at noon. Time stops at ${when(query.now(game.world()))}: ${moved.stopped?.what ?? 'nothing'}.`);
await game.establish({ id: 'noon-yui', entries: [{ type: 'consequence', ...noon, came: [meYui] }] });   // Yui walks in, on the program's map; Sora is not there
moved = await game.advance({ id: 'fri-1300-on', to: t(4, 13, 0) });
say(`   Yui is in the hall; Sora is not. On to ${when(query.now(game.world()))}. Written down: ${query.event(game.world(), `missed:meet-noon:${noon.comes}`)?.account ?? 'nothing'}`);

if (!real) say(`\nAsked of the model in all: ${written.asked.filter((a) => a === 'story').length} replies, ${written.asked.filter((a) => a !== 'story').length} questions.`);
