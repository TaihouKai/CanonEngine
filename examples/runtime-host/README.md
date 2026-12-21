# runtime-host: a program that drives a game

A program with no screen and no conversation of its own, driving a game on Canon Engine through the runtime's public
interface alone (`dist/canon-runtime.mjs`, reference: <https://taihoukai.github.io/CanonEngine/api/#runtime>). It is
the shape of host a 2D game or a simulation is: the program keeps its own clock and its own things, and tells the
engine what the player wrote, what its own simulation did, and that time moves.

```
node examples/runtime-host/host.mjs
```

No network, no key, a few seconds; what it prints is `expected.txt`, the same every run. The repository's tests run it
and compare (`tests/unit/runtime-api.test.ts`, RA8).

| File | What it is |
| --- | --- |
| `host.mjs` | The program. Everything it uses is imported from the one built file. |
| `linden-hall.canon.json` | Its world: an invented boarding school and one week of its term. Five events of the "original story" (a student slips out, is reported, a storm takes the power, the council's inquiry, lantern night), two of them fixed whatever the player does. Time counts minutes from Monday 00:00. |
| `days.mjs` | The days of the school's people, in the program's own vocabulary: lessons, the free afternoon with what there is to do and how likely each thing is, the night. |
| `answers.mjs` | Written answers in place of a model, so that the run costs nothing and never changes. |
| `expected.txt` | What the program prints with the written answers. |

## The eight paths

1. **A day and a half with nobody writing.** The program moves time and locks and opens its gate; the story's own event
   is settled on the way. No model is asked anything.
2. **A ruling.** The player talks the watchman into opening the gate. The gate is the program's (`owns`), so the reply
   cannot open it: the change is an ask, the program rules that the key breaks, and the reply is written again with
   that. The program's receipt of the failure, sent twice with the same id, counts once.
3. **Save and continue.** The game is one text, given to `onSave`; a program that has just started continues from it
   on the same pack.
4. **A reply that lets time pass.** The clock is the program's (`keepsTime`), so the time the reply reaches is an ask;
   the program answers by `advance`, and the story's next event is settled.
5. **Time stops for the player.** Something is coming for the player character; time asked past it stops there, the
   program plays it by its own means, says what came of it, and goes on.
6. **What the story still needs.** A fixed event cannot happen without certain people and things. The program asks
   which (`needs()`); when its own simulation would have one of those people die, `establish` refuses, as a reply
   that killed her would be written again. The fixed event then happens.
7. **An ordinary afternoon.** A second game, started with a seed. Where everyone is at 16:30, asked by place and then
   by person: the same people, and no model asked. The first day on which Sora goes out to the old mill under this
   seed (the same on any machine). Friday, when the Lantern Night needs Rei at 18:00: her afternoon is two hours, the
   mill is closed to her, and at 18:10 she is in the hall. A meeting agreed moves Sora to the hall for that time;
   called off, her afternoon is as it was.
8. **The scene, told by the program.** The program says where the player character is and who is there (`scene`). The
   reply would have Rei walk in; the program looks up where she is (`whereabouts`), says no, and the reply is written
   again with her where her day has her.

## With a real model

```
MODEL_URL=https://api.example.com/v1 MODEL_KEY=… MODEL_NAME=… node examples/runtime-host/host.mjs
```

Any OpenAI-compatible chat completions API. The paths are the same, but the people of the scene decide for themselves:
the watchman may refuse, and then the program's rule is never asked and path 2 prints no receipt; in path 8 the reply
usually leaves Rei where she is by itself, because the game master is told where she is. A turn takes about a minute
and several requests.

## What each way of running it shows

| | Written answers | A real model |
| --- | --- | --- |
| The calls, their order, ids counted once, save and continue | yes, exactly | yes |
| What code decides: settling the story's events, what stops time, asks and rulings, what a fact is after each step, where everyone is | yes, exactly | yes |
| How a model reads free text, and what people decide to do | no: the answers are written | yes, and it varies from run to run |

## What the runtime does not do

- **A map.** Where places are, how long the way between them is, and who can see whom is the program's. The engine
  answers where each person's day has them (`whereabouts`, `present`); `takes` in `days.mjs` is the program's own
  count of the time a thing needs there and back. The program tells the scene with each message and is asked about
  what a reply does to it.
- **A plan made in a reply.** When the player and someone agree in a scene to meet later, the engine does not yet
  turn that into a commitment by itself: the program establishes it (path 7), or it stays words.
- **People deciding their ordinary day by thinking.** An afternoon is drawn by weight, with no model. What the
  original story has people do, and what the player's acts bring on, is the engine's as before.
- **Streaming.** A reply arrives whole, after it has been checked.
- **Several writers.** One game, one call at a time; a call made while a reply is being written throws `busy`.
