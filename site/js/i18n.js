// The site's short texts in English and Chinese (the home page, the shell, the engine's panels). The language follows
// the browser (Chinese for zh-*, else English) until the visitor picks one; the pick is remembered across pages.
// Long-form pages (Technology, Documentation) carry both languages in the page; see scripts/build-pages.mjs.
import { PANELS } from './text-panels.js';

const HOME = {
  en: {
    'nav.product': 'Product', 'nav.tech': 'Technology', 'nav.docs': 'Documentation', 'nav.api': 'Kernel API', 'nav.play': 'Play', 'nav.menu': 'Menu',
    'hero.told': 'AI writes the story.',
    'hero.kept': 'CanonEngine<br>runs the world.',
    'hero.sub': 'A language model can tell a story. It cannot be trusted with a world. CanonEngine is a narrative world engine: what happened, what is true, who knows what and what is still to come are in its hands, and the story answers to it.',
    'hero.kept.sub': 'The world has its own memory, its own rules and its own course. Every line the model writes has to get past it; what the model forgets happens anyway.',
    'do.keep': '<b>Remembers</b> what happened, and who knows of it', 'do.back': '<b>Sends back</b> what the world does not allow', 'do.move': '<b>Moves</b> while you are not looking',
    'tag.keep': 'Remembers', 'tag.back': 'Sends back', 'tag.move': 'Moves',
    'hero.play': 'Play in your browser', 'hero.st': 'Use it in SillyTavern', 'hero.build': 'Build on the engine',
    'told.head': 'The story, as told', 'told.next': 'Next beat', 'told.again': 'From the start', 'told.beat': 'beat {n} of {m}',
    'told.note': 'An example written for this page, the struck-out drafts included. The entries were put down by hand; in play a model reads them out of the text and code checks them. The verdicts on the right are computed.',
    'kept.head': 'The world, as it stands', 'kept.back': 'Sent back before you saw it', 'kept.new': 'Recorded with this beat', 'kept.knows': 'Who knows what', 'kept.come': 'Still to come',
    'kept.due.note': 'Nobody wrote this. It came due, and the narrator has to tell it.',
    'kept.none': 'Nothing yet.', 'kept.nothing': 'Nothing is waiting.',
    'kept.foot': 'Computed in your browser by the kernel: <code>reduce</code>, <code>query.knowsOf</code>, <code>query.consequences</code>, <code>query.due</code>, <code>read</code> (what must not come about).',
    'kept.yes': 'knows', 'kept.no': 'does not know', 'kept.due': 'due now', 'kept.from': 'from {t}',
    'rec.event': 'event', 'rec.facts': 'fact', 'rec.relation': 'relation', 'rec.consequence': 'to come', 'rec.time': 'time', 'rec.learn': 'learns',
    'day': 'Day {d}',

    'game.h': 'Not a chat window. The same engine, under a game.',
    'game.p': 'The town from the story above, as a small game. Walk around, take a loaf, save the boy or don’t: the game decides who saw what and writes it down, and what people say and what comes of it is what the kernel answers. Or say anything you like to someone, or do anything: a model answers for them from only what they know, and the kernel checks what it wrote before it goes into the ledger. What you do is an attempt. This town has a fixed event: on the fourth day the garrison searches the inn, and it needs Captain Voss and Maren alive. Go for one of their lives and the draft in which they die is sent back by the kernel; do the same to Hester, whom nothing fixed needs, and she dies, and the town has to go on without her. The model runs here are recorded ones; to play live, give your own key. No server of ours either way.',
    'game.label': 'A small game: walk with the arrow keys, talk with Space',
    'why.h': 'A good storyteller is not a world.',
    'why.p': 'Better prompts, longer context, richer cards and lorebooks all help a model tell a story. None of them puts anything in charge of the place the story happens in. These are the moments a long game breaks, and what changes when something is.',
    'why.left': 'When the storyteller has to be the world', 'why.right': 'When CanonEngine runs the world',
    'why.1.p': 'Three hundred turns in, nobody remembers the girl you pulled out of the river.', 'why.1.h': 'What happened keeps mattering', 'why.1.d': 'Every event is a record with its time, its causes and who was there. What a scene needs is found by who is in it and what led to it, not by how recently it was said.',
    'why.2.p': 'You told one person your secret. By the next scene the whole town talks as if they knew.', 'why.2.h': 'Secrets stay with those who know them', 'why.2.d': 'What is true and what each person knows are kept apart. Someone learns of a thing when the story shows them learning it.',
    'why.3.p': 'The strategist talks like a genius and plans like a fool.', 'why.3.h': 'Minds, not just voices', 'why.3.d': 'A person who thinks before acting has their move worked out before the reply is written: what they read in the moment, what they want, and whether they say it, show it or keep it.',
    'why.4.p': 'You leave for a month. When you come back, everyone is standing where you left them.', 'why.4.h': 'The world moves while you are away', 'why.4.d': 'When story time passes, what was due in it is settled: by rule where the records decide it, by a model’s judgement where they do not.',
    'why.5.p': 'Magic works one way on Monday and another on Friday.', 'why.5.h': 'The rules are the world’s, not the model’s', 'why.5.d': 'The setting is a graph of concepts, rules, abilities and rulings. What a scene touches is found and handed to the narrator; a confrontation is judged by it.',
    'why.6.p': 'The reply decides what your character says, does and feels.', 'why.6.h': 'Your character is yours', 'why.6.d': 'A reply is written privately and read back before you see it. Anything it has your character do must be backed by your own words, or the reply is sent back.',
    'why.7.p': 'You fix a mistake twenty messages back, and the story carries on as if you had not.', 'why.7.h': 'Change the past, and the world is rebuilt', 'why.7.d': 'The conversation is the source; the world is computed from it. Edit or delete any message and everything after is worked out again.',
    'why.more': 'How it works',
    'why.note': 'None of these is a promise that a model never errs. What is computed (state, who knows, what is due) is exact; what is read from text is a model’s judgement, bounded by checks. <a href="technology/cost-and-reliability/">What can still go wrong</a>.',

    'ask.h': 'Change what happened. Ask again.',
    'ask.p': 'The same small world as above, a month on. Nothing here is drawn by hand: the switches add or remove entries, and the answers are the kernel’s.',
    'ask.change': 'What happened', 'ask.change.p': 'Each switch changes the records, not the answer.',
    'ask.s1.b': 'Maren talks', 'ask.s1.d': 'The morning Voss comes asking, she tells him who her guest is.',
    'ask.s2.b': 'You were never at the river', 'ask.s2.d': 'Delete the first beat, as if you had edited that message away.',
    'ask.who': 'Whose head are we in?', 'ask.who.p': 'What a person can draw on about you is what they know of.',
    'ask.a0': 'Who knows Ilse is the deserter',
    'ask.a1': 'What {who} can draw on about Ilse', 'ask.a2': 'True in the world', 'ask.a3': 'Due, now that a month has passed',
    'ask.none': 'Nothing. To {who}, Ilse is a stranger.', 'ask.nofacts': 'Nothing on record.', 'ask.nodue': 'Nothing is due.',
    'ask.fact.wanted': 'Ilse is wanted by {v}', 'ask.fact.debt': 'Tobin owes his life to {v}', 'ask.since': 'since {t}', 'ask.was': 'was to come from {t}',

    'canon.h': 'Or step into a world that was there before you.',
    'canon.p': 'A world does not have to start empty. A history pack is a world as a file: everything that has happened in it, and everything that is going to. Load one made from an existing work and walk in on any day. The events its author marked as fixed still happen, by whatever road your choices leave open; the rest is the course the world would have taken, and yours to change. Rewrite the story; the anchors hold. This is what CanonEngine was first built for.',
    'canon.hard': 'Happens as written. When your story makes its road impossible, a planner works out a believable one from where things actually stand.',
    'canon.soft': 'Happens as written unless the story changes it. When its time passes unseen it is settled offstage: as written, judged from what you did, or not at all.',
    'canon.free': 'Background. Kept while nothing touches it, gone the moment something does.',
    'canon.actual': 'What really happened in your game, with its causes and who knows of it. This is what the world is computed from.',
    'canon.bar': '<b>The engine, running here</b> on a real chronicle (its data is in Chinese): <span class="n-ev">1,804</span> events, <span class="n-hard">214</span> of them fixed. Pick a day; the canon is replayed to it.',
    'canon.more': 'How convergence works',

    'set.h': 'What a sentence brings into play.',
    'set.p': 'A world’s rules are a graph, not a pile of articles. Pick a person or a thing, or write a sentence: the engine reads which concepts, rules and abilities it touches, walks outward from them, and fits what it finds into a budget. This is what the narrator is handed before writing.',
    'set.bar': '<b>The engine, running here</b> on two real setting graphs (their data is in Chinese).',
    'set.more': 'How the setting is read',

    'minds.h': 'Minds, not just voices.',
    'minds.p': 'A schemer and a brawler should differ in more than tone. Each person of a world can carry a way of thinking: how much they think before they act, how sharp they are when they do, what they notice. Those who think first have their move worked out before the reply is written.',
    'minds.bar': '<b>From the example chronicle</b> (data in Chinese), as the engine reads it.',
    'minds.more': 'How people know and think',

    'ways.h': 'Three ways in.',
    'ways.p': 'The same engine underneath. What differs is who provides the conversation, the storage and the model.',
    'ways.play.h': 'Play', 'ways.play.for': 'You want to be in a story, tonight, without installing anything.',
    'ways.play.1': 'A page of its own. Pick a world: an example chronicle, a setting with no story, or your own file.',
    'ways.play.2': 'Bring a key for any OpenAI-compatible model. It stays in your browser; requests go straight to the provider.',
    'ways.play.3': 'Measured with a fast, cheap model: 45–60 seconds and about six US cents a turn.',
    'ways.play.go': 'Open CanonEngine Play', 'ways.play.also': 'Player guide',
    'ways.st.h': 'Integrate', 'ways.st.for': 'You already play in SillyTavern, and your long games fall apart.',
    'ways.st.1': 'An extension for SillyTavern 1.19+. You keep your input box, your cards, your presets.',
    'ways.st.2': 'Adds the timeline window and an inspector of everything the world holds about you.',
    'ways.st.3': 'Each turn makes several model calls and is not streamed. Group chats are not supported.',
    'ways.st.go': 'Install the extension', 'ways.st.also': 'Player guide (in Chinese)',
    'ways.build.h': 'Build', 'ways.build.for': 'You are making a game, a TRPG tool or a narrative app of your own.',
    'ways.build.1': 'The kernel is one file of pure functions with no dependencies. It needs no original story, no pack, no chat.',
    'ways.build.2': 'You keep the data and you call the model. A reasoning step is two functions: one builds the request, one checks the answer.',
    'ways.build.3': 'The kernel is the world and its reasoning. The turn pipeline and the canon timeline are the runtime above it.',
    'ways.build.go': 'Read the Kernel API', 'ways.build.also': 'Which layer to integrate',

    'tech.h': 'How do you keep a world when a language model is in the loop?',
    'tech.p': 'The answer is a division of labour. A program owns the state: a ledger of records, the world computed from it, the checks a reply must pass. A model does what needs understanding of language, one question at a time, and its answers are checked before they count.',
    'tech.kernel': 'Kernel', 'tech.kernel.d': '<strong>The world and its reasoning.</strong> Entries, the state they reduce to, queries, and reasoning steps. Pure functions; stores nothing, calls nothing. Knows no original story, player or host.',
    'tech.runtime': 'Runtime', 'tech.runtime.d': '<strong>A game on that world.</strong> History packs and the canon timeline, convergence, the turn pipeline (private draft, review, gate, repair), replay after edits, the player in the world.',
    'tech.hosts': 'Hosts', 'tech.hosts.d': '<strong>Where it runs.</strong> SillyTavern and CanonEngine Play exist today. A host provides the conversation, the storage and the model, and nothing else knows about it.',
    'tech.note': 'Importing the kernel does not give you the turn pipeline or the canon timeline: those are the runtime, and the runtime needs a host.',
    'tech.all': 'All of Technology',
    'limits': '<b>What it costs.</b> Keeping a world is not free. A managed turn makes roughly four to eight model calls, more when a reply is sent back; replies arrive whole, not streamed. Code checks bound what a model can get wrong; they do not make its reading of a text certain.',

    'foot.line': 'A narrative world engine. AI writes the story; CanonEngine runs the world.',
    'foot.use': 'Use it', 'foot.learn': 'Understand it', 'foot.project': 'Project',
    'foot.guide': 'Documentation', 'foot.changelog': 'Changelog', 'foot.packs': 'Example packs', 'foot.source': 'Source on GitHub', 'foot.stguide': 'SillyTavern guide',
    'foot.legal': 'The example chronicles are fan-made data built from community wikis and game data under their own terms (CC BY-NC-SA 3.0 where stated); see examples/README.md. CanonEngine is not affiliated with the works they describe.',
  },
  zh: {
    'nav.product': '产品', 'nav.tech': '技术', 'nav.docs': '文档', 'nav.api': '内核 API', 'nav.play': '试玩', 'nav.menu': '菜单',
    'hero.told': 'AI 执笔故事。',
    'hero.kept': 'CanonEngine<br>执掌世界。',
    'hero.sub': '语言模型很会讲故事，却管不住一个世界。CanonEngine 是一个叙事世界引擎：发生过什么、什么是真的、谁知道什么、还有什么没到来，都在它手里，故事得听它的。',
    'hero.kept.sub': '世界有自己的记忆、规则和走向。模型写的每一句都得先过它这一关；模型忘了的事，照样会发生。',
    'do.keep': '<b>记住</b>发生过的事，还有谁知道它', 'do.back': '<b>驳回</b>世界不允许的文字', 'do.move': '<b>运转</b>，哪怕你不在场',
    'tag.keep': '记住', 'tag.back': '驳回', 'tag.move': '运转',
    'hero.play': '在浏览器里试玩', 'hero.st': '在 SillyTavern 里用', 'hero.build': '基于引擎开发',
    'told.head': '讲出来的故事', 'told.next': '下一段', 'told.again': '从头再来', 'told.beat': '第 {n} / {m} 段',
    'told.note': '这是为本页写的例子，被驳回的原稿也是。条目是手写的；实际游玩时由模型从文字里读出，再由代码核对。右边的判定是算出来的。',
    'kept.head': '此刻的世界', 'kept.back': '在你看到之前被驳回', 'kept.new': '这一段记下了', 'kept.knows': '谁知道什么', 'kept.come': '还没到来的事',
    'kept.due.note': '这一幕没有人写过。它到期了，叙述者必须把它交代出来。',
    'kept.none': '还没有。', 'kept.nothing': '没有等着发生的事。',
    'kept.foot': '由内核在你的浏览器里算出：<code>reduce</code>、<code>query.knowsOf</code>、<code>query.consequences</code>、<code>query.due</code>、<code>read</code>（不能发生的事）。',
    'kept.yes': '知道', 'kept.no': '不知道', 'kept.due': '已经到期', 'kept.from': '{t} 起',
    'rec.event': '事件', 'rec.facts': '事实', 'rec.relation': '关系', 'rec.consequence': '将要发生', 'rec.time': '时间', 'rec.learn': '得知',
    'day': '第 {d} 天',

    'game.h': '不只是聊天窗口：同一个引擎，接在一个游戏底下。',
    'game.p': '上面那个故事里的小镇，做成了一个小游戏。四处走走，拿个烧饼，救那个孩子或者不救：谁看见了什么由游戏判断，再写进账本；人们说什么、会引出什么后果，是内核算出来的。也可以对谁说任何话、做任何事：模型只凭这个人知道的事替他回答，它写出的东西要过内核的检查才进账本。你做的事只是尝试。这个小镇有一件固定会发生的事：第四天守备队搜查客栈，这件事需要魏校尉和秦娘活着。想要他们的命，写死他们的那份初稿会被内核退回；对何婶做同样的事，没有哪件固定的事需要她，她就会死，镇子也得在没有她的情况下接着过下去。这里放的是录下来的真实运行；想实时玩，填你自己的 key。都不经过我们的服务器。',
    'game.label': '一个小游戏：方向键走动，空格键说话',
    'why.h': '会讲故事，不等于有一个世界。',
    'why.p': '更好的提示词、更长的上下文、更细的角色卡和世界书，都能让模型把故事讲得更好。可它们都没法让谁来管住故事发生的那个世界。下面是长篇游玩最常崩的几处，以及世界有人执掌之后的变化。',
    'why.left': '让讲故事的人兼管世界', 'why.right': 'CanonEngine 执掌世界之后',
    'why.1.p': '玩到三百回合，没人记得你从河里救起来的那个孩子。', 'why.1.h': '发生过的事一直算数', 'why.1.d': '每件事都是一条记录，带着时间、起因和在场的人。一个场景需要什么，看的是谁在场、什么导致了现在，而不是哪句话离得近。',
    'why.2.p': '秘密只告诉了一个人，下一场戏全镇都像早就知道。', 'why.2.h': '秘密只在知情人那里', 'why.2.d': '世界上什么是真的，和每个人知道什么，是分开记的。故事里写到谁得知了，谁才算知道。',
    'why.3.p': '军师说话像天才，出的主意像傻子。', 'why.3.h': '有头脑，不只是有腔调', 'why.3.d': '会先想再做的人，在回复动笔前就把这一步想好了：他从眼前读出了什么、想要什么、是说出来、露出来，还是藏着。',
    'why.4.p': '你离开了一个月，回来时所有人还站在原地。', 'why.4.h': '你不在，世界也在走', 'why.4.d': '故事时间过去了，这段时间里该发生的事就要有个结果：记录能定的按规则定，定不了的交给模型判断。',
    'why.5.p': '魔法周一是一个规矩，周五又是另一个。', 'why.5.h': '规则由世界说了算', 'why.5.d': '设定是一张图：概念、规则、能力和判例。场景碰到了哪些，就找出来交给叙述者；一场对抗也按它来裁定。',
    'why.6.p': '回复替你的角色说了话、做了事，连心情都替你定了。', 'why.6.h': '你的角色归你', 'why.6.d': '回复先私下写好，核对之后你才看得到。它让你的角色做的每件事，都得在你自己的话里找得到依据，否则退回重写。',
    'why.7.p': '你改掉了二十条消息之前的一个错误，故事却当没改过一样往下走。', 'why.7.h': '改了过去，世界跟着重建', 'why.7.d': '对话是源头，世界是从对话算出来的。改掉或删掉任何一条消息，后面的一切都重新算。',
    'why.more': '它是怎么做到的',
    'why.note': '这些都不是“模型永不出错”的承诺。算出来的部分（状态、谁知情、什么到期）是精确的；从文字里读出来的部分是模型的判断，由检查来限制范围。<a href="technology/cost-and-reliability/">还会出什么错</a>。',

    'ask.h': '改掉发生过的事，再问一遍。',
    'ask.p': '还是上面那个小世界，时间过了一个月。这里没有一样是画出来的：开关增删的是条目，回答是内核算的。',
    'ask.change': '发生过什么', 'ask.change.p': '每个开关改的是记录，不是答案。',
    'ask.s1.b': '秦娘说了出去', 'ask.s1.d': '魏校尉上门盘问的那天早上，她把客人的身份告诉了他。',
    'ask.s2.b': '你从没去过河边', 'ask.s2.d': '删掉第一段，就像你把那条消息编辑掉了。',
    'ask.who': '站在谁的脑子里看？', 'ask.who.p': '一个人说话做事时能用上的关于你的事，只有他知道的那些。',
    'ask.a0': '谁知道林渡就是那个逃兵',
    'ask.a1': '{who}能用上的、关于林渡的事', 'ask.a2': '世界上的事实', 'ask.a3': '一个月过去，已经到期的事',
    'ask.none': '什么都没有。在{who}眼里，林渡是个陌生人。', 'ask.nofacts': '没有记录。', 'ask.nodue': '没有到期的事。',
    'ask.fact.wanted': '{v}在追捕林渡', 'ask.fact.debt': '小满欠{v}一条命', 'ask.since': '{t} 起', 'ask.was': '最早从 {t} 起',

    'canon.h': '也可以走进一个早就存在的世界。',
    'canon.p': '世界不一定从空白开始。历史包就是一个存成文件的世界：里面发生过的一切，和将要发生的一切。载入一部现成作品的历史包，从其中任何一天走进去。作者标为必然的事件照样会发生，只是走哪条路由你的选择决定；其余都是世界原本的走向，你可以改变它。故事可以改写，锚点不会动。CanonEngine 最初就是为此而生的。',
    'canon.hard': '按原样发生。你的故事堵死了原来的路，规划器就从世界的实际状况出发，找一条说得通的新路。',
    'canon.soft': '没人改变它，就按原样发生。时间过了而你没看见，就在场外了结：照原样、按你做过的事来判，或者干脆不发生。',
    'canon.free': '背景。没人碰它就留着，一碰就让位。',
    'canon.actual': '你这局游戏里真正发生的事，连同起因和知情人。世界就是从它算出来的。',
    'canon.bar': '<b>引擎正在这里运行</b>，用的是一部真实的编年史：<span class="n-ev">1,804</span> 个事件，其中 <span class="n-hard">214</span> 个是锚点。选一天，原作历史就重放到那一天。',
    'canon.more': '收束是怎么做的',

    'set.h': '一句话牵动了哪些设定。',
    'set.p': '世界的规则是一张图，不是一堆词条。选一个人、一样东西，或者写一句话：引擎读出它碰到了哪些概念、规则和能力，从它们往外走，把找到的内容装进一个预算里。叙述者动笔之前拿到的就是这些。',
    'set.bar': '<b>引擎正在这里运行</b>，用的是两张真实的设定图。',
    'set.more': '设定是怎么读的',

    'minds.h': '有头脑，不只是有腔调。',
    'minds.p': '谋士和莽夫的区别不该只在语气上。世界里的每个人都可以带着一种想事情的方式：动手之前想多少、想起来有多敏锐、留意什么。会先想的人，在回复动笔之前就把这一步想好了。',
    'minds.bar': '<b>来自示例编年史</b>，引擎读到的样子。',
    'minds.more': '人物怎样知情、怎样思考',

    'ways.h': '三种用法。',
    'ways.p': '底下是同一个引擎。区别只在于对话、存储和模型由谁来提供。',
    'ways.play.h': '试玩', 'ways.play.for': '今晚就想进到一个故事里，什么都不想装。',
    'ways.play.1': '一个独立的网页。选一个世界：示例编年史、只有设定没有剧情的世界，或者你自己的文件。',
    'ways.play.2': '带上任意 OpenAI 兼容模型的密钥。密钥只留在浏览器里，请求直接发给服务商。',
    'ways.play.3': '用又快又便宜的模型实测：每回合 45–60 秒，约 6 美分。',
    'ways.play.go': '打开 CanonEngine Play', 'ways.play.also': '玩家指南',
    'ways.st.h': '接入', 'ways.st.for': '已经在用 SillyTavern，但长篇一玩就散。',
    'ways.st.1': 'SillyTavern 1.19+ 的扩展。输入框、角色卡、预设都照旧。',
    'ways.st.2': '多出一个时间线窗口，和一个检查面板：世界记着的关于你的一切都在里面。',
    'ways.st.3': '每回合要调用模型好几次，回复不是流式的。不支持群聊。',
    'ways.st.go': '安装扩展', 'ways.st.also': '中文玩家指南',
    'ways.build.h': '开发', 'ways.build.for': '你在做自己的游戏、跑团工具或叙事应用。',
    'ways.build.1': '内核是一个没有依赖的文件，全是纯函数。不需要原作，不需要历史包，不需要聊天记录。',
    'ways.build.2': '数据你自己存，模型你自己调。一个推理步骤是两个函数：一个生成请求，一个检查回答。',
    'ways.build.3': '内核只是世界和它的推理。回合流程和原作时间线属于上面的运行时。',
    'ways.build.go': '阅读内核 API', 'ways.build.also': '该接入哪一层',

    'tech.h': '有语言模型参与，世界要怎么保管？',
    'tech.p': '答案是分工。状态归程序：一本记录的账、从账里算出的世界、回复必须通过的检查。需要理解语言的事归模型，一次只问一件，它的回答要先经过检查才算数。',
    'tech.kernel': '内核', 'tech.kernel.d': '<strong>世界和它的推理。</strong>条目、由条目归并出的状态、查询，以及推理步骤。全是纯函数，不存东西，不调任何东西。不知道原作、玩家，也不知道宿主。',
    'tech.runtime': '运行时', 'tech.runtime.d': '<strong>在这个世界上的一局游戏。</strong>历史包和原作时间线、收束、回合流程（私下起草、审核、关卡、修复）、编辑后的重放、世界中的玩家。',
    'tech.hosts': '宿主', 'tech.hosts.d': '<strong>它在哪里运行。</strong>目前有 SillyTavern 和 CanonEngine Play。宿主提供对话、存储和模型，引擎的其余部分都不知道它是谁。',
    'tech.note': '引入内核并不会得到回合流程或原作时间线：那些属于运行时，而运行时需要一个宿主。',
    'tech.all': '全部技术专题',
    'limits': '<b>代价。</b>保管一个世界不是免费的。一个受管的回合大约要调用模型四到八次，回复被退回时更多；回复是整段到达的，不是流式的。代码检查能限制模型出错的范围，但不能让它对文字的理解变得确定。',

    'foot.line': '叙事世界引擎。AI 执笔故事，CanonEngine 执掌世界。',
    'foot.use': '使用', 'foot.learn': '了解', 'foot.project': '项目',
    'foot.guide': '文档', 'foot.changelog': '更新记录', 'foot.packs': '示例历史包', 'foot.source': 'GitHub 上的源码', 'foot.stguide': 'SillyTavern 指南',
    'foot.legal': '示例编年史是爱好者制作的数据，取自社区维基和游戏数据，各自遵循原有条款（注明处为 CC BY-NC-SA 3.0），见 examples/README.md。CanonEngine 与它们描述的作品没有关联。',
  },
};

export const TEXT = { en: { ...PANELS.en, ...HOME.en }, zh: { ...PANELS.zh, ...HOME.zh } };

const KEY = 'canon-site-lang';
export function detectLang() {
  try { const s = localStorage.getItem(KEY); if (s === 'en' || s === 'zh') return s; } catch { /* storage blocked */ }
  return (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
}
export function saveLang(l) { try { localStorage.setItem(KEY, l); } catch { /* storage blocked */ } }

let current = 'en';
export const lang = () => current;
export function t(key, vars = {}) {
  const s = TEXT[current]?.[key] ?? TEXT.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
export function apply(l, vars = {}) {
  current = l;
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  document.documentElement.dataset.lang = l;
  for (const el of document.querySelectorAll('[data-i18n]')) el.innerHTML = t(el.dataset.i18n, vars);
  for (const el of document.querySelectorAll('[data-i18n-ph]')) el.placeholder = t(el.dataset.i18nPh, vars);
  for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel, vars));
  document.dispatchEvent(new CustomEvent('langchange', { detail: l }));
}
