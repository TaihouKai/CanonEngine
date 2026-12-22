<p align="center"><img src="assets/logo.svg" width="96" alt="CanonEngine"></p>

<h1 align="center">CanonEngine</h1>

<p align="center"><b>AI writes the story. CanonEngine runs the world.</b></p>

<p align="center">
<a href="https://taihoukai.github.io/CanonEngine/">Website</a> ·
<a href="https://taihoukai.github.io/CanonEngine/play/">Play</a> ·
<a href="https://taihoukai.github.io/CanonEngine/technology/">Technology</a> ·
<a href="https://taihoukai.github.io/CanonEngine/docs/">Documentation</a> ·
<a href="https://taihoukai.github.io/CanonEngine/api/">Kernel API</a> ·
<a href="README_ZH.md">中文</a>
</p>

CanonEngine is a **narrative world engine**. A language model can tell a story; it cannot be trusted with a world. In CanonEngine the world belongs to a program: what happened, what is true, who knows what and what is still to come. It is more than a memory. The model reads the world before it writes; what it writes is sent back if the world does not allow it; and when story time passes, what was due happens whether or not anyone wrote it.

It runs as a page in your browser, as a SillyTavern extension, or as a library inside a program of your own.

## Why

Long AI roleplay breaks in the same places, and none of them is the model's prose:

| When the storyteller has to be the world | When the world is kept |
| --- | --- |
| Three hundred turns in, nobody remembers what you did. | Every event is a record with its time, causes and witnesses, found again by who is in the scene and what led to it. |
| You told one person a secret; soon everyone talks as if they knew. | What is true and what each person knows are separate records. |
| The strategist talks like a genius and plans like a fool. | People who think have their move worked out, from what they know, before the reply is written. |
| You leave for a month and nothing has moved. | When story time passes, what fell due in it is settled. |
| The rules of the setting drift. | The setting is a graph; what a scene touches is found and handed to the narrator. |
| The reply decides what your character does. | A draft is written privately and sent back unless your own words authorise what it has you do. |
| You edit an old message and the story ignores it. | The conversation is the source. Edit anything; the world is rebuilt from it. |

This is not a better prompt, a memory plugin or a lorebook. It is a division of labour: **a program owns the state of the world; a model does what needs understanding of language, one question at a time, and its answers are checked before they count.** [How it works →](https://taihoukai.github.io/CanonEngine/technology/)

## Canon: rewrite the story, the anchors hold

CanonEngine began as a way to play inside a story that already exists, and that is still what it does that nothing else does. Load the history of a work and step in on any day. Events its author marked **HARD** still happen, by whatever road your choices leave open, and what you write your character does is an attempt: "I stabbed him dead" is an attempt too, and "it is sunny now" does not come true because you wrote it. Try to kill someone a HARD event still needs and the world stops it on the spot, by a cause in the scene (unless you turn on god mode); **SOFT** events happen unless the story changes them; **FREE** ones give way the moment you touch them. Your game's own history (**ACTUAL**) is what the world is computed from. [The canon timeline and convergence →](https://taihoukai.github.io/CanonEngine/technology/canon-and-convergence/)

None of that is required. The same engine runs an original world with no history at all.

## Three ways in

| | For | Start here |
| --- | --- | --- |
| **Play** | You want to be in a story tonight, with nothing to install. | [CanonEngine Play](https://taihoukai.github.io/CanonEngine/play/): pick a world, bring a key for any OpenAI-compatible model. Key and saves stay in your browser. |
| **Integrate** | You already play in SillyTavern and your long games fall apart. | [The SillyTavern guide](docs/SILLYTAVERN.md) · [中文玩家指南](docs/USER_GUIDE_ZH.md) |
| **Build** | You are making a game, a TRPG tool or a narrative app. | [Kernel API](https://taihoukai.github.io/CanonEngine/api/) · [Which layer to integrate](https://taihoukai.github.io/CanonEngine/technology/hosts-and-integration/) |

### Quick start: SillyTavern

*Extensions → Install extension*, with this repository's URL and **`release`** as the branch. Reload, open the **Canon Engine** drawer, and follow [first-time setup](docs/SILLYTAVERN.md#first-time-setup-for-a-chat). Requires SillyTavern 1.19+; group chats are not supported.

### Quick start: the kernel

One file, no dependencies, pure functions. You keep the data and you call the model.

```js
import { createWorld, reduce, query } from './dist/canon-kernel.mjs';

const world = createWorld({
  id: 'ford',
  entities: [{ id: 'ilse', name: 'Ilse', kind: 'person' }, { id: 'tobin', name: 'Tobin', kind: 'person' }, { id: 'voss', name: 'Captain Voss', kind: 'person' }],
});
const ledger = [
  { type: 'event', at: 1080, id: 'rescue', title: 'Ilse pulls Tobin out of the river', actors: ['ilse'], affected: ['tobin'], knownTo: ['tobin'] },
];
const s = reduce(world, ledger);
query.knowsOf(s, 'tobin', 'rescue');   // true
query.knowsOf(s, 'voss', 'rescue');    // false
```

A complete small host with two player characters and no pack: `node examples/minimal-host/story.mjs`. A game is a host too: the [home page](https://taihoukai.github.io/CanonEngine/#game) has a small 2D town whose scripted lines are only what `query.check` says the speaker knows ([ford-game.js](site/js/ford-game.js), on the kernel alone). Say anything to its people and a model answers for them from what the kernel says they know (`deliberate`), and the exchange reaches the ledger only through `read` and `foresee` ([ford-free.js](site/js/ford-free.js)): replayed from recorded runs, or live with the visitor's own key.

## What is in the box

| Layer | What it is | Where |
| --- | --- | --- |
| **Kernel** | The world and its reasoning: entries, the state they reduce to, queries, and reasoning steps (each one a pair of functions around a model call you make). Knows no original story, player, chat or host. | `src/core/kernel`, built as `dist/canon-kernel.mjs` |
| **Runtime** | A game on a world that has an original story, for any program to drive: history packs and the canon timeline, convergence, the turn pipeline (private draft, review, deterministic gate, repair), time that settles what it crosses, the player in the world, fights, the days of the world's people with no model, what they agree to for a later time; what the program simulates itself stays the program's. | `src/core`, built as `dist/canon-runtime.mjs` |
| **Hosts** | The programs that drive it. **Exist today: SillyTavern, CanonEngine Play, and an example with no screen (`examples/runtime-host`).** | `src/hosts`, `examples` |

Importing the kernel does not give you the turn pipeline or the canon timeline; those are the runtime (`createGame`, in the same [reference](https://taihoukai.github.io/CanonEngine/api/#runtime)), which carries the kernel inside. A build check fails when one layer reaches past another.

## What it costs, and what it does not promise

- A managed turn makes **roughly four to eight model calls** (more when a reply is sent back) and arrives whole: **no streaming**. Measured with a fast, inexpensive model for narration and analysis: 45–60 seconds and about six US cents a turn.
- The engine adds 3–20k tokens of context to the narrator's prompt; large worlds want a 64k context.
- Code checks bound what a model can get wrong: an entry needs a real quote, valid ids and a consistent state. **They do not make a model's reading of a text certain.** A plausible misreading passes, and you can see and correct every record.
- Tested mostly with a few fast models on Chinese-language worlds. Other providers and languages should work and are not measured.
- The kernel's interface is versioned and contract-tested, and not yet 1.0.

More: [Cost, latency and what can go wrong](https://taihoukai.github.io/CanonEngine/technology/cost-and-reliability/).

## Find your way

| | |
| --- | --- |
| **Understand it** | [Technology](https://taihoukai.github.io/CanonEngine/technology/): the kernel, history and state, time and retrieval, knowledge and minds, the setting graph, program and model, the turn pipeline, edits and recovery, canon and convergence, hosts, cost. |
| **Use it** | [Documentation hub](https://taihoukai.github.io/CanonEngine/docs/) · [SillyTavern guide](docs/SILLYTAVERN.md) · [中文玩家指南](docs/USER_GUIDE_ZH.md) · [Compatibility](COMPATIBILITY.md) |
| **Build on it** | [Kernel API reference](https://taihoukai.github.io/CanonEngine/api/) (runnable examples) · [Developing](docs/DEVELOPING.md) · [Architecture](docs/ARCHITECTURE.md) |
| **Make a world** | [History pack authoring guide](docs/HISTORY_PACK_AUTHORING_GUIDE.md) · [canon-pack-builder](tools/pack-builder/README.md) · [Example packs](examples/README.md) |
| **Follow it** | [Changelog](CHANGELOG.md) · [Test report](docs/TEST_REPORT.md) |

## Example worlds and rights

`examples/` holds chronicles and setting graphs of two existing works, built by canon-pack-builder from community wikis and game data and corrected by hand. They are fan-made derived data under the terms of their sources (CC BY-NC-SA 3.0 where stated); CanonEngine is not affiliated with the works they describe. See [examples/README.md](examples/README.md).

## Licence

CanonEngine is open source under the [MIT License](LICENSE). The example packs of existing works and the bundled typefaces are not covered by it: see [NOTICE.md](NOTICE.md) and [examples/LICENSE.md](examples/LICENSE.md).
