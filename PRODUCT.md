# Product

<!-- impeccable:product-schema 1 -->

Source of this record: the owner's rebranding brief (2026-12-17) and the repository as it stands at engine 1.84.0 /
kernel interface 0.17.0. Where the two differ, the code is what is true today and the brief is where the product is
going. Open decisions are listed at the end of "Capabilities and Constraints".

## Platform

web

## Users

Three groups, each with its own way in. They are ways of using the product, not separate audiences to wall off: a
developer needs to know what it is for, a player may want to know how it works.

- **Players of AI roleplay** who have never used SillyTavern. They want to step into a world they love, or one of
  their own, and have a long story stay coherent: people who stay themselves, secrets that stay secret, choices that
  still matter hundreds of turns later. Way in: CanonEngine Play, in the browser, with their own model key.
- **SillyTavern users** whose long games lose memory, flatten characters or run away from the plot. They want to
  know what changes in their existing setup, and how to install, configure and move over. Way in: the SillyTavern
  integration.
- **Developers of games, TRPG tools and AI narrative applications.** They want to know whether the engine stands on
  its own, what it needs (no original story, no pack, no chat), who calls the model and who keeps the data, and what
  integrating it costs. Way in: the Technology pages, the Kernel API reference, the minimal host example.

## Product Purpose

CanonEngine is a narrative world engine. A language model is good at telling a story; it is a poor keeper of the
world the story happens in. CanonEngine keeps that world — its history, facts, time, causes, relations, what each
person knows, its setting and rules — as structured records a program maintains, and works with a model for the
parts that need understanding of language.

It was born to let a player enter an existing work, keep its world and its decisive events, and still change the
story. That is still its most distinctive application. The engine underneath no longer depends on an original work,
a history pack, a chat, a single player or any host.

Success: someone who has never heard of SillyTavern understands in a short visit what CanonEngine is and why it
matters to them; a player tired of forgetful, flattering roleplay sees what would be different; an engineer can
learn how the world is kept, why it is built that way and where it stops working, without reading the code; and
someone who has decided to use it finds the exact steps.

## Positioning

Category: **narrative world engine**. It sits beside the other parts of AI storytelling, not in place of them:

| Kind of product | What it is for |
| --- | --- |
| Language model | Understanding and writing language |
| Character card | A person's personality and background |
| Lorebook | The setting, as text |
| Memory system | Keeping and finding what was said |
| Roleplay frontend | The place the player types |
| CanonEngine | The world itself: its state, history and how it moves |

What a neighbour could not truthfully say:

- The world is a ledger of records and the state computed from it, not a prompt. Editing or deleting any earlier
  message rebuilds the world from what remains.
- What is true and what each person knows are kept apart.
- A reply is written privately, read back against the records, and only then shown.
- In an existing work, the author's chosen events (HARD anchors) still happen by another road when the player
  breaks the original one; everything else is the player's to change.
- The general kernel is one file of pure functions with no dependencies: the host keeps the data and calls the
  model.

It is not a wish machine. The player is part of the world, not the reason it exists; what a choice leads to follows
from what is already true there.

## Operating Context

- **CanonEngine Play** (`site/play/`, `src/hosts/web`): a page of its own. The player picks a world (an example
  history pack, a setting pack with no story, or their own file), a start and a character, and connects any
  OpenAI-compatible API with their own key. Games are saved in the browser.
- **SillyTavern extension** (`src/hosts/sillytavern`): the same engine inside SillyTavern 1.19+, played in the
  normal input box, with the timeline window and the inspector.
- **Kernel** (`dist/canon-kernel.mjs`, `.js`, CLI): embedded in someone else's program; reference at `site/api/`.
- **Runtime** (`dist/canon-runtime.mjs`): a game on a history pack driven by someone else's program (a 2D game, a
  simulation), which keeps what it simulates itself; it answers where the world's people are by their days with
  no model, is told the scene by the program, and keeps what people agree to for a later time; same reference,
  example at `examples/runtime-host`.
- **History packs** (`*.canon.json`) and **setting packs**: the data a game starts from, built with
  canon-pack-builder (`tools/pack-builder`) or by hand.
- Languages: English and Chinese throughout. Most current players are Chinese-speaking; example packs are Chinese.
- The site is static, on GitHub Pages, built by `scripts/build-site.mjs`; no framework.

## Capabilities and Constraints

Layers, and what each one gives. Never present one layer's abilities as another's.

- **Kernel** (`src/core/kernel`, interface 0.8.x): a world, entries, the state they reduce to, queries (what is
  true, who knows what, relations, what is to come, what of the past matters to a scene, what of the setting is in
  play) and reasoning steps (each a pair: build the request, check the answer). Knows no original story, player, GM
  or host. Stores nothing and calls nothing.
- **Game and runtime** (`src/core/game`, `runtime`, and the modules beside them): history packs and the canon
  timeline, HARD/SOFT/FREE and convergence planning, offscreen settlement, the turn pipeline (private draft, review,
  deterministic gate, repair), replay after edits, the player in the world, confrontations judged by the setting,
  the timeline window and inspector. Needs a host.
- **Hosts**: SillyTavern and Play. They provide the conversation, storage and the model.

Terms to use consistently: engine (the whole), kernel, runtime, host, integration, history pack, setting pack,
ledger, record/entry, HARD anchor, worldline convergence.

Limits that public copy must not hide:

- Every managed turn makes several model calls (roughly 4–8, more with repairs). Measured with a fast, cheap model:
  about 45–60 s and a few US cents a turn. Replies are not streamed.
- The deterministic checks bound model errors; they do not remove them. Reading meaning out of text is a model's
  judgement.
- Offscreen events are settled as story time advances during play. Nothing runs in the background in real time.
- Group chats and several devices writing one chat are not supported in SillyTavern.
- Search of history is lexical plus model mapping; there are no embeddings.
- The kernel has no npm package: the built file is taken from the repository.
- Other hosts (standalone games, TRPG tools) are possible, not existing.

Decided by the owner (2026-12-17):

- **Licence:** the software is MIT (`LICENSE`); the example packs of existing works and the typefaces have their
  own terms (`NOTICE.md`, `examples/LICENSE.md`). Public copy may say "open source" of the software, never of
  those packs.
- **Names:** the repository is `TaihouKai/CanonEngine` (was `SillyTavern-CanonEngine`; GitHub forwards the old
  address, the Pages address changed), the package `canonengine`, and the extension shows itself as "CanonEngine".
  Text sent to models still says "Canon Engine" (changing it would change what the models are given).

## Brand Commitments

- Name: **CanonEngine**, one word. "Canon" is why it was made and its most distinctive ability; "Engine" is what
  it is now. The web host is **CanonEngine Play**.
- Lines that carry the idea: "AI writes the story. CanonEngine runs the world." (Chinese: "AI 执笔故事。CanonEngine 执掌世界。" It was "keeps" / "记住" until 2026-12-17: a first-time reader took that for a better story summary. The engine does not only record: it sends back what the world does not allow, and it moves on its own.) — and, for the canon timeline in
  particular, "Rewrite the story. The anchors hold." Existing lines worth keeping: "Minds, not just voices.",
  "You are not a spectator."
- Voice: specific and plain. What a player gets, in the player's words; what the engine does, exactly. No
  "revolutionary", "next-generation", "AI-powered". Limits are stated where the claim is made.
- The brand is CanonEngine's own, never that of a work used as an example.
- Chinese and English are each written naturally, not translated word for word.

## Evidence on Hand

- The engine running in the page on real packs: the chronicle demo (`site/src/demo.ts`), the setting graph read
  from a person, a thing or a sentence (`site/src/setting.ts`), CanonEngine Play.
- The kernel reference, whose every example runs in the page and in the tests (`site/api/`, `tests/e2e/api-page.mjs`).
- Example packs: *A Certain Magical Index* (1,804 events, 214 HARD), *Fate/Grand Order* main story, their two
  setting packs, a small synthetic demo pack; `examples/minimal-host/story.mjs` (two player characters, no pack).
- Tests: about 850 unit tests, end-to-end suites against a real SillyTavern, live-model measurements recorded in
  `CHANGELOG.md` and `docs/TEST_REPORT.md`.
- Character-mind examples recorded from real model runs (`site/js/minds.js`).
- Not on hand, not to be invented: user testimonials, usage numbers, benchmarks against other products.

## Product Principles

1. **The world is kept by a program; the story is told by a model.** Each does what it is good at; neither is
   asked to do the other's work.
2. **Show the experience first, the mechanism on request.** A player should not need the words "ledger" or "HARD
   anchor" to understand what they get; an engineer should be able to go as deep as the code.
3. **Say only what is true today.** Semantic judgement is not called a guarantee; a future integration is not
   called a feature; a made-up example is labelled as one.
4. **General does not mean featureless.** The canon timeline and convergence stay prominent, as an ability built
   on the general engine.
5. **One fact, one place.** Product, Technology and Documentation each say their own thing and link to the others.

## Accessibility & Inclusion

Readable contrast, keyboard access and visible focus on every page; motion respects `prefers-reduced-motion`;
everything works on a phone; both languages are first-class.
