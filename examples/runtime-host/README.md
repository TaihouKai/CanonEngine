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

## The eleven paths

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
9. **What people agree to.** Nothing is set up for this: when someone agrees in a reply to do something at a later
   time, the game keeps it, and `say` returns it (`arranged`).
   - *Agreed.* Sora agrees to meet in the hall on Tuesday at five. Her Tuesday afternoon follows it, and nobody else's
     changes.
   - *Moved by agreement.* Six instead: the same arrangement at its new time. At 17:10 she is where she would have
     been anyway; at 18:10 she is in the hall.
   - *Refused by the program.* Nine in the evening: the reply has her agree, the program's house rule (boarders are
     in from seven) says no, and the reply is written again with her not agreeing. Six stands.
   - *She could not get there.* On the program's map the corridor is roped off. The program says what happened and
     settles the arrangement in one receipt; sent twice with the same id, it counts once. Nobody waited in vain, and
     that evening she says what kept her.
   - *Near a fixed event.* Rei is asked to come down to the town on Friday at six, when the Lantern Night has her. A
     reply in which she agrees is sent back by the engine, and she says why she cannot. She knows of the night
     beforehand (she opens it): the engine asks that once. Had it been something nobody sees coming, she would have
     agreed, and afterwards the game would have written down that she did not come, and why.
   - *Missed.* A new meeting on Thursday at five. Time stops when it comes; the player character does not go. When
     its time has run out the game writes down, with no model, that Sora waited and Yui did not come. Sora knows it
     the next morning.
10. **The program decides for its people, and no reply is written.** A game that shows its scenes itself does not ask
    the world for a reply: it lists what someone could do, has them choose (`choose`), gets the line they say
    (`speak`), and establishes what came of it. Before it offers someone to agree to a time, it asks what has them
    then (`game.held`): the same rule a reply is held to in path 9, with no text to read.
    - *Rei* is asked to the bakery on Friday at ten past six. The Lantern Night has her, and she knows: agreeing is
      not among what she is offered, so there is nothing to choose, and she says why.
    - *Sora* is free then: she is offered both, chooses, says her line, and the program establishes the meeting. At
      18:20 Rei is at the Lantern Night and Sora on her way to the bakery.
11. **The player character is held to her word, and the program to the world's rules.**
    - Yui tells Ms. Arai she will bring the storeroom key back at eight. That is an arrangement by her (in a reply
      the game reads it from the player's own words; here the program establishes it). Nobody acts it out for her:
      time stops when it comes due, and when it runs out without her the game writes down that she did not come.
      Ms. Arai knows it.
    - What the program establishes is what happened, by its word. Three things are refused all the same, by the
      rules a reply is held to: what a fixed event brings about, before that event (`story_needs`); the end of a
      thing a fixed event is about (`story_needs`); and anything done by someone who is dead (`contradiction`).

## With a real model

```
MODEL_URL=https://api.example.com/v1 MODEL_KEY=… MODEL_NAME=… node examples/runtime-host/host.mjs
```

Any OpenAI-compatible chat completions API. The paths are the same, but the people of the scene decide for themselves:
the watchman may refuse, and then the program's rule is never asked and path 2 prints no receipt; in path 8 the reply
usually leaves Rei where she is by itself, because the game master is told where she is. In path 9 Sora may ask back
before she agrees (then nothing is kept until she does, and the steps after it print "nothing"), may refuse nine in
the evening by herself, and Rei usually refuses Friday at six by herself, because the game master is told what the
Lantern Night needs. A turn takes about a minute and several requests.

"Thursday at five" is Thursday because the pack says its week (`calendar.week` in `linden-hall.canon.json`: the names
of the days, day 0's first). The engine then gives whatever reads times from a text the coming days with their
numbers; without that list a model put the Thursday on the Friday every time. A game whose day 0 has a date
(`origin` at `start`) has the week of its dates and needs nothing in the pack.

## What each way of running it shows

| | Written answers | A real model |
| --- | --- | --- |
| The calls, their order, ids counted once, save and continue | yes, exactly | yes |
| What code decides: settling the story's events, what stops time, asks and rulings, what a fact is after each step, where everyone is | yes, exactly | yes |
| What code decides about an arrangement: whether it can stand (a double booking, a fixed event's cast, the program's rule), whose day it changes, that it took place or was missed | yes, exactly | yes |
| What has someone at a time (`held`), and which options are open to them | yes, exactly | yes |
| Whether someone knows beforehand of a fixed event they are in | yes, exactly: the pack says it (`foreknown` in the event's cast) | yes: the pack says it, nothing is asked |
| What a program may not establish (a fixed event's outcome before its time, the end of what the story needs, the dead acting), and what a player character undertook and did not keep | yes, exactly | yes |
| Whether a reply's words are an agreement at all ("fine, five" against "what for?") | no: the answers are written | yes; measured on fixed texts in two languages at low and high temperature |
| Which day a named day is ("Thursday", "the day after tomorrow") | no: the answers are written | yes; measured the same way, with the list of the coming days the engine gives |
| How a model reads free text, and what people decide to do | no: the answers are written | yes, and it varies from run to run |

## What the runtime does not do

- **A map.** Where places are, how long the way between them is, and who can see whom is the program's. The engine
  answers where each person's day has them (`whereabouts`, `present`); `takes` in `days.mjs` is the program's own
  count of the time a thing needs there and back. The program tells the scene with each message and is asked about
  what a reply does to it.
- **Standing together without a word.** The engine sees an arrangement kept when a reply has its people together.
  On a map where the player character can walk up to someone and say nothing, the program says so: it establishes
  the same consequence with `met: true` (reference: "What people agree to").
- **What the player character promises.** An arrangement is what a person of the world undertakes. That the player
  character said they would come binds nobody in code; if they do not come, the one who waited knows.
- **A place the world does not have.** An arrangement at "the bench behind the gym" has no place (`place: null`)
  unless the world has that place; a program that needs one refuses it in `rule`.
- **People deciding their ordinary day by thinking.** An afternoon is drawn by weight, with no model. What the
  original story has people do, and what the player's acts bring on, is the engine's as before.
- **Streaming.** A reply arrives whole, after it has been checked.
- **Several writers.** One game, one call at a time; a call made while a reply is being written throws `busy`.
