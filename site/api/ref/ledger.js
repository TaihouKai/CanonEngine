// Reference content, part 2: the ledger — reduce and every kind of entry.
const AT = ['at', 'number | { from, to }', 'The story time, in ticks. A time before the clock is allowed (something that comes to light later): what the entry changes holds from that time, and the clock stays where it is.', '故事时间（刻度）。可以早于当前时钟（后来才查明的事）：条目带来的改变从那个时刻起成立，时钟保持不动。'];
export const LEDGER = [
  { id: 'reduce', group: 'ledger', name: 'reduce', sig: 'reduce(world: World, entries: Entry[]) → State',
    en: `<p>Applies the entries in order and gives the state. Throws <code>EngineError</code> (<code>invalid_input</code>) on an entry that names what is not there (an unknown entity, a value that is not of its predicate's type, an event id used twice); the message says which entry.</p>
<p>Reducing is cheap enough to do after every change: the state holds nothing you cannot rebuild.</p>`,
    zh: `<p>按顺序应用条目，得到状态。条目提到了不存在的东西（未知的实体、取值不符合该事实种类的类型、事件 id 重复）时抛出 <code>EngineError</code>（<code>invalid_input</code>），错误信息会指出是哪一条。</p>
<p>归并的开销很小，每次改动后都可以重做：状态里没有任何你无法重建的东西。</p>`,
    sample: true,
    example: `let error = null;
try { K.reduce(world, [...ledger, { type: 'learn', at: 6000, who: ['nobody'], event: 'theft' }]); } catch (e) { error = e.message; }
return { now: K.query.now(s), error };` },

  { id: 'entries', group: 'ledger', title: { en: 'Entries', zh: '条目' },
    en: `<p>Every entry has <code>type</code> and <code>at</code>. Any entry may carry <code>quote</code>: the words of a text it rests on (the entries <code>read</code> gives all do). The ledger does not use it; it is kept with the entry by you.</p>
<p>A <b>change</b> of a fact, used by <code>event</code> and <code>facts</code>, is one of:</p>`,
    zh: `<p>每条条目都有 <code>type</code> 和 <code>at</code>。任何条目都可以带 <code>quote</code>：它所依据的原文（<code>read</code> 给出的条目都带）。账本不使用它，由你随条目一起保存。</p>
<p><code>event</code> 和 <code>facts</code> 里用到的事实<b>改变</b>是下面几种之一：</p>`,
    code: `{ entity, predicate, set: value, lasts?: 'lasting' | { ticks: number } | { marker: id } }
{ entity, predicate, clear: true }
{ entity, predicate, add: [ids], lasts? }     // an entity_set: members joining
{ entity, predicate, drop: [ids], lasts? }    // members leaving
// add / drop change the set as it is at their time: what held only for a while and is over by then is no part of it` },

  { id: 'entry-event', group: 'ledger', name: 'event', sig: "{ type: 'event', at, id?, title, account?, actors?, affected?, places?, changes?, causes?, phrases?, knownTo? }",
    en: `<p>Something happened.</p>`, zh: `<p>发生了一件事。</p>`,
    rows: [AT,
      ['id', 'string', 'Unique. Default <code>e&lt;position in the ledger&gt;</code>.', '唯一。默认 <code>e&lt;在账本中的位置&gt;</code>。'],
      ['title, account', 'string', 'What it is called, and what happened in a few sentences.', '叫什么，以及用几句话说发生了什么。'],
      ['actors, affected, places', 'Id[]', 'Who did it, whom it was done to, where.', '谁做的、对谁做的、在哪里。'],
      ['changes', 'Change[]', 'The facts it changed.', '它改变了哪些事实。'],
      ['causes', 'string[]', 'Ids of earlier events it came of.', '引起它的更早事件的 id。'],
      ['phrases', 'string[]', 'Words it may later be spoken of by ("the night at the office"): <code>recall</code> by text finds it by them.', '以后可能用来指代这件事的说法（「办公室那一夜」）：<code>recall</code> 按文字查找时靠它们。'],
      ['knownTo', "'public' | Id[]", "Who knows of it besides those who did it. Default <code>'public'</code>.", "除了做这件事的人，还有谁知道。默认 <code>'public'</code>（公开）。"],
    ],
    sample: true,
    example: `ledger.push({ type: 'event', at: 5800, id: 'threat', title: 'Harl swears to make Mara pay',
  account: 'On the quay, before his dockhands, Harl swears Mara will pay for the manifest.',
  actors: ['harl'], affected: ['mara'], causes: ['theft'], phrases: ['the oath on the quay'] });
s = K.reduce(world, ledger);
return K.query.event(s, 'threat');` },

  { id: 'entry-facts', group: 'ledger', name: 'facts', sig: "{ type: 'facts', at, changes, note? }",
    en: `<p>Facts changed with no event worth telling: a setup, a correction. <code>note</code> says what it is; answers about the facts carry it.</p>`,
    zh: `<p>事实变了，但没有值得讲述的事件：初始布置、更正。<code>note</code> 说明这是什么；关于这些事实的回答里会带上它。</p>`,
    sample: true,
    example: `ledger.push({ type: 'facts', at: 5800, note: 'the Lightermen take Mara in',
  changes: [{ entity: 'guild', predicate: 'members', add: ['mara'] }, { entity: 'mara', predicate: 'condition', set: 'hungry', lasts: { ticks: 120 } }] });
s = K.reduce(world, ledger);
return { members: K.query.fact(s, 'guild', 'members'), now: K.query.fact(s, 'mara', 'condition'), threeHoursOn: K.query.fact(K.reduce(world, [...ledger, { type: 'time', at: 5980 }]), 'mara', 'condition') };` },

  { id: 'entry-time', group: 'ledger', name: 'time', sig: "{ type: 'time', at }",
    en: `<p>Time passes: the clock goes to <code>at</code>.</p>`, zh: `<p>时间过去了：时钟走到 <code>at</code>。</p>`,
    sample: true,
    example: `return K.query.time(K.reduce(world, [...ledger, { type: 'time', at: 10000 }]));` },

  { id: 'entry-entity', group: 'ledger', name: 'entity', sig: "{ type: 'entity', at, entity: { id, name, kind?, aliases?, description?, within? } }",
    en: `<p>Someone or something the story brought in after the world was defined. From then on it is an entity like any other. A place may say the place it lies <code>within</code> (a place of the world, or one an earlier entry brought in): see <a href="#places-def">places within places</a>.</p>`,
    zh: `<p>世界定义之后，故事里新出现的人或物。从那以后它和其他实体没有区别。地点可以说明自己位于哪个地点之内（<code>within</code>：世界里的地点，或更早的条目带进来的地点）：见<a href="#places-def">地点里的地点</a>。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'entity', at: 6000, entity: { id: 'ives', name: 'Ives', kind: 'person', description: 'A stranger off the morning packet.' } }]);
return K.query.entity(s, 'ives');` },

  { id: 'entry-name', group: 'ledger', name: 'name', sig: "{ type: 'name', at, words, entity, passing?, removed? }",
    en: `<p>Words of the story that mean someone: "the Red Widow" is Mara. <code>query.who</code> resolves them, and so does every step that reads a text.</p>
<ul><li>Stated plainly, the words hold until they are taken away.</li>
<li><code>passing: true</code>: words of the scene — a description a text used ("the woman with the coat"). They are over a scene's length (the calendar's <code>scene</code>) after they were last used for that one, and a later entry may give them to someone else. <code>identify</code> gives its names this way.</li>
<li><code>removed: true</code>: the words do not mean this one (any more). No passing name gives them back; an entry that states them again does.</li></ul>
<p>A name or an alias of the definition always holds.</p>`,
    zh: `<p>故事里用来指某人的说法：「红寡妇」就是 Mara。<code>query.who</code> 负责解析它们，每个读文字的步骤也都用它们。</p>
<ul><li>直接写明的说法一直有效，直到被取消。</li>
<li><code>passing: true</code>：只属于这场戏的说法——文字里用过的一个描述（「那个穿大衣的女人」）。在最后一次用于此人之后，过了一场戏的时间（历法的 <code>scene</code>）就失效；之后的条目也可以把它给别人。<code>identify</code> 给出的名字就是这一种。</li>
<li><code>removed: true</code>：这个说法不（再）指此人。之后任何 passing 的名字都不能把它要回来；只有再次直接写明才行。</li></ul>
<p>定义里的名字和别名始终有效。</p>`,
    sample: true,
    example: `const named = [...ledger,
  { type: 'name', at: 5760, words: 'the woman with the coat', entity: 'mara', passing: true },
  { type: 'name', at: 5760, words: 'the Red Widow', entity: 'mara' }];
const later = [...named, { type: 'time', at: 5760 + 181 }];
return {
  then: K.query.who(K.reduce(world, named), 'the woman with the coat'),
  aSceneLater: K.query.who(K.reduce(world, later), 'the woman with the coat'),
  stated: K.query.who(K.reduce(world, later), 'the Red Widow'),
  takenAway: K.query.who(K.reduce(world, [...later, { type: 'name', at: 6000, words: 'the Red Widow', entity: 'mara', removed: true }]), 'the Red Widow'),
};` },

  { id: 'entry-learn', group: 'ledger', name: 'learn', sig: "{ type: 'learn', at, who: Id[], event }",
    en: `<p>People come to know of an earlier event, from this time on.</p>`, zh: `<p>某些人从这一刻起得知了之前的一个事件。</p>`,
    sample: true,
    example: `return {
  harlOnDay2: K.query.knowsOf(s, 'harl', 'theft', 2880),
  harlNow: K.query.knowsOf(s, 'harl', 'theft'),
  wenNow: K.query.knowsOf(s, 'wen', 'theft'),
};` },

  { id: 'entry-knows', group: 'ledger', name: 'knows', sig: "{ type: 'knows', at, knower, subject, id?, about?, events?, forgotten? }",
    en: `<p>What someone knows about someone or something that is not an event: a secret, an identity, where a thing is hidden, what they are able to do. Each entry is one thing known (<code>id</code>, default <code>k&lt;position&gt;</code>), and a pair may have several; with the <code>id</code> of an earlier one it replaces that one. <code>events</code>: the events it comes from. <code>forgotten: true</code> takes away the one with that <code>id</code>, or without an id everything the knower has about the subject.</p>`,
    zh: `<p>某人对某人或某物的所知，而这所知不是一个事件：一个秘密、一个身份、某物藏在哪里、对方有什么本事。每条条目是一件所知（<code>id</code>，默认 <code>k&lt;位置&gt;</code>），同一对之间可以有好几件；带上之前某条的 <code>id</code> 就替换那一条。<code>events</code>：这件所知来自哪些事件。<code>forgotten: true</code> 去掉该 <code>id</code> 的那一件；不带 id 则去掉此人对该对象的全部所知。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'knows', at: 5760, knower: 'wen', subject: 'mara', about: 'She sleeps in the net loft above the chandlery.', events: ['theft'] }]);
return K.query.knowledge(s, { subject: 'mara' });` },

  { id: 'entry-grudge', group: 'ledger', name: 'grudge', sig: "{ type: 'grudge', at, holder, target, id?, why?, because?, comes?, over? }",
    en: `<p>One person holds something against one other and means to act. <code>because</code>: the events it is held for. <code>comes</code>: the earliest tick they come (default at once). Each entry is a grudge of its own (<code>id</code>, default <code>g&lt;position&gt;</code>); with the <code>id</code> of an earlier one it changes that one. <code>over: true</code> ends the one with that <code>id</code>, or without an id every grudge of the holder against the target.</p>`,
    zh: `<p>一个人对另一个人怀恨在心，并且打算动手。<code>because</code>：因为哪些事件。<code>comes</code>：最早什么时候找上门（默认立刻）。每条条目是一桩独立的怨恨（<code>id</code>，默认 <code>g&lt;位置&gt;</code>）；带上之前某条的 <code>id</code> 就修改那一桩。<code>over: true</code> 了结该 <code>id</code> 的那一桩；不带 id 则了结此人对该对象的全部怨恨。</p>`,
    sample: true,
    example: `const before = K.query.grudges(s, { target: 'mara' });
s = K.reduce(world, [...ledger, { type: 'grudge', at: 7300, holder: 'harl', target: 'mara', over: true }]);
return { before, after: K.query.grudges(s, { target: 'mara' }) };` },

  { id: 'entry-consequence', group: 'ledger', name: 'consequence', sig: "{ type: 'consequence', at, id?, what?, because?, by?, to?, informs?, comes?, lapses?, hostile?, met?, came?, away?, free?, yields?, over? }",
    en: `<p>Something that will happen. You may also write one with no cause at all: something due at a time.</p>`,
    zh: `<p>将要发生的一件事。也可以写一条完全没有起因的：到时候就会发生的事。</p>`,
    rows: [AT,
      ['id', 'string', 'Default <code>c&lt;position&gt;</code>. With the id of an earlier one, the entry changes that one.', '默认 <code>c&lt;位置&gt;</code>。带上之前某条的 id，就是修改那一条。'],
      ['what', 'string', 'What will happen, in words.', '将要发生什么，用文字说。'],
      ['because', 'string[]', 'Ids of the events it comes of.', '它由哪些事件引起（事件 id）。'],
      ['by', 'Id[]', 'Who will do it. Empty: it happens by itself (a poison takes effect, a fire spreads, a term runs out).', '由谁来做。为空：它自己发生（毒性发作、火势蔓延、期限届满）。'],
      ['to', 'Id[]', 'Whom or what it will reach: people, a group, a place. Empty: nobody in particular.', '落到谁或什么头上：人、团体、地点。为空：不针对谁。'],
      ['informs', 'Id[]', 'Who comes to know of its causes when it happens.', '它发生时，谁会因此得知起因。'],
      ['comes, lapses', 'number', 'The earliest time (default at once), and the time from which it no longer comes.', '最早什么时候发生（默认立刻），以及从什么时候起不再发生。'],
      ['hostile', 'boolean', 'Whether it is meant as harm.', '是否意在加害。'],
      ['met', 'boolean', 'Its people have come together for it (an arrangement being kept). It still stands, until it lapses or is settled; it is no longer something anyone failed to come to.', '约定的人已经到齐（约定正在进行）。它仍然成立，直到过期或了结；它不再是谁没有赴的约。'],
      ['came', 'Id[]', 'Who of its people has been where it is for within its time. What was shown, not a verdict: that someone was there says nothing of how long they stayed.', '约定的人里，谁在它的时间内到过约定之处。这是已表明的事实，不是结论：到过不等于一直待到最后。'],
      ['away', 'Id[]', 'Who of its people was shown <b>not</b> to be there within its time: never (a program that watched the whole time), or at some moment of it (seen somewhere else). Someone in neither list: nothing is known of them. Someone in both: they were there, and not for all of it. <code>met</code>, <code>came</code> and <code>away</code> are things that happened and <b>add up</b>: an entry that names one person takes nothing back of what an earlier entry said of the same arrangement at the same time (one moved to another time starts anew). When its time runs out without <code>met</code>, what is written down goes by them: see <a href="#game-arranged">arrangements</a>.', '约定的人里，谁在它的时间内被表明<b>不在</b>那里：从头到尾没去（全程看着的程序），或者其中某个时刻不在（在别处被看到）。两个名单都没有的人：对此人一无所知。两个名单都有的人：到过，但没有全程在。<code>met</code>、<code>came</code>、<code>away</code> 都是已经发生的事，会<b>累加</b>：只写了一个人的条目，不会收回之前的条目对同一约定同一时间说过的话（改到别的时间的约定重新算起）。时间过完而没有 <code>met</code> 时，记下的内容以它们为准：见<a href="#game-arranged">约定</a>。'],
      ['free', 'Id[]', 'Those of <code>by</code> whose time it does not take. What was said stands — it is still an arrangement, comes due and is settled like any other — and it is not where they will be: their day goes on as it would (<a href="#game-days"><code>whereabouts</code></a>, <code>present</code>, <a href="#game-held"><code>held</code></a>, and what else they may undertake for that time). For someone who says yes and does not mean to come, or changes their mind. Left out: as it was. <code>[]</code>: it takes everyone\'s time again. It holds from when it is said: the part of the arrangement\'s time already past stays as it was. It is nobody\'s knowledge but the program\'s: nothing written down of what happened says it.', '<code>by</code> 里那些时间不被它占用的人。说定的事仍然成立——它还是一条约定，照样到时、照样结算——但它不是此人将要去的地方：此人的一天照原样过（<a href="#game-days"><code>whereabouts</code></a>、<code>present</code>、<a href="#game-held"><code>held</code></a>，以及此人那段时间还能答应别的什么）。用于口头答应却不打算去、或者后来改了主意的人。不写：保持原样。<code>[]</code>：重新占用所有人的时间。从写下的那一刻起生效：约定时间里已经过去的部分保持原样。这件事只有程序知道：记下的「发生了什么」里不会出现它。'],
      ['yields', 'boolean', 'It is something of their own that gives way (an errand, a walk they meant to take). Where its time overlaps something else they have undertaken that does not yield, the other has them, and this keeps the rest of its time: it stands and is not given up (<a href="#arrange"><code>arrange</code></a>, <code>whereabouts</code>, <code>held</code> all answer so, with no model). In a game with replies it is also what the program is asked to decide when someone is asked for that hour (<a href="#game-arranged">What people agree to</a>). Left out: as it was.', '这是此人自己的、可以让步的事（一件差事、本来想去散的步）。它的时间与此人答应的另一件不让步的事重叠时，重叠的那段归另一件，它保留其余的时间：它仍然成立，没有被放弃（<a href="#arrange"><code>arrange</code></a>、<code>whereabouts</code>、<code>held</code> 都这样回答，不问模型）。在有回应的游戏里，它也是「有人约此人那个钟点」时交给程序裁决的东西（<a href="#game-arranged">人们答应的事</a>）。不写：保持原样。'],
      ['over', 'boolean', 'With the <code>id</code>: settled — it happened, or it was averted.', '配合 <code>id</code>：已了结——发生了，或者被避免了。'],
    ],
    sample: true,
    example: `ledger.push({ type: 'consequence', at: 5760, id: 'search', what: "Harl's dockhands search the net lofts for the manifest",
  because: ['theft'], by: ['harl'], to: ['mara', 'office'], comes: 6500, lapses: 9000, hostile: true });
s = K.reduce(world, ledger);
return { waiting: K.query.consequences(s).map((c) => c.kind + ': ' + c.what), dueAt7000: K.query.due(s, { to: 'mara', at: 7000 }).map((c) => c.id), pastItsTime: K.query.due(s, { to: 'mara', at: 9500 }).map((c) => c.id) };` },

  { id: 'entry-settle', group: 'ledger', name: 'settle', sig: "{ type: 'settle', at, marker, happened? }",
    en: `<p>A marker of the world is settled: it happened (default), or it was ruled out (<code>happened: false</code>). Values that last until it are over from then on; relation stages from it on hold only when it happened. A later entry for the same marker replaces the earlier one.</p>`,
    zh: `<p>世界的一个转折点有了结果：发生了（默认），或者被排除了（<code>happened: false</code>）。持续到它为止的取值从此结束；从它起的关系阶段只有在它确实发生时才成立。同一个转折点的后一条条目替换前一条。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'settle', at: 9000, marker: 'hearing', happened: false }]);
return K.query.marker(s, 'hearing');` },

  { id: 'entry-relation', group: 'ledger', name: 'relation', sig: "{ type: 'relation', at, people: [a, b], bond?, views?, together?, ended? }",
    en: `<p>How two people stand with each other changes. The parts given replace those parts, the rest stays; forms of address merge form by form (<code>use: 'dropped'</code> ends one).</p>`,
    zh: `<p>两个人之间的关系变了。给出的部分替换原来的那部分，其余不变；称呼按逐个说法合并（<code>use: 'dropped'</code> 表示不再这样叫）。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'relation', at: 5800, people: ['mara', 'harl'], bond: 'open enemies',
  views: [{ who: 'harl', sees: 'the thief who shamed him before his men', address: [{ term: 'that rat', use: 'usually' }] }] }]);
return K.query.relation(s, 'harl', 'mara');` },

  { id: 'entry-confrontation', group: 'ledger', name: 'confrontation', sig: "{ type: 'confrontation', at, participants, over?, things?, ended?, why? }",
    en: `<p>A confrontation is under way with these in it, or (<code>over: true</code>) it is over. A confrontation is a contest whose result depends on one side's abilities against the other's: a fight, a chase, sneaking past a guard. <code>things</code>: nodes of the setting at work in it that are nobody's own (a device running, a danger of the place); <code>ended</code>: those of them that stopped.</p>`,
    zh: `<p>一场对抗正在进行，参与者是这些人；或者（<code>over: true</code>）它结束了。对抗是结果取决于双方本事高下的较量：打斗、追逐、从守卫眼皮底下溜过去。<code>things</code>：正在其中起作用、又不属于任何人的设定节点（一台运转的装置、这地方的某种危险）；<code>ended</code>：其中已经停下来的。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'confrontation', at: 7300, participants: ['harl', 'mara'], things: [{ node: 'r-planks', why: 'it is raining on the quay' }] }]);
return K.query.confrontation(s);` },

  { id: 'entry-state', group: 'ledger', name: 'state', sig: "{ type: 'state', at, who, text, count?, lasts?, removed?, node?, while? }",
    en: `<p>A state someone is in: hurt, bleeding, exhausted, carrying something. The same <code>text</code> again replaces it; <code>removed: true</code> takes it away. <code>count</code>: where it is counted (three arrows left). <code>lasts</code>: <code>'lasting'</code> or <code>{ ticks }</code>. <code>node</code>: what of the setting it brings (holding a sword brings what the sword is in a confrontation). <code>while</code>: a thing at work in the confrontation it lasts as long as.</p>`,
    zh: `<p>某人所处的状态：受伤、流血、力竭、带着某样东西。同样的 <code>text</code> 再写一次就是替换；<code>removed: true</code> 去掉它。<code>count</code>：可计数时的数量（还剩三支箭）。<code>lasts</code>：<code>'lasting'</code> 或 <code>{ ticks }</code>。<code>node</code>：这个状态带来设定里的什么（握着一把剑，就带来这把剑在对抗中意味着的东西）。<code>while</code>：对抗中起作用的某样东西——它在，这个状态就在。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger,
  { type: 'state', at: 7300, who: 'mara', text: 'winded', lasts: { ticks: 20 } },
  { type: 'state', at: 7300, who: 'mara', text: 'a gutting knife in hand', lasts: 'lasting' }]);
return { now: K.query.states(s, 'mara'), halfAnHourOn: K.query.states(K.reduce(world, [...ledger,
  { type: 'state', at: 7300, who: 'mara', text: 'winded', lasts: { ticks: 20 } },
  { type: 'state', at: 7300, who: 'mara', text: 'a gutting knife in hand', lasts: 'lasting' }, { type: 'time', at: 7330 }]), 'mara').map((x) => x.text) };` },

  { id: 'entry-link', group: 'ledger', name: 'link', sig: "{ type: 'link', at, who, node, label, removed?, filled? }",
    en: `<p>What someone has of the setting from now on: a link to a node of the setting graph, with what it is to them (<code>label</code>: "is", "trained in"). <code>removed: true</code>: no longer. <code>filled: true</code>: filled in where the setting says nothing (the <code>fill</code> step) — the lowest source, by which a ruling never stops a stated outcome.</p>`,
    zh: `<p>某人从现在起拥有设定里的什么：连到设定图某个节点的一条线，以及它对此人意味着什么（<code>label</code>：「是」「受过……训练」）。<code>removed: true</code>：不再拥有。<code>filled: true</code>：设定没写、补出来的（<code>fill</code> 步骤）——它是最低一级的依据，裁定不会凭它去拦下写明的结果。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'link', at: 7300, who: 'harl', node: 'c-brawler', label: 'is' }]);
return K.query.links(s, 'harl');` },

  { id: 'entry-style', group: 'ledger', name: 'style', sig: "{ type: 'style', at, who, style: { start, force, response, limit, stop }, filled? }",
    en: `<p>How someone acts in a confrontation from now on, a sentence each: when they start one, how much force they use, what they do when attacked, what they would risk their life for, when they stop. It stands over what the definition writes (<code>aspects.combat_style</code>). <code>filled</code>: as for <code>link</code>.</p>`,
    zh: `<p>某人从现在起在对抗中怎样行事，每项一句话：什么时候动手、用多大的力、被攻击时怎么做、愿意为什么拼命、什么时候停手。它盖过定义里写的（<code>aspects.combat_style</code>）。<code>filled</code>：含义同 <code>link</code>。</p>`,
    sample: true,
    example: `s = K.reduce(world, [...ledger, { type: 'style', at: 7300, who: 'mara',
  style: { start: 'only when cornered', force: 'enough to get away', response: 'slips aside and runs', limit: 'nothing she can carry', stop: 'the moment there is a way out' } }]);
return K.query.written(s, 'mara').style;` },

  { id: 'entry-saw', group: 'ledger', name: 'saw', sig: "{ type: 'saw', at, who: Id[], node, part? }",
    en: `<p>People saw an ability (or one part of it) used: they know it from then on. It matters for abilities that are not public: <code>judge</code> shows each side only what it knows of the other's.</p>`,
    zh: `<p>某些人看见了一项能力（或它的某一部分）被使用：从此他们知道它。这对不公开的能力有意义：<code>judge</code> 只把一方所知道的对方能力给它看。</p>`,
    code: `{ type: 'saw', at: 7300, who: ['harl'], node: 'quick-hands', part: 'effect' }` },
];
