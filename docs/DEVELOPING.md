# Developing CanonEngine

For people working on the engine itself or building on it. The design is explained in [Technology](https://taihoukai.github.io/CanonEngine/technology/); the engineering record is [ARCHITECTURE.md](ARCHITECTURE.md).

## Using the engine in your own program

The engine's memory and reasoning are usable without SillyTavern and without a history pack: a ledger of what happened in a story, and questions about it (what is true now, who knows what, who holds a grudge and when they come, what from the past matters to a scene), and steps that reason over it with a model you call — reading a text into the ledger, what an event leads to, what people who think make of a moment, the ruling of a confrontation by the world's own setting, filling in what that setting leaves unsaid, telling who a text brings in — on the world's own calendar, as pure functions in one file with no dependencies. You keep the data and you call the model.

- **API reference: https://taihoukai.github.io/CanonEngine/api/** (English and 中文; its examples run in the page). Types: `dist/canon-kernel.d.mts`; JSON Schemas: `schemas/kernel/`.
- The file: [`dist/canon-kernel.mjs`](../dist/canon-kernel.mjs) (an ES module), [`dist/canon-kernel.js`](../dist/canon-kernel.js) (a plain script for embedded engines: global `CanonKernel`), [`dist/canon-kernel-cli.mjs`](../dist/canon-kernel-cli.mjs) (JSON in, JSON out, for any language)
- A runnable example with two player characters and no pack: `node examples/minimal-host/story.mjs`
- The runtime, a game on a history pack for any program: [`dist/canon-runtime.mjs`](../dist/canon-runtime.mjs) with [`dist/canon-runtime.d.mts`](../dist/canon-runtime.d.mts) (public interface `src/core/runtime/api.ts`, same version as the kernel's). A runnable program on it, with no screen and no network: `node examples/runtime-host/host.mjs`

## The repository

| Path | Content |
| --- | --- |
| `src/core/` | The engine, with no host: `kernel/` (the general engine: a world, its records, state, queries and the reasoning steps; knows no original story, player or host; public interface `kernel/api.ts`, built alone as `dist/canon-kernel.mjs`), `game/` (a history pack and a game on its timeline: pack validation/lint, scheduler, the game's ledger and index), `runtime/` (replay/reconcile, operation pipeline, planner, adjudicator, context/retrieval, narrative integration, gate, prompts, model task runner; `host.ts` is what a host provides), `ui/` (timeline window, inspector, texts). Its public API is `src/core/index.ts`; built alone as `dist/canon-core.mjs` |
| `src/hosts/web/` | Canon Engine Play, the web host: saved games in IndexedDB, any OpenAI-compatible API, the GM's instructions, the page (built into `site/play/`) |
| `src/hosts/sillytavern/` | The SillyTavern host: adapter (managed generation, prompt hooks, persistence), Horae as the scene tracker, World Info as lore entries, settings drawer, wizard, library, notifications, clock API, writer lock |
| `schemas/` | Pack schema (3.0.0) and runtime task schemas |
| `docs/` | Architecture, runtime schemas, GM integration rules, world-state contract, acceptance tests, test report, user guide, authoring guide |
| `tests/unit` | Domain/runtime acceptance tests (vitest) |
| `tests/e2e` | Real ST/Horae integration proof (Playwright + mock OpenAI-compatible server) |
| `tools/pack-builder` | canon-pack-builder: builds history packs from story sources (Python; `python -m unittest discover -s tests` in that folder) |
| `site/` | The website (GitHub Pages). Its live demo (`site/src/demo.ts`) is the engine's own code — pack loading, the canon replayed to a chosen day, the timeline window, and the setting graph read from a person, a thing or a sentence (`site/src/setting.ts`, drawn by `site/js/setting.js`) — bundled by `scripts/build-site.mjs`; `.github/workflows/pages.yml` builds and deploys it on every push that changes it, the engine or the examples |

```
npm install
npm run build        # boundary check + validators + dist/index.js + dist/canon-core.mjs + dist/canon-kernel.mjs + the command lines
npm test             # boundary check + unit/acceptance tests
PROMPT_LOG=out/a npm test; …; PROMPT_LOG=out/b npm test; node scripts/prompt-log-compare.mjs out/a out/b
                     # a refactor that must not change what the models are sent: every request compared
node scripts/build-site.mjs                   # the website into site/; preview with any static server, e.g. python -m http.server -d site
node tests/e2e/mockServer.mjs 5555 &          # then, with ST running on :8000 and this extension installed:
node tests/e2e/integration.mjs                # or a section: node tests/e2e/integration.mjs S5
node scripts/build-site.mjs && node tests/e2e/play.mjs   # Canon Engine Play with the mock server (no SillyTavern)
node tests/e2e/site-setting.mjs               # the home page's setting graph section (after build-site)
node tests/e2e/story-session.mjs
node dist/canon-lint.mjs path/to/pack.canon.json   # validate a pack (structure + semantics)
```

Stop the ST test server, the mock server and any browser after a run. See `docs/ARCHITECTURE.md`, `docs/RUNTIME_SCHEMAS.md`, `COMPATIBILITY.md` and `docs/TEST_REPORT.md`.

## The social preview image

`site/assets/og.png` is a 1200×630 screenshot of `scripts/og/og.html` (open the file in a browser window of that size, or use any headless screenshot tool). After changing it, upload it again by hand as the repository's social preview on GitHub (Settings → General → Social preview): there is no API for that.
