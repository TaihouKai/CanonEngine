# CanonEngine documentation

How to use CanonEngine. For what it is, start at the [README](../README.md); for why it is built the way it is, read [Technology](https://taihoukai.github.io/CanonEngine/technology/). The same index, in English and 中文, is on the website: <https://taihoukai.github.io/CanonEngine/docs/>.

## Play

| | |
| --- | --- |
| [CanonEngine Play](https://taihoukai.github.io/CanonEngine/play/) | The web page: pick a world, connect a model, play. Nothing to install. |
| [USER_GUIDE_ZH.md](USER_GUIDE_ZH.md) | 中文玩家指南: what you see while playing, the timeline window, the inspector. |

## SillyTavern

| | |
| --- | --- |
| [SILLYTAVERN.md](SILLYTAVERN.md) | The complete manual: what it does, requirements, install and update, first-time setup, the analysis connection, playing, edits and conflicts, backup, context size, settings, cost, known limitations, the clock API for other extensions. |
| [COMPATIBILITY.md](../COMPATIBILITY.md) | Which SillyTavern and Horae versions were tested, and what is used of them. |
| [GM_INTEGRATION_RULES.md](GM_INTEGRATION_RULES.md) | What the game master card and preset must and must not do beside the engine. |

## Build on the engine

| | |
| --- | --- |
| [Kernel API reference](https://taihoukai.github.io/CanonEngine/api/) | Every function, type and step of the kernel, with examples that run in the page. English and 中文. |
| [ENGINE_API.md](ENGINE_API.md) · [ENGINE_API_ZH.md](ENGINE_API_ZH.md) | Where the reference lives and how it is kept true. |
| [DEVELOPING.md](DEVELOPING.md) | The repository's layout, building, the test suites. |
| [Which layer to integrate](https://taihoukai.github.io/CanonEngine/technology/hosts-and-integration/) | Kernel, runtime or host: what each gives you and what you provide. |
| `examples/minimal-host/story.mjs` | A complete small host: an original world, two player characters, no pack. |
| `examples/runtime-host/` | A complete program on the runtime: a history pack of an invented school, a clock and things the program keeps, save and continue, the days of its people, the scene told by the program. |

## Worlds and packs

| | |
| --- | --- |
| [HISTORY_PACK_AUTHORING_GUIDE.md](HISTORY_PACK_AUTHORING_GUIDE.md) | The pack format: events, windows, weights, effects, entities, relations, the setting graph. |
| [tools/pack-builder](../tools/pack-builder/README.md) | canon-pack-builder: building a pack from a work's sources (中文). |
| [examples/README.md](../examples/README.md) | The example packs, their sources and their terms. |

## Engineering records

Written while the engine was built, and kept as they are. They say what was decided and why, in more detail than Technology does.

| | |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Layers, modules, the foreground operation, retrieval, the names table, caching, the gate, planning, recovery. |
| [GENERAL_ENGINE_DESIGN_ZH.md](GENERAL_ENGINE_DESIGN_ZH.md) | 通用引擎的设计: how the kernel was separated from the game and the hosts. |
| [KNOWLEDGE_PROJECTION_ZH.md](KNOWLEDGE_PROJECTION_ZH.md) | 知情投影: who has grounds to know what as one rule, the world as someone knows it as a projection of the ledger; what is connected, upgrade notes for hosts, and what is kept open for subjective beliefs. |
| [SETTING_GRAPH_PLAN_ZH.md](SETTING_GRAPH_PLAN_ZH.md) | 设定图的规划与记录. |
| [WORLD_STATE_CONTEXT_CONTRACT.md](WORLD_STATE_CONTEXT_CONTRACT.md) | What the context packet must contain, and what may never be cut. |
| [RUNTIME_SCHEMAS.md](RUNTIME_SCHEMAS.md) | The runtime's data and task schemas. |
| [ACCEPTANCE_TESTS.md](ACCEPTANCE_TESTS.md) · [TEST_REPORT.md](TEST_REPORT.md) | The acceptance matrix and the results of running it. |
| [CHANGELOG.md](../CHANGELOG.md) | Every release, with what was measured. |
