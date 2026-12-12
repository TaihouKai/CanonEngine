// Reference content, part 3: the queries.
const q = (name, sig, en, zh, example, more = {}) => ({ id: 'query-' + name, group: 'query', name: 'query.' + name, sig, en, zh, example, sample: true, ...more });
export const QUERIES = [
  { id: 'query', group: 'query', title: { en: 'Asking', zh: '提问' },
    en: `<p>Every query takes the state first. Where there is an <code>at</code>, it asks about an earlier time; without it, about now.</p>
<p><b>A question that names what is not there is an error, not "nothing".</b> An unknown entity or event in a query, or an <code>at</code> that is not a whole number, throws <code>EngineError</code> (<code>invalid_input</code>), as entries do. Two queries ask whether something is there: <code>entity</code> and <code>event</code> answer <code>null</code> when it is not. A predicate need not be declared, so one nobody set is simply <code>{ known: false }</code>.</p>`,
    zh: `<p>每个查询的第一个参数都是状态。带 <code>at</code> 的问的是之前某个时刻；不带则问现在。</p>
<p><b>问到不存在的东西是错误，而不是「没有」。</b>查询里出现未知的实体或事件，或者 <code>at</code> 不是整数，都会像条目一样抛出 <code>EngineError</code>（<code>invalid_input</code>）。有两个查询本身就是问「有没有」：<code>entity</code> 和 <code>event</code> 在没有时回答 <code>null</code>。事实种类不必声明，所以没人设过的一项只是 <code>{ known: false }</code>。</p>`,
    sample: true,
    example: `let error = null;
try { K.query.fact(s, 'nobody', 'holder'); } catch (e) { error = e.kind + ': ' + e.message; }
return { error, notThere: K.query.entity(s, 'nobody'), neverSet: K.query.fact(s, 'mara', 'mood') };` },

  q('now', 'query.now(s) → number', `<p>The clock, in ticks.</p>`, `<p>当前时钟（刻度）。</p>`, `return K.query.now(s);`),
  q('time', 'query.time(s, at?) → { tick, day, of_day, label, ago, calendar }',
    `<p>A time as the world's calendar counts it: the day, the ticks into the day, a short label (the one the reasoning steps show a model), and how long ago it is from now in words. <code>calendar</code> is the calendar in force.</p>`,
    `<p>按世界的历法表示的一个时刻：第几天、这一天里的第几个刻度、一个简短的标签（推理步骤给模型看的就是它）、以及用文字说距现在多久。<code>calendar</code> 是生效的历法。</p>`,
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
    `<p>One event. <code>null</code> when there is none of that id.</p>`, `<p>一个事件。没有这个 id 的事件时为 <code>null</code>。</p>`,
    `return K.query.event(s, 'theft');`),
  q('recall', 'query.recall(s, { about?, text?, events?, viewer?, at?, limit? }) → Recalled[]',
    `<p>The events worth bringing up for a scene, most relevant first, each with the reasons it came up (<code>why</code>). It first finds the events that are directly relevant, then follows causes both ways, two steps each:</p>
<ul><li><code>about</code>: the entity is among the event's actors, affected or places, or the event changed a fact of it. <code>why</code> has <code>'about'</code>.</li>
<li><code>text</code>: <b>by the words, not by the meaning.</b> The text is compared with each event's title, account and <code>phrases</code> and with the names of those in it; shared words count (for Chinese: pairs of adjacent characters), rarer words more. For meaning, put who and what is in the scene into <code>about</code>, or give events the <code>phrases</code> they may later be spoken of by. <code>'text'</code>.</li>
<li><code>events</code>: events you ask for by id, such as a grudge's <code>because</code>. <code>'event'</code>.</li>
<li>Their causes (<code>'cause'</code>) and what came of them (<code>'effect'</code>).</li></ul>
<p>With a <code>viewer</code>, each is given only if that one has reason to know of it at the time asked.</p>`,
    `<p>与眼前这一幕有关、值得提起的事件，最相关的在前，每个都带着它被想起的理由（<code>why</code>）。先找出直接相关的事件，再沿因果往前往后各走两步：</p>
<ul><li><code>about</code>：该实体是事件的行动者、承受者或地点，或者事件改变了它的某项事实。<code>why</code> 含 <code>'about'</code>。</li>
<li><code>text</code>：<b>按字面，不按意思。</b>把这段文字与每个事件的标题、经过、<code>phrases</code> 以及其中人物的名字比较；共有的词算数（中文按相邻两字），越少见的词分量越重。要按意思找，就把场景里有谁有什么放进 <code>about</code>，或者给事件写上以后可能用来指代它的 <code>phrases</code>。<code>'text'</code>。</li>
<li><code>events</code>：按 id 指定的事件，例如某桩怨恨的 <code>because</code>。<code>'event'</code>。</li>
<li>它们的起因（<code>'cause'</code>）和由它们引出的事（<code>'effect'</code>）。</li></ul>
<p>带 <code>viewer</code> 时，每个事件只有在这个人于所问时刻有理由知道它的情况下才给出。</p>`,
    `const brief = (list) => list.map((e) => e.id + ' (' + e.why.join() + ')');
return {
  byWords: brief(K.query.recall(s, { text: 'Who was in the office after midnight?' })),
  whyHarlIsAfterHer: brief(K.query.recall(s, { events: K.query.grudges(s, { holder: 'harl' })[0].because, viewer: 'harl' })),
  whatWenCanSpeakOf: brief(K.query.recall(s, { about: ['mara'], viewer: 'wen' })),
};`),
  q('knowsOf', 'query.knowsOf(s, who, event, at?) → boolean',
    `<p>Whether someone has reason to know of an event (at a time): it is public, they did it, they were named in <code>knownTo</code>, or they learned of it.</p>`,
    `<p>某人（在某个时刻）是否有理由知道一个事件：它是公开的、是此人做的、此人在 <code>knownTo</code> 里、或者此人后来得知了。</p>`,
    `return { mara: K.query.knowsOf(s, 'mara', 'theft'), harlOnDay2: K.query.knowsOf(s, 'harl', 'theft', 2880), harlNow: K.query.knowsOf(s, 'harl', 'theft') };`),
  q('knowledge', 'query.knowledge(s, { knower?, subject?, at? }) → { id, knower, subject, about, events, since }[]',
    `<p>What people know that is no event, one per thing known (<code>knows</code> entries).</p>`,
    `<p>人们所知道的、不属于事件的内容，每件所知一条（<code>knows</code> 条目）。</p>`,
    `s = K.reduce(world, [...ledger, { type: 'knows', at: 5760, knower: 'harl', subject: 'mara', about: 'She was at his office the night the manifest went.', events: ['theft'] }]);
return K.query.knowledge(s, { knower: 'harl' });`),
  q('grudges', 'query.grudges(s, { holder?, target?, at? }) → { id, holder, target, why, because, since, comes }[]',
    `<p>The grudges held now (or at a time), one per grudge.</p>`, `<p>此刻（或某个时刻）存在的怨恨，每桩一条。</p>`,
    `return K.query.grudges(s, { target: 'mara' });`),
  q('consequences', 'query.consequences(s, { by?, to?, at? }) → ConsequenceView[]',
    `<p>What is still to come, grudges among it, earliest first: <code>{ id, kind: 'consequence' | 'grudge', what, by, to, informs, because, since, comes, lapses?, hostile, unaware }</code>. <code>by</code>: what any of those named is to do; <code>to</code>: what reaches any of those named; each takes one id or several (a character, the groups they belong to, the place they are in).</p>
<p>Not listed: those settled, those past their <code>lapses</code>, those whose doers are all dead (their <code>alive</code> fact is <code>false</code>). <code>unaware</code>: those of <code>by</code> with no reason, at the time asked, to know of some event it comes of — a consequence with someone there does not stand yet.</p>`,
    `<p>尚未发生的事（怨恨也在其中），最早的在前：<code>{ id, kind: 'consequence' | 'grudge', what, by, to, informs, because, since, comes, lapses?, hostile, unaware }</code>。<code>by</code>：所列的人里任何一个要去做的；<code>to</code>：会落到所列对象里任何一个头上的；两者都可以给一个或多个 id（一个角色、他所属的团体、他所在的地点）。</p>
<p>不会列出：已了结的、过了 <code>lapses</code> 的、动手的人全都死了的（其 <code>alive</code> 事实为 <code>false</code>）。<code>unaware</code>：<code>by</code> 里那些在所问时刻没有理由知道某个起因的人——只要这里有人，这个后果就还不成立。</p>`,
    `return K.query.consequences(s, { to: ['mara', 'guild'] });`),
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
  q('setting', 'query.setting(s) → { basis, nodes, links }',
    `<p>The setting graph as it stands: the nodes of the definition and every entity's abilities (with <code>owner</code>), and the links between them.</p>`,
    `<p>当前的设定图：定义里的节点和每个实体的能力（带 <code>owner</code>），以及它们之间的连线。</p>`,
    `const g = K.query.setting(s);
return { basis: g.basis, nodes: g.nodes.map((n) => n.id), links: g.links.length };`),
];
