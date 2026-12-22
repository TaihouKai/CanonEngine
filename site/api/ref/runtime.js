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
      ['days', '{ people, of }', 'The days of the world\'s people: whose days are arranged, and the stretches of one person\'s day with what they could do in each. With it the game answers where someone is and who is at a place, with no model, and a reply is written knowing it. See <a href="#game-days">The days of the world\'s people</a>.', '世界里的人怎样过一天：为哪些人安排，以及某人一天里的时段和每段里可做的事。有了它，游戏不用模型就能回答某人在哪儿、某地有谁，写回应时也知道这些。见<a href="#game-days">世界里的人怎样过一天</a>。'],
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
    sig: `game.start(pack: string, { at, players, origin?, seed? }) → Promise<void>
game.resume(pack: string, saved: string) → Promise<void>
game.saved() → string | null`,
    en: `<p><code>start</code> begins a new game on a history pack, given as its text, at a time of the pack's calendar (<code>at</code>, in ticks: minutes from the pack's day 0). <code>players</code> are the player characters, each in the player's own words (<code>name</code>, <code>description</code>); each is read into the world once, with the model, and has an id in it from then on (<a href="#game-read"><code>players()</code></a>). With several, each after the first has a <code>key</code> (a stable id of the caller's) and may name its <code>controller</code>.</p>
<p><b>Dates and days of the week.</b> <code>origin</code> (<code>{ y, m, d }</code>): the calendar date of the pack's day 0, shown with every time. The game then knows the day of the week of every day; so does a game on a pack whose calendar says its week (<code>calendar.week</code>: the names of the days, day 0's first). With either, the game master is told what day it is, and what reads times from a text is given the coming days to look a named day up in, so that "Thursday at five" is Thursday. With neither, a day named by its day of the week cannot be told.</p>
<p>The game is saved as one text: <code>onSave</code> is given it at every change, and <code>saved()</code> gives it at any time. The pack is not in it: the pack is the program's own file. <code>resume</code> continues a saved game on the same pack text; a different pack is refused (<code>pack_missing</code>). Nothing is asked of a model at <code>resume</code> unless something was left unread when the game was saved.</p>`,
    zh: `<p><code>start</code> 在一个历史包（以文本给出）上开始新游戏，起点是历史包历法里的一个时间（<code>at</code>，单位是刻度：从历史包第 0 天算起的分钟数）。<code>players</code> 是玩家角色，每个都用玩家自己的话来写（<code>name</code>、<code>description</code>）；每个角色会由模型读入世界一次，此后在世界里有自己的 id（<a href="#game-read"><code>players()</code></a>）。有多个角色时，第一个之后的每个都要有 <code>key</code>（调用方自己的稳定 id），并可以写明由谁操控（<code>controller</code>）。</p>
<p><b>日期与星期。</b><code>origin</code>（<code>{ y, m, d }</code>）：历史包第 0 天对应的日历日期，显示时间时一并显示。这样游戏就知道每一天是星期几；历史包的历法写明了一周（<code>calendar.week</code>：每一天的名称，第 0 天排第一）的游戏也一样。有了其中之一，主持人会被告知今天星期几，从文字里读时间的地方会拿到接下来这些天的列表去查，于是「周四五点」就是周四。两者都没有时，用星期几说的日子无从判断。</p>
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

  { id: 'game-say', group: 'runtime', name: 'game.say', sig: 'game.say({ id, text, speaksFor?, scene? }) → Promise<{ reply: string, asks: Ask[], settled, arranged: Arranged[] }>',
    en: `<p>Something the player writes, in free text, and the world's reply. The engine reads the message, has the people of the scene decide what they do, writes the reply with the model, and checks it against the world before keeping it: a reply that contradicts what is so, breaks what a fixed event still needs, or has the player character do what the player did not write is sent back to be written again. With <a href="#game-read">god mode</a> off, what the player writes is what their character says, thinks and tries: the world decides how it comes out.</p>
<p><code>asks</code>: what the reply shows coming about of the things the program decides, which it let stand. See <a href="#game-decides">What the program decides</a>. <code>settled</code>: the original events the reply itself had happen (a scene played one out), as <a href="#game-advance"><code>advance</code></a> gives them. <code>arranged</code>: what someone agreed in the reply to do at a later time, see <a href="#game-arranged">What people agree to</a>. <code>speaksFor</code>: with several player characters, the ids of those this message is written for.</p>
<p><b>The scene</b> (<code>scene: { place?, with? }</code>). A program with a map of its own knows where the player character stands and who is there: it says so with the message. <code>place</code>: the id of a place of the world; <code>with</code>: the ids of the people with the player character (an empty list: nobody). The reply is written into that scene, whatever the last reply left, and with what the people in it are about by their <a href="#game-days">days</a>. A part left out is as the last reply left it; a conversation with no map leaves <code>scene</code> out altogether. What the reply then does to the scene is asked of the program, see <a href="#game-decides">What the program decides</a>: whom its text brings to the player character, whom it has leave, where it takes the player character.</p>
<p>A turn that comes to no reply throws: the model failed (<code>provider_failure</code>, <code>invalid_model_json</code>), or no reply passed within the repairs allowed (<code>narrative_validation_failure</code>). The message stays in the record, and the same call again writes the reply. The same <code>id</code> after its reply was kept gives that reply again, with no model call.</p>`,
    zh: `<p>玩家写的一段自由文字，以及世界的回应。引擎读懂这条消息，让场景里的人决定各自怎么做，用模型写出回应，并在采纳之前对照世界检查：与既成事实矛盾、破坏了某个固定事件此后还需要的东西、或者让玩家角色做了玩家没写的事的回应，会被退回重写。<a href="#game-read">上帝模式</a>关闭时，玩家写的是角色说的话、想的事和尝试做的事：结果如何由世界决定。</p>
<p><code>asks</code>：回应里出现的、由程序决定的事（程序已放行的那些）。见<a href="#game-decides">由程序决定的事</a>。<code>settled</code>：这条回应自己让其发生了的原作事件（场景里把它演了出来），形式和 <a href="#game-advance"><code>advance</code></a> 给出的一样。<code>arranged</code>：回应里有人答应了以后某个时间要做的事，见<a href="#game-arranged">约好的事</a>。<code>speaksFor</code>：有多个玩家角色时，这条消息是替其中哪几个写的（id）。</p>
<p><b>场景</b>（<code>scene: { place?, with? }</code>）。有自己地图的程序知道玩家角色站在哪儿、身边有谁：它随消息一起说明。<code>place</code>：世界里一个地点的 id；<code>with</code>：和玩家角色在一起的人的 id（空列表：没有人）。回应就写在这个场景里，不管上一条回应留下的是什么，并且知道场景里的人按各自的<a href="#game-days">一天</a>正在做什么。没给的部分沿用上一条回应留下的；没有地图的对话可以完全不给 <code>scene</code>。回应随后对场景做了什么，会来问程序，见<a href="#game-decides">由程序决定的事</a>：文字把谁带到了玩家角色身边、让谁离开了、把玩家角色带去了哪儿。</p>
<p>一个回合没有得出回应时会抛出错误：模型出错（<code>provider_failure</code>、<code>invalid_model_json</code>），或者在允许的重写次数内没有一条回应通过（<code>narrative_validation_failure</code>）。消息留在记录里，原样再调一次就会写出回应。回应已被采纳之后，同一个 <code>id</code> 再来一次会直接给回那条回应，不调用模型。</p>`,
    code: `const turn = await game.say({ id: 'ask-tobe', text: 'I beg Mr. Tobe to let me out for ten minutes.',
  scene: { place: 'school', with: ['tobe'] } });       // where my map has the player, and who stands there
show(turn.reply);
for (const ask of turn.asks) {
  if ('change' in ask) { carryOut(ask.change); await game.establish({ id: newId(), entries: [{ type: 'facts', changes: [ask.change] }] }); }
  else if ('time' in ask) await game.advance({ id: newId(), to: ask.time });
  else if ('who' in ask) ask.here ? walkIn(ask.who) : walkOff(ask.who);   // on my map
  else if ('to' in ask) movePlayerTo(ask.to);
  // ('arrange' in ask: already kept by the game; turn.arranged has the same)
}
for (const a of turn.arranged) noteInDiary(a);` },

  { id: 'game-days', group: 'runtime', title: { en: "The days of the world's people", zh: '世界里的人怎样过一天' }, name: 'days · whereabouts · present',
    sig: `createGame({ …, days: { people, of(who, day) → Stretch[] } })
game.whereabouts({ who, at? }) → Whereabouts
game.present({ places?, at? }) → Whereabouts[]`,
    en: `<p>A game with a map needs to know where everyone is, and cannot ask a model for each of them. Give the game the <code>days</code> of its people, in your own vocabulary, and it answers where each one is and what they are about, by person or by place, with <b>no model</b> (the kernel's <a href="#arrange"><code>arrange</code></a>).</p>
<p><b><code>days.people</code></b>: whose days are arranged (ids, or a function giving them). <b><code>days.of(who, day)</code></b>: the stretches of one person's day, <code>{ id, from, to, options }</code>; <code>day</code> is <code>{ n, from, to }</code>, the day's number and its first tick and the next day's. A stretch may run past the end of its day (a night). It must be a function of its arguments alone: the same answer whenever it is asked. What changes with the world goes into the options' <code>needs</code>. What a school day is, what there is to do after lessons, how likely each thing is and how long it takes there and back are all yours; an option's <code>place</code> and <code>text</code> are yours too (where your map puts the person; what the game master is told they are doing).</p>
<p><b>What binds a person</b>, beside the stretches: what the game has coming <i>by</i> them (a <code>consequence</code> entry <a href="#game-establish">established</a> with them in <code>by</code>, a place among its <code>to</code>, <code>comes</code> and <code>lapses</code>: a meeting agreed, an errand promised; what someone agrees to in a reply becomes one by itself, see <a href="#game-arranged">What people agree to</a>), and <b>what the original story needs them at</b>: an event they are in the cast of, whose time lies within one stretch of their day, from its time to the end of its window (or of the stretch), at the event's place. A fixed event always binds, and holds over anything else they are committed to for that time; another one while its original conditions have not failed. So the afternoon before a fixed event is as short as it really is, and nobody the story needs is an hour up the river when it begins.</p>
<p><b>The seed.</b> <code>start(pack, { …, seed })</code>: the same seed, pack and <code>days</code> give the same days on any machine. Left out, each game has its own. It is kept in the save.</p>
<p><b>What was seen stands.</b> An arrangement is worked out when asked and stored nowhere, so a real change (a meeting agreed, a gate shut) re-arranges exactly what it touches. Once a free part of someone's day <b>has begun and was looked at</b> (by <code>whereabouts</code>, <code>present</code>, or a reply written with them in the scene), its draw is kept in the save and stands from then on, also when a later version of your program weighs the options differently. A time to come is a forecast and is not kept. A look saves nothing by itself: what it kept is written with the game's next save.</p>
<p><b>In a reply.</b> The game master is told what the people of the scene are about by their days, and where the people the player names are when they are not here, and to keep that true. See <a href="#game-say">the scene</a>.</p>
<p><b>What this is not.</b> No travel is modelled: <code>takes</code> is the whole time a thing needs, as you count it, and it is compared with the time until the person's next commitment. Two people do something together when they have a commitment together, not by two draws falling alike. A time no stretch covers, or a part in which nothing is open, has <code>by: 'none'</code> and no place: give a fallback option without <code>needs</code> (staying in, going home) where there should always be one.</p>`,
    zh: `<p>有地图的游戏需要知道每个人在哪儿，又不可能为每个人去问模型。把游戏里的人<b>怎样过一天</b>（<code>days</code>）用你自己的词汇交给游戏，它就能按人或按地点回答每个人在哪儿、在做什么，<b>不用模型</b>（内核的 <a href="#arrange"><code>arrange</code></a>）。</p>
<p><b><code>days.people</code></b>：为哪些人安排（id 列表，或返回列表的函数）。<b><code>days.of(who, day)</code></b>：某人某一天的时段，<code>{ id, from, to, options }</code>；<code>day</code> 是 <code>{ n, from, to }</code>：第几天、这一天的第一个刻度、下一天的第一个刻度。时段可以跨过这一天的结尾（一夜）。它必须只取决于参数：什么时候问答案都一样。随世界变化的东西写进选项的 <code>needs</code>。上学的一天是什么样、放学后有什么可做、每件事有多大可能、来回要多久，全是你的；选项的 <code>place</code> 和 <code>text</code> 也是你的（你的地图把这个人放在哪儿；告诉主持人此人在做什么）。</p>
<p>除了时段，<b>约束一个人的</b>还有：游戏里<i>由</i>此人去做的即将到来的事（<a href="#game-establish">确立</a>的 <code>consequence</code> 条目，<code>by</code> 里有此人，<code>to</code> 里有一个地点，带 <code>comes</code> 和 <code>lapses</code>：约好的见面、答应的差事；回应里有人答应的事会自动成为这样一条，见<a href="#game-arranged">约好的事</a>），以及<b>原作故事需要此人到场的事</b>：此人在其角色表里的事件，时间落在此人一天的某个时段之内，从事件的时间起到其时间窗口（或该时段）结束，地点是事件的地点。固定事件总是有约束力，并且压过此人在那段时间的其他约定；其他事件在其原作条件尚未落空时有。于是，固定事件之前的那个下午就只有它真实的长度，故事需要的人不会在事件开始时还在一小时路程之外。</p>
<p><b>种子。</b><code>start(pack, { …, seed })</code>：同样的种子、历史包和 <code>days</code>，在任何机器上得到同样的每一天。不给时每局游戏各有自己的种子。它保存在存档里。</p>
<p><b>看到过的不再变。</b>安排是在被问到时算出来的，不存在任何地方，所以真实的变化（约了见面、校门关了）只会重新安排它涉及的那一部分。某人一天里某段空闲<b>已经开始并且被看过</b>（通过 <code>whereabouts</code>、<code>present</code>，或一条有此人在场的回应）之后，这次抽取就记在存档里，此后一直成立，即使你的程序以后改了权重。将来的时刻是预测，不会保留。查看本身不触发存盘：它保留的内容随游戏的下一次存盘写入。</p>
<p><b>在回应里。</b>主持人会被告知场景里的人按各自的一天正在做什么，以及玩家提到的、不在场的人在哪儿，并被要求守住这些。见<a href="#game-say">场景</a>。</p>
<p><b>它不做什么。</b>不模拟路程：<code>takes</code> 是一件事总共需要的时间，由你来算，它与此人到下一个约定之间的时间相比较。两个人一起做某事，靠的是他们有一个共同的约定，而不是两次抽取碰巧相同。没有时段覆盖的时间，或没有任何选项开放的部分，<code>by</code> 是 <code>'none'</code>，没有地点：凡是应当总有着落的地方，请给一个不带 <code>needs</code> 的兜底选项（待在屋里、回家）。</p>`,
    rows: [
      ['whereabouts({ who, at? })', '', 'Where someone is and what they are about (default: now): <code>{ who, at, from, to, by: \'draw\' | \'commitment\' | \'none\', stretch, doing, path, commitment, place, key, layers }</code>, as <a href="#arrange"><code>arrange.at</code></a> gives it. <code>from</code>, <code>to</code>: the span it holds for. <code>layers</code>: why each option was open or closed, its share and the number drawn, for a developer. Throws <code>invalid_input</code> in a game without <code>days</code>.', '某人在哪儿、在做什么（默认：现在）：<code>{ who, at, from, to, by: \'draw\' | \'commitment\' | \'none\', stretch, doing, path, commitment, place, key, layers }</code>，和 <a href="#arrange"><code>arrange.at</code></a> 给出的一样。<code>from</code>、<code>to</code>：它成立的时间范围。<code>layers</code>：每个选项为什么开放或关闭、所占份额、抽到的数，给开发者看。没有 <code>days</code> 的游戏里会抛出 <code>invalid_input</code>。'],
      ['present({ places?, at? })', '', 'Who of <code>days.people</code> is at one of these places (left out: everyone who is somewhere), each as <code>whereabouts</code> gives them. A place counts with the places <a href="#places-def">within it</a>. Everyone is asked, so someone who came from far is found.', '<code>days.people</code> 里谁在这些地点之一（不给：所有身在某处的人），每人的形式同 <code>whereabouts</code>。一个地点连同<a href="#places-def">它里面的地点</a>一起算。每个人都会被问到，所以从远处来的人也找得到。'],
    ],
    code: `const hour = 60, gateOpen = { fact: ['gate', 'open'], is: true };
const days = {
  people: ['sora', 'rei'],
  of: (who, day) => [
    { id: 'lessons', from: day.from + 8 * hour, to: day.from + 16 * hour, options: [{ id: 'class', place: 'school', text: 'in lessons' }] },
    { id: 'afternoon', from: day.from + 16 * hour, to: day.from + 19 * hour, options: [
      { id: 'stay', weight: 50, options: [{ id: 'study', takes: 30, place: 'school', text: 'studying in the library' },
                                           { id: 'room', takes: 10, place: 'dorm', text: 'in her room' }] },
      { id: 'town', weight: 40, takes: 60, needs: gateOpen, place: 'town', text: 'down in Lower Linden' },
      { id: 'far', weight: 10, takes: 150, needs: gateOpen, place: 'old-mill', text: 'out at the old mill' }] },
    { id: 'night', from: day.from + 19 * hour, to: day.from + 32 * hour, options: [{ id: 'in', place: 'dorm', text: 'in the boarding house' }] },
  ],
};
const game = createGame({ complete, days });
await game.start(packText, { at: 8 * hour, players, seed: 'my-save-1' });
game.present({ places: ['dorm'] }).map((w) => w.who);          // who to draw in the boarding house now
const w = game.whereabouts({ who: 'rei', at: 4 * 1440 + 16 * hour + 30 });
// Friday 16:30: { by: 'draw', path: ['town'], place: 'town', to: Friday 18:00 }: the Lantern Night needs her at 18:00,
// so 'far' (150 minutes) was closed: w.layers[0].options → { id: 'far', open: false, why: 'time', takes: 150 }
// a meeting the player and Sora agreed on, established by the program: Sora is in the hall at 17:00
await game.establish({ id: 'agreed', entries: [{ type: 'consequence', id: 'meet-sora', what: 'Sora meets Yui in the hall',
  by: ['sora'], to: [game.players()[0], 'hall'], comes: 1440 + 17 * hour, lapses: 1440 + 17 * hour + 45 }] });` },

  { id: 'game-arranged', group: 'runtime', title: { en: 'What people agree to', zh: '约好的事' }, name: 'arranged',
    sig: `game.say(…) → { …, arranged: Arranged[] }
Ask { arrange: Arranged, by: 'reply' }`,
    en: `<p>The player asks someone to meet them at five, to bring a notebook tomorrow, to wait by the gate. When that person agrees <b>in the reply</b>, the game keeps it. There is nothing to set up and nothing to switch on. The reading is cautious: a reply in which the person only asks back, hesitates, or says "we will see" arranges nothing. What was asked then stays open while the conversation lasts, and a yes some messages later ("all right, I will come") makes it, at the time and place first proposed.</p>
<p><b>What is kept.</b> A <a href="#entry-consequence"><code>consequence</code></a> of the ledger: <code>by</code> the one who undertook it, <code>to</code> those it is with and its place, from <code>comes</code> to <code>lapses</code>. So everything that knows consequences knows it. That person's <a href="#game-days">day</a> follows it (<code>whereabouts</code>: <code>by: 'commitment'</code>, at its place) and nobody else's day changes; <a href="#game-advance"><code>advance</code></a> stops when its time comes (<code>stopped.why: 'coming'</code>); the game master is told what stands for the people of a scene, and that they keep to it. Moved by agreement, it is the same arrangement at its new time (<code>status: 'changed'</code>, the same <code>id</code> when only the time changes). Called off, the day is as it was before anything was agreed.</p>
<p><b>What cannot be agreed.</b> Code checks each one. The one who undertakes it is a person of the world and not a player character; its time lies ahead; nobody undertakes two things for one time; and nobody agrees to be elsewhere while a fixed event of the original story has them, <b>when they know of that event beforehand</b>: a duty, a ceremony, an appointment (the game asks a model once, for that person and that event, whether they do and from how long before: something that stands days ahead, something they come to know the day before, or something they know only as it comes about; code then compares that with how far ahead the meeting is). A program that decides for its people without a reply asks the same rule itself: <a href="#game-held"><code>game.held</code></a>. A reply that has them agree all the same is written again, with the person saying why they cannot. This holds in every game, whether or not the program tells <a href="#game-days">days</a>. A fixed event that comes on them without warning (an attack, an accident) stops nothing: they agree in good faith, because they cannot know. Your program rules on each as well, before the reply is kept: an ask <code>{ arrange }</code>, see <a href="#game-decides">What the program decides</a>.</p>
<p><b>When its time comes.</b> With its people together it takes place. The game sees that in a reply whose scene has them with the player character. A program with a map of its own, where they can stand together and no word is spoken, says so: it <a href="#game-establish">establishes</a> the same consequence with <code>met: true</code>. When its time runs out without that, the one who undertook it kept to it and the player character did not come. The game writes that down itself, with no model, as something that happened and that those concerned know of ("Sora waited; Yui did not come"). She remembers it the next day. Unless the original story had her elsewhere at that time (a fixed event she did not see coming took place with her in it): then she is the one who did not come, and what is written down says so and why ("Rei did not come: at that time Rei was at The Lantern Night"). A reply written for that time is told the same: the narrator is told that she does not come and where the story has her, so nobody is shown waiting who is elsewhere; before that time, only once she knows it herself, and then she says so. A player who writes that nobody came has, there, only said what the world did: such a reply is not sent back. A reply that ends after the time has run out, with its people together, is taken as neither: they may have met as arranged, or the one who waited may have come to say so; the reply stands for itself.</p>
<p><b>When they could not get there.</b> Your program knows what its map did to them (the gate was shut, the corridor closed off). Say what happened, as an <a href="#entry-event"><code>event</code></a> they know of, and settle the arrangement (<code>{ type: 'consequence', id, over: true }</code>), in one <code>establish</code>: its id makes it count once however often it is sent. Then nobody waited in vain, and both what was agreed and what happened instead are part of the story.</p>`,
    zh: `<p>玩家请某人五点见面、明天带一本笔记来、在校门口等一下。当那个人<b>在回应里</b>答应了，游戏就把它记下来。不需要任何设置，也没有开关。读法是保守的：对方只是反问、犹豫，或者说「再看吧」的回应，什么也不算约好。这时提出的事在这场对话期间保持「未答复」，几条消息之后的一句答应（「好吧，我会去」）就把它约成了，时间和地点按最初提出的算。</p>
<p><b>记下的是什么。</b>账本里的一条 <a href="#entry-consequence"><code>consequence</code></a>：<code>by</code> 是答应去做的人，<code>to</code> 是和谁、在哪儿，从 <code>comes</code> 到 <code>lapses</code>。所以凡是认得后果的地方都认得它。这个人的<a href="#game-days">一天</a>会跟着它走（<code>whereabouts</code>：<code>by: 'commitment'</code>，在约定的地点），其他人的一天不变；<a href="#game-advance"><code>advance</code></a> 会在它的时间到来时停下（<code>stopped.why: 'coming'</code>）；主持人会被告知场景里的人身上有哪些约定，并且他们会守约。双方同意改期，它还是同一个约定，只是换了时间（<code>status: 'changed'</code>；只改时间时 <code>id</code> 不变）。取消之后，那一天就和什么都没约过时一样。</p>
<p><b>什么约不成。</b>每一条都由代码检查。答应的人必须是世界里的人，而不是玩家角色；时间必须在将来；没有人会为同一个时间答应两件事；原作的固定事件需要某人在场、<b>而此人事先知道这件事</b>的时候（值班、典礼、早就约好的事；此人知不知道、提前多久知道，游戏会就这个人和这件事问一次模型：早就定下的、前一天才知道的、事到临头才知道的，再由代码和这次约定提前了多久相比较），此人也不会答应去别处。回应里照样让他们答应了的，会被退回重写，由那个人说出为什么不行。无论程序有没有提供<a href="#game-days">人物的一天</a>，每一局游戏都是这样。毫无预兆地落到头上的固定事件（袭击、事故）不拦任何事：此人无从知道，所以照常答应。你的程序也会在回应被采纳之前逐条裁决：一条 <code>{ arrange }</code> 请求，见<a href="#game-decides">由程序决定的事</a>。</p>
<p><b>时间到了。</b>约定的人到齐了，它就算进行了。场景里他们和玩家角色在一起的那条回应，游戏自己看得出来。有自己地图的程序里，两人可以站在一起而一句话也不说，这时由程序来说明：把同一条后果带上 <code>met: true</code> 再<a href="#game-establish">确立</a>一次。时间过完了还没有到齐，那就是答应的人守了约，而玩家角色没有来。这件事由游戏自己写下来（不用模型），作为一件发生过的、当事人都知道的事（「Sora 等了；Yui 没有来」）。第二天她还记得。除非那段时间原作把她带去了别处（一件她事先不知道的固定事件发生了，而她在其中）：那没来的人是她，写下的内容会说明这一点和原因（「Rei 没有来：那时她在灯笼之夜」）。写那段时间的回应也会得到同样的信息：主持人被告知她不会来、原作此时把她放在哪里，所以不会写出一个本该在别处的人在等；在那之前，只有她自己已经知道时才会提到，那时她会说明。玩家在这种情况下写「没有人来」，说的只是世界本来的样子，这样的回应不会被退回。如果一条回应结束时约定的时间已经过完、而约定的人正在一起，两种都不记：他们可能按约见了面，也可能是白等的人找上门来；这时以回应本身为准。</p>
<p><b>对方没能赶到。</b>你的程序知道它的地图对那个人做了什么（校门关了、走廊封了）。把发生的事写成一条当事人知道的 <a href="#entry-event"><code>event</code></a>，再把约定了结（<code>{ type: 'consequence', id, over: true }</code>），放在同一次 <code>establish</code> 里：它的 id 保证无论发来多少次都只算一次。这样就没有人白等，约好的事和实际发生的事都留在故事里。</p>`,
    rows: [
      ['Arranged', '', '<code>{ id, what, by, to, place, comes, lapses?, status, quote }</code>. <code>id</code>: the consequence\'s id (the same people, time and place give the same one). <code>what</code>: what was agreed, in words. <code>by</code>: who undertook it. <code>to</code>: those it is with, and its place. <code>place</code>: the id of the place, or <code>null</code> when the reply names none that the world has (refuse it in <code>rule</code> if your game needs one). <code>comes</code>, <code>lapses</code>: from when to when, in ticks; the end is estimated when nobody said it. <code>status</code>: <code>\'made\'</code>, <code>\'changed\'</code> or <code>\'called_off\'</code>. <code>quote</code>: the words that agreed to it.', '<code>{ id, what, by, to, place, comes, lapses?, status, quote }</code>。<code>id</code>：这条后果的 id（同样的人、时间、地点得到同一个）。<code>what</code>：约了什么，用文字说。<code>by</code>：谁答应去做。<code>to</code>：和谁，以及地点。<code>place</code>：地点的 id；回应里没有说出世界里有的地点时是 <code>null</code>（你的游戏需要地点的话，在 <code>rule</code> 里拒绝它）。<code>comes</code>、<code>lapses</code>：从什么时候到什么时候（刻度）；没人说结束时间时由引擎估计。<code>status</code>：<code>\'made\'</code>、<code>\'changed\'</code> 或 <code>\'called_off\'</code>。<code>quote</code>：答应它的原话。'],
      ['say(…).arranged', 'Arranged[]', 'What the reply that was kept arranged, moved or called off. Empty in most turns.', '被采纳的那条回应约好、改期或取消了的事。大多数回合为空。'],
    ],
    code: `const turn = await game.say({ id: 'ask-sora', text: 'I ask Sora to meet me in the assembly hall at five.',
  scene: { place: 'dorm', with: ['sora'] } });
const a = turn.arranged[0];
// { id: 'arr.cb84c7da0a', what: 'Sora meets Yui in the assembly hall', by: ['sora'], to: [me, 'hall'], place: 'hall',
//   comes: 2460, lapses: 2520, status: 'made', quote: 'Fine. Five.' }
game.whereabouts({ who: 'sora', at: a.comes + 10 });   // { by: 'commitment', place: 'hall', … }

// on my map the player character walks into the hall and stands with her: they met, though nothing was said
await game.establish({ id: 'met-' + a.id, entries: [
  { type: 'consequence', id: a.id, what: a.what, by: a.by, to: a.to, comes: a.comes, lapses: a.lapses, met: true }] });

// or: my map had the corridor closed off, and she could not come
await game.establish({ id: 'blocked-' + a.id, entries: [
  { type: 'event', id: 'sora-blocked', title: 'Sora could not reach the assembly hall: the corridor was closed off',
    actors: ['sora'], affected: [me], places: ['school'], knownTo: ['sora'] },
  { type: 'consequence', id: a.id, over: true }] });` },

  { id: 'game-held', group: 'runtime', title: { en: 'Deciding for your people, with no reply', zh: '不写回应，由程序替人物做决定' }, name: 'held',
    sig: `game.held({ who, from, to? }) → Promise<Hold[]>`,
    en: `<p>A game that shows its scenes itself does not have the world write a reply. It lists what someone could do, has them choose (<a href="#choose"><code>choose</code></a>), gets the line they say for it (<a href="#speak"><code>speak</code></a>), and <a href="#game-establish">establishes</a> what came of it. The rules a reply is held to are the same rules here; they are asked for, instead of read out of a text.</p>
<p><b><code>held</code></b> is the rule of <a href="#game-arranged">what cannot be agreed</a>: what has someone within a time to come, and whether they know of it now. It gives what they undertook before (an arrangement of the ledger: they know of it), and a fixed event of the original story they are in the cast of (<code>firm</code>; by their <a href="#game-days">day</a> where you tell days, else by the event's own time). <code>known</code> says whether they know of it <i>at the time you ask</i>, that far ahead: a ceremony they open is known days before, a fight that comes on them is not.</p>
<ul><li><b>Held, and they know</b>: they would not agree. Do not offer it; the reason is <code>what</code>.</li>
<li><b>Held, and they do not know</b>: they agree in good faith. When the time comes the event has them, and the game writes down by itself that they did not come, and why.</li>
<li><b>Empty</b>: they are free then.</li></ul>
<p>Whether someone knows of a fixed event beforehand, and from how long before, is the one thing a model is asked: once for a person and an event, kept with the game (and its save). Everything else is code. When that answer cannot be had the call throws <code>provider_failure</code>: no answer is never taken for "does not know".</p>
<p><b>What <code>establish</code> does not refuse.</b> What your program establishes is what happened: an arrangement you establish for someone who is held is kept as you say, the fixed event has them all the same (<a href="#game-days"><code>whereabouts</code></a>), and afterwards it is written down that they did not come. The engine refuses only what would undo the story's fixed events (<code>story_needs</code>). Whether someone <i>would</i> agree is a decision of theirs, and belongs before the choice: here.</p>`,
    zh: `<p>自己呈现场面的游戏不需要让世界写一段回应。它列出某人可以做的事，让此人选（<a href="#choose"><code>choose</code></a>），拿到此人为此说的那句话（<a href="#speak"><code>speak</code></a>），再把结果<a href="#game-establish">交给引擎</a>。回应要遵守的规则，在这里是同一套；只是不从文字里读出来，而是由程序来问。</p>
<p><b><code>held</code></b> 就是<a href="#game-arranged">「什么约不成」</a>那条规则：将来某段时间里，有什么事占着此人，以及此人现在知不知道。它给出此人之前答应过的事（账本里的约定：此人当然知道），和原作里此人在出场名单中的固定事件（<code>firm</code>；你说明了日程时按此人的<a href="#game-days">一天</a>算，否则按事件自己的时间算）。<code>known</code> 说的是<i>在你问的这个时刻</i>、隔着这么长的时间，此人知不知道：由她开场的典礼，几天前就知道；突然找上门的战斗，事先不知道。</p>
<ul><li><b>有事，而且知道</b>：此人不会答应。不要给出这个选项；原因就是 <code>what</code>。</li>
<li><b>有事，但不知道</b>：此人会真心答应。时间到了，事件占着此人，游戏自己会记下「此人没来」以及原因。</li>
<li><b>为空</b>：此人那时有空。</li></ul>
<p>「此人是否事先知道某个固定事件、提前多久知道」是唯一要问模型的事：每个人、每个事件只问一次，随游戏（和存档）保存。其余全是代码。拿不到这个回答时，调用抛出 <code>provider_failure</code>：没有回答绝不会被当成「不知道」。</p>
<p><b><code>establish</code> 不拒绝什么。</b>你的程序交来的就是发生了的事：你替一个被占着的人交来一条约定，它照你说的记下，固定事件照样占着此人（<a href="#game-days"><code>whereabouts</code></a>），之后会记下此人没来。引擎只拒绝会毁掉原作固定事件的事（<code>story_needs</code>）。一个人<i>会不会</i>答应，是此人的决定，应该在做选择之前问清楚：就在这里。</p>`,
    rows: [
      ['who', 'Id', 'Whose time is asked about: a person of the world.', '问的是谁的时间：世界里的一个人。'],
      ['from, to', 'number', 'The span, in ticks. <code>to</code> left out: a scene long.', '时间范围（刻度）。不给 <code>to</code>：一个场景那么长。'],
      ['Hold', '', '<code>{ id, from, to, what, place, made?, firm?, known }</code>: a <a href="#arrange"><code>Commitment</code></a> and whether the person knows of it now. Those that cannot be otherwise (<code>firm</code>) first, then the soonest.', '<code>{ id, from, to, what, place, made?, firm?, known }</code>：一条 <a href="#arrange"><code>Commitment</code></a>，加上此人现在知不知道。无法更改的（<code>firm</code>）在前，然后按时间先后。'],
    ],
    code: `// Yui asks Rei to meet her on Friday at ten past six
const span = { from: fridayAt(18, 10), to: fridayAt(18, 40) };
const has = (await game.held({ who: 'rei', ...span })).filter((h) => h.known);
// [{ id: 'event:lantern-night', what: 'The Lantern Night', place: 'hall', from: …, to: …, firm: true, known: true }]

const options = [
  ...(has.length ? [] : [{ id: 'agree', text: 'Rei agrees to meet Yui at ten past six' }]),
  { id: 'refuse', text: has.length ? 'Rei says she cannot: she is at ' + has[0].what + ' then' : 'Rei says no' },
];
const open = choose.offer(game.world(), { options }).open;
// one thing open: there is nothing to ask a model; else choose.prepare / accept picks one of them
const choice = open.length > 1 ? (await run(choose, { who: 'rei', options })).choice : open[0].id;
const said = await run(speak, { who: 'rei', to: [me], act: options.find((o) => o.id === choice).text });

if (choice === 'agree') await game.establish({ id: 'agreed-rei', entries: [
  { type: 'consequence', id: 'meet-rei', what: 'Rei meets Yui at the bakery', by: ['rei'], to: [me, 'town'],
    comes: span.from, lapses: span.to }] });` },

  { id: 'game-decides', group: 'runtime', title: { en: 'What the program decides', zh: '由程序决定的事' },
    en: `<p>A world has several authors: the pack (what the original story does), the replies (what people say and do in a scene), and the program. A game that simulates things itself — whether a door is open, who carries a key, what time it is — must not have a reply change them behind its back. It says which are its own, and the engine keeps every reply to that.</p>
<p><b>Facts</b> (<code>owns</code>: predicate ids). A reply cannot establish a change of one, however the change came into it: told as happening, taken for granted as already so, or written by the player with god mode on. The change comes out as an <b>ask</b>. Before the reply is kept, <code>rule</code> is given the asks and answers each: <code>{ ok: true }</code>, or <code>{ ok: false, why }</code>, where <code>why</code> says what happens instead ("the key breaks in the lock"). A refusal sends the reply back to be written again with that reason; what people agreed to in the scene stays. The asks of the reply that is kept come back from <a href="#game-say"><code>say</code></a>: the program carries each out in its own state and <a href="#game-establish">establishes</a> it. Until it does, the fact has not changed. The original story's own outcomes, on an event a reply has happen, are the pack's and are not asked.</p>
<p><b>The scene</b> (<a href="#game-say"><code>say</code></a>'s <code>scene</code>). A program that tells where the player character is and who is with them is asked about what a reply does to that. Told who is there (<code>scene.with</code>): each person the reply's text brings to the player character, and each it has leave, is an ask <code>{ who, here }</code>. Told where (<code>scene.place</code>): a reply that ends somewhere else is an ask <code>{ to }</code>; a reply that only names a place the told one <a href="#places-def">lies within</a> (told the kitchen, it speaks of the house) has not moved them, and the game master is told the places around the scene. They are ruled on like facts: refused (<code>why</code>: "Rei is down in the town, half an hour away"), the reply is written again without it; let stand, they come back from <code>say</code> for the program to carry out on its map, and the next message tells the scene as it then is.</p>
<p><b>Time</b> (<code>keepsTime</code>). No reply moves the clock. The time a reply's text reaches ("you study until six") is an ask <code>by: 'reply'</code>, ruled on like a fact; refused, the reply is written again in the present moment. The time the player's message means to pass to, when the reply stays before it, is an ask <code>by: 'player'</code>: nothing in the reply depends on it, and <code>rule</code> is not asked. Either is answered by <a href="#game-advance"><code>advance</code></a>. A reply that tells time past something that reaches a player character is written again to end before it.</p>`,
    zh: `<p>一个世界有好几位作者：历史包（原作故事怎么走）、回应（场景里的人说什么做什么），还有程序。自己模拟某些东西的游戏——门是不是开着、钥匙在谁手里、现在几点——不能让一条回应背着它把这些改掉。程序说明哪些归它管，引擎让每条回应都守住这一点。</p>
<p><b>事实</b>（<code>owns</code>：谓词 id）。回应不能确立这类事实的变化，无论变化是怎么进到回应里的：写成正在发生、当作早已如此、还是上帝模式下由玩家写出。这个变化会变成一条<b>请求</b>（ask）。在回应被采纳之前，<code>rule</code> 拿到这些请求并逐条回答：<code>{ ok: true }</code>，或 <code>{ ok: false, why }</code>，其中 <code>why</code> 说明实际发生的是什么（「钥匙断在锁里」）。被拒绝时，回应带着这个理由退回重写；场景里的人已经答应的事保留。最终被采纳的回应里的请求由 <a href="#game-say"><code>say</code></a> 返回：程序在自己的状态里逐条执行，再把它<a href="#game-establish">确立</a>。在此之前，事实没有变。回应让某个原作事件发生时，该事件自己的结果属于历史包，不会变成请求。</p>
<p><b>场景</b>（<a href="#game-say"><code>say</code></a> 的 <code>scene</code>）。程序说明了玩家角色在哪儿、身边有谁，回应对此做了什么就会来问它。说明了有谁在场（<code>scene.with</code>）：回应的文字带到玩家角色身边的每个人、让其离开的每个人，各是一条请求 <code>{ who, here }</code>。说明了在哪儿（<code>scene.place</code>）：回应结束在别处，是一条请求 <code>{ to }</code>；回应只提到所说明地点<a href="#places-def">所在的</a>外层地点（说明的是厨房，文字里说的是这栋房子），不算把人带走，主持人也会被告知场景外面的各层地点。它们和事实一样要裁决：被拒绝时（<code>why</code>：「Rei 在镇上，半小时路程之外」），回应去掉这一点重写；放行的由 <code>say</code> 返回，程序在自己的地图上执行，下一条消息再按那时的样子说明场景。</p>
<p><b>时间</b>（<code>keepsTime</code>）。任何回应都不推动时钟。回应的文字写到的时间（「你一直学到六点」）是一条 <code>by: 'reply'</code> 的请求，和事实一样要裁决；被拒绝时，回应会重写成停在当下。玩家的消息想让时间走到某一刻、而回应停在它之前时，是一条 <code>by: 'player'</code> 的请求：回应里没有任何内容依赖它，也不会去问 <code>rule</code>。两种都用 <a href="#game-advance"><code>advance</code></a> 来回应。回应如果写过了「有事轮到玩家角色」的那个时刻，会被退回，重写成在那之前结束。</p>`,
    rows: [
      ['Ask { change, quote, in? }', '', 'A fact. <code>change</code>: the change, as an entry of the ledger writes one (<code>{ entity, predicate, set }</code>, <code>clear</code>, <code>add</code>, <code>drop</code>), ready to be established as it stands. <code>quote</code>: the reply\'s words for it. <code>in</code>: the title of what happened, when it was told as part of something that happened.', '一个事实。<code>change</code>：变化本身，写法和账本条目里的一样（<code>{ entity, predicate, set }</code>、<code>clear</code>、<code>add</code>、<code>drop</code>），可以原样拿去确立。<code>quote</code>：回应里写它的原话。<code>in</code>：如果它是作为某件事的一部分讲出来的，这里是那件事的标题。'],
      ['Ask { time, quote, by }', '', 'A later time, in ticks. <code>by: \'reply\'</code>: the reply\'s text reaches it. <code>by: \'player\'</code>: the player\'s message means to pass to it and the reply stays before it. <code>quote</code>: the words for it.', '一个更晚的时间（刻度）。<code>by: \'reply\'</code>：回应的文字写到了它。<code>by: \'player\'</code>：玩家的消息想走到它，而回应停在它之前。<code>quote</code>：相应的原话。'],
      ['Ask { who, here, by }', '', 'Someone and the player character, when the program told who is with them. <code>here: true</code>: the reply\'s text brings this person to the player character; <code>false</code>: it has them part (the person goes, or the player character does). <code>who</code>: the id in the world; someone new the reply brought in has an id too (<code>query.entity</code>).', '某人与玩家角色，前提是程序说明了有谁在场。<code>here: true</code>：回应的文字把此人带到了玩家角色身边；<code>false</code>：让两人分开了（此人走了，或玩家角色走了）。<code>who</code>：世界里的 id；回应新带进来的人也有 id（<code>query.entity</code>）。'],
      ['Ask { to, by }', '', 'Where the reply\'s text takes the player character, when the program told where they are: the places they are at when it ends, the most specific first, then the places it lies in. Not asked when the place the program told is among them, or when every place named is one the told place lies within.', '回应的文字把玩家角色带去了哪儿，前提是程序说明了所在地点：回应结束时所在的地点，最具体的在前，然后是包含它的地点。程序说明的地点在其中时不会问；提到的每个地点都是所说明地点的外层地点时也不会问。'],
      ['Ask { arrange, by }', '', 'Something a person of the world agrees in the reply to do at a later time, or agrees to move: <code>arrange</code> is the <a href="#game-arranged"><code>Arranged</code></a>. Refused (<code>why</code>: "the hall is locked after four"), the reply is written again with that person not agreeing to it. Let stand, the game keeps it itself: there is nothing to establish. Calling one off is not asked.', '世界里的某个人在回应里答应以后某个时间去做的事，或答应改期：<code>arrange</code> 就是那条 <a href="#game-arranged"><code>Arranged</code></a>。被拒绝时（<code>why</code>：「礼堂四点以后锁门」），回应会重写成那个人没有答应。放行的由游戏自己记下：不需要再确立什么。取消约定不会来问。'],
      ['Ruling { ok, why? }', '', 'The answer to one ask. <code>why</code>: when not ok, what happens instead, in words the rewrite is told.', '对一条请求的回答。<code>why</code>：不行时，实际发生的是什么；重写时会把这句话告诉模型。'],
    ],
    code: `const game = createGame({
  complete,
  owns: ['open', 'holder'],
  keepsTime: true,
  rule: (asks) => asks.map((ask) => {
    if ('who' in ask) return !ask.here || game.whereabouts({ who: ask.who }).place === playerPlace ? { ok: true } : { ok: false, why: 'she is elsewhere' };
    if ('change' in ask && ask.change.entity === 'gate' && ask.change.set === true && !keyIsSound()) return { ok: false, why: 'the old key breaks in the lock as he turns it' };
    if ('arrange' in ask && ask.arrange.place === null) return { ok: false, why: 'they have not settled where' };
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
<p><code>players()</code>: the player characters' ids in the world, in the order they were given. <code>record()</code>: what was written, established and moved, in order: <code>{ role: 'user' | 'gm' | 'host' | 'clock', id, text?, entries?, to?, scene? }</code>.</p>
<p><code>needs()</code>: what the story still needs, each until the first fixed event still to come that needs it: <code>{ id, as: 'alive' | 'being', event, title, from, until }</code>. People are needed alive: those an event's outcomes are about and those its cast marks essential. Things (objects, organizations, places) are needed in being. It is read from the pack and the game, with no model. With god mode off the world keeps them: a reply that ends one is written again with the attempt falling short, and <a href="#game-establish"><code>establish</code></a> refuses a death of one. A program whose own simulation can end someone or something asks this first. Everything else about a fixed event may change: the route to it is not kept, only what it cannot happen without.</p>
<p><code>godMode(on)</code> sets whether the player's words are facts (on) or attempts whose outcome the world decides (off, the default), and returns it; without an argument it only returns it. On, nothing is kept for the story either: what a fixed event needs can be ended, and the event is then judged as the game stands when its time comes. <code>cancel()</code> stops the call under way, which throws. <code>doing()</code> says in words what the engine is doing now (empty: nothing), for a progress line, and <code>onChange</code> tells when it changed; it returns the function that ends it.</p>
<p>Calls are taken one after another. A call made while a reply is being written throws <code>busy</code>.</p>`,
    zh: `<p><code>world()</code> 是世界现在的样子：一个内核状态，本页所有的<a href="#query">查询</a>都能用（现在什么成立、发生过什么、谁知道什么、有什么即将到来、设定）。没有游戏时是 <code>null</code>。</p>
<p><code>players()</code>：玩家角色在世界里的 id，按给出的顺序。<code>record()</code>：依次写下、确立和推进过的内容：<code>{ role: 'user' | 'gm' | 'host' | 'clock', id, text?, entries?, to?, scene? }</code>。</p>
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
    en: `<p><a href="https://github.com/TaihouKai/CanonEngine/tree/main/examples/runtime-host"><code>examples/runtime-host</code></a> is a program with no screen that drives a game through this interface alone, on a small invented world (<code>linden-hall.canon.json</code>: a boarding school and one week of its term). It keeps its own clock and its own things (whether the gate stands open, who has the key) and walks eight paths: a day and a half with nobody writing, with no model asked anything; the player talking the watchman into opening the gate, the program ruling that the key breaks, and its receipt of that sent twice; saving and continuing in a program that has just started; a reply that lets time pass; time stopping at something that is coming for the player, played by the program and gone on from; the program asking what the story still needs, and being refused a death the story cannot have; an ordinary afternoon by the school's <a href="#game-days">days</a> (<code>days.mjs</code>: who is where, by place and by person, the day of a far trip under the seed, an afternoon the story cuts short, a meeting agreed and called off, all with no model); and a message with its scene told, where the reply brings in someone who is elsewhere, the program says no by looking up where she is, and the reply is written again.</p>
<p>By default its model is a table of written answers (<code>answers.mjs</code>): no network, no cost, the same every run, and <code>expected.txt</code> is what it prints. The repository's tests run it. With <code>MODEL_URL</code>, <code>MODEL_KEY</code> and <code>MODEL_NAME</code> set it plays the same paths with a real model, where the people of the scene decide for themselves.</p>`,
    zh: `<p><a href="https://github.com/TaihouKai/CanonEngine/tree/main/examples/runtime-host"><code>examples/runtime-host</code></a> 是一个没有画面的程序，只通过这套接口驱动一局游戏，用的是一个虚构的小世界（<code>linden-hall.canon.json</code>：一所寄宿学校和它一个学期里的一周）。它自己掌管时钟和自己的东西（校门开没开、钥匙在谁手里），走了八条路线：一天半没有任何人写字，全程不调用模型；玩家说服门卫开门，程序裁决钥匙断了，并把这份回执发了两遍；存盘后由一个刚启动的程序继续；一条让时间流逝的回应；时间停在「有事轮到玩家」的那一刻，程序把它演完再继续；程序询问故事还需要什么，并在试图让故事不能失去的人死去时被拒绝；按学校里各人的<a href="#game-days">一天</a>过一个普通的下午（<code>days.mjs</code>：按地点和按人看谁在哪儿、这个种子下第一次出远门是哪天、被故事截短的下午、约好又取消的见面，全程不用模型）；以及一条带着场景说明的消息：回应把一个身在别处的人带了进来，程序查了她在哪儿之后说不行，回应重写。</p>
<p>默认情况下它的模型是一张写好的回答表（<code>answers.mjs</code>）：不联网、不花钱、每次运行结果相同，<code>expected.txt</code> 就是它打印的内容。仓库的测试会运行它。设置 <code>MODEL_URL</code>、<code>MODEL_KEY</code>、<code>MODEL_NAME</code> 后，它用真实模型走同样的路线，场景里的人会自己拿主意。</p>`,
    code: `node examples/runtime-host/host.mjs
MODEL_URL=https://api.example.com/v1 MODEL_KEY=… MODEL_NAME=… node examples/runtime-host/host.mjs` },
];
