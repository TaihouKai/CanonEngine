// Reference content, part 3: the queries.
const q = (name, sig, en, zh, example, more = {}) => ({ id: 'query-' + name, group: 'query', name: 'query.' + name, sig, en, zh, example, sample: true, ...more });
export const QUERIES = [
  { id: 'query', group: 'query', title: { en: 'Asking', zh: '提问' },
    en: `<p>Every query takes the state first. Where there is an <code>at</code>, it asks about an earlier time; without it, about now.</p>
<p><b>A question that names what is not there is an error, not "nothing".</b> An unknown entity or event in a query, or an <code>at</code> that is not a whole number, throws <code>EngineError</code> (<code>invalid_input</code>), as entries do. Two queries ask whether something is there: <code>entity</code> and <code>event</code> answer <code>null</code> when it is not. A predicate need not be declared, so one nobody set is simply <code>{ known: false }</code>.</p>
<p><b>An answer is yours.</b> What a query gives is a copy: changing it changes neither the state nor a later answer. The schema a prepared step carries is the one exception that is not copied, and it cannot be changed (it is frozen).</p>`,
    zh: `<p>每个查询的第一个参数都是状态。带 <code>at</code> 的问的是之前某个时刻；不带则问现在。</p>
<p><b>问到不存在的东西是错误，而不是「没有」。</b>查询里出现未知的实体或事件，或者 <code>at</code> 不是整数，都会像条目一样抛出 <code>EngineError</code>（<code>invalid_input</code>）。有两个查询本身就是问「有没有」：<code>entity</code> 和 <code>event</code> 在没有时回答 <code>null</code>。事实种类不必声明，所以没人设过的一项只是 <code>{ known: false }</code>。</p>
<p><b>答案归提问的人。</b>查询给出的是副本：改动它不会改变状态，也不会改变之后的答案。唯一不复制的是推理步骤带着的 schema，它不能被改动（已冻结）。</p>`,
    sample: true,
    example: `let error = null;
try { K.query.fact(s, 'nobody', 'holder'); } catch (e) { error = e.kind + ': ' + e.message; }
return { error, notThere: K.query.entity(s, 'nobody'), neverSet: K.query.fact(s, 'mara', 'mood') };` },

  q('now', 'query.now(s) → number', `<p>The clock, in ticks.</p>`, `<p>当前时钟（刻度）。</p>`, `return K.query.now(s);`),
  q('time', 'query.time(s, at?) → { tick, day, of_day, label, ago, weekday, calendar }',
    `<p>A time as the world's calendar counts it: the day, the ticks into the day, a short label (the one the reasoning steps show a model), and how long ago it is from now in words. <code>weekday</code>: the day of the week it falls on, by name, or <code>null</code> when the <a href="#calendar">calendar</a> has no days of the week. <code>calendar</code> is the calendar in force.</p>`,
    `<p>按世界的历法表示的一个时刻：第几天、这一天里的第几个刻度、一个简短的标签（推理步骤给模型看的就是它）、以及用文字说距现在多久。<code>weekday</code>：这一天是星期几（名称）；<a href="#calendar">历法</a>里没有星期时为 <code>null</code>。<code>calendar</code> 是生效的历法。</p>`,
    `return { now: K.query.time(s), theTheft: K.query.time(s, 1440) };`),
  q('fact', 'query.fact(s, entity, predicate, at?) → { known, value?, since?, until?, entry?, event? | note? }',
    `<p>What a fact is. <code>since</code>: from when; <code>entry</code>: the position (from 1) of the entry that made it so, with <code>event</code> when that is an event or <code>note</code> when it is a <code>facts</code> entry with one; <code>until</code>: when a value that lasts only so long is over by itself.</p>`,
    `<p>某项事实是什么。<code>since</code>：从何时起；<code>entry</code>：造成它的那条条目在账本里的位置（从 1 起），是事件时带 <code>event</code>，是带说明的 <code>facts</code> 条目时带 <code>note</code>；<code>until</code>：只持续一段时间的取值何时自己结束。</p>`,
    `return { now: K.query.fact(s, 'manifest', 'holder'), onDayZero: K.query.fact(s, 'manifest', 'holder', 100) };`),
  q('history', 'query.history(s, entity, predicate) → { at, value?, cleared, until?, entry, event? | note? }[]',
    `<p>Every change of a fact, in order.</p>`, `<p>某项事实的每一次改变，按先后排列。</p>`,
    `return K.query.history(s, 'manifest', 'holder');`),
  q('entity', 'query.entity(s, id, at?) → { id, name, kind, facts: { predicate, value, since }[] } | null',
    `<p>An entity with everything that is so of it now (or at a time). <code>null</code> when there is no such entity.</p>`,
    `<p>一个实体，连同此刻（或某个时刻）关于它成立的全部事实。没有这个实体时为 <code>null</code>。</p>`,
    `return K.query.entity(s, 'manifest');`),
  q('who', 'query.who(s, words) → Id[]',
    `<p>The entities some words mean: a name, an alias, words a <code>name</code> entry bound. One id when it is clear, several when the words are shared, none when they mean nobody known.</p>`,
    `<p>一段说法指的是哪些实体：名字、别名、<code>name</code> 条目绑定过的说法。明确时是一个 id，说法有歧义时是多个，谁也不指时为空。</p>`,
    `return { byAlias: K.query.who(s, 'the dockmaster'), byName: K.query.who(s, 'Old Wen'), unknown: K.query.who(s, 'the harbourmaster') };`),
  q('event', 'query.event(s, id) → { id, title, account, at: { from, to }, actors, affected, places, causes, knownTo } | null',
    `<p>One event. <code>null</code> when there is none of that id. <code>knownTo</code>: <code>'public'</code>, or everyone who has grounds to know of it now: those named, those who did it, and those who came to know of it since. On a <a href="#project">projection</a>: those of the people it was made for; and <code>causes</code> are the ones they know of.</p>`,
    `<p>一个事件。没有这个 id 的事件时为 <code>null</code>。<code>knownTo</code>：<code>'public'</code>，或者此刻有理由知道它的所有人：被指名的、做这件事的、后来得知的。在<a href="#project">投影</a>上：投影所针对的那些人当中知道的；<code>causes</code> 也只有他们知道的那些。</p>`,
    `return K.query.event(s, 'theft');`),
  q('recall', 'query.recall(s, { about?, text?, events?, viewer?, at?, limit? }) → Recalled[]',
    `<p>The events worth bringing up for a scene, most relevant first, each with the reasons it came up (<code>why</code>). It first finds the events that are directly relevant, then follows causes both ways, two steps each:</p>
<ul><li><code>about</code>: the entity is among the event's actors, affected or places, or the event changed a fact of it. <code>why</code> has <code>'about'</code>.</li>
<li><code>text</code>: <b>by the words, not by the meaning.</b> The text is compared with each event's title, account and <code>phrases</code> and with the names of those in it; shared words count (for Chinese: pairs of adjacent characters), rarer words more. For meaning, put who and what is in the scene into <code>about</code>, or give events the <code>phrases</code> they may later be spoken of by. <code>'text'</code>.</li>
<li><code>events</code>: events you ask for by id, such as a grudge's <code>because</code>. <code>'event'</code>.</li>
<li>Their causes (<code>'cause'</code>) and what came of them (<code>'effect'</code>).</li></ul>
<p>With a <code>viewer</code>, the search itself runs on the ledger as that one has grounds to know it at the time asked (<a href="#project"><code>project</code></a>): an event they do not know of is not found, cannot take the place of one they do know among the best matches, and no cause or effect is reached through it. With an <code>at</code> in the past, likewise only what had happened by then.</p>`,
    `<p>与眼前这一幕有关、值得提起的事件，最相关的在前，每个都带着它被想起的理由（<code>why</code>）。先找出直接相关的事件，再沿因果往前往后各走两步：</p>
<ul><li><code>about</code>：该实体是事件的行动者、承受者或地点，或者事件改变了它的某项事实。<code>why</code> 含 <code>'about'</code>。</li>
<li><code>text</code>：<b>按字面，不按意思。</b>把这段文字与每个事件的标题、经过、<code>phrases</code> 以及其中人物的名字比较；共有的词算数（中文按相邻两字），越少见的词分量越重。要按意思找，就把场景里有谁有什么放进 <code>about</code>，或者给事件写上以后可能用来指代它的 <code>phrases</code>。<code>'text'</code>。</li>
<li><code>events</code>：按 id 指定的事件，例如某桩怨恨的 <code>because</code>。<code>'event'</code>。</li>
<li>它们的起因（<code>'cause'</code>）和由它们引出的事（<code>'effect'</code>）。</li></ul>
<p>带 <code>viewer</code> 时，搜索本身就在这个人于所问时刻有理由知道的账本上进行（<a href="#project"><code>project</code></a>）：他不知道的事件不会被找到，不会在最匹配的结果里挤掉他知道的事件，也不会经由它去找起因或后果。<code>at</code> 是过去的时刻时同理，只看那时已经发生的事。</p>`,
    `const brief = (list) => list.map((e) => e.id + ' (' + e.why.join() + ')');
return {
  byWords: brief(K.query.recall(s, { text: 'Who was in the office after midnight?' })),
  whyHarlIsAfterHer: brief(K.query.recall(s, { events: K.query.grudges(s, { holder: 'harl' })[0].because, viewer: 'harl' })),
  whatWenCanSpeakOf: brief(K.query.recall(s, { about: ['mara'], viewer: 'wen' })),
};`),
  q('knowsOf', 'query.knowsOf(s, who, event, at?) → boolean',
    `<p>Whether someone has grounds to know of an event (at a time): it is public or was made public by then, they did it, they were named in <code>knownTo</code>, or they came to know of it by then. This is <a href="#knowing">the one rule</a> every other answer follows.</p>`,
    `<p>某人（在某个时刻）是否有理由知道一个事件：它是公开的或那时已被公开、是此人做的、此人在 <code>knownTo</code> 里、或者此人那时已经得知。这就是其他所有回答都遵循的<a href="#knowing">那一条规则</a>。</p>`,
    `return { mara: K.query.knowsOf(s, 'mara', 'theft'), harlOnDay2: K.query.knowsOf(s, 'harl', 'theft', 2880), harlNow: K.query.knowsOf(s, 'harl', 'theft') };`),
  q('check', 'query.check(s, condition, at?) → { ok, parts: { test, holds, wanted, ok, entry?, event?, note?, why? }[] }',
    `<p>Whether a condition holds now (or at a time), and why, part by part. <b>A condition is data</b>, so a host writes once what must be so for a line to be said, a choice to be offered, a door to open, a scene to start, and asks it here; every answer is computed from the ledger, no model.</p>
<ul><li><code>{ happened: event }</code>: the event is in the ledger.</li>
<li><code>{ knows: who, of: event }</code>: they have reason to know of it (<a href="#query-knowsOf"><code>knowsOf</code></a>). <code>{ knows: who, about: someone, id? }</code>: they know something about that one that is no event (a <code>knows</code> entry in force).</li>
<li><code>{ fact: [entity, predicate], is?, has?, atLeast?, below? }</code>: the fact is known and, when given, has that value, has that member, is at least or below that number.</li>
<li><code>{ settled: marker, happened? }</code>, <code>{ coming: id, due? }</code> (a consequence or grudge in force; <code>due</code>: its time has come), <code>{ related: [a, b] }</code>, <code>{ state: text, of: who }</code>.</li>
<li><code>{ all: [...] }</code>, <code>{ any: [...] }</code>, <code>{ not: condition }</code>.</li></ul>
<p>Every atom is answered, also under an <code>any</code> already met, so a host can show all of them. <code>wanted</code> is false under a <code>not</code>; <code>ok</code> is <code>holds === wanted</code>. An event that is not (yet) in the ledger is a part that does not hold, not an error; an unknown entity, predicate or condition still throws.</p>`,
    `<p>一个条件此刻（或某个时刻）是否成立，以及为什么，逐项说明。<b>条件是数据</b>：宿主把「这句台词能说、这个选项能出现、这扇门能开、这一幕能开始」需要什么写一次，然后在这里问；每个回答都由账本算出，不用模型。</p>
<ul><li><code>{ happened: event }</code>：这个事件在账本里。</li>
<li><code>{ knows: who, of: event }</code>：此人有理由知道它（<a href="#query-knowsOf"><code>knowsOf</code></a>）。<code>{ knows: who, about: someone, id? }</code>：此人知道关于那个人的、不属于事件的某件事（一条生效的 <code>knows</code> 条目）。</li>
<li><code>{ fact: [entity, predicate], is?, has?, atLeast?, below? }</code>：这项事实已知，并且（给出时）取这个值、包含这个成员、不小于或小于这个数。</li>
<li><code>{ settled: marker, happened? }</code>、<code>{ coming: id, due? }</code>（一个仍然有效的后果或怨恨；<code>due</code>：时候已到）、<code>{ related: [a, b] }</code>、<code>{ state: text, of: who }</code>。</li>
<li><code>{ all: [...] }</code>、<code>{ any: [...] }</code>、<code>{ not: condition }</code>。</li></ul>
<p>每一项都会回答，<code>any</code> 已经满足了也一样，宿主可以全部显示出来。在 <code>not</code> 底下 <code>wanted</code> 为 false；<code>ok</code> 就是 <code>holds === wanted</code>。账本里（还）没有的事件只是一项不成立，不是错误；未知的实体、事实种类或条件仍然抛错。</p>`,
    `const accuse = { all: [{ knows: 'harl', of: 'theft' }, { fact: ['manifest', 'holder'], is: 'mara' }, { not: { settled: 'hearing' } }] };
return { now: K.query.check(s, accuse), onDay2: K.query.check(s, accuse, 2880).ok, noSuchEvent: K.query.check(s, { happened: 'shipwreck' }).ok };`),
  q('knowledge', 'query.knowledge(s, { knower?, subject?, at? }) → { id, knower, subject, about, events, since }[]',
    `<p>What people know that is no event, one per thing known (<code>knows</code> entries).</p>`,
    `<p>人们所知道的、不属于事件的内容，每件所知一条（<code>knows</code> 条目）。</p>`,
    `s = K.reduce(world, [...ledger, { type: 'knows', at: 5760, knower: 'harl', subject: 'mara', about: 'She was at his office the night the manifest went.', events: ['theft'] }]);
return K.query.knowledge(s, { knower: 'harl' });`),
  q('grudges', 'query.grudges(s, { holder?, target?, at? }) → { id, holder, target, why, because, since, comes }[]',
    `<p>The grudges held now (or at a time), one per grudge.</p>`, `<p>此刻（或某个时刻）存在的怨恨，每桩一条。</p>`,
    `return K.query.grudges(s, { target: 'mara' });`),
  q('consequences', 'query.consequences(s, { by?, to?, at? }) → ConsequenceView[]',
    `<p>What is still to come, grudges among it, earliest first: <code>{ id, kind: 'consequence' | 'grudge', what, by, to, informs, because, since, comes, lapses?, hostile, met?, came?, away?, free?, yields?, unaware }</code>. <code>by</code>: what any of those named is to do; <code>to</code>: what reaches any of those named; each takes one id or several (a character, the groups they belong to, the place they are in).</p>
<p>Not listed: those settled, those past their <code>lapses</code>, those whose doers are all dead (their <code>alive</code> fact is <code>false</code>). <code>unaware</code>: those of <code>by</code> with no reason, at the time asked, to know of some event it comes of — a consequence with someone there does not stand yet. <code>met</code>: its people have come together for it (written by an entry with <code>met</code>). <code>came</code>, <code>away</code>: who of them has been shown there within its time, and who shown not there (all that was reported, added up). <code>free</code>: those of <code>by</code> whose time it does not take.</p>`,
    `<p>尚未发生的事（怨恨也在其中），最早的在前：<code>{ id, kind: 'consequence' | 'grudge', what, by, to, informs, because, since, comes, lapses?, hostile, met?, came?, away?, free?, yields?, unaware }</code>。<code>by</code>：所列的人里任何一个要去做的；<code>to</code>：会落到所列对象里任何一个头上的；两者都可以给一个或多个 id（一个角色、他所属的团体、他所在的地点）。</p>
<p>不会列出：已了结的、过了 <code>lapses</code> 的、动手的人全都死了的（其 <code>alive</code> 事实为 <code>false</code>）。<code>unaware</code>：<code>by</code> 里那些在所问时刻没有理由知道某个起因的人——只要这里有人，这个后果就还不成立。<code>met</code>：约定的人已经到齐（由带 <code>met</code> 的条目写下）。<code>came</code>、<code>away</code>：其中谁在它的时间内被表明到过、谁被表明不在（历次报告累加的结果）。<code>free</code>：<code>by</code> 里时间不被它占用的人。</p>`,
    `return K.query.consequences(s, { to: ['mara', 'guild'] });`),
  q('outcomes', 'query.outcomes(s, { id?, at? }) → Outcome[]',
    `<p>How what was to come ended, or that it still stands. <code>consequences</code> lists what is in force and drops a thing once its time is over; this stays answerable afterwards, by the thing's <code>id</code> (left out: everything), in the order they began: <code>{ id, comes, lapses?, what, by, to, since, state, at, came, away, free, ended?, movedTo? }</code>. One outcome for each time a thing was set for: moved to another time, the one before is <code>moved</code> and the next begins.</p>
<p><code>state</code>: <code>standing</code> (still to come, or in its time) · <code>met</code> (its people came together for it; final, whatever was said later) · <code>lapsed</code> (its time ran out and they had not) · <code>over</code> (called off or settled before that; <code>ended</code>: how, when said) · <code>moved</code> (<code>movedTo</code>: the new time) · <code>void</code> (all who were to do it, <code>by</code>, were dead before it would have ended: from when the last of them died; a death after its time changes nothing) · said to have met only after its time ran out, it stays <code>lapsed</code>. <code>at</code>: when it came to be so, never the time of asking. <code>came</code>, <code>away</code>, <code>free</code>: as they stood at the end.</p>
<p>This is what the ledger was told and no more, and the lists are your own copies. Someone in neither <code>came</code> nor <code>away</code> was not shown either way: <code>lapsed</code> with both lists empty says that nothing was reported, not that nobody came, and <code>away</code> says someone was elsewhere at some moment, not that they broke their word. Who knows of it is asked of the event written of it (<a href="#query-knowsOf"><code>knowsOf</code></a>). <code>met</code> says its people met, not that anything else they owed each other was done.</p>`,
    `<p>本来要发生的事最后怎样了，或者它仍然成立。<code>consequences</code> 只列出仍然有效的，时间一过就不再列出；这个查询在那之后仍然能回答：按 <code>id</code> 查（不写：全部），按开始的先后排列：<code>{ id, comes, lapses?, what, by, to, since, state, at, came, away, free, ended?, movedTo? }</code>。一件事每定过一个时间就有一条结果：改期之后，之前那条是 <code>moved</code>，新的一条从这里开始。</p>
<p><code>state</code>：<code>standing</code>（还没到，或正在它的时间里）· <code>met</code>（约定的人为它碰了面；这是最终结果，之后再说什么都不变）· <code>lapsed</code>（时间过了，没有碰面）· <code>over</code>（在那之前被取消或了结；<code>ended</code>：写明时给出方式）· <code>moved</code>（<code>movedTo</code>：新的时间）· <code>void</code>（要做这件事的人，即 <code>by</code>，在它本该结束之前都死了：从最后一人死去的时刻算；过期之后才死不改变它）· 过期之后才说「碰了面」，它仍是 <code>lapsed</code>。<code>at</code>：什么时候变成这样的，与查询的时刻无关。<code>came</code>、<code>away</code>、<code>free</code>：结束时的样子。</p>
<p>这里只有账本被告知的内容。既不在 <code>came</code> 也不在 <code>away</code> 里的人，是「没有表明」：<code>lapsed</code> 而两个名单都空，意思是没有人报告过，不是没有人来；<code>away</code> 的意思是此人某一刻在别处，不是此人失约。谁知道这件事，要问为它写下的事件（<a href="#query-knowsOf"><code>knowsOf</code></a>）。<code>met</code> 只说约定的人碰了面，不说他们之间别的义务已经完成。</p>`,
    `s = K.reduce(world, [...ledger,
  { type: 'consequence', at: 5000, id: 'meet', what: 'Mara meets Harl at the quay', by: ['mara'], to: ['harl'], comes: 5100, lapses: 5160 },
  { type: 'consequence', at: 5040, id: 'meet', what: 'Mara meets Harl at the quay', by: ['mara'], to: ['harl'], comes: 6000, lapses: 6060 },
  { type: 'consequence', at: 6010, id: 'meet', what: 'Mara meets Harl at the quay', by: ['mara'], to: ['harl'], comes: 6000, lapses: 6060, came: ['harl'], away: ['mara'] },
  { type: 'time', at: 6200 }]);
return K.query.outcomes(s, { id: 'meet' }).map((o) => o.state + ' at ' + o.at + (o.movedTo ? ' (to ' + o.movedTo + ')' : '') + (o.came.length ? ', came: ' + o.came : '') + (o.away.length ? ', away: ' + o.away : ''));`),
  q('due', 'query.due(s, { by?, to?, at? }) → ConsequenceView[]',
    `<p>Those of <code>consequences</code> whose time has come (<code>comes</code> ≤ the time asked). Ask it before each scene for everyone in it.</p>`,
    `<p><code>consequences</code> 里时候已到的那些（<code>comes</code> ≤ 所问的时刻）。每一幕开始前，为场上的每个人问一次。</p>`,
    `return { today: K.query.due(s, { to: 'mara' }).length, twoDaysOn: K.query.due(s, { to: 'mara', at: 8640 }).map((c) => c.by + ' comes: ' + c.what) };`),
  q('marker', 'query.marker(s, id) → { settled, happened?, at?, by? }',
    `<p>Whether a marker of the world is settled, whether it happened, and when.</p>`, `<p>世界的某个转折点是否已有结果、是否发生了、在什么时候。</p>`,
    `return K.query.marker(s, 'hearing');`),
  q('relation', 'query.relation(s, a, b) → { people, bond, views, together?, ended?, since } | null',
    `<p>How two people stand with each other now: the stage of the definition in force, with what <code>relation</code> entries changed. <code>null</code> when nothing is written of the pair.</p>`,
    `<p>两个人现在的关系：定义里生效的那个阶段，加上 <code>relation</code> 条目带来的改变。这一对没有任何记载时为 <code>null</code>。</p>`,
    `return { pair: K.query.relation(s, 'harl', 'mara'), none: K.query.relation(s, 'wen', 'mara') };`),
  q('relations', 'query.relations(s, of) → RelationView[]',
    `<p>Everyone this person has a relation with now.</p>`, `<p>此人现在与之有关系的所有人。</p>`,
    `return K.query.relations(s, 'mara').map((r) => r.people.join(' & ') + ': ' + r.bond);`),
  q('written', 'query.written(s, id) → { nature?, mind?, style?, abilities, fighting? }',
    `<p>What is written of an entity, as it holds now: the version of its nature in force, how it thinks, how it acts in a confrontation (a <code>style</code> entry stands over the definition), its abilities with their parts.</p>`,
    `<p>写在一个实体上的内容，按此刻生效的样子：生效的那一版性情、怎样思考、在对抗中怎样行事（<code>style</code> 条目盖过定义）、各项能力及其各部分。</p>`,
    `return K.query.written(s, 'harl');`),
  q('ties', 'query.ties(s, id, at?) → { holds, memberOf }',
    `<p>What someone holds and what they belong to: the objects whose <code>holder</code> fact names them, the groups whose <code>members</code> fact has them (and the groups those belong to). The two predicate names are the convention the kernel reads; what an object or a group brings of the setting comes to its holder or member through them.</p>`,
    `<p>某人持有什么、属于什么：<code>holder</code> 事实指向此人的物件，<code>members</code> 事实里有此人的团体（以及这些团体所属的团体）。这两个事实种类的名字是内核认的约定；物件或团体在设定里带来的东西，就是经由它们到达持有者或成员的。</p>`,
    `s = K.reduce(world, [...ledger, { type: 'facts', at: 5800, changes: [{ entity: 'guild', predicate: 'members', add: ['mara'] }] }]);
return K.query.ties(s, 'mara');`),
  q('frames', 'query.frames(s, at?) → { id, name, local, linked, places }[]',
    `<p>The world's time frames, each with its local time now (or at a time of the main clock) and the places in it. Empty when the world has none; see <a href="#frames-def">frames</a> for an example.</p>`,
    `<p>世界的各个时间框，每个带着此刻（或主时钟某个时刻）的当地时间和其中的地点。世界没有时间框时为空；示例见 <a href="#frames-def">frames</a>。</p>`,
    `return K.query.frames(s);`),
  q('place', 'query.place(s, id) → { id, name, within: Id[], contains: Id[] } | null',
    `<p>Where a place lies: the places it is part of, the nearest first (<code>within</code>), and the places that are part of it, at any depth (<code>contains</code>). <code>null</code> when the id is not a place. See <a href="#places-def">places within places</a>.</p>`,
    `<p>一个地点的位置：它所在的各层地点，最近的在前（<code>within</code>），以及位于它之内的所有地点，不论隔了几层（<code>contains</code>）。id 不是地点时为 <code>null</code>。见<a href="#places-def">地点里的地点</a>。</p>`,
    `s = K.reduce(world, [...ledger, { type: 'entity', at: 6000, entity: { id: 'back-room', name: 'the back room', kind: 'place', within: 'office' } }]);
return { room: K.query.place(s, 'back-room'), office: K.query.place(s, 'office'), mara: K.query.place(s, 'mara') };`),
  q('confrontation', 'query.confrontation(s) → { under_way, participants, since?, things }',
    `<p>Whether a confrontation is under way, who is in it, and what of the setting is at work in it that is nobody's own.</p>`,
    `<p>是否有一场对抗正在进行、谁在其中、以及设定里有哪些不属于任何人的东西正在起作用。</p>`,
    `const fight = K.reduce(world, [...ledger, { type: 'confrontation', at: 7300, participants: ['harl', 'mara'] }]);
return { before: K.query.confrontation(s), during: K.query.confrontation(fight) };`),
  q('states', 'query.states(s, of) → { text, count?, since, until?, node? }[]',
    `<p>The states someone is in now (<code>state</code> entries still holding).</p>`, `<p>某人此刻所处的状态（仍然有效的 <code>state</code> 条目）。</p>`,
    `s = K.reduce(world, [...ledger, { type: 'state', at: 5760, who: 'harl', text: 'a cut above the eye', lasts: { ticks: 2880 } }]);
return K.query.states(s, 'harl');`),
  q('links', 'query.links(s, of) → { node, name, label, via?, how? }[]',
    `<p>What someone has of the setting now: their own abilities, what <code>link</code> entries gave them, and what comes through an object they hold or a group they belong to (<code>via</code>, <code>how</code>).</p>`,
    `<p>某人此刻拥有设定里的什么：自己的能力、<code>link</code> 条目给的、以及经由所持物件或所属团体带来的（<code>via</code>、<code>how</code>）。</p>`,
    `s = K.reduce(world, [...ledger, { type: 'link', at: 5760, who: 'harl', node: 'c-brawler', label: 'is' }]);
return K.query.links(s, 'harl');`),
  q('reach', 'query.reach(s, { from, maxDepth?, fullDepth?, chars?, filled?, inward? }) → { nodes, left, chars }',
    `<p>The part of the setting graph that some people and things reach, for a model of your own: the walk <code>judge</code> shows its model, without a confrontation and without a ruling. Between the whole graph (<code>setting</code>) and what one person is linked to directly (<code>links</code>).</p>
<p>From each of <code>from</code> — entities (people, a place, an object) or nodes of the graph themselves — the walk takes what they are linked to (their abilities, what an object they hold or a group they belong to brings, <code>link</code> entries) and the fights they were in, then goes outward along the links between nodes, and takes the precedents of what they have in play. It never goes into another entity: from "magic" it does not reach every mage.</p>
<p><b>Order</b>, which is what the budget keeps first: what the starts are linked to; the precedents that apply as they stand, and the fights two or more of the starts were in together; one step further, and the other precedents; further still; other fights, a few of each start. Within each the starts take turns, so one person's long history does not crowd out another's. Once a node does not fit, it and everything after it is in <code>left</code>.</p>
<p>Each node: <code>{ id, kind, name, owner?, depth, from, through: { from, label }, inward?, caseOf?, full, gist, premise?, text?, parts?, who? }</code>. <code>from</code>: which of your starts reach it. <code>through</code>: what it was reached from (a start or a node) and by which link (<code>label</code> null: the start itself, a fight it was in, or a precedent of that thing). <code>full</code>: <code>text</code> and an ability's <code>parts</code> are there (within <code>fullDepth</code>, or a precedent that applies as it stands); otherwise only the <code>gist</code>.</p>
<p><b>Precedents and fights.</b> A <code>precedent</code> is a ruling: what happened when certain things of the setting met, told of the things and not of the people. It is a case of the concepts, rules and abilities it is linked to (an entity's own ability too), and it comes to anyone who has such a thing in play: a start that is that thing, is linked to it, or has it as an ability of its own. So people the world never wrote get the rulings of what they are. Each comes with <code>caseOf</code>: the things in play here that it is a case of. One all of whose things are in play applies as it stands and comes whole; one of which only some are comes as its gist, as far as this meeting is like it. Of each thing come the few precedents that fit best (the most of their things in play; then those about the thing with the fewest precedents). A <code>fight</code> is the record of a fight of this world's people (<code>who</code>): it comes only with someone who was in it, as part of their history.</p>
<p><b>Against the links</b> (<code>inward</code>): links have a direction, and the walk follows it. Starting from a thing a text names (see <a href="#query-named"><code>named</code></a>), what matters is often on the other side: what depends on it, what is made of it, what counters it. With <code>inward</code>, from a start that is a node the walk also takes the nodes that link <i>to</i> it: one step, each marked <code>inward: true</code> (its <code>through.label</code> is the label of the link from it to the start), after everything reached along the links, and never what belongs to one entity (from "espers" it does not reach every esper's power).</p>`,
    `<p>某些人和物在设定图里够得着的那一部分，供你自己的模型使用：就是 <code>judge</code> 给它的模型看的那一段图，但不需要有对抗，也不做裁定。它介于整张图（<code>setting</code>）和某人直接连着的节点（<code>links</code>）之间。</p>
<p>从 <code>from</code> 里的每一项出发——实体（人、地点、物件）或图里的节点本身——先取它们连着的东西（自己的能力、所持物件或所属团体带来的、<code>link</code> 条目给的）和它们参与过的交手，再沿节点之间的连线向外走，并取它们用得上的那些东西的先例。它不会走进别的实体：从「魔法」不会走到每一个会魔法的人。</p>
<p><b>顺序</b>，也就是预算优先保留什么：起点直接连着的；原样适用的先例，以及两个以上起点一起参与过的交手；再远一步的，以及其余的先例；更远的；其他交手（每个起点各取几条）。每一层里各起点轮流，所以一个人很长的经历不会把另一个人的挤掉。一旦有节点放不下，它和它之后的全部进 <code>left</code>。</p>
<p>每个节点：<code>{ id, kind, name, owner?, depth, from, through: { from, label }, inward?, caseOf?, full, gist, premise?, text?, parts?, who? }</code>。<code>from</code>：你给的起点里哪些够得着它。<code>through</code>：它是从什么（起点或节点）、经哪条连线到达的（<code>label</code> 为 null：起点本身、它参与过的交手，或那样东西的先例）。<code>full</code>：带 <code>text</code> 和能力的 <code>parts</code>（在 <code>fullDepth</code> 之内，或是原样适用的先例）；否则只有 <code>gist</code>。</p>
<p><b>先例和交手记录。</b><code>precedent</code>（先例）是一条裁定：设定里的某些东西碰到一起时发生过什么，讲的是那些东西，不是哪些人。它是它连着的概念、规律、能力（也可以是某个实体自己的能力）的一例，谁用得上这样东西，它就跟着来：起点本身就是那样东西、连着它，或者把它当作自己的能力。所以世界里没写过的人，也能得到他「是什么」所对应的裁定。每条带 <code>caseOf</code>：这里用得上的、它是其一例的东西。它所涉及的东西全都在场的，原样适用，给全文；只有一部分在场的，给概要，仅供参照。每样东西只取最贴切的几条先例（所涉及的东西在场得最多的在前；其次是先例最少的那样东西的）。<code>fight</code>（交手记录）是这个世界的人打过的一场（<code>who</code>）：只跟着参与过它的人来，是他们经历的一部分。</p>
<p><b>逆着连线</b>（<code>inward</code>）：连线有方向，走图只顺着走。从一段文字提到的东西出发时（见 <a href="#query-named"><code>named</code></a>），要紧的往往在另一头：什么依赖它、什么由它构成、什么克制它。给了 <code>inward</code>，从本身是节点的起点出发，还会取连<i>向</i>它的节点：只走一步，各自标 <code>inward: true</code>（它的 <code>through.label</code> 是它连向起点的那条线的标签），排在顺着连线取到的全部之后，并且不取属于某一个实体的东西（从「能力者」不会走到每个能力者的能力）。</p>`,
    `const w = K.createWorld({
  setting: { basis: 'Steel and a few born gifts.',
    nodes: [
      { id: 'r-metal', kind: 'rule', name: 'Metal carries lightning', gist: 'Lightning passes through metal.', text: 'Lightning passes through any metal and into whoever touches it.', source_refs: [] },
      { id: 'c-storm', kind: 'concept', name: 'Storms', gist: 'Lightning comes only from a clouded sky.', text: 'Lightning can be called only under cloud; under a clear sky nothing answers.', source_refs: [] },
    ],
    links: [{ from: 'iron-skin', to: 'r-metal', label: 'is subject to' }, { from: 'r-metal', to: 'c-storm', label: 'depends on' }] },
  entities: [
    { id: 'rook', name: 'Rook', kind: 'person', aspects: { abilities: [{ id: 'iron-skin', name: 'Iron skin', gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', source_refs: [] }] } },
    { id: 'vey', name: 'Vey', kind: 'person' },
  ],
});
const st = K.reduce(w, [{ type: 'link', at: 0, who: 'vey', node: 'c-storm', label: 'has studied' }]);
const brief = (r) => ({ nodes: r.nodes.map((n) => n.id + ' (depth ' + n.depth + ', ' + (n.full ? 'whole' : 'gist') + ', from ' + n.from.join('+') + ', through ' + n.through.from + ')'), left: r.left, chars: r.chars });
return { both: brief(K.query.reach(st, { from: ['rook', 'vey'] })), near: brief(K.query.reach(st, { from: ['rook'], maxDepth: 2, fullDepth: 1 })), tight: brief(K.query.reach(st, { from: ['rook', 'vey'], chars: 160 })) };`,
    { rows: [['from', 'Id[]', 'Where to start: entities or nodes, at least one.', '从哪里出发：实体或节点，至少一个。'],
     ['maxDepth', 'number', 'How far to go. 1: only what the starts are linked to. Default 3.', '走多远。1：只取起点直接连着的。默认 3。'],
     ['fullDepth', 'number', 'Up to which depth a node comes whole. Default 2.', '到哪一层为止节点给全文。默认 2。'],
     ['chars', 'number | null', 'The budget, in characters of the nodes\' texts. Default 9000; null: no bound.', '预算，按节点文字的字符数计。默认 9000；null：不限。'],
     ['filled', 'boolean', 'False: leave out links that are a guess (a <code>link</code> entry with <code>filled</code>). Default true.', 'false：不走靠猜测补上的连线（带 <code>filled</code> 的 <code>link</code> 条目）。默认 true。'],
     ['inward', 'boolean | Id[]', 'Also the nodes that link to a start that is a node: true for every such start, or the starts to do it from. Default false.', '是否还取连向起点（起点本身是节点时）的节点：true 表示每个这样的起点，或给出要这样做的起点。默认 false。']] }),
  q('named', 'query.named(s, { text, owners? }) → { node, name, words }[]',
    `<p>The nodes of the setting graph a text names, in the order of the text, each with the words that name it. This is the first half of reading the setting by what is written; <a href="#query-inPlay"><code>inPlay</code></a> does the whole of it in one step. With <a href="#query-reach"><code>reach</code></a> from these nodes (<code>inward</code>) you can build a reading of your own: the part of the setting a text brings into play: for a narrator, a reviewer or any model of yours, in a fight or not.</p>
<p><b>Code, no model.</b> A node is named when its name stands in the text: a concept, a rule or an ability (precedents, fights and dangers are not named this way: a precedent comes with what it is a case of, or by what a text means, see <a href="#touch"><code>touch</code></a>; a fight and a danger come with the people and places they belong to). A node is named by its other names too (<code>aliases</code>: the words a story uses where the name is one it never writes whole), and a name written "A (B / C)" by any of A, B and C. A name inside a longer name the text also has is not a naming of its own ("lightning" inside "great lightning"); a name in letters must stand as a word; a name of one character, or of two letters, names nothing.</p>
<p><b>What belongs to one entity</b> — its own abilities, what an organization or an object is — counts only when that entity is among <code>owners</code>: give those in the scene and those the text speaks of. "Reflection" names someone's power only where they are.</p>
<p>What a text only describes without naming ("she bends the light around her") is not found: that takes a model. <a href="#touch"><code>touch</code></a> does it for any text; <code>identify</code> tells who and what joins a confrontation.</p>`,
    `<p>一段文字提到了设定图里的哪些节点，按文字里的先后顺序，各带上提到它的原词。这是「按文字取设定」的前一半；<a href="#query-inPlay"><code>inPlay</code></a> 一步做完整件事。想自己组装时，再用 <a href="#query-reach"><code>reach</code></a> 从这些节点出发（带 <code>inward</code>），就得到这段文字牵涉到的那部分设定：给叙述者、审稿者或你自己的任何模型用，不论是不是在对抗里。</p>
<p><b>纯代码，不调用模型。</b>节点的名字出现在文字里，就算被提到：概念、规则或能力（先例和危险不按名字认，它们跟着所属的人和地点来）。节点的别名（<code>aliases</code>：名字本身是故事里不会整个写出来的说法时，故事实际用的词）出现也算；写成「A（B／C）」的名字，A、B、C 任何一个出现都算。被文字里另一个更长的名字包含的名字不单独算（「大雷击」里的「雷击」）；用字母写的名字必须是独立的词；一个字的名字、两个字母的名字不算。</p>
<p><b>属于某一个实体的东西</b>——它自己的能力、一个组织或物件本身——只有当该实体在 <code>owners</code> 里时才算：把在场的人和文字里说到的人给进来。「反射」只有在它的主人在场时才是在说那个人的能力。</p>
<p>文字只描述而没有说出名字的东西（「她让光线绕着自己弯曲」）认不出来，那需要模型。任何文字都可以交给 <a href="#touch"><code>touch</code></a>；对抗里多出来的是谁、是什么，由 <code>identify</code> 来认。</p>`,
    `const w = K.createWorld({
  setting: { basis: 'Steel and a few born gifts.',
    nodes: [
      { id: 'gift', kind: 'concept', name: 'Gift (born power)', gist: 'A power one is born with.', text: 'A power one is born with; nobody has two.', source_refs: [] },
      { id: 'r-two', kind: 'rule', name: 'No second gift', gist: 'A second gift kills.', text: 'Whoever is given a second gift dies of it.', source_refs: [] },
      { id: 'gifted', kind: 'concept', name: 'Gifted', gist: 'One who has a gift.', text: 'One who has a gift.', source_refs: [] },
    ],
    links: [{ from: 'gift', to: 'r-two', label: 'is bound by' }, { from: 'gifted', to: 'gift', label: 'has' }] },
  entities: [
    { id: 'rook', name: 'Rook', kind: 'person', aspects: { abilities: [{ id: 'iron-skin', name: 'Iron skin', gist: 'His skin turns to iron.', text: 'His skin turns to iron: blades do not cut it.', source_refs: [] }] } },
  ],
});
const st = K.reduce(w, []);
const text = 'They say she has a born power. His iron skin held.';
const named = K.query.named(st, { text, owners: ['rook'] });
const around = K.query.reach(st, { from: named.map((n) => n.node), maxDepth: 2, fullDepth: 1, inward: true });
return { named, withoutRook: K.query.named(st, { text }).map((n) => n.node),
  around: around.nodes.map((n) => n.id + (n.inward ? ' (links to ' + n.through.from + ': ' + n.through.label + ')' : n.depth > 1 ? ' (' + n.through.from + ' ' + n.through.label + ')' : ' (named)')) };`,
    { rows: [['text', 'string', 'The text to read.', '要读的文字。'],
     ['owners', 'Id[]', 'The entities in play: what belongs to one of them can be named. Default none.', '在场或被说到的实体：属于它们的东西才可能被提到。默认没有。']] }),
  q('inPlay', 'query.inPlay(s, { texts, owners?, actors?, carried?, touched?, unmeant?, chars?, most? }) → { nodes, named, carried, are, left, chars }',
    `<p>The setting in play for some texts: the whole of reading the setting graph by what is written, as one step. Code, no model. What a narrator or a reviewer is given so that a reply holds to the world's rules, in a fight or out of one.</p>
<p><b>What it takes.</b> The nodes the texts name (as <a href="#query-named"><code>named</code></a> finds them) come whole. What they link to, and what links to them, comes as a gist each. With them goes <b>what the people acting are</b> in this setting — <code>actors</code>, and whoever the texts speak of: the concepts they are linked to, as gists — and the rules those concepts come under. A rule often stands between the thing named and the one who touches it: "one of the gifted who takes a second gift dies of it" hangs off "the gifted", and a text may name only the second gift.</p>
<p><b>What a text means without the name.</b> Names are found by code; what the words mean is not. Give <code>touched</code>, the answer of the <a href="#touch"><code>touch</code></a> step: each of its nodes counts as named, in the order of the text with the names; and its <code>unmeant</code>: nodes whose name stands in the texts with another meaning, which are then not named by them. The story's fights (precedents) are not walked to from a name — which of the many fights that are a case of a thing bear on a text is not in the graph: a precedent comes when it is given as touched.</p>
<p><b>Across turns.</b> A second message in the same place seldom says the name again. Give <code>carried</code>, the answer of <a href="#query-inPlayAfter"><code>inPlayAfter</code></a> for the reading before: those nodes start the reading too, without their names.</p>
<p><b>The numbers are yours.</b> <code>chars</code> is the budget for the nodes' texts; what did not fit is in <code>left</code>. <code>most</code> is how many nodes named or carried the reading starts from: those the texts name first, in the order of the text, then the carried ones, the least idle first. The kernel fixes neither.</p>
<p>Each node: <code>{ id, kind, name, owner?, depth, full, gist, premise?, text?, parts?, tie }</code>. <code>premise</code>, when the node has one, is what must be so for it to hold (see <a href="#setting-def"><code>setting</code></a>): give it to whoever reads the node, with the gist as with the whole text. <code>tie</code> says why it is there: <code>{ how: 'named', words }</code>; <code>{ how: 'meant', words }</code> (given as touched: the words that show it); <code>{ how: 'carried' }</code>; <code>{ how: 'is', who, label }</code> (what <code>who</code> is, by that link); <code>{ how: 'link', from, label, inward? }</code> (reached from <code>from</code>; <code>inward</code>: it links to <code>from</code>). Nothing in play: no nodes, and nothing to give.</p>`,
    `<p>一些文字牵涉到的设定：「按文字取设定图」的整件事，一步做完。纯代码，不调用模型。给叙述者或审稿者，让一段回复守住这个世界的规矩，不管是不是在对抗中。</p>
<p><b>取什么。</b>文字提到的节点（和 <a href="#query-named"><code>named</code></a> 认出的一样）给全文。它们连着的、连向它们的，各给一句概要。一起带上的还有<b>当事人是什么</b>——<code>actors</code>，以及文字里说到的人：他们连着的概念，各给一句——以及这些概念挂着的规律。规律常常夹在被提到的东西和碰它的人之间：「有天赋的人再得一份天赋会死」挂在「有天赋的人」上，而文字里可能只提到那第二份天赋。</p>
<p><b>没写名字、但指的就是它。</b>名字由代码认；话是什么意思，代码认不了。把 <a href="#touch"><code>touch</code></a> 步骤的结果作为 <code>touched</code> 给进来：其中每个节点都按「提到了」处理，和按名字认出的一起按文字里的顺序排；同一步给出的 <code>unmeant</code> 也给进来：名字出现在文字里、却是别的意思的节点，不算被提到。故事里的交手（先例）不会顺着名字带出来——一样东西有很多场交手是它的实例，哪几场和这段文字有关，图里没有写：先例只在作为 touched 给进来时才带上。</p>
<p><b>跨回合。</b>在同一个地方的第二句话很少再说一遍名字。把上一次的 <a href="#query-inPlayAfter"><code>inPlayAfter</code></a> 的结果作为 <code>carried</code> 给进来：这些节点不用名字也作为起点。</p>
<p><b>数字由你定。</b><code>chars</code> 是节点文字的篇幅上限，放不下的在 <code>left</code> 里。<code>most</code> 是最多从几个提到或延续的节点出发：先是文字提到的（按文字里的顺序），再是延续的（最近提过的优先）。内核两样都不写死。</p>
<p>每个节点：<code>{ id, kind, name, owner?, depth, full, gist, premise?, text?, parts?, tie }</code>。节点有 <code>premise</code> 时，那是它成立的前提（见 <a href="#setting-def"><code>setting</code></a>）：把节点交给谁读，就把前提一起交给谁，给概要时也一样。<code>tie</code> 说明它为什么在：<code>{ how: 'named', words }</code>；<code>{ how: 'meant', words }</code>（作为 touched 给进来的：体现它的那句话）；<code>{ how: 'carried' }</code>；<code>{ how: 'is', who, label }</code>（<code>who</code> 是什么，经那条连线）；<code>{ how: 'link', from, label, inward? }</code>（从 <code>from</code> 到达；<code>inward</code>：是它连向 <code>from</code>）。什么都没牵涉到：没有节点，也就什么都不用给。</p>`,
    `const w = K.createWorld({
  setting: { basis: 'Steel and a few born gifts.',
    nodes: [
      { id: 'gift', kind: 'concept', name: 'Gift (born power)', gist: 'A power one is born with.', text: 'A power one is born with; nobody has two.', source_refs: [] },
      { id: 'gifted', kind: 'concept', name: 'Gifted', gist: 'One who has a gift.', text: 'One who has a gift.', source_refs: [] },
      { id: 'r-two', kind: 'rule', name: 'No second gift', aliases: ['second gift'], gist: 'A second gift kills.', text: 'Whoever is given a second gift dies of it.', source_refs: [] },
      { id: 'elixir', kind: 'concept', name: 'Elixir of gifts', aliases: ['elixir'], gist: 'A draught that gives a gift.', text: 'A draught that gives whoever drinks it a gift for a day.', source_refs: [] },
    ],
    links: [{ from: 'gifted', to: 'r-two', label: 'is bound by' }, { from: 'elixir', to: 'gift', label: 'gives' }] },
  entities: [{ id: 'rook', name: 'Rook', kind: 'person' }],
});
const st = K.reduce(w, [{ type: 'link', at: 0, who: 'rook', node: 'gifted', label: 'is' }]);
const brief = (r) => r.nodes.map((n) => n.name + ' (' + (n.full ? 'whole' : 'gist') + '; ' + (n.tie.how === 'named' ? 'named: ' + n.tie.words : n.tie.how === 'carried' ? 'in play since earlier' : n.tie.how === 'is' ? n.tie.who + ' ' + n.tie.label : n.tie.from + ' ' + n.tie.label) + ')');
// Rook drinks: the text names only the elixir, the rule comes with what Rook is
const first = K.query.inPlay(st, { texts: ['I hand Rook the elixir.'] });
// the next message does not say the name
const carried = K.query.inPlayAfter(st, { named: first.named.map((n) => n.node), turns: 3 });
const second = K.query.inPlay(st, { texts: ['He drinks it in one go.'], actors: ['rook'], carried });
return { first: brief(first), carried, second: brief(second), nothing: K.query.inPlay(st, { texts: ['Bread and rain.'], actors: ['rook'] }).nodes };`,
    { rows: [['texts', 'string[]', 'The texts to read: a message, or a message and the reply to it.', '要读的文字：一条消息，或一条消息和对它的回复。'],
     ['owners', 'Id[]', 'The entities in the scene: what belongs to one of them can be named (those the texts speak of count by themselves). Default none.', '在场的实体：属于它们的东西才可能被提到（文字里说到的人自动算上）。默认没有。'],
     ['actors', 'Id[]', 'Those acting whatever the texts say (the one who writes "I"). What they are comes with the reading. Default none.', '不管文字怎么写都在行动的人（写「我」的那个人）。他们是什么会一起带上。默认没有。'],
     ['carried', '{ node, idle }[]', 'What was in play before: the answer of <code>inPlayAfter</code>. Default none.', '之前牵涉到、仍然算数的：<code>inPlayAfter</code> 的结果。默认没有。'],
     ['touched', '{ node, words }[]', 'What the texts bring into play without naming it: the answer of the <code>touch</code> step. Default none.', '文字牵涉到却没写名字的：<code>touch</code> 步骤的结果。默认没有。'],
     ['unmeant', 'Id[]', 'Nodes whose name stands in the texts with another meaning (the same answer): not named by them. Default none.', '名字出现在文字里、却是别的意思的节点（同一步的结果）：不算被提到。默认没有。'],
     ['chars', 'number | null', 'The budget, in characters of the nodes\' texts. Default 2500; null: no bound.', '预算，按节点文字的字符数计。默认 2500；null：不限。'],
     ['most', 'number | null', 'How many nodes named or carried the reading starts from at most. Default null: all.', '最多从几个提到或延续的节点出发。默认 null：全部。']] }),
  q('inPlayAfter', 'query.inPlayAfter(s, { named, carried?, again?, raised?, turns }) → { node, idle }[]',
    `<p>What stays in play after a reply to a reading (<a href="#query-inPlay"><code>inPlay</code></a>): the next reading's <code>carried</code>. Keep the answer with the reply; drop it when the story leaves the scene behind (a jump in time).</p>
<ul><li>What the reading <b>named</b> stays, idle 0.</li>
<li>What it <b>carried</b> stays one reply more idle, and is dropped once <code>turns</code> replies in a row have gone by without anything naming it. A carried node the reply itself names (<code>again</code>) is idle 0 again.</li>
<li>What the reply <b>raised</b> — named in the reply, not in the reading — is in play for the next turn only, unless it is named again: the one who answers is answering what the reply showed.</li></ul>
<p><code>turns</code> is yours to choose; 0 keeps nothing. To find <code>again</code> and <code>raised</code>, read the reply with <a href="#query-named"><code>named</code></a> and compare with the reading's nodes.</p>`,
    `<p>一次取设定（<a href="#query-inPlay"><code>inPlay</code></a>）得到回复之后，什么继续算数：下一次的 <code>carried</code>。把结果和那条回复存在一起；故事离开这一场时（时间跳跃）丢掉它。</p>
<ul><li>这一次<b>提到</b>的留下，idle 为 0。</li>
<li>这一次<b>延续</b>的再多闲置一条回复；连续 <code>turns</code> 条回复里都没有任何文字提到它，就放下。回复自己提到的延续节点（<code>again</code>）重新从 0 算。</li>
<li>回复<b>带出来</b>的——回复里提到、这一次没取的——只在下一回合算数，除非又被提到：接话的人是在回应回复里出现的东西。</li></ul>
<p><code>turns</code> 由你定；0 表示什么都不留。要得到 <code>again</code> 和 <code>raised</code>，用 <a href="#query-named"><code>named</code></a> 读一遍回复，再和这一次取到的节点对比。</p>`,
    `const w = K.createWorld({
  setting: { basis: 'Steel and a few born gifts.',
    nodes: [
      { id: 'gift', kind: 'concept', name: 'Gift', gist: 'A power one is born with.', text: 'A power one is born with; nobody has two.', source_refs: [] },
      { id: 'elixir', kind: 'concept', name: 'Elixir', gist: 'A draught that gives a gift.', text: 'A draught that gives whoever drinks it a gift for a day.', source_refs: [] },
      { id: 'curse', kind: 'concept', name: 'Curse', gist: 'A gift turned on its bearer.', text: 'A gift turned on its bearer.', source_refs: [] },
    ], links: [] },
});
const st = K.reduce(w, []);
const turn1 = K.query.inPlayAfter(st, { named: ['elixir'], turns: 2 });
// a reply that names nothing of it, then one that brings up the curse
const turn2 = K.query.inPlayAfter(st, { named: [], carried: turn1, turns: 2 });
const turn3 = K.query.inPlayAfter(st, { named: [], carried: turn2, raised: ['curse'], turns: 2 });
const turn4 = K.query.inPlayAfter(st, { named: [], carried: turn3, turns: 2 });
return { turn1, turn2, turn3, turn4 };`,
    { rows: [['named', 'Id[]', 'The nodes the reading named.', '这一次提到的节点。'],
     ['carried', '{ node, idle }[]', 'What the reading carried (its <code>carried</code>). Default none.', '这一次延续的（它的 <code>carried</code>）。默认没有。'],
     ['again', 'Id[]', 'Of the nodes of the reading, those the reply itself names. Default none.', '这一次取到的节点里，回复自己提到的。默认没有。'],
     ['raised', 'Id[]', 'Nodes the reply names that were not in the reading. Default none.', '回复提到、但这一次没取的节点。默认没有。'],
     ['turns', 'number', 'For how many replies in a row a thing stays in play without being named.', '一样东西没人再提时，连续几条回复之内仍然算数。']] }),
  q('setting', 'query.setting(s) → { basis, nodes, links }',
    `<p>The setting graph as it stands: the nodes of the definition and every entity's abilities (with <code>owner</code>), and the links between them.</p>`,
    `<p>当前的设定图：定义里的节点和每个实体的能力（带 <code>owner</code>），以及它们之间的连线。</p>`,
    `const g = K.query.setting(s);
return { basis: g.basis, nodes: g.nodes.map((n) => n.id), links: g.links.length };`),
];
