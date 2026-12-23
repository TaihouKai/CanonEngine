# Arrangements, for programs that run their own game

For engine 1.89.0, interface 0.22.0. The full Chinese notes are in `ARRANGEMENTS_FOR_HOSTS_ZH.md`; the reference is
`site/api/` (both languages). This page is what a program built on the runtime needs to adopt 1.88–1.89.

## Three things, kept apart

| | What it is | Where it lives |
| --- | --- | --- |
| What was said | someone undertook something for a time | a `consequence` entry: `by`, `to`, `comes`, `lapses` |
| Where they will be | whether it takes their time | `free` (it does not), `yields` (it gives way to what they undertook) |
| What happened | who was there, who was not, whether they met | `came`, `away`, `met` on the same entry |

None is inferred from another. Someone in neither `came` nor `away` was not shown either way.

## Reporting what your map shows

Report before moving time past an arrangement's `lapses` (`advance` stops at its `comes` and gives `stopped.lapses`):

```js
await game.establish({ id: 'seen-1', entries: [{ ...meet, came: [yui], away: ['sora'] }] });   // or { ...meet, met: true }
```

Reports add up: naming one person takes nothing back of an earlier report. With nothing reported, the usual course
is taken for granted (the people of the world kept their word); with anything reported, only what was shown is
written down. `away` means "elsewhere at some moment of it", never "broke their word".

## Something of their own, and a request for the same hour (`yields`, 1.89.0)

Write an errand your planner gave someone as a consequence with `yields: true`. When a reply has them agree to
something for that hour, `rule` is asked with the arrangement and, in `arrange.inTheWay`, what of their own is in
the way (`{ who, id, what, from, to, place }`):

| Ruling | Effect |
| --- | --- |
| `{ ok: false, why }` | the reply is written again; nothing is arranged |
| `{ ok: true }` | it stands and has them; the errand gives way for the overlap and keeps the rest of its time |
| `{ ok: true, free: [who] }` | it stands as what was said; their time stays the errand's |

Only what `yields` is put to you. A fixed event they know of, or anything else they undertook, refuses as before —
also when an errand is in the way too. A game with no `rule`, or entries without `yields`, behave as before.
`rule` is asked for every draft and changes nothing: the ruling takes effect with the reply that is kept. Keep it
free of side effects (store a roll by `arrange.id` and answer the same when asked again). What was adopted is in
`say`'s `arranged` (`free`, `inTheWay`). Giving way is derived from the overlap, not written into the errand:
`whereabouts`, `present`, `held` (its items carry `yields`) and the narration agree, with no model.
Runnable: `examples/runtime-host/errand.mjs`.

## How it ended (`query.outcomes`, 1.89.0)

```js
const [o] = query.outcomes(game.world(), { id: 'meet' });
// state: 'standing' | 'met' | 'lapsed' | 'over' | 'moved' | 'void'; at; came; away; free; movedTo?
```

One outcome per time the thing was set for. The same after fast-forward, replay and resume. It is what the ledger
was told: do not read an outcome from an arrangement having gone from `consequences`, from `advance`'s return, or
from the English of a record. Who knows of it: `query.event(world, 'missed:<id>:<comes>').knownTo` (the id is
unchanged). `met` says they met, not that anything else was delivered.

## A turn kept whole or not at all (`atomic`, 1.89.0)

```js
try { await game.say({ id, text, scene, atomic: true }); }
catch (e) { /* the game is as it was: retry with the same id (a new turn), or do nothing */ }
```

No `onSave` in between; one when the turn is kept (if that save fails, the turn is not kept). Timeouts, `cancel()`
and late answers leave nothing. Meanwhile other calls that change the game throw `busy`. `advance` takes `atomic`
too. The engine takes back its own state only: what you did in `rule`, `complete` or `onChange` is yours to undo,
and a retry asks the model the turn's questions again. Without `atomic`, as before: the message stays in the
record and the same call goes on from it — and a later `advance` reads a message left there.

## Set-valued facts (corrected in 1.89.0)

`add` / `drop` now change the set as it is at their time; a change that held for a while and is over is no longer
what they stand on. A workaround that reset temporary sets (at midnight, say) can go. A change with `lasts` is the
whole set for that time, not a timer per member.

## Timed effects of fixed events (unchanged; a validator warning was added)

Minutes count from the event's start; an event nobody plays is settled at the end of its window. An effect no
longer than the window is over by then and never in force as time passes. For "from this moment, for a while",
give the starting event one time and let the effect last until an event or longer than the window; put the cast
on an event of its own that has the window.

## Not the engine's

How someone decides (temperament, purposes, odds), routes and travel times, what they do instead, deliveries and
possession checks: the game's. The engine keeps what was said, where people are, and what was shown, consistent.
