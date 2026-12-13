// Reference content, part 5: the command line, errors, versions, what is built on the kernel.
export const MORE = [
  { id: 'cli', group: 'more', title: { en: 'Command line', zh: '命令行' },
    en: `<p>For callers that are not JavaScript: one JSON request in (a file, or standard input), one line of JSON out. Every request carries the world and the whole ledger; the command keeps nothing between calls.</p>
<p>An <code>op</code> is a query by name (<code>args</code>: the arguments after the state), or a step: <code>read.prepare</code> (<code>args: [input]</code>) and <code>read.accept</code> (<code>args: [step, answer]</code> or <code>[step, answer, { "cut": true }]</code>), and the same for <code>foresee</code>, <code>deliberate</code>, <code>judge</code>, <code>fill</code>, <code>identify</code>. The step a <code>prepare</code> printed is handed back as it is.</p>
<p>The answer: <code>{ "api", "ok": true, "now", "answers": [ … ] }</code>, one answer per <code>ask</code>; or <code>{ "ok": false, "error": { "code", "message" } }</code> with exit code 1, where <code>code</code> is the error's <code>kind</code>.</p>`,
    zh: `<p>供不是 JavaScript 的调用方使用：进去一个 JSON 请求（文件或标准输入），出来一行 JSON。每个请求都带着世界和整本账本；命令在两次调用之间不保存任何东西。</p>
<p>一个 <code>op</code> 是按名字调用的查询（<code>args</code>：状态之后的那些参数），或者一个步骤：<code>read.prepare</code>（<code>args: [input]</code>）和 <code>read.accept</code>（<code>args: [step, answer]</code> 或 <code>[step, answer, { "cut": true }]</code>），<code>foresee</code>、<code>deliberate</code>、<code>judge</code>、<code>fill</code>、<code>identify</code> 同理。<code>prepare</code> 打印出的 step 原样传回即可。</p>
<p>回答：<code>{ "api", "ok": true, "now", "answers": [ … ] }</code>，每个 <code>ask</code> 对应一个回答；或者 <code>{ "ok": false, "error": { "code", "message" } }</code> 并以退出码 1 结束，其中 <code>code</code> 是错误的 <code>kind</code>。</p>`,
    code: `node dist/canon-kernel-cli.mjs request.json        # or: … < request.json

{ "world": { "entities": [ { "id": "mara", "name": "Mara" }, { "id": "manifest", "name": "the manifest" } ] },
  "entries": [ { "type": "facts", "at": 0, "changes": [ { "entity": "manifest", "predicate": "holder", "set": "mara" } ] } ],
  "ask": [ { "op": "fact", "args": ["manifest", "holder"] },
           { "op": "read.prepare", "args": [ { "text": "Mara hid the manifest under the nets." } ] } ] }` },

  { id: 'errors', group: 'more', name: 'EngineError', sig: "class EngineError extends Error { kind: string }",
    en: `<p>What the kernel throws. <code>kind</code> says what went wrong; <code>invalid_input</code> is the one a caller meets: a definition that contradicts itself, an entry or a query that names what is not there, a time that is not a whole number. The message says which entry or which argument. A model's bad answer is never thrown: it comes back from <code>accept</code> as <code>ok: false</code>.</p>`,
    zh: `<p>内核抛出的错误。<code>kind</code> 说明出了什么问题；调用方会遇到的是 <code>invalid_input</code>：自相矛盾的定义、提到了不存在之物的条目或查询、不是整数的时间。错误信息会指出是哪一条条目或哪一个参数。模型的坏回答绝不会以抛错的形式出现：它从 <code>accept</code> 以 <code>ok: false</code> 返回。</p>`,
    sample: true,
    example: `try { K.query.due(s, { to: 'nobody' }); } catch (e) { return { isEngineError: e instanceof K.EngineError, kind: e.kind, message: e.message }; }` },

  { id: 'stability', group: 'more', title: { en: 'Versions and stability', zh: '版本与稳定性' },
    en: `<ul><li>The public interface is what this page describes: <code>API_VERSION</code>, <code>EngineError</code>, <code>createWorld</code>, <code>reduce</code>, <code>query</code>, <code>read</code>, <code>foresee</code>, <code>deliberate</code>, <code>judge</code>, <code>fill</code>, <code>identify</code>. The state is opaque: read it only through <code>query</code>.</li>
<li><code>API_VERSION</code> follows semantic versioning. While it is <code>0.x</code>, a minor version may break; from <code>1.0</code> on only a major one does. Adding an entry type, a query or an optional field is not breaking.</li>
<li>Contract tests hold a golden request with its answer and the list of exported names; a change that alters either fails until the version is raised with it. They also run the plain script in a context with no host objects at all.</li>
<li>The wording of the requests the steps build may improve in any version; the shape of a <code>Step</code> and of what <code>accept</code> returns is part of the contract.</li>
<li>Every example on this page is run by the repository's tests against the kernel it documents.</li></ul>`,
    zh: `<ul><li>公开接口就是本页所写的内容：<code>API_VERSION</code>、<code>EngineError</code>、<code>createWorld</code>、<code>reduce</code>、<code>query</code>、<code>read</code>、<code>foresee</code>、<code>deliberate</code>、<code>judge</code>、<code>fill</code>、<code>identify</code>。状态不透明：只通过 <code>query</code> 读取。</li>
<li><code>API_VERSION</code> 遵循语义化版本。在 <code>0.x</code> 期间，次版本号的变化可能不兼容；从 <code>1.0</code> 起只有主版本号的变化才会。新增条目类型、查询或可选字段不算不兼容。</li>
<li>契约测试保存着一份标准请求及其回答、以及导出名称的清单；任何改变了其中之一的改动，都要同时提升版本号才能通过。测试还会在一个完全没有宿主对象的环境里运行普通脚本版本。</li>
<li>各步骤生成的请求的措辞可能在任何版本中改进；<code>Step</code> 的形状和 <code>accept</code> 返回值的形状属于契约。</li>
<li>本页的每个示例，都由仓库的测试在它所描述的这个内核上实际运行。</li></ul>`,
    rows: [
      ['0.7.4', '', 'Names only: in the published types and in <code>world.schema.json</code>, the types of the setting graph are named for it (<code>SettingNode</code>, <code>SettingNodeLink</code>, <code>PackSetting</code>; they were named <code>Combat…</code>). Nothing a caller writes or reads changed.', '只改了名字：发布的类型文件和 <code>world.schema.json</code> 里，设定图的类型按它本身命名（<code>SettingNode</code>、<code>SettingNodeLink</code>、<code>PackSetting</code>；原先叫 <code>Combat…</code>）。调用方写的和读到的内容都没有变。'],
      ['0.7.3', '', '<code>query.reach</code>: the part of the setting graph some people and things reach, by depth and within a budget (the walk <code>judge</code> shows its model), for a model of your own.', '<code>query.reach</code>：某些人和物在设定图里够得着的那一部分，按深度和预算走（就是 <code>judge</code> 给它的模型看的那一段），供你自己的模型使用。'],
      ['0.7.2', '', 'An answer that was cut is not lost: what arrived whole is kept, and the result has <code>rest</code>, a step that asks only for what is missing; the pieces are read as one answer. An answer whose JSON closed is whole, whatever was said of how it ended.', '被截断的回答不再作废：完整到达的部分会留下，结果里有 <code>rest</code>，一个只问缺少部分的步骤；各段合起来当作一个回答。JSON 已经闭合的回答就是完整的，不管它是怎样结束的。'],
      ['0.7.1', '', 'No fixed numbers in the steps: <code>deliberate</code> takes any number of people (it was six), <code>foresee</code> any <code>limit</code> (it was twelve), <code>fill</code> every source you give and each whole (it was four a person, 4000 characters each), <code>identify</code> every thing the text shows (it was twelve). <code>maxTokens</code> of <code>deliberate</code> and <code>foresee</code> grows with what is asked, and no answer is refused for the length of a list.', '步骤里不再有写死的数目：<code>deliberate</code> 人数不限（原先最多六人），<code>foresee</code> 的 <code>limit</code> 不限（原先最多十二），<code>fill</code> 用上你给的每一段文字的全文（原先每人四段、每段 4000 字符），<code>identify</code> 处理文字里出现的每一样东西（原先最多十二样）。<code>deliberate</code> 和 <code>foresee</code> 的 <code>maxTokens</code> 随所问的多少增长；回答不会因为列表太长而被拒绝。'],
      ['0.7.0', '', 'The world\'s calendar (<code>createWorld</code> <code>calendar</code>, <code>query.time</code>); <code>read</code> reads time from the text by it (<code>before</code>; the answer has <code>ends</code> and <code>time_evidence</code> in place of <code>now</code>); the <code>fill</code> and <code>identify</code> steps; the <code>style</code> entry and <code>filled</code> on <code>link</code>; a type declaration file and JSON Schemas; every step on the command line.', '世界的历法（<code>createWorld</code> 的 <code>calendar</code>、<code>query.time</code>）；<code>read</code> 按历法从文字里读时间（<code>before</code>；回答里用 <code>ends</code> 和 <code>time_evidence</code> 取代 <code>now</code>）；<code>fill</code> 和 <code>identify</code> 步骤；<code>style</code> 条目和 <code>link</code> 的 <code>filled</code>；类型声明文件和 JSON Schema；命令行支持所有步骤。'],
      ['0.6.0', '', 'The confrontation state (<code>confrontation</code>, <code>state</code>, <code>link</code>, <code>saw</code> entries and their queries) and the <code>judge</code> step; <code>query.written</code>, <code>ties</code>, <code>frames</code>.', '对抗状态（<code>confrontation</code>、<code>state</code>、<code>link</code>、<code>saw</code> 条目及相应查询）和 <code>judge</code> 步骤；<code>query.written</code>、<code>ties</code>、<code>frames</code>。'],
      ['0.5.0', '', 'Markers, relations, the <code>deliberate</code> step and <code>aspects.mind</code>.', '转折点、关系、<code>deliberate</code> 步骤和 <code>aspects.mind</code>。'],
      ['0.4.0', '', 'The host may keep the time (<code>at</code>); only those a text speaks of; entries carry their words; <code>knows</code>; <code>foresee</code> takes a background and may bring in someone new.', '时间可由宿主掌握（<code>at</code>）；只取文字提到的人；条目带原文；<code>knows</code>；<code>foresee</code> 接受背景描述，并可带出新人。'],
      ['0.3.0', '', 'Consequences in general and the <code>foresee</code> step.', '通用的后果，以及 <code>foresee</code> 步骤。'],
      ['0.2.0', '', 'Several grudges and several things known per pair; a query naming an unknown id is an error.', '同一对之间可以有多桩怨恨、多件所知；查询提到未知 id 即报错。'],
    ] },

  { id: 'layers', group: 'more', title: { en: 'What is built on it', zh: '建在它上面的东西' },
    en: `<p>Running a story along the timeline of an existing work (history packs: events that must or may happen), the turn-by-turn game session (drafting a reply, reviewing it, sending it back), and the inspector are layers on top of the kernel, in the same repository. The SillyTavern extension and <a href="../play/">Canon Engine Play</a> are two hosts of those layers. A host of your own needs none of them: the kernel is the whole of what this page describes.</p>`,
    zh: `<p>沿着一部现成作品的时间线来推进故事（历史包：必须发生或可能发生的事件）、逐回合的游戏会话（起草回复、审查、发回）、以及检视面板，都是建在内核之上的层，在同一个仓库里。SillyTavern 扩展和 <a href="../play/">Canon Engine Play</a> 是这些层的两个宿主。你自己的宿主一样都不需要：本页所写的就是内核的全部。</p>` },
];
