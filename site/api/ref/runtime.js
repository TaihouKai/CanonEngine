// Reference content, part 6: the runtime — a game on a history pack, driven by any program (src/core/runtime/api.ts,
// built as dist/canon-runtime.mjs). Its examples need a model and are not run on the page: the example program in
// examples/runtime-host is run by the repository's tests.
export const RUNTIME = [
  { id: 'runtime', group: 'runtime', title: { en: 'What the runtime is', zh: '运行时是什么' },
    en: `<p>The kernel keeps a world. The runtime plays a game on a world that has an <b>original story</b>: a history pack, which says what happens in that story, when, whom each event needs and what it changes, and which events must happen whatever the player does. A program drives the game: a chat, a 2D game, a simulation with no screen. It tells the engine what the player wrote (<a href="#game-say"><code>say</code></a>), what its own simulation did (<a href="#game-establish"><code>establish</code></a>) and that time moves (<a href="#game-advance"><code>advance</code></a>); the engine has the world answer, keeps the story's fixed events true, settles the events time crosses, and keeps the game's record.</p>
<p>It is one file, <a href="kernel/canon-runtime.mjs"><code>canon-runtime.mjs</code></a>, with its types beside it (<a href="kernel/canon-runtime.d.mts"><code>canon-runtime.d.mts</code></a>). It carries the kernel's whole interface: a game's world is a kernel state, read with every <a href="#query"><code>query</code></a> on this page, and what a program establishes is written in the <a href="#entries">entries</a> of the ledger. It needs a model: one function that completes a chat (<a href="#chatCompletions"><code>chatCompletions</code></a> makes one for any OpenAI-compatible API).</p>
<p>Every call that adds to the game takes an <code>id</code> of the caller's own. The same id again is the same thing said twice, and counts once: a call that failed is taken up by making it again, and a program that crashed between its own save and the engine's can replay what it sent.</p>`,
    zh: `<p>内核保管一个世界。运行时则是在一个带有<b>原作故事</b>的世界上进行游戏：历史包写明了这个故事里发生什么、何时发生、每件事需要谁、改变什么，以及哪些事无论玩家做什么都必须发生。游戏由一个程序来驱动：聊天界面、2D 游戏、没有画面的模拟都可以。程序告诉引擎玩家写了什么（<a href="#game-say"><code>say</code></a>）、它自己的模拟做了什么（<a href="#game-establish"><code>establish</code></a>）、时间往前走（<a href="#game-advance"><code>advance</code></a>）；引擎让世界作出回应，保证故事里固定的事件成立，结算时间跨过的事件，并保管游戏的记录。</p>
<p>它是一个文件：<a href="kernel/canon-runtime.mjs"><code>canon-runtime.mjs</code></a>，类型文件在旁边（<a href="kernel/canon-runtime.d.mts"><code>canon-runtime.d.mts</code></a>）。它带着内核的全部接口：游戏的世界就是一个内核状态，本页所有的 <a href="#query"><code>query</code></a> 都能读它；程序确立的内容用账本的<a href="#entries">条目</a>来写。它需要一个模型：一个「补全一段对话」的函数（<a href="#chatCompletions"><code>chatCompletions</code></a> 可以为任何兼容 OpenAI 的接口生成一个）。</p>
<p>每个会往游戏里添加内容的调用，都带一个调用方自己起的 <code>id</code>。同一个 id 再来一次，就是同一件事说了两遍，只算一次：失败的调用原样再调一次即可接着做；程序在自己存盘和引擎存盘之间崩溃了，也可以把发过的内容重放一遍。</p>`,
    code: `import { createGame, chatCompletions, query } from './canon-runtime.mjs';

const game = createGame({
  complete: chatCompletions({ story: { url: 'https://api.example.com/v1', key: KEY, model: 'some-model' } }),
  onSave: (saved) => writeFileSync('game.json', saved),
});
await game.start(packText, { at: 8 * 60, players: [{ name: 'Yui Hara', description: 'A second-year boarder, new this term.' }] });

const turn = await game.say({ id: 'm1', text: 'I ask the watchman to let me out for ten minutes.' });
console.log(turn.reply);

const moved = await game.advance({ id: 'c1', to: 20 * 60 });   // to 20:00, or to whatever stops time before
console.log(moved.settled, query.time(game.world()).label);` },

  { id: 'createGame', group: 'runtime', name: 'createGame', sig: 'createGame(options: GameOptions) → Game',
    en: `<p>A game for this program. Nothing is asked of a model and nothing is saved until <a href="#game-start"><code>start</code></a> or <code>resume</code>. Only <code>complete</code> is required.</p>`,
    zh: `<p>为这个程序建立一局游戏。在 <a href="#game-start"><code>start</code></a> 或 <code>resume</code> 之前，不会调用模型，也不会存盘。只有 <code>complete</code> 是必填的。</p>`,
    rows: [
      ['complete', 'Complete', 'The model: one request to a chat model, <code>(messages, { maxTokens, story, task?, signal? })</code>, returning a promise of the answer (a string, or <code>{ text, finish?, inputTokens?, outputTokens?, costUsd? }</code>, where <code>finish: \'length\'</code> says the answer was cut off at the limit). <code>story: true</code> when a reply of the world is being written; otherwise it is one of the engine\'s own questions (<code>task</code> names it), which wants a low temperature, no long thinking and an answer in JSON. See <a href="#chatCompletions">chatCompletions</a>.', '模型：向聊天模型发一次请求，<code>(messages, { maxTokens, story, task?, signal? })</code>，返回回答的 Promise（字符串，或 <code>{ text, finish?, inputTokens?, outputTokens?, costUsd? }</code>，<code>finish: \'length\'</code> 表示回答因为到达上限被截断）。<code>story: true</code> 表示正在写世界的回应；否则是引擎自己的提问（<code>task</code> 是它的名字），需要低温度、不要长思考、用 JSON 作答。见 <a href="#chatCompletions">chatCompletions</a>。'],
      ['owns', 'string[]', 'The facts this program decides, by predicate id. A reply cannot establish a change of one; it comes out as an ask. See <a href="#game-decides">What the program decides</a>.', '由这个程序决定的事实，按谓词 id 列出。回应不能确立它们的变化，而是变成一条请求（ask）。见<a href="#game-decides">由程序决定的事</a>。'],
      ['keepsTime', 'boolean', 'This program keeps time: a reply moves none, and the time a reply reaches is an ask. See <a href="#game-decides">What the program decides</a>.', '时间由这个程序掌管：回应不会推动时间，回应写到的时间变成一条请求。见<a href="#game-decides">由程序决定的事</a>。'],
      ['rule', '(asks) → Ruling[]', 'The program\'s ruling on what a reply shows coming about of the things it decides, before the reply is kept: for each ask, in order, <code>{ ok }</code>, with <code>why</code> when not. Nothing is carried out here. Without it every ask stands. It may return a promise.', '在回应被采纳之前，程序对「回应里出现的、由它决定的事」作出裁决：按顺序对每条请求给出 <code>{ ok }</code>，不行时附上 <code>why</code>。这里不执行任何事。不提供时，所有请求都算通过。可以返回 Promise。'],
      ['onSave', '(saved) → void', 'Called with the whole game as one text whenever it changed. It returns (or its promise resolves) when the text is durable, and throws when it could not be written: the call that caused the save then fails.', '游戏每次有变化，都会把整局游戏作为一段文字交给它。写入可靠之后再返回（或让它的 Promise 完成）；写不进去就抛出错误，引起这次存盘的调用随之失败。'],
      ['gm', 'string', 'The game master\'s standing instructions for the replies. Default <code>GM_PROMPT_EN</code> (also exported: <code>GM_PROMPT_ZH</code>).', '写回应时给主持人的常驻指示。默认 <code>GM_PROMPT_EN</code>（另有导出的 <code>GM_PROMPT_ZH</code>）。'],
      ['notes', 'string', 'Notes about the world, given to every reply beside the engine\'s context.', '关于世界的补充说明，每次写回应时与引擎的上下文一起给出。'],
      ['replyLength', 'string', 'How long a reply should be, in words for the model ("about 300 words").', '回应的长度，用给模型看的话来写（「约 300 字」）。'],
      ['recent', 'number', 'How many of the latest messages a reply is given word for word. Default 40; what happened before is in the engine\'s context.', '写回应时原文给出最近多少条消息。默认 40；更早发生的事在引擎的上下文里。'],
      ['replyTokens', 'number', 'The most tokens of one reply. Default 4096.', '一条回应的最大 token 数。默认 4096。'],
      ['maxRepairs', 'number', 'How many times a reply that was sent back is written again before the turn fails. Default 2.', '回应被退回后最多重写几次，之后这一回合失败。默认 2。'],
      ['questionTimeoutMs, replyTimeoutMs', 'number', 'Time limits of one question to the model and of one reply. Default 300000 each.', '一次提问和一条回应的时限（毫秒）。默认各 300000。'],
      ['log', 'function', '<code>(level, message, data?)</code>: the engine\'s log lines (<code>info</code>, <code>warn</code>, <code>error</code>, <code>debug</code>).', '<code>(level, message, data?)</code>：引擎的日志（<code>info</code>、<code>warn</code>、<code>error</code>、<code>debug</code>）。'],
    ] },

  { id: 'game-start', group: 'runtime', title: { en: 'Starting, saving, continuing', zh: '开始、存盘、继续' }, name: 'start · resume · saved',
    sig: `game.start(pack: string, { at, players, origin? }) → Promise<void>
game.resume(pack: string, saved: string) → Promise<void>
game.saved() → string | null`,
    en: `<p><code>start</code> begins a new game on a history pack, given as its text, at a time of the pack's calendar (<code>at</code>, in ticks: minutes from the pack's day 0). <code>players</code> are the player characters, each in the player's own words (<code>name</code>, <code>description</code>); each is read into the world once, with the model, and has an id in it from then on (<a href="#game-read"><code>players()</code></a>). With several, each after the first has a <code>key</code> (a stable id of the caller's) and may name its <code>controller</code>.</p>
<p>The game is saved as one text: <code>onSave</code> is given it at every change, and <code>saved()</code> gives it at any time. The pack is not in it: the pack is the program's own file. <code>resume</code> continues a saved game on the same pack text; a different pack is refused (<code>pack_missing</code>). Nothing is asked of a model at <code>resume</code> unless something was left unread when the game was saved.</p>`,
    zh: `<p><code>start</code> 在一个历史包（以文本给出）上开始新游戏，起点是历史包历法里的一个时间（<code>at</code>，单位是刻度：从历史包第 0 天算起的分钟数）。<code>players</code> 是玩家角色，每个都用玩家自己的话来写（<code>name</code>、<code>description</code>）；每个角色会由模型读入世界一次，此后在世界里有自己的 id（<a href="#game-read"><code>players()</code></a>）。有多个角色时，第一个之后的每个都要有 <code>key</code>（调用方自己的稳定 id），并可以写明由谁操控（<code>controller</code>）。</p>
<p>整局游戏存成一段文字：每次变化时交给 <code>onSave</code>，也可以随时用 <code>saved()</code> 取得。历史包不在其中：它是程序自己的文件。<code>resume</code> 在同一份历史包文本上继续一局存档；换了历史包会被拒绝（<code>pack_missing</code>）。<code>resume</code> 时不会调用模型，除非存盘时有内容还没读完。</p>`,
    code: `await game.start(packText, { at: 8 * 60, players: [{ name: 'Yui Hara', description: 'A second-year boarder, new this term.' }] });
// … later, in a program that has just started:
const again = createGame(options);
await again.resume(packText, readFileSync('game.json', 'utf8'));` },

  { id: 'game-establish', group: 'runtime', name: 'game.establish', sig: 'game.establish({ id, entries }) → Promise<{ taken: boolean, now: number }>',
    en: `<p>What the program establishes by itself: its own simulation moved someone, a thing changed hands, something it was asked to carry out succeeded or failed. <code>entries</code> are <a href="#entries">entries of the ledger</a>, each at the time it gives (<code>at</code>) or, without one, now; none later than now (time moves by <a href="#game-advance"><code>advance</code></a>). They are read by code: no model is asked.</p>
<p><code>taken: false</code> means this <code>id</code> was established already and nothing was added. An entry that does not fit (an unknown entity, a time later than now) throws <code>invalid_input</code>, and nothing of the call is added. With god mode off, the death of someone the story still needs (<a href="#game-read"><code>needs()</code></a>) throws <code>story_needs</code> in the same way: the program's own simulation is held to what a reply is held to.</p>
<p> What is established counts from then on like anything else in the world: an original event whose precondition it breaks does not happen, and the replies are written knowing it.</p>`,
    zh: `<p>程序自己确立的内容：它自己的模拟让某人换了地方、某样东西易手、被要求执行的某件事成功了或失败了。<code>entries</code> 是<a href="#entries">账本条目</a>，每条发生在它自己写的时间（<code>at</code>），不写就是现在；不能晚于现在（时间靠 <a href="#game-advance"><code>advance</code></a> 推进）。这些条目由代码读取，不调用模型。</p>
<p><code>taken: false</code> 表示这个 <code>id</code> 已经确立过，这次什么也没添加。条目不合适（未知的实体、晚于现在的时间）会抛出 <code>invalid_input</code>，这次调用的内容一条也不会加进去。上帝模式关闭时，让故事还需要的人（<a href="#game-read"><code>needs()</code></a>）死去，同样会抛出 <code>story_needs</code>：程序自己的模拟和回应受同一条约束。</p>
<p>确立的内容此后和世界里的其他内容一样算数：前提被它打破的原作事件不会发生，写回应时也会知道它。</p>`,
    code: `// the program's own day: the watchman locks the gate at 20:00
await game.establish({ id: 'tue-lock', entries: [
  { type: 'facts', note: 'Mr. Tobe locks the gate for the night', changes: [{ entity: 'gate', predicate: 'open', set: false }] },
] });
// a receipt of something carried out; sent twice, it counts once
const receipt = { id: 'key-broke', entries: [{ type: 'state', who: 'gate-key', text: 'broken off in the lock' }] };
(await game.establish(receipt)).taken;   // true
(await game.establish(receipt)).taken;   // false` },

  { id: 'game-advance', group: 'runtime', name: 'game.advance', sig: 'game.advance({ id, to }) → Promise<Advanced>',
    en: `<p>Time moves to <code>to</code>, or less far: it stops at the first thing within the stretch that the world has for a player character, so that it can be played instead of passed over. The original events whose time passes are settled away from the player: one whose preconditions hold happens, one whose precondition the game has broken does not, both by code; where the game stands differently from the original in a way that needs judging, the model is asked. A day on which the player changed nothing costs no model call.</p>
<p>A judgement that fails makes the call fail, and time has not moved: the same call again takes it up. Moving on from a stop is another call (the same thing does not stop time twice). <code>to</code> at or before now moves nothing.</p>`,
    zh: `<p>时间走到 <code>to</code>，或者走不到那么远：这段时间里世界一旦有什么事轮到玩家角色，时间就停在那里，好让它被玩出来而不是被跳过。时间经过的原作事件会在玩家之外结算：前提成立的照常发生，前提已被游戏打破的不发生，这两种都由代码决定；游戏的状况与原作不同、需要判断时，才去问模型。玩家什么都没改变的一天，不需要调用模型。</p>
<p>判断失败时调用失败，时间没有动：原样再调一次即可继续。从停下的地方继续往前走是另一次调用（同一件事不会让时间停两次）。<code>to</code> 不晚于现在时，什么都不动。</p>`,
    rows: [
      ['asked', 'number', 'The time asked for.', '请求走到的时间。'],
      ['reached, now', 'number', 'The time reached.', '实际走到的时间。'],
      ['stopped', '{ why: \'event\', at, event, title } | { why: \'coming\', at, id, what, by, to, hostile }', 'What stopped time before the time asked for. <code>event</code>: an original event a player character took up begins. <code>coming</code>: something that comes of what happened reaches a player character (a grudge-holder comes for them, a consequence falls due): <code>what</code> in words, <code>by</code> whom, <code>to</code> whom.', '是什么让时间提前停下。<code>event</code>：玩家角色接下的某个原作事件开始了。<code>coming</code>：此前发生的事带来的后果轮到了玩家角色（记恨的人找上门、某个后果到期）：<code>what</code> 是文字说明，<code>by</code> 是谁带来的，<code>to</code> 是冲着谁。'],
      ['settled', '{ event, title, disposition }[]', 'The original events settled on the way: <code>occurred</code>, <code>omitted</code>, or another outcome the judgement gave.', '路上结算的原作事件：<code>occurred</code>（发生了）、<code>omitted</code>（没有发生），或判断给出的其他结果。'],
    ],
    code: `const moved = await game.advance({ id: 'tue-2300', to: 1 * 1440 + 23 * 60 });
if (moved.stopped) { /* play what the world has for the player, then call advance again with a new id */ }
for (const s of moved.settled) console.log(s.title, s.disposition);` },

  { id: 'game-say', group: 'runtime', name: 'game.say', sig: 'game.say({ id, text, speaksFor? }) → Promise<{ reply: string, asks: Ask[], settled }>',
    en: `<p>Something the player writes, in free text, and the world's reply. The engine reads the message, has the people of the scene decide what they do, writes the reply with the model, and checks it against the world before keeping it: a reply that contradicts what is so, breaks what a fixed event still needs, or has the player character do what the player did not write is sent back to be written again. With <a href="#game-read">god mode</a> off, what the player writes is what their character says, thinks and tries: the world decides how it comes out.</p>
<p><code>asks</code>: what the reply shows coming about of the things the program decides, which it let stand. See <a href="#game-decides">What the program decides</a>. <code>settled</code>: the original events the reply itself had happen (a scene played one out), as <a href="#game-advance"><code>advance</code></a> gives them. <code>speaksFor</code>: with several player characters, the ids of those this message is written for.</p>
<p>A turn that comes to no reply throws: the model failed (<code>provider_failure</code>, <code>invalid_model_json</code>), or no reply passed within the repairs allowed (<code>narrative_validation_failure</code>). The message stays in the record, and the same call again writes the reply. The same <code>id</code> after its reply was kept gives that reply again, with no model call.</p>`,
    zh: `<p>玩家写的一段自由文字，以及世界的回应。引擎读懂这条消息，让场景里的人决定各自怎么做，用模型写出回应，并在采纳之前对照世界检查：与既成事实矛盾、破坏了某个固定事件此后还需要的东西、或者让玩家角色做了玩家没写的事的回应，会被退回重写。<a href="#game-read">上帝模式</a>关闭时，玩家写的是角色说的话、想的事和尝试做的事：结果如何由世界决定。</p>
<p><code>asks</code>：回应里出现的、由程序决定的事（程序已放行的那些）。见<a href="#game-decides">由程序决定的事</a>。<code>settled</code>：这条回应自己让其发生了的原作事件（场景里把它演了出来），形式和 <a href="#game-advance"><code>advance</code></a> 给出的一样。<code>speaksFor</code>：有多个玩家角色时，这条消息是替其中哪几个写的（id）。</p>
<p>一个回合没有得出回应时会抛出错误：模型出错（<code>provider_failure</code>、<code>invalid_model_json</code>），或者在允许的重写次数内没有一条回应通过（<code>narrative_validation_failure</code>）。消息留在记录里，原样再调一次就会写出回应。回应已被采纳之后，同一个 <code>id</code> 再来一次会直接给回那条回应，不调用模型。</p>`,
    code: `const turn = await game.say({ id: 'ask-tobe', text: 'I beg Mr. Tobe to let me out for ten minutes.' });
show(turn.reply);
for (const ask of turn.asks) {
  if ('change' in ask) { carryOut(ask.change); await game.establish({ id: newId(), entries: [{ type: 'facts', changes: [ask.change] }] }); }
  else await game.advance({ id: newId(), to: ask.time });
}` },

  { id: 'game-decides', group: 'runtime', title: { en: 'What the program decides', zh: '由程序决定的事' },
    en: `<p>A world has several authors: the pack (what the original story does), the replies (what people say and do in a scene), and the program. A game that simulates things itself — whether a door is open, who carries a key, what time it is — must not have a reply change them behind its back. It says which are its own, and the engine keeps every reply to that.</p>
<p><b>Facts</b> (<code>owns</code>: predicate ids). A reply cannot establish a change of one, however the change came into it: told as happening, taken for granted as already so, or written by the player with god mode on. The change comes out as an <b>ask</b>. Before the reply is kept, <code>rule</code> is given the asks and answers each: <code>{ ok: true }</code>, or <code>{ ok: false, why }</code>, where <code>why</code> says what happens instead ("the key breaks in the lock"). A refusal sends the reply back to be written again with that reason; what people agreed to in the scene stays. The asks of the reply that is kept come back from <a href="#game-say"><code>say</code></a>: the program carries each out in its own state and <a href="#game-establish">establishes</a> it. Until it does, the fact has not changed. The original story's own outcomes, on an event a reply has happen, are the pack's and are not asked.</p>
<p><b>Time</b> (<code>keepsTime</code>). No reply moves the clock. The time a reply's text reaches ("you study until six") is an ask <code>by: 'reply'</code>, ruled on like a fact; refused, the reply is written again in the present moment. The time the player's message means to pass to, when the reply stays before it, is an ask <code>by: 'player'</code>: nothing in the reply depends on it, and <code>rule</code> is not asked. Either is answered by <a href="#game-advance"><code>advance</code></a>. A reply that tells time past something that reaches a player character is written again to end before it.</p>`,
    zh: `<p>一个世界有好几位作者：历史包（原作故事怎么走）、回应（场景里的人说什么做什么），还有程序。自己模拟某些东西的游戏——门是不是开着、钥匙在谁手里、现在几点——不能让一条回应背着它把这些改掉。程序说明哪些归它管，引擎让每条回应都守住这一点。</p>
<p><b>事实</b>（<code>owns</code>：谓词 id）。回应不能确立这类事实的变化，无论变化是怎么进到回应里的：写成正在发生、当作早已如此、还是上帝模式下由玩家写出。这个变化会变成一条<b>请求</b>（ask）。在回应被采纳之前，<code>rule</code> 拿到这些请求并逐条回答：<code>{ ok: true }</code>，或 <code>{ ok: false, why }</code>，其中 <code>why</code> 说明实际发生的是什么（「钥匙断在锁里」）。被拒绝时，回应带着这个理由退回重写；场景里的人已经答应的事保留。最终被采纳的回应里的请求由 <a href="#game-say"><code>say</code></a> 返回：程序在自己的状态里逐条执行，再把它<a href="#game-establish">确立</a>。在此之前，事实没有变。回应让某个原作事件发生时，该事件自己的结果属于历史包，不会变成请求。</p>
<p><b>时间</b>（<code>keepsTime</code>）。任何回应都不推动时钟。回应的文字写到的时间（「你一直学到六点」）是一条 <code>by: 'reply'</code> 的请求，和事实一样要裁决；被拒绝时，回应会重写成停在当下。玩家的消息想让时间走到某一刻、而回应停在它之前时，是一条 <code>by: 'player'</code> 的请求：回应里没有任何内容依赖它，也不会去问 <code>rule</code>。两种都用 <a href="#game-advance"><code>advance</code></a> 来回应。回应如果写过了「有事轮到玩家角色」的那个时刻，会被退回，重写成在那之前结束。</p>`,
    rows: [
      ['Ask { change, quote, in? }', '', 'A fact. <code>change</code>: the change, as an entry of the ledger writes one (<code>{ entity, predicate, set }</code>, <code>clear</code>, <code>add</code>, <code>drop</code>), ready to be established as it stands. <code>quote</code>: the reply\'s words for it. <code>in</code>: the title of what happened, when it was told as part of something that happened.', '一个事实。<code>change</code>：变化本身，写法和账本条目里的一样（<code>{ entity, predicate, set }</code>、<code>clear</code>、<code>add</code>、<code>drop</code>），可以原样拿去确立。<code>quote</code>：回应里写它的原话。<code>in</code>：如果它是作为某件事的一部分讲出来的，这里是那件事的标题。'],
      ['Ask { time, quote, by }', '', 'A later time, in ticks. <code>by: \'reply\'</code>: the reply\'s text reaches it. <code>by: \'player\'</code>: the player\'s message means to pass to it and the reply stays before it. <code>quote</code>: the words for it.', '一个更晚的时间（刻度）。<code>by: \'reply\'</code>：回应的文字写到了它。<code>by: \'player\'</code>：玩家的消息想走到它，而回应停在它之前。<code>quote</code>：相应的原话。'],
      ['Ruling { ok, why? }', '', 'The answer to one ask. <code>why</code>: when not ok, what happens instead, in words the rewrite is told.', '对一条请求的回答。<code>why</code>：不行时，实际发生的是什么；重写时会把这句话告诉模型。'],
    ],
    code: `const game = createGame({
  complete,
  owns: ['open', 'holder'],
  keepsTime: true,
  rule: (asks) => asks.map((ask) => {
    if ('time' in ask) return { ok: true };
    if (ask.change.entity === 'gate' && ask.change.set === true && !keyIsSound()) return { ok: false, why: 'the old key breaks in the lock as he turns it' };
    return { ok: true };
  }),
});` },

  { id: 'game-read', group: 'runtime', title: { en: 'Reading the game, and the rest', zh: '读取游戏，以及其他' }, name: 'world · players · record · needs · godMode · cancel · doing · onChange',
    sig: `game.world() → State | null
game.players() → string[]
game.record() → RecordItem[]
game.needs() → Need[]
game.godMode(on?: boolean) → Promise<boolean>
game.cancel() → void
game.doing() → string
game.onChange(fn: () => void) → () => void`,
    en: `<p><code>world()</code> is the world as it stands: a kernel state, for every <a href="#query">query</a> on this page (what is so, what happened, who knows what, what is coming, the setting). <code>null</code> when there is no game.</p>
<p><code>players()</code>: the player characters' ids in the world, in the order they were given. <code>record()</code>: what was written, established and moved, in order: <code>{ role: 'user' | 'gm' | 'host' | 'clock', id, text?, entries?, to? }</code>.</p>
<p><code>needs()</code>: what the story still needs, each until the first fixed event still to come that needs it: <code>{ id, as: 'alive' | 'being', event, title, from, until }</code>. People are needed alive: those an event's outcomes are about and those its cast marks essential. Things (objects, organizations, places) are needed in being. It is read from the pack and the game, with no model. With god mode off the world keeps them: a reply that ends one is written again with the attempt falling short, and <a href="#game-establish"><code>establish</code></a> refuses a death of one. A program whose own simulation can end someone or something asks this first. Everything else about a fixed event may change: the route to it is not kept, only what it cannot happen without.</p>
<p><code>godMode(on)</code> sets whether the player's words are facts (on) or attempts whose outcome the world decides (off, the default), and returns it; without an argument it only returns it. On, nothing is kept for the story either: what a fixed event needs can be ended, and the event is then judged as the game stands when its time comes. <code>cancel()</code> stops the call under way, which throws. <code>doing()</code> says in words what the engine is doing now (empty: nothing), for a progress line, and <code>onChange</code> tells when it changed; it returns the function that ends it.</p>
<p>Calls are taken one after another. A call made while a reply is being written throws <code>busy</code>.</p>`,
    zh: `<p><code>world()</code> 是世界现在的样子：一个内核状态，本页所有的<a href="#query">查询</a>都能用（现在什么成立、发生过什么、谁知道什么、有什么即将到来、设定）。没有游戏时是 <code>null</code>。</p>
<p><code>players()</code>：玩家角色在世界里的 id，按给出的顺序。<code>record()</code>：依次写下、确立和推进过的内容：<code>{ role: 'user' | 'gm' | 'host' | 'clock', id, text?, entries?, to? }</code>。</p>
<p><code>needs()</code>：故事还需要什么，每一项都保留到「之后第一个需要它的固定事件」为止：<code>{ id, as: 'alive' | 'being', event, title, from, until }</code>。人需要活着：事件的结果涉及到的人，以及事件角色表里标为必需的人。物（物件、组织、地点）需要还在。它从历史包和游戏里读出，不用模型。上帝模式关闭时，世界会保住它们：回应让其中之一终结，就会被退回、重写成尝试落空；<a href="#game-establish"><code>establish</code></a> 会拒绝其中某人的死亡。程序自己的模拟如果能终结某人某物，应当先问这一项。固定事件的其他方面都可以变：通往它的路线不保，只保它缺了就无法发生的东西。</p>
<p><code>godMode(on)</code> 设定玩家写的话是事实（开）还是由世界决定结果的尝试（关，默认），并返回当前值；不带参数时只返回当前值。打开时，也不再为故事保住任何东西：固定事件需要的东西可以被终结，到时候按游戏当时的状况来判断这个事件。<code>cancel()</code> 停止正在进行的调用，该调用会抛出错误。<code>doing()</code> 用文字说明引擎此刻在做什么（空：什么也没做），可用来显示进度；<code>onChange</code> 在它变化时通知，返回值是取消通知的函数。</p>
<p>调用按先后一个个处理。正在写回应时再发起调用，会抛出 <code>busy</code>。</p>`,
    code: `const w = game.world();
query.fact(w, 'gate', 'open').value;                  // false
query.recall(w, { text: 'gate key' }).map((e) => e.title);
query.due(w);                                          // what is coming, and for whom
game.needs();   // [{ id: 'rei', as: 'alive', event: 'lantern-night', title: 'The Lantern Night', from: 6840, until: 6840 }, …]` },

  { id: 'chatCompletions', group: 'runtime', name: 'chatCompletions', sig: 'chatCompletions({ story, questions?, onUsage?, fetch? }) → Complete',
    en: `<p>A <code>complete</code> for <a href="#createGame"><code>createGame</code></a> over any OpenAI-compatible chat completions API. <code>story</code> is the model that writes the replies; <code>questions</code> is the model for the engine's own questions (default: the story's). A connection is <code>{ url, key?, model, temperature?, extra? }</code>: <code>url</code> is the API's base address, <code>extra</code> is added to every request body. Each may also be a function that returns the connection, read at every request.</p>
<p>The questions are sent at a low temperature and, where the provider is known to have a switch for it, with thinking off; an empty answer to one is asked again with a larger budget. <code>onUsage</code> is told what each request used (<code>inputTokens</code>, <code>outputTokens</code>, <code>costUsd</code> where the provider reports them). A <code>complete</code> of your own may do anything else: a local model, a cache, answers from a file for a test.</p>`,
    zh: `<p>给 <a href="#createGame"><code>createGame</code></a> 用的 <code>complete</code>，适用于任何兼容 OpenAI 的 chat completions 接口。<code>story</code> 是写回应的模型；<code>questions</code> 是回答引擎自己提问的模型（默认与 story 相同）。一个连接是 <code>{ url, key?, model, temperature?, extra? }</code>：<code>url</code> 是接口的基础地址，<code>extra</code> 会加进每个请求体。两者也都可以是返回连接的函数，每次请求时读取。</p>
<p>提问用低温度发送；已知服务商有开关的，会关掉思考；提问得到空回答时，会加大预算再问一次。<code>onUsage</code> 会被告知每次请求的用量（服务商有报告时：<code>inputTokens</code>、<code>outputTokens</code>、<code>costUsd</code>）。你也可以自己写 <code>complete</code> 做别的事：本地模型、缓存、测试时从文件里取回答。</p>`,
    code: `const complete = chatCompletions({
  story:     { url: 'https://api.example.com/v1', key: KEY, model: 'a-model-that-writes-well', temperature: 0.8 },
  questions: { url: 'https://api.example.com/v1', key: KEY, model: 'a-fast-model' },
  onUsage: (u) => { spent += u.costUsd ?? 0; },
});` },

  { id: 'game-errors', group: 'runtime', title: { en: 'What a game throws', zh: '游戏会抛出的错误' },
    en: `<p>An <a href="#errors"><code>EngineError</code></a>, whose <code>kind</code> says what went wrong. After any of them the game is as it was before the call, and the same call again takes it up.</p>`,
    zh: `<p>抛出的是 <a href="#errors"><code>EngineError</code></a>，<code>kind</code> 说明出了什么问题。无论哪一种，游戏都保持调用之前的样子，原样再调一次即可继续。</p>`,
    rows: [
      ['invalid_input', '', 'The call does not fit: no game is open, an entry names what is not there or a time later than now, a saved game that is not readable.', '调用不合适：没有打开的游戏、条目提到了不存在的东西或晚于现在的时间、存档读不了。'],
      ['invalid_pack, pack_missing, unresolved_start_time', '', 'The pack is not a valid history pack; it is not the pack the saved game was started on; the start time is outside what the pack covers.', '历史包不合法；不是这局存档开始时用的那个历史包；起始时间超出了历史包覆盖的范围。'],
      ['story_needs', '', '<code>establish</code>, with god mode off: an entry has someone die whom a fixed event to come still needs alive. The message names the event; <code>details</code> is the need (<code>{ id, as, event, title, from, until }</code>).', '<code>establish</code>，上帝模式关闭时：某条条目让之后某个固定事件还需要的人死去。错误信息里写明是哪个事件；<code>details</code> 是这一项需要（<code>{ id, as, event, title, from, until }</code>）。'],
      ['provider_failure, invalid_model_json', '', 'The model could not be reached, or did not give an answer that can be read, after the engine\'s own retries.', '引擎自己重试之后，模型仍然连不上，或者没有给出读得懂的回答。'],
      ['narrative_validation_failure', '', 'No reply passed the checks within the repairs allowed. The message says what the last one was sent back for.', '在允许的重写次数内，没有一条回应通过检查。错误信息里写着最后一条被退回的原因。'],
      ['persistence_failure', '', '<code>onSave</code> threw.', '<code>onSave</code> 抛出了错误。'],
      ['busy, cancelled', '', 'A call was made while a reply was being written; the call was stopped by <code>cancel()</code>.', '正在写回应时又发起了调用；调用被 <code>cancel()</code> 停止。'],
    ] },

  { id: 'game-example', group: 'runtime', title: { en: 'An example program', zh: '一个示例程序' },
    en: `<p><a href="https://github.com/TaihouKai/CanonEngine/tree/main/examples/runtime-host"><code>examples/runtime-host</code></a> is a program with no screen that drives a game through this interface alone, on a small invented world (<code>linden-hall.canon.json</code>: a boarding school and one week of its term). It keeps its own clock and its own things (whether the gate stands open, who has the key) and walks six paths: a day and a half with nobody writing, with no model asked anything; the player talking the watchman into opening the gate, the program ruling that the key breaks, and its receipt of that sent twice; saving and continuing in a program that has just started; a reply that lets time pass; time stopping at something that is coming for the player, played by the program and gone on from; and the program asking what the story still needs, and being refused a death the story cannot have.</p>
<p>By default its model is a table of written answers (<code>answers.mjs</code>): no network, no cost, the same every run, and <code>expected.txt</code> is what it prints. The repository's tests run it. With <code>MODEL_URL</code>, <code>MODEL_KEY</code> and <code>MODEL_NAME</code> set it plays the same paths with a real model, where the people of the scene decide for themselves.</p>`,
    zh: `<p><a href="https://github.com/TaihouKai/CanonEngine/tree/main/examples/runtime-host"><code>examples/runtime-host</code></a> 是一个没有画面的程序，只通过这套接口驱动一局游戏，用的是一个虚构的小世界（<code>linden-hall.canon.json</code>：一所寄宿学校和它一个学期里的一周）。它自己掌管时钟和自己的东西（校门开没开、钥匙在谁手里），走了六条路线：一天半没有任何人写字，全程不调用模型；玩家说服门卫开门，程序裁决钥匙断了，并把这份回执发了两遍；存盘后由一个刚启动的程序继续；一条让时间流逝的回应；时间停在「有事轮到玩家」的那一刻，程序把它演完再继续；以及程序询问故事还需要什么，并在试图让故事不能失去的人死去时被拒绝。</p>
<p>默认情况下它的模型是一张写好的回答表（<code>answers.mjs</code>）：不联网、不花钱、每次运行结果相同，<code>expected.txt</code> 就是它打印的内容。仓库的测试会运行它。设置 <code>MODEL_URL</code>、<code>MODEL_KEY</code>、<code>MODEL_NAME</code> 后，它用真实模型走同样的路线，场景里的人会自己拿主意。</p>`,
    code: `node examples/runtime-host/host.mjs
MODEL_URL=https://api.example.com/v1 MODEL_KEY=… MODEL_NAME=… node examples/runtime-host/host.mjs` },
];
