# Arrangements, for programs that run their own game

For engine 1.89.2, interface 0.22.2. The full Chinese notes are in `ARRANGEMENTS_FOR_HOSTS_ZH.md`; the reference is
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
from the English of a record. `met` says they met, not that anything else was delivered.

What is written down when its time runs out, and who has it (1.95.2). `missed:<id>:<comes>` is the world's account:
all that was shown. It is an event of the moment its time ran out (`at` is `lapses`): looking back to a time before
that, nobody knows how it ended. Where someone was shown there, the world's account is nobody's by that, and each
person who was there has their own, `missed:<id>:<comes>:<who>`: what was shown of themselves, of the others what was
reported in one report with their own being there (one `came` naming several says they were there together; two
reports are two times), and of anyone else only that they were not found — not that the other came at another time,
was elsewhere, or why. Which record someone has does not depend on what another did where they could not see it.
With nothing shown (the usual course: they waited, the player character did not come) the one account is known to
all its people, as before; only why someone the story had elsewhere did not come is theirs alone, and the others
have an account of their own that says they did not come. To have someone come to know the whole afterwards, write
a `learn` of `missed:<id>:<comes>`.

Being in a scene is not acting in it. In a scene whose people you told (`scene.with`), someone you only named as
knowing what it shows (`scene.knownTo`: a voice on the telephone, someone at the door) who speaks in it did not
come: what they say, do and undertake there is kept as theirs, and nothing that takes being there is settled by it
(no `came`, no `met`). They are in it when you say so, or when the reply brings them in and you let it stand (an ask
`{ who, here: true }`).

`void` is from when the last of those who were to do it (`by`) died, never from the time of asking, and it stays
void past its time; someone who dies after its time changes nothing (`lapsed`). Say that they met **before**
moving time past `lapses`: afterwards `met: true` is refused (`contradiction`, `details.event` names the
`missed:…` event already written) and nothing is added; a late `came` / `away` is still taken. What a query
gives you is your own copy: changing it changes nothing of the ledger.

## A fact of the program is not what someone remembers

| | What | Where | Who has it |
| --- | --- | --- | --- |
| Program fact | how the arrangement ended | `query.outcomes` | your program and its UI; nobody in the world "knows" by it |
| Memory | what someone remembers happened | an `event` in the ledger | the narrator is given the events those in the scene know of |
| Who knows | whose it is to know | the event's `knownTo`, later `learn` | nobody else is told, or should say it |

A meeting played as a scene leaves events by itself. A meeting your map reported (`met: true`, no words) leaves
none: from 1.89.1 the narrator is told, with those who met in the scene and as theirs to know, that it took place
and what it was for — until something they both lived since is on record. For a lasting memory, or for what was
said there, write one event of your own from the confirmed `met`, idempotently (a fixed id such as
`kept:<id>:<comes>`), `knownTo` those who were there. It is memory only: the outcome is `outcomes`' to say, not
that event's. Do not delete such events because `outcomes` exists, and do not make private plans public in them.
Once it is written, the engine's line is no longer said beside it.

## Two things for the same time in one reply (1.89.1)

Someone of the world who in one reply agrees to two things whose times overlap, at two different places, both
taking their time: the reply is written again (they agree to one, and say no or name another time for the other).
Neither is dropped by code. Kept as before: one of the two takes none of their time (`scene.assents`, or your
ruling's `free` on it), one ends as the other begins, the same place, one place within the other (the hall and the school it is in: in the
hall they are at both, and that is where `whereabouts` has them while both hold, whichever was written first; from
1.89.2) or no place said, two different people, what
a player character undertakes themselves. The check comes after your rulings. A game that writes arrangements with
`establish` has no such check: ask `game.held` for the span first.

## A turn kept whole or not at all (`atomic`, 1.89.0)

```js
try { await game.say({ id, text, scene, atomic: true }); }
catch (e) { /* the game is as it was: retry with the same id (a new turn), or do nothing */ }
```

No `onSave` in between; one when the turn is kept (if that save fails, the turn is not kept). Timeouts, `cancel()`
and late answers leave nothing. Until it is kept (its save included) or put back, every other call that would put
another state in the game's place throws `busy` and touches nothing: `establish`, `advance`, `say`, `godMode`, and
`start` and `resume` too (corrected in 1.89.1: a game loaded meanwhile was overwritten by what was put back).
`cancel()` is not refused. A plain call still under way — a `start` or `resume` not yet done among them, from 1.89.2 — refuses an atomic one. Other games are not concerned.
What is read meanwhile is the call's work so far. If `onSave` wrote to your store and then threw, the engine puts
its own side back and your store is yours to undo. `advance` takes `atomic` too. The engine takes back its own state only: what you did in `rule`, `complete` or `onChange` is yours to undo,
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
