// Someone says yes and does not mean to come: what was said, what she will do, and what happened are three things.
// A program with a map of its own decides for its people (how — a temperament, a roll, a model — is the program's);
// the engine keeps what was said, keeps her day true to what she will do, and settles the arrangement by what the
// program says happened. Nothing is read from text, and after the game has started (which reads the player character
// once: the written answers of answers.mjs, no network) no model is asked anything.
//
// Run:  node examples/runtime-host/promise.mjs        (what it prints: promise.expected.txt)
import { readFileSync } from 'node:fs';
import { createGame, query, API_VERSION } from '../../dist/canon-runtime.mjs';
import { writtenAnswers } from './answers.mjs';
import { days } from './days.mjs';

const pack = readFileSync(new URL('./linden-hall.canon.json', import.meta.url), 'utf8');
const t = (day, h, m = 0) => day * 1440 + h * 60 + m;                    // minutes from Monday 00:00
const clock = (tick) => `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][Math.floor(tick / 1440)]} ${String(Math.floor((tick % 1440) / 60)).padStart(2, '0')}:${String(tick % 60).padStart(2, '0')}`;
const say = (...a) => console.log(...a);
let disk = null;
const written = writtenAnswers();
const options = { complete: written.complete, keepsTime: true, days, onSave: (s) => { disk = s; } };

let game = createGame(options);
await game.start(pack, { at: t(2, 15, 0), seed: 'promise', players: [{ name: 'Yui Hara', description: 'A second-year boarder.' }] });
const yui = game.players()[0];
const where = (who, at) => { const w = game.whereabouts({ who, at }); return `${query.entity(game.world(), w.place)?.name ?? 'nowhere known'} (${w.by === 'commitment' ? `held by "${w.commitment.what}"` : w.by})`; };
const standing = () => query.consequences(game.world(), {}).find((c) => c.id === 'meet');
say(`Canon Engine runtime ${API_VERSION}`);
const atStart = written.asked.length;
say(`\n1. Wednesday 15:00. Sora's afternoon at 17:10, as it would be: ${where('sora', t(2, 17, 10))}.`);

// ---- what was said ------------------------------------------------------------------------------------------------
// Yui asks Sora to meet her in the hall at five. The program decides for Sora: she says yes, and does not mean to come.
// `free` names those of `by` whose time the arrangement does not take. It stands all the same.
const meet = { type: 'consequence', id: 'meet', what: 'Sora meets Yui in the assembly hall', by: ['sora'], to: [yui, 'hall'], comes: t(2, 17, 0), lapses: t(2, 17, 30) };
await game.establish({ id: 'yes', entries: [{ ...meet, free: ['sora'] }] });
say(`2. Sora says yes, and does not mean to come. It stands: "${standing().what}", by ${standing().by}, free of it: ${standing().free}.`);
say(`   Her afternoon at 17:10: ${where('sora', t(2, 17, 10))}. In the hall then: ${game.present({ places: ['hall'], at: t(2, 17, 10) }).map((w) => w.who).join(', ') || 'nobody'}.`);
say(`   What holds her from 17:00 to 17:30: ${(await game.held({ who: 'sora', from: t(2, 17, 0), to: t(2, 17, 30) })).map((h) => h.what).join('; ') || 'nothing'}.`);

// ---- what she will do can change, and what was said does not ----------------------------------------------------------
await game.establish({ id: 'means-it', entries: [{ ...meet, free: [] }] });
say(`3. For comparison, had she meant it (free: []): ${where('sora', t(2, 17, 10))}.`);
await game.establish({ id: 'changes-mind', entries: [{ ...meet, free: ['sora'] }] });
say(`   She changes her mind again (free: ['sora']): ${where('sora', t(2, 17, 10))}. The arrangement still stands: ${!!standing()}.`);

// ---- what happens -----------------------------------------------------------------------------------------------------
// Time asked past it stops when it comes, and says until when it holds: what is to be said of who came is said
// before time is moved past that.
let moved = await game.advance({ id: 'to-six', to: t(2, 18, 0) });
say(`4. The program asks for 18:00. Time stops at ${clock(query.now(game.world()))}: "${moved.stopped.what}", which holds until ${clock(moved.stopped.lapses)}.`);
// On the program's map Yui walks into the hall, and Sora is where her afternoon has her. One report for each: what
// was shown adds up (came: was there; away: shown not to be there; named in neither: nothing is known of them).
await game.establish({ id: 'yui-there', entries: [{ ...meet, came: [yui] }] });
await game.establish({ id: 'sora-not', entries: [{ ...meet, away: ['sora'] }] });
say(`   The program's map: Yui is in the hall, Sora is not. Shown so far — came: ${standing().came.length}, away: ${standing().away.length}.`);
moved = await game.advance({ id: 'to-six-on', to: t(2, 18, 0) });
// What the world writes down says all that was shown. Yui was in the hall; that Sora was elsewhere is another report,
// of another moment, and nothing Yui saw: she has what she found (missed:<id>:<comes>:<who>), and nobody has the whole.
const settled = () => query.event(game.world(), `missed:meet:${meet.comes}`);
const found = () => query.event(game.world(), `missed:meet:${meet.comes}:${yui}`);
say(`5. On to ${clock(query.now(game.world()))}. Written down by the game: ${settled().title}.`);
say(`   ${settled().account}`);
say(`   What Yui has of it: ${found().account}`);

// ---- saved, and asked from two sides -------------------------------------------------------------------------------------
game = createGame(options);
await game.resume(pack, disk);
const knows = (viewer, id) => query.recall(game.world(), { about: [yui, 'sora'], viewer }).some((e) => e.id === id);
await game.advance({ id: 'to-seven', to: t(2, 19, 0) });
say(`6. After a save, and an hour on. Written down: ${query.recall(game.world(), { about: [yui, 'sora'] }).filter((e) => e.id === settled().id).length} time. Yui knows what she found: ${knows(yui, found().id)}; where Sora was: ${knows(yui, settled().id)}. Sora knows what Yui found: ${knows('sora', found().id)}.`);
say(`   Nothing of what Sora meant is in it: ${!/mean|free|privately/i.test(JSON.stringify(settled()))}. Still standing: ${!!standing()}.`);
say(`   Asked of a model since the game started: ${written.asked.length - atStart}.`);
