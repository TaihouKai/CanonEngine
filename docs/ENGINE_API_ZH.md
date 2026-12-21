# Canon Engine：API 参考

内核（通用引擎：给任何宿主用的叙事记忆与推理）和运行时（在历史包上运行、可由任何程序驱动的一局游戏）的参考文档是一个网页，里面的示例可以直接运行：

**https://taihoukai.github.io/CanonEngine/api/**（中文与 English）

它的内容在本仓库的 [`site/api/ref/`](../site/api/ref/) 下；其中每个示例都由测试在它所描述的内核上实际运行
（`tests/unit/api-reference.test.ts`）。

调用方从仓库里取的文件：

| 文件 | 说明 |
|---|---|
| [`dist/canon-kernel.mjs`](../dist/canon-kernel.mjs) | 内核本体，没有依赖的 ES 模块 |
| [`dist/canon-kernel.js`](../dist/canon-kernel.js) | 同样的内容，做成普通脚本（一个全局量 `CanonKernel`） |
| [`dist/canon-kernel.d.mts`](../dist/canon-kernel.d.mts)、[`dist/canon-kernel.d.ts`](../dist/canon-kernel.d.ts) | 公开接口的类型 |
| [`dist/canon-kernel-cli.mjs`](../dist/canon-kernel-cli.mjs) | JSON 进、JSON 出，供任何语言的调用方使用 |
| [`schemas/kernel/`](../schemas/kernel/) | 世界定义与账本条目的 JSON Schema |
| [`examples/minimal-host/story.mjs`](../examples/minimal-host/story.mjs) | 几十行的可运行宿主示例，只用内核 |
| [`dist/canon-runtime.mjs`](../dist/canon-runtime.mjs)、[`dist/canon-runtime.d.mts`](../dist/canon-runtime.d.mts) | 运行时（`createGame`）及其类型；内核的全部接口都在里面 |
| [`examples/runtime-host/`](../examples/runtime-host/) | 一个没有界面、通过运行时驱动一局游戏的程序：它的历史包、写好的回答，以及它打印的内容 |

引擎的分层、以及建在内核之上的东西：[ARCHITECTURE.md](ARCHITECTURE.md)。内核为什么、怎样被分出来：
[GENERAL_ENGINE_DESIGN_ZH.md](GENERAL_ENGINE_DESIGN_ZH.md)。
