# Canon Engine: API reference

The reference of the kernel (the general engine: narrative memory and reasoning for any host) and of the runtime
(a game on a history pack, driven by any program) is a web page, with examples that run in it:

**https://taihoukai.github.io/CanonEngine/api/** (English and 中文)

Its content is in this repository under [`site/api/ref/`](../site/api/ref/), and every example in it is run by the
tests against the kernel it describes (`tests/unit/api-reference.test.ts`).

What a caller takes from the repository:

| File | What it is |
|---|---|
| [`dist/canon-kernel.mjs`](../dist/canon-kernel.mjs) | the kernel, an ES module with no dependencies |
| [`dist/canon-kernel.js`](../dist/canon-kernel.js) | the same as a plain script (one global, `CanonKernel`) |
| [`dist/canon-kernel.d.mts`](../dist/canon-kernel.d.mts), [`dist/canon-kernel.d.ts`](../dist/canon-kernel.d.ts) | the types of the public interface |
| [`dist/canon-kernel-cli.mjs`](../dist/canon-kernel-cli.mjs) | JSON in, JSON out, for callers in any language |
| [`schemas/kernel/`](../schemas/kernel/) | JSON Schemas of a world's definition and of a ledger entry |
| [`examples/minimal-host/story.mjs`](../examples/minimal-host/story.mjs) | a runnable host of a few dozen lines, on the kernel alone |
| [`dist/canon-runtime.mjs`](../dist/canon-runtime.mjs), [`dist/canon-runtime.d.mts`](../dist/canon-runtime.d.mts) | the runtime (`createGame`) with its types; the kernel's whole interface is in it |
| [`examples/runtime-host/`](../examples/runtime-host/) | a program with no screen that drives a game through the runtime: its pack, its written answers, and what it prints |

How the engine is laid out, and what is built on the kernel: [ARCHITECTURE.md](ARCHITECTURE.md). Why and how the
kernel was separated: [GENERAL_ENGINE_DESIGN_ZH.md](GENERAL_ENGINE_DESIGN_ZH.md).
