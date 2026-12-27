// Reference content, part 1: what the kernel is, how to get it, the concepts, defining a world.
// An item: id, group, name (shown as the heading; a code name) or title {en, zh}, sig (a signature line), en / zh
// (HTML), rows (a table: [name, type, en, zh]), code (shown, not run), example (run on the page against the sample
// world when sample is true). tests/unit/api-reference.test.ts runs every example and checks nothing is missing.
export const START = [
  { id: 'overview', group: 'start', title: { en: 'What it is', zh: '这是什么' },
    en: `<p>The kernel is the part of CanonEngine that knows nothing of SillyTavern, of an original story, or of a "player". It keeps what happened in a story as a <b>ledger</b> and answers questions about it: what is true now, what was true then, who knows what, how two people stand with each other, what is still to come and for whom, what from the past matters to the scene at hand. With a language model that <b>you</b> call, it also reads a text into the ledger, works out what an event leads to, what people who think make of a moment, and how a confrontation goes by the world's own setting.</p>
<ul><li><b>Pure functions.</b> Entries in, state and answers out. The kernel stores nothing and calls nothing: no network, no model, no clock.</li>
<li><b>One file, no dependencies.</b> It asks nothing of where it runs but the JavaScript language itself.</li>
<li><b>You keep the data and you call the model.</b> A reasoning step is two functions: one builds the request, the other checks the answer and turns it into entries.</li></ul>
<p>Interface version: <code data-api-version></code>. Everything on this page is that version.</p>`,
    zh: `<p>内核是 CanonEngine 里不知道 SillyTavern、不知道原作、也不知道「玩家」的那一部分。它把故事里发生过的事记成一本<b>账本</b>，并回答关于它的问题：现在什么是真的、那时什么是真的、谁知道什么、两个人现在是什么关系、还有什么事将要发生、冲着谁、过去的哪些事与眼前这一幕有关。配上一个由<b>你</b>来调用的语言模型，它还能把一段文字读进账本、推演一件事会引出什么、让会思考的人对眼前的局面各自盘算、按世界自己的设定裁定一场对抗。</p>
<ul><li><b>纯函数。</b>条目进去，状态和答案出来。内核不存任何东西，也不调用任何东西：没有网络、没有模型、没有时钟。</li>
<li><b>一个文件，没有依赖。</b>除了 JavaScript 语言本身，它对运行环境没有任何要求。</li>
<li><b>数据你自己存，模型你自己调。</b>每个推理步骤是两个函数：一个生成请求，另一个检查模型的回答并把它变成条目。</li></ul>
<p>接口版本：<code data-api-version></code>。本页所写的都是这个版本。</p>` },

  { id: 'getting', group: 'start', title: { en: 'Getting it', zh: '取得' },
    en: `<p>There is no npm package. Take the built file from the repository; it has no dependencies and runs in Node 18+, in browsers, and in an embedded V8 or QuickJS.</p>`,
    zh: `<p>没有 npm 包。从仓库里取构建好的文件即可；它没有依赖，可以在 Node 18+、浏览器、以及内嵌的 V8 或 QuickJS 里运行。</p>`,
    rows: [
      ['dist/canon-kernel.mjs', 'ES module', 'The kernel. <code>import { createWorld, reduce, query, read } from "./canon-kernel.mjs"</code>', '内核本体。<code>import { createWorld, reduce, query, read } from "./canon-kernel.mjs"</code>'],
      ['dist/canon-kernel.js', 'script', 'The same as a plain script for an engine that runs no modules: it leaves one global, <code>CanonKernel</code>.', '同样的内容，做成普通脚本，给不支持模块的引擎用：运行后留下一个全局量 <code>CanonKernel</code>。'],
      ['dist/canon-kernel.d.mts', 'types', 'The types of the whole public interface, one file, for TypeScript and editors. Keep it next to <code>canon-kernel.mjs</code> and an import of the module is typed. The same file as <code>canon-kernel.d.ts</code>, which goes with the plain script.', '整个公开接口的类型，一个文件，供 TypeScript 和编辑器使用。把它放在 <code>canon-kernel.mjs</code> 旁边，导入该模块时就带类型。内容与配合普通脚本使用的 <code>canon-kernel.d.ts</code> 相同。'],
      ['dist/canon-kernel-cli.mjs', 'command line', 'JSON in, JSON out, for callers in any language. See <a href="#cli">Command line</a>.', 'JSON 进、JSON 出，供任何语言的调用方使用。见<a href="#cli">命令行</a>。'],
      ['schemas/kernel/world.schema.json', 'JSON Schema', 'What <code>createWorld</code> takes.', '<code>createWorld</code> 接受的定义。'],
      ['schemas/kernel/entry.schema.json', 'JSON Schema', 'An entry of the ledger.', '账本的一条条目。'],
    ],
    code: `import * as K from './canon-kernel.mjs';
console.log(K.API_VERSION);

// an engine without modules, after evaluating canon-kernel.js:
var s = CanonKernel.reduce(CanonKernel.createWorld(def), entries);` },

  { id: 'first', group: 'start', title: { en: 'First steps', zh: '第一步' },
    en: `<p>Define a world, keep a ledger, reduce it to a state, ask. The world below is the one every example on this page runs against: a harbour town, a stolen manifest, a dockmaster who was told four days later.</p>
<p>Examples with a <b>Run</b> button run in your browser, on the kernel itself. In them <code>K</code> is the kernel, and <code>world</code>, <code>ledger</code>, <code>s</code> are the ones defined here.</p>`,
    zh: `<p>定义一个世界，自己保存一本账本，把账本归并成状态，然后提问。下面这个世界是本页所有示例共用的：一座港口小镇，一份被偷走的货单，一位四天后才被告知的码头总管。</p>
<p>带<b>运行</b>按钮的示例就在你的浏览器里、在内核本身上运行。示例中 <code>K</code> 是内核，<code>world</code>、<code>ledger</code>、<code>s</code> 就是这里定义的那几个。</p>`,
    sampleCode: true,
    example: `return {
  holder: K.query.fact(s, 'manifest', 'holder'),
  whatHarlRecalls: K.query.recall(s, { about: ['manifest'], viewer: 'harl' }).map((e) => e.title),
  whatWenRecalls: K.query.recall(s, { about: ['manifest'], viewer: 'wen' }).map((e) => e.title),
  comingForMaraOnDay4: K.query.due(s, { to: 'mara' }).length,
  comingForMaraOnDay6: K.query.due(s, { to: 'mara', at: 8640 }).map((c) => c.by.join() + ': ' + c.what),
};` },

  { id: 'concepts', group: 'concepts', title: { en: 'World, ledger, state', zh: '世界、账本、状态' },
    en: `<p><b>World.</b> Who and what there is, and which kinds of facts are kept. You define it once with <code>createWorld</code>. The world does not change; what happens in the story is in the ledger.</p>
<p><b>Ledger.</b> An array of entries that you keep (in memory, a file, a database row). An entry says one thing: an event happened, a fact changed, time passed, someone learned of something. Entries are applied in order. To undo, drop entries and reduce again.</p>
<p><b>State.</b> <code>reduce(world, entries)</code> gives the state: everything the queries read. It is derived, so you can always rebuild it, and the same entries always give the same state. It is opaque: read it only through <code>query</code>.</p>`,
    zh: `<p><b>世界。</b>有哪些人和物，以及记录哪几类事实。用 <code>createWorld</code> 定义一次。世界本身不变；故事里发生的事都在账本里。</p>
<p><b>账本。</b>一个由你自己保存的条目数组（内存、文件、数据库里的一行都行）。一条条目只说一件事：发生了某事、某个事实变了、时间过去了、某人得知了某事。条目按顺序生效。要撤销，删掉条目重新归并即可。</p>
<p><b>状态。</b><code>reduce(world, entries)</code> 得到状态，所有查询读的都是它。它是推导出来的，随时可以重建，同样的条目永远得到同样的状态。它不透明：只通过 <code>query</code> 读取。</p>` },

  { id: 'time', group: 'concepts', title: { en: 'Time and the calendar', zh: '时间与历法' },
    en: `<p>Story time is a whole number of <b>ticks</b>. An entry's <code>at</code> moves the clock forward, never back (an entry at an earlier time is something that comes to light later: it holds from that time, and the clock stays); with a span <code>{ from, to }</code>, what the entry changes holds from <code>from</code> and the clock goes to <code>to</code>.</p>
<p>What a tick is, and how ticks make days and hours, is the world's <b>calendar</b> (<code>createWorld</code> <code>calendar</code>). By default one tick is one minute, 60 an hour, 1440 a day. A world may count otherwise — a day of ten watches, turns with no days at all — and everything that writes a time for a reader or a model, or reads one from a text, goes by it: <code>query.time</code>, the requests of the reasoning steps, and <code>read</code>'s reading of how far a text moves the clock.</p>`,
    zh: `<p>故事时间是一个整数，单位叫<b>刻度（tick）</b>。条目的 <code>at</code> 只会把时钟往前拨，不会往回（时间更早的条目是后来才查明的事：它从那个时刻起成立，时钟不动）；写成区间 <code>{ from, to }</code> 时，条目带来的改变从 <code>from</code> 起生效，时钟走到 <code>to</code>。</p>
<p>一个刻度是多长、多少刻度是一天一小时，由世界的<b>历法</b>决定（<code>createWorld</code> 的 <code>calendar</code>）。默认一个刻度是一分钟，60 个一小时，1440 个一天。世界也可以用别的算法——一天十更，或者只有回合、根本没有「天」——凡是把时间写给人或模型看、或者从文字里读出时间的地方，都按它来：<code>query.time</code>、各推理步骤发给模型的请求、以及 <code>read</code> 对「这段文字把时间推进了多少」的判断。</p>` },

  { id: 'facts-events', group: 'concepts', title: { en: 'Facts and events', zh: '事实与事件' },
    en: `<p><b>Facts.</b> A fact is <code>entity.predicate = value</code> from some time on. A change may say how long it lasts: <code>'lasting'</code>, <code>{ ticks: n }</code> (after that the fact is what it was before), or <code>{ marker: id }</code> (until that turning point is settled). Every answer about a fact says since when it holds, which entry made it so, and when it is over by itself.</p>
<p><b>Events.</b> Something that happened: a title, an account, who did it (<code>actors</code>), whom it was done to (<code>affected</code>), where, what it changed, and which earlier events caused it (<code>causes</code>). Causes are what let a consequence be recalled together with what led to it.</p>`,
    zh: `<p><b>事实。</b>一条事实是「某实体的某项 = 某值」，从某个时刻起成立。一次改变可以说明持续多久：<code>'lasting'</code>（一直），<code>{ ticks: n }</code>（过了这么久就恢复原样），或 <code>{ marker: id }</code>（直到那个转折点有了结果）。关于事实的每个回答都会说明它从何时起成立、是哪一条条目造成的、以及什么时候会自己结束。</p>
<p><b>事件。</b>发生过的一件事：标题、经过、谁做的（<code>actors</code>）、对谁做的（<code>affected</code>）、在哪里、改变了什么、由之前的哪些事件引起（<code>causes</code>）。正是因果，让一个后果能和它的来由一起被想起。</p>` },

  { id: 'knowing', group: 'concepts', title: { en: 'Who knows what', zh: '谁知道什么' },
    en: `<p>An event is public, or known to those who did it and those you name (<code>knownTo</code>). Someone it was done to knows only when named: the victim of an unseen theft does not know who did it. Later, a <code>learn</code> entry lets someone come to know of it from that time on, or makes it public (<code>who: 'public'</code>). What someone knows that is no event (a secret, an identity, where a thing is hidden) is a <code>knows</code> entry.</p>
<p><b>One rule.</b> Whether someone has grounds to know of an event is decided in one place, and every answer follows it: <code>query.knowsOf</code>, an event's <code>knownTo</code>, what <code>recall</code> gives a viewer, what the reasoning steps let someone act on, and a projection.</p>
<p><b>The world as someone knows it is the ledger itself, projected.</b> <a href="#project"><code>project(s, { as })</code></a> gives a state made of what those people have grounds to know; every query and every reasoning step takes it like any other state. Nothing is kept beside the ledger, so nothing has to be kept in step with it, and a new kind of question needs no rule of its own about who knows what. There is no "player" in the kernel: several played characters are simply several entities, and you project for each of them, or for several together.</p>
<p><b>An event, what can be seen of it afterwards, and what it came of each have their own knowers.</b> That a store room is shut can be known to everyone while who shut it is known to one: write what is seen as its own event with its <code>causes</code> (or as a plain <code>facts</code> entry). Someone who knows the result and not the cause is given the result with no cause. Making a result public never makes its cause public. That one thing came of another is known to whoever knows of both, each for themselves: two people who each know one end have, together, no cause between them.</p>
<p><b>Three things kept apart.</b> <i>When it happened and when someone came to know of it</i>: an event has its time; who did it and whom you name know from then, anyone else from their <code>learn</code> — tell someone of last week's event today and they know from today. <i>Who may add someone who knows</i>: in the kernel the entries are yours and say what is so; where a model's reading is turned into entries (the <a href="#game-knowing">runtime's scenes</a>), what it may write is held to who the scene can reach. <i>What several people know together</i>: side by side, never more than one of them has.</p>
<p><b>What this is not.</b> It is who has <i>grounds to know</i>, not what anyone believes: nobody holds a mistaken account of an event, and nothing passes from one person to another by itself (say it with <code>learn</code>). A fact that no event changed has no knowers of its own and is so for everyone.</p>`,
    zh: `<p>一个事件要么是公开的，要么只有做这件事的人和你指名的人知道（<code>knownTo</code>）。被做了这件事的人，只有被指名才知道：一场没人看见的盗窃，失主并不知道是谁干的。之后，<code>learn</code> 条目可以让某人从那一刻起得知此事，也可以把它变成公开的（<code>who: 'public'</code>）。不属于事件的所知（一个秘密、一个身份、某物藏在哪里）用 <code>knows</code> 条目记录。</p>
<p><b>只有一条规则。</b>某人有没有理由知道一个事件，只在一处判定，所有回答都照它来：<code>query.knowsOf</code>、事件的 <code>knownTo</code>、<code>recall</code> 给某个视角的内容、推理步骤允许某人据以行动的事，以及投影。</p>
<p><b>某人所知的世界，就是把账本本身投影一次。</b><a href="#project"><code>project(s, { as })</code></a> 给出一个只由这些人有理由知道的内容构成的状态；所有查询和推理步骤都像对待普通状态一样使用它。账本之外不保存任何东西，所以没有需要同步的第二份数据；新增一种问法，也不需要再写一套「谁知道什么」的规则。内核里没有「玩家」：多个被扮演的角色就是多个实体，分别为每一个投影，或者为几个人一起投影。</p>
<p><b>一件事本身、事后看得见的结果、它的起因，各有各的知情人。</b>储藏室锁上了可以人人皆知，而是谁锁的只有一个人知道：把「看得见的结果」写成另一个事件并带上 <code>causes</code>（或者写成一条普通的 <code>facts</code> 条目）。只知道结果、不知道起因的人，拿到的是没有起因的结果。把结果公开，永远不会顺带公开起因。「一件事由另一件引起」只有两头都知道的人知道，各人算各人的：两个人各知道一头，合在一起中间也没有因果。</p>
<p><b>三件分开的事。</b><i>事情发生的时间和某人得知的时间</i>：事件有它的时间；做的人和你指名的人从那时起知道，其他人从各自的 <code>learn</code> 起知道——今天把上周的事告诉某人，他从今天起知道。<i>谁有权新增知情人</i>：在内核里，条目是你写的，写什么就是什么；在把模型的解读变成条目的地方（<a href="#game-knowing">运行时的场景</a>），它能写下的东西只能落在这一幕够得着的人身上。<i>几个人合起来知道什么</i>：摆在一起，不会比其中任何一个人多出什么。</p>
<p><b>它不是什么。</b>这里判定的是谁<i>有理由知道</i>，不是谁相信什么：没有人会持有对一件事的错误说法，消息也不会自己从一个人传到另一个人（要用 <code>learn</code> 写明）。不是由事件造成的事实改变没有自己的知情人，对所有人都成立。</p>` },

  { id: 'coming', group: 'concepts', title: { en: 'What is to come', zh: '将要发生的事' },
    en: `<p>A <b>consequence</b> is something that will come of what happened: what, because of which events, who will do it (nobody when it happens by itself), whom or what it reaches, the earliest time, and the time after which it no longer comes. A <b>grudge</b> is one kind of it: one person holds something against one other and means to act.</p>
<p><code>query.due</code> tells you which have come. How one is staged is yours; you then write down what happened as an event and settle the consequence with <code>over: true</code>. The <code>foresee</code> step lets a model work consequences out from the events that just happened. Nobody acts on what they do not know: a consequence whose doer has no reason to know of its cause does not stand.</p>`,
    zh: `<p><b>后果</b>是已发生的事将要引出的事：是什么、因为哪些事件、由谁来做（自己发生的就没有人）、落到谁或什么头上、最早什么时候、过了什么时候就不再发生。<b>怨恨</b>是其中一种：一个人对另一个人怀恨在心，并且打算动手。</p>
<p><code>query.due</code> 告诉你哪些已经到了时候。怎么把它演出来由你决定；之后你把实际发生的事写成事件，再用 <code>over: true</code> 了结这个后果。<code>foresee</code> 步骤让模型从刚发生的事件里推演出后果。没有人会为自己不知道的事采取行动：如果该动手的人没有理由知道起因，这个后果就不成立。</p>` },

  { id: 'createWorld', group: 'world', name: 'createWorld', sig: 'createWorld(def: WorldDef) → World',
    en: `<p>Defines a world. Throws <code>EngineError</code> (<code>kind: 'invalid_input'</code>) when the definition contradicts itself: an id used twice, an unknown kind or value type, a relation stage from a marker the world does not define.</p>`,
    zh: `<p>定义一个世界。定义自相矛盾时抛出 <code>EngineError</code>（<code>kind: 'invalid_input'</code>）：同一个 id 用了两次、未知的种类或值类型、关系的某个阶段挂在世界没有定义的转折点上。</p>`,
    rows: [
      ['id, title', 'string', 'A name for the world. Optional.', '世界的名字。可省略。'],
      ['language', 'string', 'The language titles and accounts are written in (the reasoning steps answer in it). Default <code>en</code>.', '标题和叙述所用的语言（推理步骤用它作答）。默认 <code>en</code>。'],
      ['start', 'number', 'Where the clock starts, in ticks. Default 0.', '时钟的起点（刻度）。默认 0。'],
      ['predicates', '{ id, value_type, description?, allowed_values? }[]', 'The kinds of facts kept. <code>value_type</code>: <code>boolean</code>, <code>number</code>, <code>string</code>, <code>entity_ref</code> (another entity), <code>entity_set</code> (members). A value of a declared predicate is checked; one the world does not declare is kept as given.', '记录的事实种类。<code>value_type</code>：<code>boolean</code>、<code>number</code>、<code>string</code>、<code>entity_ref</code>（另一个实体）、<code>entity_set</code>（成员集合）。声明过的种类会检查取值；没有声明的照原样保存。'],
      ['entities', '{ id, name, kind?, aliases?, description?, frame?, within?, aspects? }[]', 'Who and what there is. <code>kind</code>: <code>person</code>, <code>organization</code>, <code>place</code>, <code>object</code>, <code>world</code>, <code>other</code>. A place may lie <code>within</code> another: see <a href="#places-def">places within places</a>. See <a href="#aspects">What is written of an entity</a>.', '有哪些人和物。<code>kind</code>：<code>person</code>（人）、<code>organization</code>（组织）、<code>place</code>（地点）、<code>object</code>（物件）、<code>world</code>、<code>other</code>。地点可以位于另一个地点之内（<code>within</code>）：见<a href="#places-def">地点里的地点</a>。见<a href="#aspects">写在实体上的内容</a>。'],
      ['calendar', '{ tick?, day?, hour?, origin?, scene? }', 'How the world counts time. See <a href="#calendar">calendar</a>.', '世界怎样计时。见 <a href="#calendar">calendar</a>。'],
      ['markers', '{ id, title?, by? }[]', 'Turning points named ahead of time. See <a href="#markers">markers</a>.', '事先命名的转折点。见 <a href="#markers">markers</a>。'],
      ['relations', '{ people: [id, id], stages[] }[]', 'How pairs of people stand with each other. See <a href="#relations-def">relations</a>.', '两个人之间的关系。见 <a href="#relations-def">relations</a>。'],
      ['setting', '{ basis, nodes[], links[] } | { none }', 'What confrontations are judged by. See <a href="#setting-def">setting</a>.', '裁定对抗时所依据的设定。见 <a href="#setting-def">setting</a>。'],
      ['frames', '{ id, name, description, clock }[]', 'Places whose time does not run on the main clock. See <a href="#frames-def">frames</a>.', '时间不走主时钟的地方。见 <a href="#frames-def">frames</a>。'],
    ],
    example: `const w = K.createWorld({
  predicates: [{ id: 'alive', value_type: 'boolean' }],
  entities: [{ id: 'bell', name: 'Bell', kind: 'person', aliases: ['the miller'] }],
});
let error = null;
try { K.createWorld({ entities: [{ id: 'a', name: 'A' }, { id: 'a', name: 'B' }] }); } catch (e) { error = e.kind + ': ' + e.message; }
return { language: w.language, calendar: w.calendar, error };` },

  { id: 'calendar', group: 'world', name: 'calendar', sig: 'calendar?: { tick?, day?, hour?, origin?, scene?, week? }',
    en: `<p>How this world counts time. Leave it out for the standard day.</p>
<p>The times a model gives and is given follow it: with days, a time is written <code>{ day, minute }</code> where <code>minute</code> is the ticks into the day; without days it is a plain number of ticks.</p>
<p><b>Days of the week.</b> A model cannot be trusted to count them: asked on a Tuesday what day "Thursday at five" is, it gave the Friday every time, and a date alone does not tell it the day of the week either. So when the calendar knows the days of the week (<code>week</code>, or an <code>origin</code>), the steps that read times from a text (<a href="#read"><code>read</code></a>) are given the coming days, each with its number, to look a named day up in (<code>days_ahead</code> in the request).</p>`,
    zh: `<p>这个世界怎样计时。用标准的一天时可以不写。</p>
<p>模型看到的时间和它给出的时间都按历法来：有「天」时，一个时刻写作 <code>{ day, minute }</code>，其中 <code>minute</code> 是这一天里的第几个刻度；没有「天」时就是一个刻度数。</p>
<p><b>星期。</b>不能指望模型自己数星期：在周二问它「周四五点」是哪一天，它每次都答成周五；只给日期，它也不知道那天是星期几。所以只要历法知道星期（<code>week</code>，或 <code>origin</code>），从文字里读时间的步骤（<a href="#read"><code>read</code></a>）就会拿到接下来这些天各自的编号，按名字去查（请求里的 <code>days_ahead</code>）。</p>`,
    rows: [
      ['tick', 'string', 'What one tick is, in words: "one minute", "one watch", "one round of the game". Default "one minute".', '一个刻度是什么，用文字说：「一分钟」「一更」「游戏的一轮」。默认「one minute」。'],
      ['day', 'number | null', 'Ticks in a day. <code>null</code>: the world has no days (a time is shown as <code>t&lt;tick&gt;</code>). Default 1440.', '一天有多少刻度。<code>null</code>：这个世界没有「天」（时间显示为 <code>t&lt;刻度&gt;</code>）。默认 1440。'],
      ['hour', 'number | null', 'Ticks in an hour; a day is a whole number of hours. Default 60 with the standard day, none otherwise.', '一小时有多少刻度；一天必须是整数个小时。标准的一天默认 60，其他情况默认没有小时。'],
      ['origin', '{ y, m, d } | null', 'The calendar date of day 0, shown with every time. Only with the standard day.', '第 0 天对应的日历日期，显示时间时一并显示。只能用于标准的一天。'],
      ['week', 'string[]', 'The names of the days of the world\'s week, day 0\'s first: <code>["Monday", …, "Sunday"]</code> when day 0 is a Monday; any length, for a world with a week of its own. Left out, a calendar with an <code>origin</code> has the seven-day week of its dates, and one with neither has no days of the week.', '这个世界一周里每一天的名称，第 0 天排第一：第 0 天是周一时写 <code>["Monday", …, "Sunday"]</code>；长度任意，世界可以有自己的一周。不写时，有 <code>origin</code> 的历法按日期用七天的一周；两者都没有的历法没有星期。'],
      ['scene', 'number', 'Ticks after which a scene is over: words a text used for someone ("the blond thug") no longer mean them, and a text with no stated time moves the clock by a fraction of it at most. Default: three hours, or an eighth of a day, or 180 ticks.', '一场戏过多久算结束：文字里指代某人的说法（「那个黄毛」）过了这么久就不再指他；没有写明时间的文字，最多把时钟推进它的一小部分。默认：三小时，或一天的八分之一，或 180 个刻度。'],
    ],
    example: `const watches = K.reduce(K.createWorld({ calendar: { tick: 'one watch', day: 10 }, start: 23 }), []);
const turns = K.reduce(K.createWorld({ calendar: { tick: 'one round', day: null } }), [{ type: 'time', at: 7 }]);
const dated = K.reduce(K.createWorld({ calendar: { origin: { y: 1887, m: 3, d: 1 } } }), [{ type: 'time', at: 2 * 1440 + 990 }]);
return { standard: K.query.time(s).label, watches: K.query.time(watches).label, turns: K.query.time(turns).label, dated: K.query.time(dated).label };`,
    sample: true },

  { id: 'aspects', group: 'world', name: 'entities[].aspects', title: { en: 'What is written of an entity', zh: '写在实体上的内容' },
    en: `<p>Besides a name and a description, the definition may write more of an entity. All of it is optional; the steps that use a part say so. <code>query.written</code> gives it back as it stands now.</p>`,
    zh: `<p>除了名字和描述，定义里还可以对一个实体多写一些。全部可省略；用到哪一部分的步骤会说明。<code>query.written</code> 按此刻生效的样子把它们取回。</p>`,
    rows: [
      ['mind', '{ deliberation, sharpness, approach, thinks_hard_about?, pushed?, notices?, blind?, speaks? }', 'How someone thinks: how much effort they put into thinking before they act (<code>rarely</code> / <code>situational</code> / <code>habitual</code>), how well they reason (<code>plain</code> / <code>sharp</code> / <code>exceptional</code>), how they go about it. Used by <code>deliberate</code>.', '一个人怎样思考：行动前肯花多少心思（<code>rarely</code> / <code>situational</code> / <code>habitual</code>）、推理得多好（<code>plain</code> / <code>sharp</code> / <code>exceptional</code>）、怎样着手。<code>deliberate</code> 会用到。'],
      ['nature', '{ from_event, habits, uses, others, limits, perceives? }[]', 'What they are like day to day, in versions: a version holds from its marker on. <code>perceives</code>: what a power of theirs lets them learn that others cannot (<code>{ kinds, how? }</code>); the kernel keeps it and gives it back, what follows from it is yours.', '此人平日的样子，可以分版本：每个版本从它的转折点起生效。<code>perceives</code>：此人的某种能力让他能得知别人无从得知的东西（<code>{ kinds, how? }</code>）；内核保存并原样取回，由此引出什么由你决定。'],
      ['abilities', '{ id, name, aliases?, gist, text, parts[], visibility?, source_refs }[]', 'What they can do, told in parts (<code>principle</code>, <code>effect</code>, <code>conditions</code>, <code>cost</code>, <code>limits</code>, <code>counters</code>). An ability whose <code>visibility</code> is <code>restricted</code> is known only to who has it and who saw it used. Used by <code>judge</code>.', '此人会什么，分部分写（<code>principle</code> 原理、<code>effect</code> 效果、<code>conditions</code> 条件、<code>cost</code> 代价、<code>limits</code> 限制、<code>counters</code> 克制）。<code>visibility</code> 为 <code>restricted</code> 的能力，只有拥有者和见过它被使用的人知道。<code>judge</code> 会用到。'],
      ['combat_style', '{ from_event, start, force, response, limit, stop }[]', 'How they act in a confrontation, a sentence each: when they start one, how much force they use, what they do when attacked, what they would risk their life for, when they stop.', '此人在对抗中怎样行事，每项一句话：什么时候动手、用多大的力、被攻击时怎么做、愿意为什么拼命、什么时候停手。'],
    ] },

  { id: 'markers', group: 'world', name: 'markers', sig: 'markers?: { id, title?, by? }[]',
    en: `<p>A marker is a turning point the definition names ahead of time, for other things to hang on: a value may last until it is settled (in custody until the hearing), a relation may enter its next stage from it on, a written nature or ability may have a version from it on. The kernel knows three things about a marker: its id, the time it is over at the latest (<code>by</code>, optional), and once settled whether it happened or was ruled out. A <a href="#entry-settle"><code>settle</code></a> entry settles it; <code>read</code> gives one when a text shows it coming to pass.</p>`,
    zh: `<p>转折点是定义里事先命名的一个节点，供别的东西挂靠：一个取值可以持续到它有了结果为止（羁押到开庭），一段关系可以从它起进入下一阶段，写下的性情或能力可以从它起换一个版本。关于一个转折点，内核只知道三件事：它的 id、最迟什么时候算过去（<code>by</code>，可省略）、有了结果之后是发生了还是被排除了。<a href="#entry-settle"><code>settle</code></a> 条目给它一个结果；文字里写到它成真时，<code>read</code> 会给出这样一条条目。</p>`,
    sample: true,
    example: `const held = K.reduce(world, [...ledger,
  { type: 'facts', at: 6000, changes: [{ entity: 'mara', predicate: 'condition', set: 'held in the harbour lock-up', lasts: { marker: 'hearing' } }] }]);
const after = K.reduce(world, [...ledger,
  { type: 'facts', at: 6000, changes: [{ entity: 'mara', predicate: 'condition', set: 'held in the harbour lock-up', lasts: { marker: 'hearing' } }] },
  { type: 'settle', at: 9000, marker: 'hearing' }]);
return { before: K.query.fact(held, 'mara', 'condition'), marker: K.query.marker(after, 'hearing'), after: K.query.fact(after, 'mara', 'condition') };` },

  { id: 'relations-def', group: 'world', name: 'relations', sig: 'relations?: { people: [id, id], stages: { from_event, bond, views, together? }[] }[]',
    en: `<p>How two people stand with each other, in stages. A stage holds from the start (<code>from_event: null</code>) or from a marker on. <code>bond</code>: what the two are to each other. <code>views</code>: how each side sees the other, with the forms of address they use (<code>address: [{ term, use: 'always' | 'usually' | 'sometimes', when? }]</code>). <code>together</code>: how they are when together.</p>
<p>During the story a <a href="#entry-relation"><code>relation</code></a> entry changes a pair; from then on later stages of the definition no longer apply to it by themselves.</p>`,
    zh: `<p>两个人之间的关系，分阶段写。一个阶段从一开始就成立（<code>from_event: null</code>），或者从某个转折点起成立。<code>bond</code>：两人是什么关系。<code>views</code>：每一方怎样看对方，以及怎样称呼对方（<code>address: [{ term, use: 'always' | 'usually' | 'sometimes', when? }]</code>）。<code>together</code>：两人在一起时的样子。</p>
<p>故事进行中，<a href="#entry-relation"><code>relation</code></a> 条目可以改变一对关系；从那以后，定义里后面的阶段不再自动套用到这一对上。</p>`,
    sample: true,
    example: `return K.query.relation(s, 'mara', 'harl');` },

  { id: 'setting-def', group: 'world', name: 'setting', sig: "setting?: { basis, nodes: { id, kind, name, aliases?, premise?, gist, text, source_refs }[], links: { from, to, label }[] } | { none: string }",
    en: `<p>What confrontations in this world are judged by: a graph. <code>basis</code> is what the world runs on by default ("real-world physics"). <b>Nodes</b> belong to no one entity: a <code>concept</code> (a kind of fighter, a school), a <code>rule</code> (how something works), a shared <code>ability</code> (firearms), a <code>precedent</code> (a ruling: what happened when certain things of the setting met, told of the things and not of the people, and linked to the concepts, rules and abilities it is a case of), a <code>fight</code> (the record of a fight of this world's people: <code>who</code> and <code>event_id</code>, no links; it comes with those people), a <code>danger</code> of a place. <b>Links</b> join them ("is subject to", "counters"). What one entity has or is, is written on the entity (<code>aspects.abilities</code>) and joins the graph by itself.</p>
<p>A node's <code>name</code> is the word people in the story use for it, because a text names a node by it (<a href="#query-named"><code>named</code></a>). Where the name is one a story never writes whole ("Noble phantasms and the release of the true name"), give the words it does write in <code>aliases</code>.</p>
<p>A node that does not hold everywhere in this world says what must be so for it to hold, in <code>premise</code>: the conditions themselves, not whose it is ("someone has built a workshop that makes the seals and it still reaches their bearer", not "a seal of the Guild"). Whoever brings those conditions about in a story has it. The premise goes wherever the node goes: a reading gives it with the node's whole text and with its gist alike.</p>
<p><code>{ none: 'why' }</code> says the story has no confrontations worth judging. Without a setting, <code>judge</code> has nothing to judge by and says so.</p>`,
    zh: `<p>裁定这个世界里的对抗时所依据的东西：一张图。<code>basis</code> 是世界默认按什么运转（「现实物理」）。<b>节点</b>不属于任何一个实体：<code>concept</code>（一类人、一个流派）、<code>rule</code>（某种东西怎样起作用）、共用的 <code>ability</code>（比如枪械）、<code>precedent</code>（先例：一条裁定，设定里的某些东西碰到一起时发生过什么；讲的是那些东西而不是哪些人，并连到它是哪些概念、规律、能力的一例）、<code>fight</code>（交手记录：这个世界的人打过的一场，带 <code>who</code> 和 <code>event_id</code>，没有连线，只跟着这些人来）、某个地方的 <code>danger</code>（危险）。<b>连线</b>把它们连起来（「受制于」「克制」）。某个实体自己有的东西写在实体上（<code>aspects.abilities</code>），会自动并入这张图。</p>
<p>节点的 <code>name</code> 是故事里的人对它的叫法，因为文字是靠它认出节点的（<a href="#query-named"><code>named</code></a>）。名字是故事里不会整个写出来的那种（「宝具与真名解放」）时，把故事里真正会写的词放进 <code>aliases</code>（「宝具」「真名解放」）。</p>
<p>不是在这个世界里处处都成立的节点，用 <code>premise</code> 写明它成立的前提：写条件本身，不写它是谁家的（「有人建了一座制作并补充刻印的工坊，而且它还够得着持有刻印的人」，而不是「某公会的刻印」）。故事里谁把这些条件凑齐了，这条设定对谁就成立。前提跟着节点走：取到节点时，不管给的是全文还是一句概要，前提都一起给出。</p>
<p><code>{ none: '原因' }</code> 表示这个故事里没有值得裁定的对抗。没有设定时，<code>judge</code> 无从裁定，并会直接说明。</p>`,
    sample: true,
    example: `const g = K.query.setting(s);
return { basis: g.basis, nodes: g.nodes.map((n) => n.kind + ' | ' + n.name + ' | ' + n.gist) };` },

  { id: 'frames-def', group: 'world', name: 'frames', sig: "frames?: { id, name, description, clock: { kind: 'linked', at, local, rate? } | { kind: 'unlinked', label } }[]",
    en: `<p>A frame is a part of the world whose time does not run on the main clock: another time zone, a pocket world where a day outside is an hour inside, a place with no clock at all. A place belongs to a frame through its entity's <code>frame</code>. A <code>linked</code> clock converts: at main time <code>at</code> (<code>{ day, minute }</code>) the local time is <code>local</code> (a date and time), running <code>rate</code> times as fast. An <code>unlinked</code> clock only has a label. Linked frames need the standard day. <code>query.frames</code> gives the local time of each now.</p>`,
    zh: `<p>时间框是世界里时间不走主时钟的一部分：另一个时区、外面一天里面一小时的小世界、根本没有时钟的地方。地点通过实体的 <code>frame</code> 归属到某个时间框。<code>linked</code>（联动）的时钟可以换算：主时钟为 <code>at</code>（<code>{ day, minute }</code>）时，当地时间是 <code>local</code>（日期和时刻），流速是主时钟的 <code>rate</code> 倍。<code>unlinked</code>（不联动）的时钟只有一个说明。联动的时间框要求使用标准的一天。<code>query.frames</code> 给出每个时间框此刻的当地时间。</p>`,
    example: `const w = K.createWorld({
  entities: [{ id: 'abbey', name: 'the abbey under the hill', kind: 'place', frame: 'under' }],
  frames: [{ id: 'under', name: 'Under the hill', description: 'A day outside is an hour inside.',
    clock: { kind: 'linked', at: { day: 0, minute: 0 }, local: '1203-06-01 00:00', rate: 1 / 24 } }],
});
return K.query.frames(K.reduce(w, [{ type: 'time', at: 3 * 1440 }]));` },
  { id: 'places-def', group: 'world', title: { en: 'Places within places', zh: '地点里的地点' }, name: 'within', sig: "{ id, name, kind: 'place', within?: Id }",
    en: `<p>A place may be part of another: a room of a house, a house in a street, a street in a district. Its entity says so with <code>within</code>, the id of the place it lies in; that place may lie in another. A place the story brings in later says it in its <a href="#entry-entity"><code>entity</code></a> entry. Both must be places, and no place lies in itself: a world that says otherwise is refused.</p>
<p>The kernel answers by it wherever a place is asked about:</p>
<ul><li><a href="#query-place"><code>query.place</code></a>: what a place lies in, and what lies in it.</li>
<li><a href="#arrange"><code>arrange.present</code></a>: who is at a place counts everyone in the places within it.</li>
<li>The steps that are shown a place are shown the places around it with what is so of them, and <a href="#read"><code>read</code></a> holds a claim against them: after the quarter burned, a text that has a hall in it standing whole is a contradiction.</li></ul>
<p><b>It is not a map.</b> There are no distances, no ways from one place to another, nothing about what can be seen or heard from where: those are your game's. Where a <i>person</i> is is not kept here either: that is your game's to tell (<a href="#arrange"><code>arrange</code></a>, the <a href="#game-decides">scene</a> of a game).</p>`,
    zh: `<p>一个地点可以是另一个地点的一部分：房子里的一个房间、街上的一栋房子、街区里的一条街。它的实体用 <code>within</code> 说明这一点，值是它所在的那个地点的 id；那个地点还可以再位于别的地点之内。故事后来才出现的地点，在它的 <a href="#entry-entity"><code>entity</code></a> 条目里说明。两者都必须是地点，而且没有地点位于自身之内：不符合的世界会被拒绝。</p>
<p>凡是问到地点的地方，内核都据此回答：</p>
<ul><li><a href="#query-place"><code>query.place</code></a>：一个地点位于哪些地点之内，哪些地点位于它之内。</li>
<li><a href="#arrange"><code>arrange.present</code></a>：问谁在某个地点时，它里面各个地点的人都算在内。</li>
<li>会看到某个地点的步骤，也会看到它外面的各层地点及其现状；<a href="#read"><code>read</code></a> 会拿它们来核对文字的说法：街区烧毁之后，文字里街区内的会馆完好无损，就是一处矛盾。</li></ul>
<p><b>它不是地图。</b>没有距离，没有从一处到另一处的路，也不涉及从哪儿能看到、听到什么：这些归你的游戏。一个<i>人</i>在哪儿也不记在这里：那由你的游戏来说明（<a href="#arrange"><code>arrange</code></a>、一局游戏的<a href="#game-decides">场景</a>）。</p>`,
    sample: true,
    example: `const town = K.createWorld({ entities: [
  { id: 'harbour', name: 'Saltmere harbour', kind: 'place' },
  { id: 'quay', name: 'the long quay', kind: 'place', within: 'harbour' },
  { id: 'office', name: "the dockmaster's office", kind: 'place', within: 'quay' },
  { id: 'tavern', name: 'the Gull', kind: 'place' },
] });
const t = K.reduce(town, [{ type: 'entity', at: 100, entity: { id: 'cellar', name: 'the cellar', kind: 'place', within: 'office' } }]);
return { cellar: K.query.place(t, 'cellar'), harbour: K.query.place(t, 'harbour') };` },
];
