// A minimal host of the Canon Engine kernel: an original world, no history pack, two player characters.
// It uses the public interface only (the one built file) and shows four things:
//   1. writing down what happened;
//   2. something that happened earlier coming up again when it matters, with what caused it;
//   3. someone holding a grudge against someone and coming for them when the time has come;
//   4. different characters knowing different things.
//
// Run:  node examples/minimal-host/story.mjs
// By default the "model" is a table of written answers (no network, no cost). To read the texts with a real model,
// set MODEL_URL (an OpenAI-compatible /chat/completions address), MODEL_KEY and MODEL_NAME.
import { createWorld, reduce, query, read, API_VERSION } from '../../dist/canon-kernel.mjs';

const DAY = 1440; // this host counts time in minutes

// ---- the world: who and what there is, and the kinds of facts kept --------------------------------------------
const world = createWorld({
  id: 'saltmere', language: 'en',
  predicates: [
    { id: 'holder', value_type: 'entity_ref', description: 'who has the object' },
    { id: 'condition', value_type: 'string', description: 'the state something is in' },
  ],
  entities: [
    { id: 'mara', name: 'Mara', kind: 'person', description: 'A smuggler. Player character.' },
    { id: 'tobin', name: 'Tobin', kind: 'person', description: 'A customs clerk. Player character.' },
    { id: 'harl', name: 'Harl', kind: 'person', aliases: ['the dockmaster'], description: 'The dockmaster of Saltmere.' },
    { id: 'wen', name: 'Old Wen', kind: 'person', description: 'A net-mender who sees everything.' },
    { id: 'manifest', name: 'the manifest', kind: 'object', description: "The dockmaster's cargo manifest." },
    { id: 'office', name: "the dockmaster's office", kind: 'place' },
  ],
});
const players = ['mara', 'tobin'];

// ---- the model: the host's own business (which one, what it costs, what is logged) ----------------------------
const WRITTEN = [
  ['slipped into', { events: [{ ref: 'v1', title: 'Mara steals the manifest', account: "At night Mara forces the door of the dockmaster's office and takes the manifest. Nobody sees her.",
    actors: ['mara'], affected: ['manifest', 'harl'], places: ['office'], quote: 'slipped into', known_to: [],
    changes: [{ entity: 'manifest', predicate: 'holder', op: 'set', value: 'mara', lasts: 'lasting' }, { entity: 'office', predicate: 'condition', op: 'set', value: 'door forced', lasts: 'lasting' }] }] }],
  ['found the office door', { ends: { lo: { day: 1, minute: 480 }, hi: { day: 1, minute: 480 } }, time_evidence: [{ quote: 'Next morning', kind: 'now', at: { lo: { day: 1, minute: 480 }, hi: { day: 1, minute: 480 } } }], events: [{ ref: 'v1', title: 'Tobin finds the office broken into', account: 'In the morning Tobin finds the office door forced and the manifest gone; Harl swears to find the thief.',
    actors: ['tobin'], affected: ['harl'], places: ['office'], caused_by: ['t1.1'], quote: 'found the office door', known_to: null }] }],
  ['It was Mara', { ends: { lo: { day: 3, minute: 480 }, hi: { day: 3, minute: 480 } }, time_evidence: [{ quote: 'Two days on', kind: 'elapsed', minutes: 2 * DAY }], events: [{ ref: 'v1', title: 'Old Wen tells Harl who took the manifest', account: 'Old Wen tells Harl he saw Mara at the office that night.',
    actors: ['wen'], affected: ['harl'], caused_by: ['t1.1'], quote: 'It was Mara', known_to: ['wen', 'harl'] }],
    learned: [{ who: ['harl', 'wen'], event: 't1.1', quote: 'It was Mara' }],
    grudges: [{ holder: 'harl', target: 'mara', why: 'she stole his manifest', comes_in: DAY, quote: 'She will answer for it' }] }],
];
let calls = 0;
async function model(messages) {
  calls++;
  if (process.env.MODEL_URL) {
    const res = await fetch(process.env.MODEL_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.MODEL_KEY}` },
      body: JSON.stringify({ model: process.env.MODEL_NAME, messages, temperature: 0.2 }) });
    return (await res.json()).choices[0].message.content;
  }
  const text = messages[messages.length - 1].content;
  return JSON.stringify((WRITTEN.find(([key]) => text.includes(key)) || [null, { events: [] }])[1]);
}

// ---- the ledger: an array the host keeps (here in memory; a file or a database row would do) -------------------
let ledger = [
  { type: 'facts', at: 0, changes: [{ entity: 'manifest', predicate: 'holder', set: 'harl' }], note: 'how things stand at the start' },
  { type: 'time', at: DAY },   // the story opens at midnight of the first day
];
const say = (...a) => console.log(...a);

/** One piece of story text: read it (the host calls the model), append what it establishes. */
async function tell(n, text) {
  const state = reduce(world, ledger);
  const step = read.prepare(state, { text, idPrefix: `t${n}` });
  let result = read.accept(state, step, await model(step.messages));
  if (!result.ok) result = read.accept(state, step, await model(result.retry));
  if (!result.ok) throw new Error('the model gave no usable answer: ' + result.problems.join('; '));
  for (const c of result.contradictions) say(`   ! the text takes ${c.entity}.${c.predicate} to be ${JSON.stringify(c.claimed)}, the ledger has ${JSON.stringify(c.actual)}`);
  ledger = [...ledger, ...result.entries];
  say(`\n[text ${n}] ${text}\n   -> ${result.entries.map((e) => e.type + (e.title ? `: ${e.title}` : '')).join(' | ')}`);
}

say(`Canon Engine kernel ${API_VERSION}: a minimal host\n`);

// 1. writing down what happened
await tell(1, "After midnight Mara slipped into the dockmaster's office through the forced door and left with the manifest under her coat.");
await tell(2, 'Next morning Tobin found the office door hanging open and the shelf bare. Harl swore he would find whoever did it.');
await tell(3, 'Two days on, Old Wen leaned close to Harl. "It was Mara. I saw her that night." Harl\'s jaw set. "She will answer for it."');

let state = reduce(world, ledger);
say('\n== 1. what the ledger has ==');
const f = query.fact(state, 'manifest', 'holder');
say(`the manifest is with ${f.value} since minute ${f.since}, because of: ${query.event(state, f.event).title}`);
const before = query.fact(state, 'manifest', 'holder', 10);
say(`earlier (minute 10) it was with ${before.value} (${before.note})`);

// 4. different characters know different things (before the consequence, so the difference shows)
say('\n== 4. who knows what about the manifest ==');
for (const who of [...players, 'harl']) say(`${who.padEnd(6)}: ${query.recall(state, { about: ['manifest'], viewer: who }).map((e) => e.title).join(' / ') || '(nothing)'}`);
say(`harl, a day before Old Wen spoke: ${query.recall(state, { about: ['manifest'], viewer: 'harl', at: 3 * DAY }).map((e) => e.title).join(' / ') || '(nothing)'}`);
say(`narrator: ${query.recall(state, { about: ['manifest'] }).map((e) => e.title).join(' / ')}`);

// 3. a grudge, and its holder coming when the time has come: the host asks at the start of each player's scene
say('\n== 3. who comes for whom ==');
for (const at of [4 * DAY + 60, 5 * DAY + 60]) {
  for (const p of players) {
    const due = query.due(state, { to: p, at });
    say(`day ${Math.floor(at / DAY)}, ${p}: ${due.length ? due.map((c) => `${c.by.join(', ')} comes for ${c.to.join(', ')} (${c.what})`).join('; ') : 'nobody'}`);
  }
}
// the host stages it and writes down how it ended; the grudge is then over
ledger = [...ledger,
  { type: 'event', at: 5 * DAY + 90, id: 'reckoning', title: 'Harl corners Mara on the quay', account: 'Harl and two dockhands corner Mara; she talks her way out by promising the manifest back.',
    actors: ['harl'], affected: ['mara'], causes: ['t3.1'] },
  { type: 'grudge', at: 5 * DAY + 90, holder: 'harl', target: 'mara', over: true },
];
state = reduce(world, ledger);
say(`after the reckoning: ${query.due(state, { to: 'mara' }).length} due`);

// 2. much later, something earlier comes up when it matters, with what caused it
ledger = [...ledger, { type: 'time', at: 35 * DAY }];
state = reduce(world, ledger);
say('\n== 2. a month later, a scene on the quay with Harl and Mara: what each has to recall ==');
// (each of them is given what they have grounds to know, and of what an event came of, what they know of too: Harl
// knows who told him; Mara knows she was cornered, not why he knew)
for (const who of ['mara', 'harl']) {
  say(`${who}:`);
  for (const e of query.recall(state, { about: ['harl', 'mara'], text: 'the quay, the manifest', viewer: who }))
    say(`  minute ${String(e.at.from).padStart(5)}  ${e.title}  [${e.why.join(', ')}]${e.causes.length ? `  <- ${e.causes.join(', ')}` : ''}`);
}

say(`\n${ledger.length} entries in the ledger, ${calls} model calls${process.env.MODEL_URL ? '' : ' (written answers)'}.`);
