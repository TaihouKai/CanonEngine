// An errand of her own, and a request for the same hour: the program decides for its people, the engine keeps it true.
// Sora means to go to town for ink on Tuesday from half past four to half past five (the program wrote that down for
// her, as something that gives way: `yields`). On Monday Yui asks her to meet in the hall on Tuesday at five. The
// reply has her say yes; before it is kept, the engine asks the program (`rule`) with what is in the way, and the
// program answers one of three things — by her temperament, a roll, whatever it keeps of its people:
//   refuse            { ok: false, why }         the reply is written again, and nothing is arranged
//   come              { ok: true }               it stands; the errand gives way for that half hour and keeps the rest
//   say yes, not come { ok: true, free: [her] }  it stands as what was said; her afternoon is the errand's
// Then the hour passes, and what became of the arrangement is asked by its id (query.outcomes), after it is gone from
// what is in force. The last part shows a turn kept whole or not at all (atomic): the model fails, and the game is
// as it was. The written answers of answers.mjs stand in for a model: no network, the same every run.
//
// Run:  node examples/runtime-host/errand.mjs        (what it prints: errand.expected.txt)
import { readFileSync } from 'node:fs';
import { createGame, query, API_VERSION } from '../../dist/canon-runtime.mjs';
import { writtenAnswers } from './answers.mjs';
import { days } from './days.mjs';

const pack = readFileSync(new URL('./linden-hall.canon.json', import.meta.url), 'utf8');
const t = (day, h, m = 0) => day * 1440 + h * 60 + m;                    // minutes from Monday 00:00
const clock = (tick) => `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri'][Math.floor(tick / 1440)]} ${String(Math.floor((tick % 1440) / 60)).padStart(2, '0')}:${String(tick % 60).padStart(2, '0')}`;
const say = (...a) => console.log(...a);
const YES = 'Sora closes her book on a finger. "Tomorrow at five, in the hall? Fine. I will be there."';
const NO = 'Sora shakes her head. "Not at five tomorrow. Six stands."';
const errand = { type: 'consequence', id: 'ink', what: 'Sora goes to Lower Linden for ink', by: ['sora'], to: ['town'], comes: t(1, 16, 30), lapses: t(1, 17, 30), yields: true };

say(`Canon Engine runtime ${API_VERSION}`);
const decisions = {
  'she refuses': () => ({ ok: false, why: 'she has something of her own to see to at that hour, and does not say what' }),
  'she comes': () => ({ ok: true }),
  'she says yes, and keeps to her errand': () => ({ ok: true, free: ['sora'] }),
};
for (const [title, decide] of Object.entries(decisions)) {
  const written = writtenAnswers();
  let asked = null, drafts = 0, down = false;
  const game = createGame({
    keepsTime: true, days,
    // the reply, as a model would write it: yes first; written again after a refusal, no
    complete: (messages, o) => {
      if (down) throw new Error('offline');
      if (!o.story) return written.complete(messages, o);
      drafts++;
      return messages.some((m) => m.role === 'system' && m.content.includes('private revision request')) ? NO : YES;
    },
    // asked for every draft, and changes nothing by itself: only the ruling on the reply that is kept takes effect
    rule: (asks) => asks.map((a) => { if (!('arrange' in a)) return { ok: true }; asked = a.arrange.inTheWay ?? null; return decide(); }),
  });
  await game.start(pack, { at: t(0, 15, 0), seed: 'errand', players: [{ name: 'Yui Hara', description: 'A second-year boarder.' }] });
  const yui = game.players()[0];
  const where = (at) => { const w = game.whereabouts({ who: 'sora', at }); return `${query.entity(game.world(), w.place)?.name ?? 'nowhere known'}${w.by === 'commitment' ? ` ("${w.commitment.what}", ${clock(w.from)}–${clock(w.to)})` : ''}`; };
  await game.establish({ id: 'errand', entries: [errand] });
  const turn = await game.say({ id: 'ask', text: 'Sora, shall we meet in the hall tomorrow at five?', scene: { with: ['sora'] } });
  say(`\n== ${title} ==`);
  say(`The program was asked, with what is in the way: ${asked ? asked.map((i) => `${i.who}: "${i.what}", ${clock(i.from)}–${clock(i.to)}`).join('; ') : 'nothing'}.`);
  say(`Reply (${drafts} written): ${turn.reply}`);
  say(`Arranged: ${turn.arranged.map((x) => `"${x.what}" ${clock(x.comes)}–${clock(x.lapses)}${x.free ? `, free of it: ${x.free}` : ''}`).join('; ') || 'nothing'}.`);
  say(`Standing: ${query.consequences(game.world(), {}).map((c) => `${c.what}${c.yields ? ' (gives way)' : ''}`).join('; ')}.`);
  say(`Sora on Tuesday — 16:40: ${where(t(1, 16, 40))}; 17:10: ${where(t(1, 17, 10))}.`);
  const made = turn.arranged[0];
  if (!made) continue;
  // ---- the hour comes: the program says what its map shows, and what became of it is asked by id --------------------
  for (let i = 0; i < 8 && query.now(game.world()) < made.comes; i++) await game.advance({ id: `to-five-${i}`, to: made.comes });
  const came = made.free ? { came: [yui], away: ['sora'] } : { met: true };
  await game.establish({ id: 'seen', entries: [{ type: 'consequence', id: made.id, what: made.what, by: made.by, to: made.to, comes: made.comes, lapses: made.lapses, ...came }] });
  for (let i = 0; i < 8 && query.now(game.world()) < made.lapses + 10; i++) await game.advance({ id: `past-${i}`, to: made.lapses + 10 });
  const o = query.outcomes(game.world(), { id: made.id })[0];
  say(`${clock(query.now(game.world()))}. In force still: ${query.consequences(game.world(), {}).some((c) => c.id === made.id)}. Its outcome: ${o.state} (${clock(o.at)}); came: ${o.came.map((p) => query.entity(game.world(), p).name).join(', ') || '—'}; away: ${o.away.map((p) => query.entity(game.world(), p).name).join(', ') || '—'}.`);
  // (the world's account of it, and what the one who was there has of it for herself: missed:<id>:<comes>:<who>)
  const missed = query.event(game.world(), `missed:${made.id}:${made.comes}`), found = query.event(game.world(), `missed:${made.id}:${made.comes}:${yui}`);
  say(`Written down of it: ${missed ? `"${missed.title}"; what she found there is known to ${found.knownTo.map((p) => query.entity(game.world(), p).name).join(', ') || 'nobody'}` : 'nothing (it took place)'}.`);
  if (title !== 'she comes') continue;
  // ---- a turn kept whole or not at all -----------------------------------------------------------------------------
  const before = game.saved();
  down = true;
  let failed = '';
  try { await game.say({ id: 'next', text: 'I thank her for coming.', scene: { with: ['sora'] }, atomic: true }); } catch (e) { failed = e.kind || e.name; }
  say(`A turn with the model down, atomic: ${failed}. The game is as it was: ${game.saved() === before}; the message is in the record: ${game.record().some((e) => e.id === 'next')}.`);
  await game.advance({ id: 'on', to: query.now(game.world()) + 5 });
  say(`Time moves on with no model: ${clock(query.now(game.world()))}.`);
}
