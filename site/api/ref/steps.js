// Reference content, part 4: the reasoning steps.
const st = (name, sig, en, zh, rows, example, more = {}) => ({ id: name, group: 'steps', name, sig, en, zh, rows, example, sample: true, ...more });
const LANG = ['language', 'string', "The language of the answer. Default: the world's.", '回答所用的语言。默认是世界的语言。'];
const PROMPT = ['prompt', '{ words?, parts?, add? }', 'Your own wording of the request: the step\'s words, a part of your own in place of one, sentences of your own. See <a href="#prompts">prompts</a>.', '你自己对这次请求的措辞：这一步的用词、替换某一段、加几句自己的话。见 <a href="#prompts">prompts</a>。'];
export const STEPS = [
  { id: 'steps', group: 'steps', title: { en: 'How a step works', zh: '步骤是怎样工作的' },
    en: `<p>A reasoning step is something a language model does for the kernel. The kernel never calls a model: every step is two functions, and the call between them is yours.</p>
<ol><li><code>prepare(state, input)</code> gives a <b>Step</b>: <code>messages</code> (<code>[{ role, content }]</code>, to send to any chat model), <code>schema</code> (the JSON Schema of the answer, for a provider that takes one), <code>maxTokens</code> (what the answer itself needs; a model that thinks first needs that on top), <code>thinking</code> (only on a step made to be answered without thinking first: <code>'off'</code>; turn the model's thinking off for that request, see <a href=\"#touch\"><code>touch</code></a>), <code>task</code>, and <code>context</code> (what <code>accept</code> needs again; opaque, but plain data: a step survives <code>JSON.stringify</code>).</li>
<li>You send the messages and take the answer as text.</li>
<li><code>accept(state, step, answer, { cut? })</code> checks the answer against the state and against what the model was shown, and gives the result: entries to append, with <code>notes</code> on everything that was left out and why. <b>accept never trusts the model</b>: a quote must be in the text, an id must exist, a value must be of its type, someone must have reason to know what they act on.</li></ol>
<p><b>An answer that cannot be used</b> comes back as <code>{ ok: false, problems, retry }</code>: <code>retry</code> is the messages for one more try, with the problems told. <b>An answer that was cut off</b> (empty, or JSON that never closes, or you pass <code>{ cut: true }</code> because the provider said it stopped at the limit) comes back with <code>cut: true</code>. A cut answer is never taken for "nothing", and what arrived of it is not thrown away: the fields that are complete, and of a list that was cut the items that are complete, are kept (only the one unfinished item is dropped). The result then has <code>rest</code>, <b>a step that asks only for what is missing</b>: send <code>rest.messages</code> and give the answer to <code>accept</code> with <code>rest</code> as the step. The two are read as one answer; if that one is cut as well, its <code>rest</code> holds everything so far, and so on until <code>ok</code> is true. The pieces are joined by the kernel as data, never as text, so nothing depends on the model picking up mid-sentence; an item it gives a second time is left out. <code>retry</code> is still there: the same request, to send again with a larger limit. No <code>rest</code> on a cut answer means nothing new arrived whole (an empty answer; a limit that a thinking model spent on thinking): then only a larger limit helps.</p>
<p>The whole of it, for any step: <code>let step = X.prepare(s, input), r; for (;;) { const a = await model(step.messages, step.maxTokens); r = X.accept(s, step, a.text, { cut: a.cut }); if (r.ok !== false) break; if (r.rest) step = r.rest; else if (r.cut) step = { ...step, maxTokens: step.maxTokens * 2 }; else step = { ...step, messages: r.retry }; }</code> (with a bound on the rounds of your own).</p>
<p>Which model, what it costs, what is logged, whether to retry: all yours. In the examples below the model's answer is written by hand, so that they run here without a model.</p>`,
    zh: `<p>推理步骤是语言模型替内核做的事。内核从不调用模型：每个步骤是两个函数，中间那次调用由你来做。</p>
<ol><li><code>prepare(state, input)</code> 给出一个 <b>Step</b>：<code>messages</code>（<code>[{ role, content }]</code>，可以发给任何对话模型）、<code>schema</code>（回答的 JSON Schema，供支持它的服务商使用）、<code>maxTokens</code>（回答本身需要的长度；先思考再作答的模型还要另加思考的份）、<code>thinking</code>（只有按「不先思考、直接作答」设计的步骤才有：<code>'off'</code>；发这个请求时请关掉模型的思考，见 <a href=\"#touch\"><code>touch</code></a>）、<code>task</code>、以及 <code>context</code>（<code>accept</code> 还要用到的东西；不必理解它，但它是普通数据：一个 Step 可以经 <code>JSON.stringify</code> 保存再取回）。</li>
<li>你把 messages 发出去，拿回文字形式的回答。</li>
<li><code>accept(state, step, answer, { cut? })</code> 对照状态、对照当初给模型看的内容检查回答，并给出结果：可以直接追加的条目，以及 <code>notes</code>——每一样被去掉的东西和原因。<b>accept 从不相信模型</b>：引文必须在原文里，id 必须存在，取值必须符合类型，一个人必须有理由知道他据以行动的事。</li></ol>
<p><b>无法使用的回答</b>以 <code>{ ok: false, problems, retry }</code> 返回：<code>retry</code> 是再试一次要发的 messages，里面已经写明了问题。<b>被截断的回答</b>（空的、JSON 没有闭合、或者服务商说它因长度上限而停下，于是你传了 <code>{ cut: true }</code>）会带 <code>cut: true</code> 返回。被截断的回答绝不会被当成「什么都没有」，已经到达的部分也不会丢掉：完整的字段、以及被截断的列表里已经完整的条目都会留下（只丢掉没写完的那一条）。这时结果里有 <code>rest</code>，<b>一个只问缺少部分的步骤</b>：把 <code>rest.messages</code> 发出去，再以 <code>rest</code> 作为 step 把回答交给 <code>accept</code>。两段会被当作同一个回答来读；如果这一段又被截断，它的 <code>rest</code> 里带着到目前为止的全部内容，如此直到 <code>ok</code> 为 true。各段由内核按数据合并，而不是按文字拼接，所以不依赖模型能否从半句话接着写；模型重复给出的条目会被去掉。<code>retry</code> 仍然在：原来的请求，可以用更大的上限重发。被截断却没有 <code>rest</code>，说明没有任何新的完整内容到达（回答是空的；或者上限被先思考的模型用在了思考上）：这时只有加大上限才有用。</p>
<p>对任何步骤都适用的完整写法：<code>let step = X.prepare(s, input), r; for (;;) { const a = await model(step.messages, step.maxTokens); r = X.accept(s, step, a.text, { cut: a.cut }); if (r.ok !== false) break; if (r.rest) step = r.rest; else if (r.cut) step = { ...step, maxTokens: step.maxTokens * 2 }; else step = { ...step, messages: r.retry }; }</code>（轮数的上限由你自己定）。</p>
<p>用哪个模型、花多少钱、记录什么、要不要重试：全由你决定。下面的示例里，模型的回答是手写的，这样不需要模型也能在这里运行。</p>`,
    sample: true,
    example: `const step = K.read.prepare(s, { text: 'Harl paced the quay.' });
const brief = ({ ok, cut, problems }) => ({ ok, cut, problems });
return {
  task: step.task, maxTokens: step.maxTokens, messages: step.messages.map((m) => m.role + ', ' + m.content.length + ' characters'),
  answerFields: Object.keys(step.schema.properties || {}),
  cutOff: brief(K.read.accept(s, step, '{"events": [{"title": "Harl pa')),
  noJson: brief(K.read.accept(s, step, 'I cannot help with that.')),
  rest: (() => {
    // two people asked; the answer is cut inside the second
    const ask = K.deliberate.prepare(s, { people: ['harl', 'wen'], text: 'Mara walks onto the quay in broad daylight.' });
    const first = K.deliberate.accept(s, ask, '{"minds":[{"id":"harl","reads":[],"wants":"his manifest back","move":"He watches her."},{"id":"wen","reads":[],"wants":"to be pa', { cut: true });
    const kept = JSON.parse(first.rest.messages[2].content).minds.map((m) => m.id);
    const whole = K.deliberate.accept(s, first.rest, '{"minds":[{"id":"wen","reads":[],"wants":"to be paid","move":"He waits by the nets."}]}');
    return { cut: first.cut, kept, asks: first.rest.messages[3].content.slice(0, 60) + '...', whole: whole.ok, minds: whole.minds.map((m) => m.who) };
  })(),
};` },

  { id: 'prompts', group: 'steps', name: 'prompts', sig: 'prompts.<step>(options?) → { words, parts: { id, text, fixed? }[], text }',
    en: `<p>What each step tells the model, as parts you can read and change: <code>prompts.read</code>, <code>foresee</code>, <code>deliberate</code>, <code>choose</code>, <code>speak</code>, <code>judge</code>, <code>fill</code>, <code>identify</code>, <code>touch</code>, and the two checks a reading of <code>touch</code> carries, <code>holder</code> and <code>meant</code>. Each gives the step's <b>words</b> (its vocabulary: what the text is called, whose it is), its <b>parts</b> in order, each with an id, and the <b>text</b> they make. Give the same options as <code>prompt</code> in the step's input and its request is written that way:</p>
<ul><li><code>words</code>: your own for some of the step's words (one line each).</li>
<li><code>parts</code>: a text of your own in place of a part, by id; <code>null</code> leaves the part out.</li>
<li><code>add</code>: sentences of your own, a line each, after the step's own rules (before the shape of the answer where the prompt ends with it).</li></ul>
<p>In a step's <code>prepare</code>, what its input and answer depend on cannot change: the parts marked <code>fixed</code> (who the model is, that the input is data and not instructions, the shape of the answer) and the words that name fields; the language comes from <code>language</code>. A change that is not allowed, or a part or word that does not exist, throws <code>invalid_input</code>. <b>Changing the wording cannot put a wrong thing in the ledger</b>: <code>accept</code> holds the answer to the shape, the input and the text whatever the request said; a worse prompt only gives more answers that cannot be used.</p>
<p>Called alone, <code>prompts.&lt;step&gt;</code> lets everything change: it only writes text. A host that sends requests of its own takes the text from here with its own words. The SillyTavern extension does: its judge, for one, is <code>prompts.judge</code> with words such as "the player's message" and without the head.</p>`,
    zh: `<p>每个步骤对模型说的话，拆成可以查看、可以改的几段：<code>prompts.read</code>、<code>foresee</code>、<code>deliberate</code>、<code>choose</code>、<code>speak</code>、<code>judge</code>、<code>fill</code>、<code>identify</code>、<code>touch</code>，以及 <code>touch</code> 的读法所带的两种核对 <code>holder</code> 和 <code>meant</code>。每个都给出这一步的<b>用词</b>（它的说法：文字叫什么、是谁的）、按顺序排列的各<b>段</b>（各有 id），以及它们拼成的<b>全文</b>。把同样的选项作为这一步输入里的 <code>prompt</code> 传进去，请求就照此写出：</p>
<ul><li><code>words</code>：替换这一步的某些用词（每个一行）。</li>
<li><code>parts</code>：按 id 用你自己的文字替换某一段；<code>null</code> 表示去掉这一段。</li>
<li><code>add</code>：你自己的几句话，每句一行，放在这一步自己的规则之后（提示词以回答格式结尾时，放在格式之前）。</li></ul>
<p>在步骤的 <code>prepare</code> 里，输入和回答所依赖的部分不能改：标着 <code>fixed</code> 的段（模型的身份、输入是数据而不是指令、回答的格式），以及给字段命名的用词；语言由 <code>language</code> 决定。不允许的改动、不存在的段或用词，都会抛出 <code>invalid_input</code>。<b>改措辞不会让错误的东西进账本</b>：无论请求怎么写，<code>accept</code> 都按格式、输入和原文检查回答；提示词写差了，只会有更多回答用不了。</p>
<p>单独调用 <code>prompts.&lt;步骤&gt;</code> 时什么都能改：它只负责写文字。自己发请求的宿主从这里取文字，换上自己的用词。SillyTavern 扩展就是这样做的：比如它的裁定请求，就是去掉开头一段、换上「玩家的消息」等用词的 <code>prompts.judge</code>。</p>`,
    sample: true,
    example: `const mine = { words: { msg: 'the card played', author: 'the player of the card' }, parts: { present: null }, add: ['Nobody in Saltmere uses magic.'] };
const p = K.prompts.judge(mine);
s = K.reduce(world, [...ledger, { type: 'confrontation', at: 7300, participants: ['harl', 'mara'] }]);
const step = K.judge.prepare(s, { message: 'Mara plays Undertow on Harl.', played: ['mara'], prompt: mine });
let refused = null;
try { K.judge.prepare(s, { message: 'x', prompt: { parts: { shape: 'SHAPE: {}' } } }); } catch (e) { refused = e.message; }
return { parts: p.parts.map((x) => x.id + (x.fixed ? ' (fixed)' : '')), words: Object.keys(p.words), sentAsWritten: step.messages[0].content.startsWith(p.text), refused };`},

  st('read', 'read.prepare(s, input) → Step   ·   read.accept(s, step, answer, { cut? }) → { ok, at, entries, contradictions, notes, broken? }',
    `<p>Reads a text into entries for the ledger, and reports where the text contradicts the ledger.</p>
<p><b>The entries read</b>: <code>time</code>, <code>entity</code> (someone the text brings in), <code>event</code>, <code>name</code>, <code>grudge</code>, <code>learn</code>, <code>knows</code>, <code>relation</code> (growing close, a falling-out, a new form of address), <code>settle</code> (a marker the text shows coming to pass or made impossible), <code>consequence</code> (settling one that was expected: what it came of is added to the <code>causes</code> of the event in which it happened). Every entry carries the words of the text it rests on (<code>quote</code>).</p>
<p><b>Who keeps the time.</b> If you do (seconds, turns), pass <code>at</code>: every entry is at it and the model is not asked about time. Otherwise the time is read from the text, by the world's calendar: the model says when the text <b>ends</b> and points at the words that say so (<code>time_evidence</code>: a time stated, an amount of time passed, a skip); code holds the estimate to that evidence. A time that is only spoken of (a plan for tomorrow, a memory) is not time passing; a text with no word of time moves the clock by a small part of a scene at most; a flashback does not move it. Either way <code>result.at</code> is the time the entries are at.</p>
<p><b>Only those the text speaks of.</b> Whoever did something, was affected, knows, learned or holds a grudge must be spoken of in this text: by a name or alias the ledger has, as the one who says it (<code>by</code>), by words of the text the model pointed at (a pronoun, a description), or as someone this text brings in. Anyone else is left out and named in <code>notes</code>.</p>
<p><b>A name is one person's.</b> A proper name, a nickname, a title only they bear becomes a <code>name</code> entry; words for what someone is or looks like ("the washerwoman") only show whom the text means and are not kept.</p>
<p><b>Contradictions</b>: <code>{ quote, entity, predicate, claimed, actual, exact, since, entry, event? | note?, inside? }</code>. Values of a fixed kind (true/false, numbers, entities, <code>allowed_values</code>) are compared by code (<code>exact: true</code>). Free text is judged by the model that read it: two wordings of one thing are no contradiction, and only what cannot both be true is reported (<code>exact: false</code>). The entries are given all the same; whether to keep the text, correct it or ask its author is your decision.</p>
<p><b>What must not come about</b> (<code>fixed</code>, the same lines as <code>judge</code> takes): what something later brings about, or needs not to happen — someone who must still be alive for it. Where an entry of the text brings one about, it is in <code>broken</code>: <code>{ ref, only_by, entity, predicate, quote, event? }</code>, found by code (what is so already does not count: someone dead is not killed again). A host that takes what a player writes as an attempt sends such a text back to be written again, with the attempt falling short; one that takes it as done keeps it. <code>broken</code> is there only when you gave <code>fixed</code>.</p>`,
    `<p>把一段文字读成账本条目，并报告文字与账本矛盾的地方。</p>
<p><b>读出的条目</b>：<code>time</code>、<code>entity</code>（文字里新出现的人或物）、<code>event</code>、<code>name</code>、<code>grudge</code>、<code>learn</code>、<code>knows</code>、<code>relation</code>（走近、闹翻、换了称呼）、<code>settle</code>（文字写到某个转折点成真或再无可能）、<code>consequence</code>（了结一个预期中的后果：它的起因会加进「它在其中发生」的那个事件的 <code>causes</code>）。每条条目都带着它所依据的原文（<code>quote</code>）。</p>
<p><b>时间由谁掌握。</b>如果由你掌握（按秒、按回合），传 <code>at</code>：所有条目都在这个时刻，也不会问模型时间。否则时间按世界的历法从文字里读：模型说出这段文字<b>结束</b>在什么时候，并指出是哪些字眼说明的（<code>time_evidence</code>：写明的时刻、过去了多久、一次跳跃）；代码把模型的估计约束在这些证据之内。只是被提到的时间（明天的打算、一段回忆）不算时间流逝；完全没提时间的文字，最多把时钟推进一场戏的一小部分；回忆不推进时钟。无论哪种情况，<code>result.at</code> 都是条目所在的时刻。</p>
<p><b>只取文字提到的人。</b>做了什么的、被波及的、知道的、得知的、怀恨的，都必须在这段文字里被提到：以账本里已有的名字或别名、作为说这段话的人（<code>by</code>）、通过模型指出的原文字眼（代词、描述）、或者作为这段文字新带出来的人。其他人会被去掉，并在 <code>notes</code> 里点名。</p>
<p><b>名字只属于一个人。</b>专名、绰号、只有此人才有的头衔，会成为 <code>name</code> 条目；说明某人是什么、长什么样的说法（「那个洗衣妇」）只用来表明文字指的是谁，不会被保存。</p>
<p><b>矛盾</b>：<code>{ quote, entity, predicate, claimed, actual, exact, since, entry, event? | note?, inside? }</code>。固定类型的取值（真假、数字、实体、<code>allowed_values</code>）由代码比较（<code>exact: true</code>）。自由文本由读这段文字的模型判断：同一件事的两种说法不算矛盾，只有不可能同时为真的才报告（<code>exact: false</code>）。条目照样给出；保留这段文字、改正它、还是去问作者，由你决定。</p>
<p><b>不能发生的事</b>（<code>fixed</code>，和 <code>judge</code> 收的是同一种行）：之后某件事要造成的结果，或者之后某件事要求不能发生的事——比如某人到那时还得活着。文字里的条目造成了其中一条时，它会出现在 <code>broken</code> 里：<code>{ ref, only_by, entity, predicate, quote, event? }</code>，由代码找出（已经如此的不算：死了的人不会被再杀一次）。把玩家写的行动当作「尝试」的宿主，会把这样的文字退回去重写，让尝试落空；把它当作既成事实的宿主，就保留它。只有传了 <code>fixed</code> 才有 <code>broken</code>。</p>`,
    [['text', 'string', 'The text to read: narration, a message, a report.', '要读的文字：叙述、一条消息、一份报告。'],
     ['at', 'number', 'The story time of the text, when you keep the time yourself. Not before the clock.', '这段文字的故事时间——当时间由你自己掌握时。不能早于当前时钟。'],
     ['before', 'string', 'The text that came just before this one and that it answers (a player\'s message before the narrator\'s reply). A time or a skip stated there counts for when this text ends; it is not read itself.', '紧接在这段文字之前、它所回应的那段文字（旁白回复之前的玩家消息）。那里写明的时间或跳跃，计入这段文字结束的时刻；它本身不会被读。'],
     ['by, kind', "Id, 'narration' | 'speech' | 'report'", 'Who wrote or said it, and what kind of text it is.', '谁写的或谁说的，以及这是哪一类文字。'],
     ['idPrefix', 'string', 'A prefix for the ids of the events found; make it unique per text (a message id).', '读出的事件 id 的前缀；每段文字用一个唯一的（比如消息 id）。'],
     ['tick', 'string', 'What one tick is, in words, when it is not what the calendar says.', '一个刻度是什么（用文字说）——当它与历法所说不同时。'],
     ['fixed', '{ ref, entity, predicate, op?, value?, only_by }[]', 'What must not come about in this text: something later brings it about, or needs it not to (someone alive for it). Entries that bring one about are reported in <code>broken</code>.', '这段文字里不能发生的事：之后某件事要造成它，或者要求它不发生（某人到那时还得活着）。造成了其中一条的条目会报告在 <code>broken</code> 里。'],
     PROMPT, LANG],
    `const text = 'By dusk of the next day Mara had burned the manifest on the quay. Old Wen watched from his nets and said nothing. "The manifest is safe in my strongbox," Harl told his men that night.';
const step = K.read.prepare(s, { text, idPrefix: 'm7' });
const answer = JSON.stringify({   // what a model answers
  ends: { lo: { day: 5, minute: 1260 }, hi: { day: 5, minute: 1320 } },
  time_evidence: [{ quote: 'By dusk of the next day', kind: 'now', at: { lo: { day: 5, minute: 1050 }, hi: { day: 5, minute: 1140 } } }],
  events: [{ ref: 'v1', title: 'Mara burns the manifest', account: 'At dusk Mara burns the manifest on the quay. Old Wen sees it and keeps silent.',
    actors: ['mara'], affected: ['manifest'], caused_by: ['theft'], quote: 'Mara had burned the manifest', known_to: ['wen'],
    changes: [{ entity: 'manifest', predicate: 'condition', op: 'set', value: 'burned', lasts: 'lasting' }] }],
  claims: [{ quote: 'The manifest is safe in my strongbox', entity: 'manifest', predicate: 'holder', value: 'harl' }],
});
const r = K.read.accept(s, step, answer);
if (r.ok) ledger.push(...r.entries);
return r;`),

  st('foresee', 'foresee.prepare(s, input?) → Step   ·   foresee.accept(s, step, answer, { cut? }) → { ok, entries, notes }',
    `<p>Asks what will come of events: what will happen, because of which events, who does it (or nobody), whom it reaches, who comes to know of the causes through it (<code>informs</code>), how long from now, after how long it can no longer happen, whether it is meant as harm. The result is <code>consequence</code> entries; someone the ledger does not have yet (a guild, a judge on circuit) comes as an <code>entity</code> entry before the consequence that needs them.</p>
<p><b>What accept checks.</b> Causes must be events of the ledger. <b>Whoever is to do it must have reason to know of every cause</b>; otherwise the whole of it is left out — what comes first is someone who knows telling them. An empty <code>by</code> is only for what has no doer at all (a substance working, weather, a term running out); knowledge of an event that is not public passes only from one who knows of it. Someone new knows only what everyone knows. Nothing already expected is repeated. Everything left out is in <code>notes</code> with its reason.</p>
<p>A common turn: <code>read</code> the text → <code>foresee</code> once from the new events → ask <code>due</code> before the next scene. When a later text shows a consequence happening, <code>read</code> settles it.</p>`,
    `<p>询问事件会引出什么：将发生什么、因为哪些事件、谁来做（或者没有人）、落到谁头上、谁会因此得知起因（<code>informs</code>）、从现在起多久之后、过多久就不会再发生、是否意在加害。结果是 <code>consequence</code> 条目；账本里还没有的人或团体（一个行会、一位巡回法官）会作为 <code>entity</code> 条目排在需要他们的那个后果之前。</p>
<p><b>accept 检查什么。</b>起因必须是账本里的事件。<b>要去做这件事的人，必须有理由知道每一个起因</b>；否则整条去掉——先发生的应当是某个知情者去告诉他们。<code>by</code> 为空只适用于根本没有行动者的事（物质起作用、天气、期限届满）；对一个不公开事件的知情，只能由知情者传出去。新出现的人只知道人人都知道的事。已经在预期中的不会重复。所有被去掉的都在 <code>notes</code> 里附有原因。</p>
<p>常见的一回合：<code>read</code> 读文字 → 从新事件 <code>foresee</code> 一次 → 下一幕之前问 <code>due</code>。之后的文字写到某个后果发生时，<code>read</code> 会了结它。</p>`,
    [['events', 'string[]', 'The events to think from (ids). Default: the latest five.', '据以推演的事件（id）。默认是最近的五个。'],
     ['background', 'string', 'The world as you describe it, the part the ledger does not hold: the setting, its rules, who has power over what. Given to the model as it is, never shortened. Without it what the model finds is generic.', '你对这个世界的描述，即账本没有记载的那部分：背景、规则、谁管着什么。原样交给模型，绝不缩短。没有它，模型推出的东西会很泛。'],
     ['guidance', 'string', 'Your own word on what kind of consequences you want (a genre, a measure, what to leave alone).', '你自己对想要哪类后果的说明（类型、分寸、哪些不要碰）。'],
     ['leave', 'Id[]', 'People whose words and choices someone else decides (a played character): no consequence has them do anything, and one that would is left out with a note. What happens to them is still thought of.', '言行由别人决定的人（被扮演的角色）：任何后果都不让他们去做什么，这样的后果会被去掉并留下说明。落到他们头上的事照样会推演。'],
     ['fixed', '{ ref, entity, predicate, op?, value?, only_by }[]', 'What must not come about: the lines <code>read</code> and <code>judge</code> take. The model is told that no consequence brings one about: a wound does not end a life listed there, nobody finishes them off. A model does not always hold to it, and a consequence is a sentence with no facts for code to check: a host that stages one as it stands reads its sentence with <code>read</code>\'s <code>fixed</code> first (one that touches whom the lines name), and one that writes it in a scene reads that text. Told only when given.', '不能发生的事：和 <code>read</code>、<code>judge</code> 收的是同一种行。模型会被告知：任何后果都不能造成其中一条，伤不会要了清单上那个人的命，也没人去补刀。模型并不总能守住；而后果只是一句话，没有可供代码核对的事实。所以照原句上演后果的宿主，要先用 <code>read</code> 的 <code>fixed</code> 读一遍那句话（只读牵涉清单上那些人或物的后果）；把后果写进场景的宿主，读写出来的那段文字。只有给了才会告诉模型。'],
     ['limit', 'number', 'At most so many. Default 5; any number (the step\'s <code>maxTokens</code> grows with it).', '最多多少条。默认 5；数目不限（步骤的 <code>maxTokens</code> 随之增长）。'],
     ['idPrefix, tick', 'string', 'As for <code>read</code>.', '同 <code>read</code>。'],
     PROMPT, LANG],
    `const step = K.foresee.prepare(s, { events: ['theft'], idPrefix: 'f1',
  background: 'Saltmere is run by its harbour court; a dockmaster who cannot show his manifest loses his post.' });
const answer = JSON.stringify({ consequences: [
  { what: 'Harl has the net lofts searched for the manifest', because: ['theft'], by: ['harl'], to: ['mara'], comes_in: 600, lapses_in: 4000, hostile: true },
  { what: 'Old Wen sells what he saw to the harbour court', because: ['theft'], by: ['wen'], to: ['mara'], comes_in: 1440, lapses_in: null, hostile: false },
] });
return K.foresee.accept(s, step, answer);`),

  st('deliberate', 'deliberate.prepare(s, input) → Step   ·   deliberate.accept(s, step, answer, { cut? }) → { ok, minds, notes }',
    `<p>Given some people and the text of what just happened, asks what each of them makes of it, wants, and does next. <b>Each thinks only from what they know</b>, and what each one knows is listed by the kernel from the ledger, not left to the model: the events that bear on the moment and that this person has reason to know of, what they know about others, how they stand with others, what they already mean to do. What only others know does not appear in their lines.</p>
<p>Someone with <code>aspects.mind</code> thinks by it; someone without is thought for as an ordinary person of their description. The result is <code>minds</code>: <code>{ who, reads: [{ what, basis?, sure?, surface: 'say' | 'show' | 'keep', purpose? }], wants, move, next? }</code> — their conclusions, each with how it comes out (said, with what saying it does for them; shown without words; kept).</p>
<p><b>Nothing is written to the ledger</b>: a plan is not something that happened. What they then do is read by <code>read</code> from the text that tells it.</p>`,
    `<p>给出几个人和刚刚发生之事的文字，询问每个人对此怎么看、想要什么、接下来做什么。<b>每个人只根据自己知道的事来想</b>，而每个人知道什么，是内核从账本里列出来的，不交给模型去猜：与眼前局面有关、且此人有理由知道的事件，此人对别人的所知，此人与别人的关系，此人已经打算做的事。只有别人知道的事，不会出现在此人的材料里。</p>
<p>写了 <code>aspects.mind</code> 的人按它来思考；没写的，就当作符合其描述的普通人来想。结果是 <code>minds</code>：<code>{ who, reads: [{ what, basis?, sure?, surface: 'say' | 'show' | 'keep', purpose? }], wants, move, next? }</code>——各人的判断，每条都说明它怎样流露（说出来，以及说出来对自己有什么用；不说但表现出来；藏在心里）。</p>
<p><b>不会往账本里写任何东西</b>：打算不是已经发生的事。他们随后做了什么，由 <code>read</code> 从讲述它的文字里读出。</p>`,
    [['people', 'Id[]', 'Whom to think for: any number, at least one. All are asked in one request; the step\'s <code>maxTokens</code> grows with them (about 1000 a person, never under 6000). If the answer is cut at your model\'s limit, <code>rest</code> asks for the people still missing (see <a href="#steps">how a step works</a>).', '为谁思考：人数不限，至少一个。所有人在同一个请求里问；步骤的 <code>maxTokens</code> 随人数增长（每人约 1000，最低 6000）。回答在你的模型的上限处被截断时，<code>rest</code> 会只问还缺的人（见<a href="#steps">步骤怎样工作</a>）。'],
     ['text', 'string', 'The text of what just happened.', '刚刚发生之事的文字。'],
     ['leave', 'Id[]', 'People whose words and choices someone else decides (a played character, another author\'s): no plan decides anything for them.', '言行由别人决定的人（被扮演的角色、别的作者的角色）：任何打算都不替他们做决定。'],
     ['known', 'boolean', 'Default true: the kernel lists what each one knows. False: you wrote that into <code>background</code> yourself.', '默认 true：由内核列出每个人知道什么。false：你已经自己写进 <code>background</code> 了。'],
     ['background', 'string', 'The scene, the world, who is where.', '场景、世界、谁在哪里。'],
     PROMPT, LANG],
    `const step = K.deliberate.prepare(s, { people: ['harl', 'wen'], leave: ['mara'],
  text: 'Mara walks onto the quay in broad daylight and asks Harl whether he has lost something.' });
const answer = JSON.stringify({ minds: [
  { id: 'harl', reads: [{ what: 'She knows I know, and she is testing how much.', basis: 'she asks it before my men', sure: 'high', surface: 'keep' }],
    wants: 'the manifest back before the court asks for it', move: 'smiles and says nothing is missing', next: 'has her followed' },
] });
return K.deliberate.accept(s, step, answer);`),

  st('choose', 'choose.offer(s, { options, at? }) → { open, held }   ·   choose.prepare(s, input) → Step   ·   choose.accept(s, step, answer, { cut? }) → { ok, choice, why, notes }',
    `<p>Someone does one of the things the host says they could do: a line, an act, a card, a route. <b>Code decides what is open, the model only which of it</b>: each option may carry <code>needs</code>, a condition (<a href="#query-check"><code>query.check</code></a>); <code>offer</code> gives the options whose needs hold and those held back with the parts that failed, without a model. With two or more open, <code>prepare</code> asks a model which one this person takes, by their mind and nature and only what they know (listed by the kernel, as for <a href="#deliberate"><code>deliberate</code></a>); with fewer it throws, as there is nothing to ask.</p>
<p><code>accept</code> takes only an id that was offered, with a sentence of why from their side. <b>Nothing is written to the ledger</b>: what they then do is the host's to stage and write down.</p>`,
    `<p>某人从宿主给出的几件可做之事里做一件：一句话、一个动作、一张牌、一条路。<b>能做哪些由代码决定，模型只决定做其中哪一件</b>：每个选项可以带 <code>needs</code>，一个条件（<a href="#query-check"><code>query.check</code></a>）；<code>offer</code> 不用模型，给出条件成立的选项，以及被拦下的选项和没通过的那几项。开放的选项有两个或更多时，<code>prepare</code> 请模型判断此人会选哪个，依据此人的思考方式和性情，并且只用此人知道的事（由内核列出，同 <a href="#deliberate"><code>deliberate</code></a>）；少于两个时抛错，因为没什么可问的。</p>
<p><code>accept</code> 只接受提供过的 id，并附一句从此人角度说的理由。<b>不会往账本里写任何东西</b>：此人随后怎样做、怎样记下来，由宿主决定。</p>`,
    [['who', 'Id', 'Who chooses.', '由谁来选。'],
     ['options', '{ id, text, needs? }[]', 'What they could do, in your words; <code>needs</code>: a condition that must hold for it to be offered at all.', '此人可以做的事，用你的话写；<code>needs</code>：要提供这个选项必须成立的条件。'],
     ['text', 'string', 'The moment, when there is one in words.', '眼前的局面，有文字时给出。'],
     ['known', 'boolean', 'Default true: the kernel lists what they know. False: you wrote it into <code>background</code>.', '默认 true：由内核列出此人知道什么。false：你已经写进 <code>background</code> 了。'],
     ['background', 'string', 'The scene, the game\'s state in words.', '场景，用文字写出的游戏状态。'],
     PROMPT, LANG],
    `const options = [
  { id: 'court', text: 'Harl takes the theft to the harbour court', needs: { knows: 'harl', of: 'theft' } },
  { id: 'search', text: 'Harl has his dockhands search her boat', needs: { knows: 'harl', of: 'theft' } },
  { id: 'thank', text: 'Harl thanks Mara for the warning about the tide', needs: { not: { knows: 'harl', of: 'theft' } } },
];
const offer = K.choose.offer(s, { options });
const step = K.choose.prepare(s, { who: 'harl', options, text: 'Mara walks past the office in a new coat.' });
const r = K.choose.accept(s, step, JSON.stringify({ choice: 'search', why: 'A court wants proof; the boat may still hold it.' }));
return { open: offer.open.map((o) => o.id), held: offer.held.map((h) => h.id), asked: step.task, r };`),

  st('speak', 'speak.prepare(s, input) → Step   ·   speak.accept(s, step, answer, { cut? }) → { ok, line, manner, notes }',
    `<p>The words someone says now: one line of dialogue, for a host that stages a scene by its own means (a speech bubble, a text box, a voice) and needs no narration around it. They speak as their written mind and nature have them speak, from only what they know (listed by the kernel, as for <a href="#deliberate"><code>deliberate</code></a>), and address the people they speak to by the forms of address in force between them (<a href="#query-relation"><code>query.relation</code></a>).</p>
<p><b>What the line does is yours to say</b> (<code>act</code>): the option they took in <a href="#choose"><code>choose</code></a>, an answer to give, a thing to tell. The line does that and commits them to nothing more: it agrees to nothing, promises nothing and tells nothing that the act does not have in it. Without <code>act</code> they say what they would say to the moment (<code>text</code>); one of the two is needed.</p>
<p>Give <code>manners</code>, your own list of the ways a line can be shown (a face, a gesture, a tone), and the answer names the one it is said in; <code>accept</code> takes only an id of that list. The line comes back as the words alone: marks around it are taken off. <b>Nothing is written to the ledger</b>: that it was said, and what came of it, is yours to write down (an <code>event</code> entry; a promise as a <code>consequence</code>).</p>`,
    `<p>某人此刻说的话：一句台词。给自己负责呈现场面的宿主用（对话气泡、文本框、配音），不带任何旁白。此人按写在其身上的思考方式和性情说话，只凭此人知道的事（由内核列出，同 <a href="#deliberate"><code>deliberate</code></a>），并用两人之间当前生效的称呼去称呼说话的对象（<a href="#query-relation"><code>query.relation</code></a>）。</p>
<p><b>这句话要做什么由你来说</b>（<code>act</code>）：此人在 <a href="#choose"><code>choose</code></a> 里选中的那个选项、要给出的一个答复、要说出的一件事。这句话只做这件事，不会让此人多承担任何东西：<code>act</code> 里没有的，它不答应、不许诺、不透露。不给 <code>act</code> 时，此人说的是面对眼前局面（<code>text</code>）会说的话；两者至少给一个。</p>
<p>给出 <code>manners</code>——你自己的一份清单，列出一句话可以用哪些方式呈现（表情、动作、语气）——回答就会指明这句话是用其中哪一种说的；<code>accept</code> 只接受清单里的 id。返回的台词只有话本身：包在外面的引号会去掉。<b>不会往账本里写任何东西</b>：这句话说过了、由此发生了什么，由你来记（一条 <code>event</code> 条目；许诺则是一条 <code>consequence</code>）。</p>`,
    [['who', 'Id', 'Who speaks.', '谁在说话。'],
     ['to', 'Id[]', 'Whom they speak to. Each is given with how the speaker addresses them.', '对谁说。每个人都会附上说话者对其的称呼。'],
     ['act', 'string', 'What the line is to do, in your words.', '这句话要做什么，用你的话写。'],
     ['text', 'string', 'The moment: what was just said or done.', '眼前的局面：刚才说了什么、发生了什么。'],
     ['manners', '{ id, text }[]', 'The ways of saying it your game can show. Given, the answer names one of them.', '你的游戏能呈现的几种说法。给出后，回答会指明其中一种。'],
     ['length', 'string', 'How long the line is, in words for the model ("one short sentence"). Default: what one says in one breath, a sentence or two.', '台词多长，用给模型看的话写（「一个短句」）。默认：一口气说完的话，一两句。'],
     ['leave', 'Id[]', 'People whose words and choices someone else decides (a player\'s character): the line puts no words in their mouth and decides nothing for them.', '言行由别人决定的人（玩家的角色）：这句话不替他们说话，也不替他们做任何决定。'],
     ['known', 'boolean', 'Default true: the kernel lists what they know. False: you wrote it into <code>background</code>.', '默认 true：由内核列出此人知道什么。false：你已经写进 <code>background</code> 了。'],
     ['background', 'string', 'The scene, the game\'s state in words.', '场景，用文字写出的游戏状态。'],
     PROMPT, LANG],
    `const step = K.speak.prepare(s, { who: 'harl', to: ['mara'], act: 'Harl tells Mara he wants the manifest back by dawn.',
  text: 'Mara walks past the office in a new coat.',
  manners: [{ id: 'low', text: 'in a low voice' }, { id: 'loud', text: 'for the whole quay to hear' }] });
const r = K.speak.accept(s, step, JSON.stringify({ line: '"The manifest, Mara. On my desk by dawn."', manner: 'low' }));
return { asked: step.task, r };`),

  { id: 'choose-draw', group: 'steps', name: 'choose.draw', sig: 'choose.draw(s, { options, key, time?, at? }) → { path, chosen, layers }', sample: true,
    en: `<p>One of the things someone could do, picked by weight with <b>no model</b>: the everyday choice (where a person spends an afternoon, which errand they run), where asking a model for each of a town's people would cost much and say little. <a href="#choose"><code>choose.prepare</code></a> is for the choices that deserve a mind.</p>
<p><b>Code decides what is open, as for <code>offer</code></b>, and here also which of it. An option is open when its <code>weight</code> is above 0, its <code>needs</code> hold (<a href="#query-check"><code>query.check</code></a>, at <code>at</code>), it <code>takes</code> no more than the <code>time</code> there is, and, when it has <code>options</code> of its own (the ways to do it), one of them is open. One open option is drawn with a chance of its weight among the open ones; then one of its ways, and so on down.</p>
<p><b>The draw is fixed by <code>key</code></b>: the same key, options and state give the same answer on any machine, in any order of asking, however often. Put into the key what tells one draw from another (the game's seed, the person, the day, the part of the day). The options may be given in any order. A kind of thing that has a hundred equal ways is as likely as before: its ways share its chance, they do not add to it.</p>
<p><code>path</code>: the ids drawn, first to last (empty: nothing was open). <code>chosen</code>: those options as you gave them, with whatever fields of your own they carry. <code>layers</code>: how each draw stood, for a developer: every option with its weight, whether it was open, its share, and when closed why (<code>'weight'</code>, <code>'needs'</code> with the parts that failed, <code>'time'</code>, <code>'ways'</code>), and the number drawn. <b>Nothing is written to the ledger.</b></p>`,
    zh: `<p>从某人可做的几件事里按权重挑一件，<b>不用模型</b>：这是日常的选择（一个人下午在哪儿、去办哪件事）。为一座城里的每个人都去问一次模型，花费大而所得少；值得动脑的选择用 <a href="#choose"><code>choose.prepare</code></a>。</p>
<p><b>能做哪些由代码决定，和 <code>offer</code> 一样</b>，这里连选哪个也由代码决定。一个选项开放的条件是：<code>weight</code> 大于 0；<code>needs</code> 成立（<a href="#query-check"><code>query.check</code></a>，按 <code>at</code> 的时间）；<code>takes</code> 不超过现有的 <code>time</code>；如果它自己还有 <code>options</code>（做这件事的几种方式），其中至少一个开放。先在开放的选项里按权重抽一个，再在它的方式里抽一个，如此逐层向下。</p>
<p><b>抽取结果由 <code>key</code> 固定</b>：同样的 key、选项和状态，在任何机器上、以任何顺序、问多少次，答案都一样。把区分两次抽取的东西写进 key（这局游戏的种子、人、哪一天、一天里的哪一段）。选项以什么顺序给出都可以。某一类事有一百种等价的方式，被抽中的机会和只有一种时相同：这些方式分享它的机会，而不是累加。</p>
<p><code>path</code>：抽中的 id，从第一层到最后一层（空：没有任何选项开放）。<code>chosen</code>：这些选项本身，原样带着你自己加的字段。<code>layers</code>：每一层抽取的情况，给开发者看：每个选项的权重、是否开放、所占份额，关闭时的原因（<code>'weight'</code>、<code>'needs'</code> 连同没通过的部分、<code>'time'</code>、<code>'ways'</code>），以及抽到的数。<b>不会往账本里写任何东西。</b></p>`,
    rows: [
      ['options', 'DrawOption[]', '<code>{ id, weight?, needs?, takes?, options?, … }</code>. <code>weight</code>: how likely among the options beside it (default 1; 0: never). <code>needs</code>: a condition. <code>takes</code>: the time it needs in all, in ticks (the way there and back is yours to count in). <code>options</code>: the ways to do it. Any other field is yours and comes back in <code>chosen</code>.', '<code>{ id, weight?, needs?, takes?, options?, … }</code>。<code>weight</code>：在并列选项中的相对可能性（默认 1；0：永不）。<code>needs</code>：一个条件。<code>takes</code>：总共需要的时间（刻度；来回路程由你自己算进去）。<code>options</code>：做这件事的几种方式。其余字段是你自己的，会在 <code>chosen</code> 里原样返回。'],
      ['key', 'string', 'What fixes the draw. Different keys are independent draws.', '固定这次抽取的东西。不同的 key 是互相独立的抽取。'],
      ['time', 'number', 'The time there is, in ticks: an option that <code>takes</code> more is closed. Left out: time closes nothing.', '现有的时间（刻度）：<code>takes</code> 超过它的选项关闭。不给：时间不关闭任何选项。'],
      ['at', 'number', 'The time <code>needs</code> are checked at. Default: now.', '检查 <code>needs</code> 时所用的时间。默认：现在。'],
    ],
    example: `const options = [
  { id: 'work', weight: 6, options: [{ id: 'ledger', takes: 60, place: 'office' }, { id: 'rounds', takes: 120, place: 'quay' }] },
  { id: 'search', weight: 3, takes: 90, needs: { knows: 'harl', of: 'theft' }, place: 'net-lofts' },
  { id: 'sail', weight: 1, takes: 600, place: 'outer-mole' },
];
const d = K.choose.draw(s, { options, key: 'game-1|harl|day-5|afternoon', time: 180 });
return { path: d.path, place: d.chosen.at(-1)?.place,
  first: d.layers[0].options.map((o) => o.id + ': ' + (o.open ? o.share.toFixed(2) : 'closed (' + o.why + ')')) };` },

  { id: 'arrange', group: 'steps', name: 'arrange', sig: 'arrange.at(s, { who, at?, seed, stretches, commitments?, kept? }) → Whereabouts   ·   arrange.present(s, { people, places?, at?, seed, kept? }) → Whereabouts[]', sample: true,
    en: `<p>Where someone is and what they are about at a time, with <b>no model</b>: a person's day. You give the <b>stretches</b> of their day (lessons, the free afternoon, the night), each with what they could do in it; the ledger gives what they are <b>committed</b> to. In each free part of a stretch one thing is drawn (<a href="#choose-draw"><code>choose.draw</code></a>); at a commitment they are at the commitment.</p>
<p><b>The answer is a function of what it is given.</b> Asked for a person or for a place, today or for next week, once or a hundred times, it is the same: nobody is in two places, nobody is drawn again by being looked for, and nothing is stored. Only something real changes it: a commitment made or called off, a fact one of the options <code>needs</code>. A change touches the person and the time it is about, and nobody else's day.</p>
<p><b>Commitments.</b> From the ledger: everything that is coming <i>by</i> this person (a <code>consequence</code> entry whose <code>by</code> has them; a grudge is not one), from the time it <code>comes</code> until it <code>lapses</code> or is settled (<code>over</code>), or to the end of the stretch when it has no end; its place is the place among its <code>to</code>. Beside these you may give your own (<code>commitments</code>). A commitment known when a free part began leaves <b>less time</b> for it: what <code>takes</code> longer than the time until then is not drawn. One made later does not change what they set out to do; it takes them from it when its time comes. What is left of the stretch after a commitment is arranged anew.</p>
<p><b>Whereabouts</b>: <code>{ who, at, from, to, by, stretch, doing, path, commitment, place, key, layers }</code>. <code>by</code>: <code>'draw'</code>, <code>'commitment'</code>, or <code>'none'</code> (no stretch covers the time, nothing was open, or they are dead: the fact <code>alive</code> false). <code>from</code>, <code>to</code>: the span the answer holds for, so you know when to ask again. <code>doing</code>, <code>path</code>: the options drawn. <code>place</code>: the <code>place</code> field of the last drawn option that has one (yours: an entity's id or a name of your own map), or the commitment's. <code>layers</code>: how the draw stood, as for <code>choose.draw</code>.</p>
<p><b>Keeping what was seen.</b> <code>key</code> names the draw. To have what a player saw stand even when a later version of your game weighs the options differently, keep <code>path</code> under <code>key</code> and give the table back as <code>kept</code>: a kept draw is used as it is while its options exist. <a href="#game-days">A game on a history pack</a> does this for you.</p>
<p><code>present</code> asks everyone you give and returns those who are at one of the <code>places</code> (left out: everyone who is somewhere). A place counts with everything that <a href="#places-def">lies within it</a>: someone in a room of the house is at the house. Someone who came from far is found like someone who is always there. <b>Nothing is written to the ledger.</b></p>`,
    zh: `<p>某人在某个时刻在哪儿、在做什么，<b>不用模型</b>：一个人的一天。你给出此人一天里的<b>时段</b>（上课、自由的下午、夜里），每段附上此人在其中可以做的事；账本给出此人<b>已有的约定</b>。在时段里每个空闲的部分抽一件事（<a href="#choose-draw"><code>choose.draw</code></a>）；到了约定的时间，人就在约定那里。</p>
<p><b>答案只取决于给它的东西。</b>按人问还是按地点问，问今天还是问下周，问一次还是一百次，结果都一样：没有人同时在两处，没有人因为被查找而重新抽取，也不存储任何东西。只有真实的变化会改变它：一个约定定下或取消，某个选项 <code>needs</code> 的事实变了。变化只影响它涉及的那个人和那段时间，不影响别人的一天。</p>
<p><b>约定。</b>来自账本的：所有<i>由</i>此人去做的、即将到来的事（<code>by</code> 里有此人的 <code>consequence</code> 条目；积怨不算），从它 <code>comes</code> 的时间起，到它 <code>lapses</code> 或被了结（<code>over</code>）为止，没有结束时间的持续到所在时段结束；地点是它的 <code>to</code> 里的那个地点。此外你可以给出自己的约定（<code>commitments</code>）。空闲部分开始时就已知的约定，会让这段空闲<b>时间变短</b>：<code>takes</code> 超过这段时间的事不会被抽中。之后才定下的约定不改变此人原本去做的事，只在时间到时把人带走。约定结束后时段里剩下的部分重新安排。</p>
<p><b>Whereabouts</b>：<code>{ who, at, from, to, by, stretch, doing, path, commitment, place, key, layers }</code>。<code>by</code>：<code>'draw'</code>（抽取）、<code>'commitment'</code>（约定）或 <code>'none'</code>（没有时段覆盖这个时间、没有任何选项开放，或此人已死：事实 <code>alive</code> 为 false）。<code>from</code>、<code>to</code>：这个答案成立的时间范围，由此知道何时该再问。<code>doing</code>、<code>path</code>：抽中的选项。<code>place</code>：抽中的选项里最后一个带 <code>place</code> 字段的值（你自己的：实体 id，或你自己地图上的名字），或约定的地点。<code>layers</code>：抽取的情况，同 <code>choose.draw</code>。</p>
<p><b>保留看到过的。</b><code>key</code> 是这次抽取的名字。想让玩家看到过的安排在你的游戏以后改了权重之后仍然成立，就把 <code>path</code> 记在 <code>key</code> 下，再把这张表作为 <code>kept</code> 交回来：保留的抽取只要它的选项还在，就原样使用。<a href="#game-days">在历史包上运行的游戏</a>会替你做这件事。</p>
<p><code>present</code> 把你给的每个人都问一遍，返回在 <code>places</code> 之一的人（不给：所有身在某处的人）。一个地点连同<a href="#places-def">位于它之内的一切</a>一起算：在这栋房子某个房间里的人，就在这栋房子里。从远处来的人和一直在那儿的人一样会被找到。<b>不会往账本里写任何东西。</b></p>`,
    rows: [
      ['who', 'Id', 'Whose day.', '谁的一天。'],
      ['at', 'number', 'The time asked about. Default: now. A time to come is a forecast: it holds unless something real changes before then.', '问的是哪个时刻。默认：现在。将来的时刻是预测：在那之前没有真实变化，它就成立。'],
      ['seed', 'string', 'What tells this game\'s draws from another game\'s.', '把这局游戏的抽取与别局区分开的东西。'],
      ['stretches', 'Stretch[]', '<code>{ id, from, to, options }</code>: the stretches of their day around the time asked, in ticks, not overlapping; <code>options</code> as for <code>choose.draw</code>. A routine is a stretch with one option. A time no stretch covers has no arrangement.', '<code>{ id, from, to, options }</code>：所问时刻前后此人一天里的时段（刻度），互不重叠；<code>options</code> 同 <code>choose.draw</code>。固定的日程就是只有一个选项的时段。没有时段覆盖的时间没有安排。'],
      ['commitments', 'Commitment[]', '<code>{ id, from, to, what, place, made?, firm? }</code>: commitments beside the ledger\'s. <code>made</code>: when it was made (left out: known from the start). <code>firm</code>: something that cannot be otherwise (a trial, an event your story fixes). Where commitments overlap, a firm one holds over the others; among the rest, the one that began first.', '<code>{ id, from, to, what, place, made?, firm? }</code>：账本之外的约定。<code>made</code>：它是什么时候定下的（不给：一开始就已知）。<code>firm</code>：无法更改的事（一场审判、你的故事固定下来的事件）。约定重叠时，<code>firm</code> 的压过其他的；其余的里面，先开始的那个算数。'],
      ['kept', 'Record<string, string[]>', 'Draws kept from before: <code>path</code> by <code>key</code>.', '以前保留的抽取：按 <code>key</code> 存的 <code>path</code>。'],
      ['people', '{ who, stretches, commitments? }[]', '<code>present</code>: everyone to ask, each with their stretches.', '<code>present</code>：要问的每个人，各自带着时段。'],
      ['places', 'string[]', '<code>present</code>: the places asked about, each with the places within it. Left out: everyone who is somewhere.', '<code>present</code>：所问的地点，各自连同其内的地点。不给：所有身在某处的人。'],
    ],
    example: `const day5 = 5 * 1440, hour = 60;
const day = (who) => [
  { id: 'morning', from: day5 + 8 * hour, to: day5 + 12 * hour, options: [{ id: 'work', place: who === 'harl' ? 'office' : 'quay' }] },
  { id: 'afternoon', from: day5 + 12 * hour, to: day5 + 18 * hour, options: [
    { id: 'work', weight: 6, takes: 60, place: who === 'harl' ? 'office' : 'quay' },
    { id: 'search', weight: 3, takes: 90, needs: { knows: who, of: 'theft' }, place: 'net-lofts' },
    { id: 'sail', weight: 1, takes: 300, place: 'outer-mole' }] },
];
const at = day5 + 14 * hour;
const free = K.arrange.at(s, { who: 'harl', at, seed: 'game-1', stretches: day('harl') });
// the harbour court will hear him at 15:00: he is not out sailing before it, and at 15:10 he is there
ledger.push({ type: 'consequence', at: day5, id: 'hearing-1', what: 'Harl is heard by the harbour court', by: ['harl'], to: ['office'], comes: day5 + 15 * hour, lapses: day5 + 16 * hour });
s = K.reduce(world, ledger);
const before = K.arrange.at(s, { who: 'harl', at, seed: 'game-1', stretches: day('harl') });
const during = K.arrange.at(s, { who: 'harl', at: day5 + 15 * hour + 10, seed: 'game-1', stretches: day('harl') });
const people = ['harl', 'wen', 'mara'].map((who) => ({ who, stretches: day(who) }));
return { free: [free.path, free.place, free.to - at], before: [before.path, before.to - at],
  closed: before.layers[0].options.filter((o) => !o.open).map((o) => o.id + ' (' + o.why + ')'),
  during: [during.by, during.commitment.what, during.place],
  atTheOffice: K.arrange.present(s, { people, places: ['office'], at: day5 + 9 * hour, seed: 'game-1' }).map((w) => w.who) };` },

  st('judge', "judge.prepare(s, input) → Step   ·   judge.accept(s, step, answer, { cut? }) → { ok: true, ruling, entries } | { ok: 'again', step, notes }",
    `<p>Rules one turn of a confrontation by the world's setting. A confrontation must be under way (a <code>confrontation</code> entry); <code>prepare</code> throws otherwise.</p>
<p><b>What the judge is shown is taken from the ledger by the kernel</b>: those in it with their states, what they hold, what is so of them now, how they act; the part of the setting graph they reach (their abilities, what the objects they hold and the groups they belong to bring, the rules those are linked to) and whatever of the setting the message itself names (<a href="#query-named"><code>query.named</code></a>: a rule turned to use, a shared ability, whoever it is linked to), nearest first and within a budget (the walk <a href="#query-reach"><code>query.reach</code></a> gives for a model of your own); what each knows of the others' abilities.</p>
<p><b>Those someone plays</b> (<code>played</code>) do nothing the message does not say, and an outcome the message states for their act <b>stands unless an objective mechanism stops it</b>: a node of the setting, a source's own words, what the ledger says is so of someone now. A ruling that stops one by mere judgement is not taken: <code>accept</code> answers <code>ok: 'again'</code> with a step to send, the same request told that the outcome stands. With nobody played, the judge decides everyone by how they act and what they know.</p>
<p><b>Every exchange has its basis</b>, held by code to what the judge was shown: a node id, a source <code>ref</code> with its words, <code>style:&lt;id&gt;</code>, <code>world:&lt;id&gt;</code> with words of what is so of them, or <code>judgement</code> (then marked <code>unsupported</code>). Anything else is dropped.</p>
<p>The result's <code>ruling</code>: <code>{ fighters, exchanges, outcomes, stands, statuses, witnessed, handovers?, joined, ended?, over, overWhy, stopAt, cut, walked, reasoning, notes }</code> (<code>fighters</code>: those in it; <code>stands</code>: the message's words that stand although the judge ruled against them with no objective mechanism; <code>walked</code>: the part of the setting graph the judge was shown; <code>cut</code>: the nodes reached but left out for the budget). Its <code>entries</code> are what the turn changes in the ledger, ready to append: states, what changed hands, who saw which ability, who joined, the end. The turn stops where someone played must decide next (<code>stopAt</code>). What happened is told by the text you have written from the ruling: <code>read</code> that text for its events.</p>`,
    `<p>按世界的设定裁定对抗的一个回合。必须有一场对抗正在进行（<code>confrontation</code> 条目），否则 <code>prepare</code> 抛出错误。</p>
<p><b>给裁定者看的内容由内核从账本里取</b>：场上的人及其状态、持有的东西、此刻关于他们成立的事实、他们怎样行事；他们够得着的那部分设定图（自己的能力、所持物件和所属团体带来的东西、与这些相连的规则），加上消息本身提到的设定（<a href="#query-named"><code>query.named</code></a>：被拿来利用的一条规则、一项共用的能力，不管它连着谁），由近及远、在预算之内（<a href="#query-reach"><code>query.reach</code></a> 给出的就是这一段，供你自己的模型使用）；以及每个人对其他人能力的所知。</p>
<p><b>被人扮演的角色</b>（<code>played</code>）不会做消息里没写的事；消息为他们的行动写明的结果<b>成立，除非有客观机制拦下它</b>：设定里的一个节点、某份资料的原话、账本里此刻关于某人成立的事实。仅凭主观判断就拦下结果的裁定不被接受：<code>accept</code> 回答 <code>ok: 'again'</code> 并给出一个要重发的 step——同一个请求，但注明了该结果成立。没有人被扮演时，裁定者按各人的行事方式和所知来决定每个人。</p>
<p><b>每一次交锋都有依据</b>，并由代码约束在裁定者看到的内容之内：一个节点 id、某份资料的 <code>ref</code> 及其原话、<code>style:&lt;id&gt;</code>、<code>world:&lt;id&gt;</code> 及说明其现状的字句、或者 <code>judgement</code>（此时标为 <code>unsupported</code>）。其他一律去掉。</p>
<p>结果里的 <code>ruling</code>：<code>{ fighters, exchanges, outcomes, stands, statuses, witnessed, handovers?, joined, ended?, over, overWhy, stopAt, cut, walked, reasoning, notes }</code>（<code>fighters</code>：场上的人；<code>stands</code>：裁定者在没有客观机制的情况下否定、但依然成立的消息原话；<code>walked</code>：给裁定者看的那部分设定图；<code>cut</code>：够得着、但因预算而略去的节点）。<code>entries</code> 是这一回合给账本带来的改变，可直接追加：状态、易手的东西、谁看见了哪项能力、谁加入了、对抗的结束。回合停在某个被扮演者必须做下一个决定的地方（<code>stopAt</code>）。发生了什么，由你根据裁定写出的文字来讲述：再用 <code>read</code> 读那段文字，取得其中的事件。</p>`,
    [['message', 'string', 'What is given as done this turn, in words.', '这一回合被给出的行动，用文字写。'],
     ['played', 'Id[]', 'Those in the confrontation whose acts the message gives.', '对抗中由这条消息给出其行动的人。'],
     ['statements', 'string[]', 'What the message establishes as happening and what it only attempts, when you have told them apart.', '消息里哪些是确立为已发生的、哪些只是尝试——如果你已经区分过。'],
     ['present, places', 'Id[]', 'People here who are not in it (they may join), and the places it is at.', '在场但没参与的人（他们可能加入），以及对抗所在的地点。'],
     ['sources', '{ ref, text }[]', 'Texts the judge may decide by besides the setting graph, cited by <code>ref</code> with their words.', '设定图之外、裁定者可以依据的文字，引用时写 <code>ref</code> 并带原话。'],
     ['fixed', '{ ref, entity, predicate, op?, value?, only_by }[]', 'What this turn must not bring about: something later brings it about, or needs it not to happen (someone who must still be alive for it, as <code>{ entity, predicate: \'alive\', value: false, only_by: \'nothing before the trial, which needs her\' }</code>). An attempt at it falls short in a way that fits.', '这一回合不能造成的结果：之后某件事要造成它，或者要求它不发生（某人到那时还得活着，写成 <code>{ entity, predicate: \'alive\', value: false, only_by: \'审判之前不行，审判需要她\' }</code>）。对它的尝试会以说得通的方式落空。'],
     ['recent, time', 'string', 'The end of the story so far, and the time in words.', '到目前为止故事的结尾，以及用文字表示的时间。'],
     ['budget', '{ maxDepth?, fullDepth?, chars? }', 'How far the setting graph is walked from those here, and how much of it is shown.', '从场上的人出发沿设定图走多远，以及显示多少。'],
     ['touched, unmeant', '{ node, words }[], Id[]', 'What the message brings into play of the setting without naming it, and the nodes whose name stands in it with another meaning: the answer of the <code>touch</code> step for the message. Default none: then only what the message names counts.', '消息牵涉到却没写名字的设定，以及名字出现在消息里却是别的意思的节点：对这条消息做 <code>touch</code> 步骤的结果。默认没有：这时只算消息里写出名字的。'],
     PROMPT, LANG],
    `ledger.push({ type: 'confrontation', at: 7300, participants: ['harl', 'mara'], things: [{ node: 'r-planks', why: 'rain on the quay' }] },
  { type: 'link', at: 7300, who: 'harl', node: 'c-brawler', label: 'is' });
s = K.reduce(world, ledger);
const step = K.judge.prepare(s, { played: ['mara'], message: 'Mara ducks under his arm and runs for the end of the quay.' });
const answer = JSON.stringify({ reasoning: 'Harl is strong but untrained; the planks are wet.',
  exchanges: [
    { actor: 'mara', text: 'Mara ducks under his arm and runs.', basis: [{ ref: 'judgement' }], unsupported: true },
    { actor: 'harl', text: 'Harl lunges after her and goes down hard on the slick planks.', basis: [{ ref: 'c-brawler' }, { ref: 'r-planks' }] }],
  stated_outcomes: [{ quote: 'ducks under his arm', stands: true }],
  statuses: [{ who: 'harl', text: 'on the ground, winded', until: { minutes: 5 }, quote: '' }],
  over: false });
return K.judge.accept(s, step, answer);`),

  st('fill', 'fill.prepare(s, input?) → Step | null   ·   fill.accept(s, step, answer, { cut? }) → { ok, entries, notes }',
    `<p>Fills in what the setting does not say of those in a confrontation: someone of whom no link to the setting is written gets the concepts of the setting they come under ("a trained soldier", "an ordinary person"), and someone with no written way of acting gets one. The result is <code>link</code> and <code>style</code> entries marked <code>filled: true</code>.</p>
<p>What is filled in is the lowest source: <code>judge</code> uses it to picture someone, never to stop an outcome that was stated. Only concepts of the setting are taken; anything else in the answer is left out with a note. <code>prepare</code> gives <code>null</code> when nobody lacks anything, or when the setting has no concepts to fill in from.</p>`,
    `<p>补上设定没有写到的东西：对抗中的某个人如果没有任何连到设定的线，就给他归入设定里相应的概念（「受过训练的士兵」「普通人」）；没有写明行事方式的，就给他一个。结果是标了 <code>filled: true</code> 的 <code>link</code> 和 <code>style</code> 条目。</p>
<p>补出来的内容是最低一级的依据：<code>judge</code> 用它来想象这个人，但绝不凭它拦下写明的结果。只接受设定里的概念；回答中其他东西会被去掉并留下说明。没有人缺东西、或者设定里没有可用的概念时，<code>prepare</code> 给出 <code>null</code>。</p>`,
    [['who', 'Id[]', 'Whom to fill in. Default: those in the confrontation under way.', '给谁补。默认：正在进行的对抗中的人。'],
     ['played', 'Id[]', 'Those someone plays: how they act is their player\'s, so no way of acting is filled in for them.', '被人扮演的角色：他们怎样行事由扮演者决定，所以不为他们补行事方式。'],
     ['sources', '{ about, ref, text }[]', 'Texts about them the model may judge by.', '关于这些人的文字，供模型判断时参考。'],
     ['recent, message', 'string', 'The end of the story so far, and the latest message.', '到目前为止故事的结尾，以及最新的一条消息。'],
     PROMPT, LANG],
    `s = K.reduce(world, [...ledger, { type: 'confrontation', at: 7300, participants: ['harl', 'mara'] }]);
const step = K.fill.prepare(s, { played: ['mara'], sources: [{ about: 'harl', ref: 'notes:harl', text: 'Harl hauled cargo for twenty years before he kept the ledger.' }] });
const answer = JSON.stringify({ people: [
  { who: 'harl', links: [{ node: 'c-brawler', label: 'is' }, { node: 'r-planks', label: 'is' }] },
  { who: 'mara', links: [{ node: 'c-brawler', label: 'is' }], style: { start: 'a', force: 'b', response: 'c', limit: 'd', stop: 'e' } },
] });
return K.fill.accept(s, step, answer);`),

  st('identify', 'identify.prepare(s, input) → Step | null   ·   identify.accept(s, step, answer, { cut? }) → { ok, people, things, entries, notes }',
    `<p>Tells who a text brings in. A text may show someone without a name the world knows ("a woman with a braid of white hair"), or something at work that is nobody's own ("a bronze bell begins to toll"). The kernel finds who and what of the world is like them — by the words, by what is written of people, by who is near — and the model says which of those candidates it is, or that it is someone new.</p>
<p>The answer is held to the candidates offered: anyone else is left as someone new, with a note. The result names each newcomer that is someone of the world (<code>people</code>: <code>{ name, entity, why }</code>), the nodes of the setting at work (<code>things</code>: <code>{ node, why }</code>), and gives <code>name</code> entries, so that from then on the text's words mean them. <code>prepare</code> gives <code>null</code> when nobody and nothing of the world is like what the text shows.</p>`,
    `<p>判断一段文字带出来的是谁。文字可能写到一个没有用世界里已知名字称呼的人（「一个梳着白发辫的女人」），或者某样正在起作用、又不属于任何人的东西（「一口铜钟开始鸣响」）。内核按字面、按写在人物身上的内容、按谁在附近，找出世界里与之相像的人和物，再由模型说出是这些候选中的哪一个，或者是一个新人。</p>
<p>回答被约束在给出的候选之内：选了别人的，一律当作新人，并留下说明。结果列出每个其实是世界里某人的新面孔（<code>people</code>：<code>{ name, entity, why }</code>）、正在起作用的设定节点（<code>things</code>：<code>{ node, why }</code>），并给出 <code>name</code> 条目，使得从此文字里的那个说法就指他们。世界里没有任何人和物与文字所写的相像时，<code>prepare</code> 给出 <code>null</code>。</p>`,
    [['text', 'string', 'The text that brings them in.', '带出这些人和物的文字。'],
     ['people', '{ name, description?, words }[]', 'Those it shows without a name the world knows: how it calls them, a line about them, and its words about them (which must be in the text).', '文字里没有用已知名字称呼的人：文字怎样叫他、关于他的一句话、以及文字里写他的原话（必须在原文里）。'],
     ['things', '{ words, what? }[]', 'What it shows at work in the scene that is nobody\'s own: its words, and what that was read as.', '文字里写到的、在场景中起作用又不属于任何人的东西：原话，以及它被理解成什么。'],
     ['here, near, played', 'Id[]', '<code>here</code>: those in the scene already (default: those in the confrontation under way) — never the answer. <code>near</code>: people near the story now, always offered. <code>played</code>: those someone plays, never offered.', '<code>here</code>：已经在场的人（默认：正在进行的对抗中的人）——绝不会是答案。<code>near</code>：此刻在故事附近的人，总会列为候选。<code>played</code>：被人扮演的角色，绝不列为候选。'],
     ['sources', '{ about, text }[]', 'Texts of yours about people of the world (looks, habits), used to find and to tell them.', '你手里关于世界中人物的文字（相貌、习惯），用来寻找和辨认。'],
     ['time', 'string', 'The time in words. Default: now as the calendar writes it.', '用文字表示的时间。默认：按历法写出的此刻。'],
     PROMPT, LANG],
    `const text = 'A net-mender sat hunched over his work at the end of the quay, an old man who seemed to see everything.';
const step = K.identify.prepare(s, { text, here: ['mara'],
  people: [{ name: 'the old net-mender', description: 'an old man mending nets who sees everything', words: 'A net-mender sat hunched over his work' }] });
const answer = JSON.stringify({ people: [{ name: 'the old net-mender', id: 'wen', why: 'a net-mender who sees everything' }], things: [] });
return K.identify.accept(s, step, answer);`),
  st('touch', 'touch.prepare(s, input) → Step | null   ·   touch.accept(s, step, answer, { cut? }) → { ok, touched, unmeant, notes }   ·   touch.prepareAll(s, input) → Step[]   ·   touch.acceptAll(s, steps, answers, hows?) → { ok, touched, unmeant, notes, unread?, checks? }   ·   touch.settle(s, reading, answers, hows?) → { ok, touched, unmeant, notes }',
    `<p>Says what of the setting a text brings into play without naming it. A text seldom writes a node's name. It says the thing in everyday words ("she plants a thought in his head", for a node named Suggestion), or shows a situation a rule is about (a spell worked in front of passers-by, for a rule of secrecy). <a href="#query-named"><code>query.named</code></a> finds names; which nodes the words <i>mean</i> takes a model.</p>
<p>The request lists every node of the setting that is the world's own (concepts, rules, abilities and precedents: id, kind, name, gist); then what belongs to those in the scene (<code>owners</code>, and whoever the text speaks of); then the nodes whose name stands in the text as written; then the text. The list of the world's own nodes is the same for every text and stands first, so a provider that caches the start of a request reads it once. A precedent is in play only when the text shows that meeting or situation itself.</p>
<p>The answer is held to what was offered and to the text: a node that was not offered, or whose words are not in the text, is left out with a note. Give <code>touched</code> to <a href="#query-inPlay"><code>query.inPlay</code></a>: each node counts as named; and to <a href="#judge"><code>judge</code></a>, for the message it rules on.</p>
<p><b>A name is an ordinary word too.</b> "Our little angel" names no angel. The nodes whose name stands in the text are shown to the model, and it may say of one that the words are plainly something else there (a nickname, a figure of speech, part of another word): those come back as <code>unmeant</code>, for <code>query.inPlay</code> under the same name, and are then not named by that text. When it could be the node, it is. Read against the whole list, a model says so too easily (measured, not thinking: of a script that spoke of magecraft and the mages' association throughout, one reading in six came back with half a dozen of those names \"not meant\"). So each name the model calls not meant is among the reading's <code>checks</code> too (see below): it is asked about by itself, and stays <code>unmeant</code> only when that check says the same; when the check says the text does mean it, or has no usable answer, the name counts, with a note. <code>prepare</code> gives <code>null</code> when the world has no setting or the text is empty.</p>
<p><b>An ability belongs to those who have it.</b> A human who holds her breath and keeps quiet is not using a spirit's skill of hiding its presence. Read against the whole list, a model that does not think before it answers takes the node whose words are nearest (measured: 9 times of 10 for that sentence). So when a reading has abilities among its <code>touched</code>, it carries <code>checks</code>: one small request for each, asking that one thing by itself — who does it in the text, what they are, who has the ability, whether the ability is bound to what one is (a kind of being, a class, a bloodline) or an art that can be learned, whether the doer is one of those who have it, whether anyone could do the same in the ordinary way. The verdict is made in code from those answers, which are held to each other there: not theirs when the doer is said to be something else; not theirs when the act is ordinary and they are not said to be such; not theirs when the ability is bound to what one is and the doer is someone the world's records know (they have a line in the check's <code>people</code>) and do not show as such. Send them (beside each other) and give the answers, in order, to <code>touch.settle(s, reading, answers)</code>: it returns the reading without the abilities that are not the doer's, and with the names that are meant after all counted again, each with a note. An ability is left out only when every check of it says so; a check without a usable answer (<code>null</code> for none) leaves it in, with a note. A reading without <code>checks</code> needs none. The model is also told to take the node that is exactly the thing and not the wider ones (a spell cast does not bring in the node of the art as a whole): what is wider comes with it by the links.</p>
<p><b>Turn the model's thinking off for this step.</b> The step and its checks carry <code>thinking: 'off'</code>: they are made to be answered straight away. A model that thinks first goes through the nodes one by one and weighs the doubtful ones over and over: thousands of tokens and up to a minute for one sentence, to the same answer or to none. A limit of tokens does not stop it. Where a provider counts the thinking inside the limit (DeepSeek does), a limit that fits the answer is spent on the thinking and the answer comes back empty with <code>finish_reason: "length"</code>; a larger limit helps only some of the time, at half a minute and thousands of tokens a request. So send these requests with thinking off where the provider has a switch for it (DeepSeek: <code>thinking: { type: "disabled" }</code>; elsewhere the lowest <code>reasoning_effort</code>), and at a low temperature where it lets you set one. <code>maxTokens</code>, which goes with the length of the text, is then all a request needs. Measured with one small model on the same texts: not thinking, about a second and 50 to 150 tokens a request, and no less found than when thinking (26 of 28 on a test set, against 22); at temperature 1.0 it finds less (18 to 21 of 28) and the checks are wrong more often (1 in 20, against 1 in 170). Where thinking cannot be turned off, it needs room on top of <code>maxTokens</code>, and how much is the model's habit, which the kernel cannot know.</p>
<p><b>A long text is read in passages.</b> For a character sheet, a script or a chapter use <code>prepareAll</code>: one request for each passage of at most <code>chars</code> characters, cut where the text pauses (paragraphs, then sentences, then clauses). Send them beside each other and give the answers, in order, to <code>acceptAll</code> (with how each ended, when known): it returns one reading of the whole text. A node is meant where any passage shows it; a name is <code>unmeant</code> only when no passage in which it stands means it. A passage without a usable answer (give <code>null</code> for none) is left out with a note and its number in <code>unread</code>; the result is unusable only when no passage could be read. One request for the whole of a long text, held to a limit, misses most of it; a text no longer than <code>chars</code> gives the one request <code>prepare</code> gives. Measured on a script of 10,000 characters with a small thinking model: 9 requests, 12 seconds, where one request took 80 to 130.</p>`,
    `<p>说出一段文字牵涉到、却没有写出名字的设定。文字很少把节点的名字原样写出来：它用日常的说法讲那件事（「她往他脑子里放了个念头」，对应名叫「暗示」的节点），或者写出一条规律所管的情形（当着路人的面施法，对应「神秘必须隐匿」的规律）。<a href="#query-named"><code>query.named</code></a> 只认名字；这些话<i>指的是</i>哪些节点，需要模型来读。</p>
<p>请求里依次列出：设定中属于世界本身的每个节点（概念、规律、能力、先例：id、种类、名字、概要）；在场的人各自拥有的东西（<code>owners</code>，以及文字里说到的人）；然后是名字原样出现在文字里的节点；最后是文字本身。属于世界本身的那份清单对每段文字都一样，并且排在最前面，所以会缓存请求开头的服务商只需读它一次。先例只有在文字写出了那种相遇或情形本身时才算牵涉到。</p>
<p>回答被约束在给出的清单和文字之内：没有列出的节点，或所引的话不在文字里的，一律去掉并留下说明。把 <code>touched</code> 交给 <a href="#query-inPlay"><code>query.inPlay</code></a>：其中每个节点都按「提到了」处理；裁定那条消息时，也交给 <a href="#judge"><code>judge</code></a>。</p>
<p><b>名字也是普通的词。</b>「我们的小天使」说的不是天使。名字出现在文字里的节点会一并列给模型，它可以指出其中哪个在这里明显是别的意思（绰号、比喻、另一个词的一部分）：这些作为 <code>unmeant</code> 返回，同样交给 <code>query.inPlay</code>，那段文字就不算提到了它。拿不准时，算提到了。对着整张清单读的时候，模型太容易这样说（不思考时实测：一份通篇在讲魔术和魔术协会的剧本，六次里有一次会把其中半打名字说成「不是指它」）。所以模型说「不是指它」的每个名字，也在读法的 <code>checks</code> 里（见下）：单独再问一次，只有这次核对也这样说，它才留在 <code>unmeant</code> 里；核对说文字确实指它，或没有可用回答时，这个名字照样算提到了，并留下说明。世界没有设定或文字为空时，<code>prepare</code> 给出 <code>null</code>。</p>
<p><b>能力属于拥有它的人。</b>一个人类屏住呼吸、放轻动作，并不是在用灵体「隐去气息」的技能。对着整张清单读的时候，不先思考就回答的模型会挑字面最接近的节点（实测：那句话 10 次里错 9 次）。所以读法的 <code>touched</code> 里有能力时，会带上 <code>checks</code>：每项能力一个很小的请求，只问这一件事——文字里做这件事的是谁、是什么人，这项能力归谁所有，这项能力是取决于「是什么」（某类存在、某个职阶、某条血统）还是谁都能学的技艺，做事的人是不是拥有者之一，普通人照常能不能做到同样的事。结论由代码根据这些回答得出，并在那里让各项回答互相对得上：文字或记录表明做事的人是别的什么，就不是他的；做的是寻常的事、又没有说他是拥有者，就不是他的；能力取决于「是什么」，而做事的人在世界的记录里有记载（核对输入的 <code>people</code> 里有他那一行）、记录又没有显示他是，就不是他的。把它们并排发出，再把回答按顺序交给 <code>touch.settle(s, reading, answers)</code>：它返回去掉了「不是那个人的能力」、并把其实指的就是它的名字重新算上之后的读法，每项都留有说明。只有某项能力的每个核对都说不是，才会去掉；核对没有可用回答（没有回答就给 <code>null</code>）时保留，并留下说明。没有 <code>checks</code> 的读法不需要这一步。模型还被告知只取恰好是那件事的节点，不取更宽的（施了一个法术，不等于牵涉到整门技艺的节点）：更宽的会顺着连线一起来。</p>
<p><b>这一步请关掉模型的思考。</b>这一步和它的核对请求都带有 <code>thinking: 'off'</code>：它们是按「直接作答」设计的。先思考的模型会把节点挨个过一遍，对拿不准的反复掂量：一句话就要几千 token、最长一分钟，得到的答案相同，或者什么也没有。输出上限拦不住它。服务商把思考算在上限之内时（DeepSeek 就是这样），够写答案的上限会被思考用光，返回的正文为空、<code>finish_reason</code> 为 <code>"length"</code>；把上限放大只是有时管用，而且每个请求要半分钟、几千 token。所以，服务商有开关时请关掉思考再发这些请求（DeepSeek：<code>thinking: { type: "disabled" }</code>；其他服务商用最低的 <code>reasoning_effort</code>），能设温度时用低温度。这样，随文字长度而定的 <code>maxTokens</code> 就是一个请求需要的全部。用同一个小模型在同样的文字上实测：不思考时每个请求约 1 秒、50 到 150 token，找到的并不比思考时少（一组用例 28 项里 26 项，思考时 22 项）；温度 1.0 时找到的变少（28 项里 18 到 21 项），核对也更常出错（20 次错 1 次，低温度时 170 次错 1 次）。实在关不掉思考时，要在 <code>maxTokens</code> 之外另给思考留出余量，留多少取决于模型自己的习惯，内核无从知道。</p>
<p><b>长文字分段读。</b>角色卡、剧本、整章文字请用 <code>prepareAll</code>：每段至多 <code>chars</code> 个字符，各一个请求，在文字自己停顿的地方切开（先按段落，再按句子，再按分句）。把这些请求并排发出，再把回答按顺序交给 <code>acceptAll</code>（知道各自怎样结束的话一并给出）：它返回对整段文字的一份读法。任何一段写出了某个节点，就算牵涉到；一个名字只有在它出现的各段都不是那个意思时才算 <code>unmeant</code>。没有可用回答的段（没有回答就给 <code>null</code>）会被略过，留下说明，段号记在 <code>unread</code> 里；只有一段都读不了时结果才不可用。把整篇长文字放进一个请求、又限制上限，会漏掉大半；不超过 <code>chars</code> 的文字，得到的就是 <code>prepare</code> 给的那一个请求。实测：一万字的剧本、会思考的小模型，9 个请求共 12 秒，而单个请求要 80 到 130 秒。</p>`,
    [['text', 'string', 'The text read.', '要读的文字。'],
     ['owners', 'Id[]', 'Those whose own things the text may show (the scene). Those the text speaks of count by themselves. Default none.', '文字可能写到其所有物的人（在场的人）。文字里说到的人自动算上。默认没有。'],
     PROMPT,
     ['checkPrompts', '{ holder?, meant? }', 'The wording of the checks the reading carries, as <code>prompt</code> (<code>prompts.holder</code>, <code>prompts.meant</code>).', '读法所带核对请求的措辞，写法同 <code>prompt</code>（<code>prompts.holder</code>、<code>prompts.meant</code>）。'],
     ['chars', 'number', '<code>prepareAll</code> only: how long a passage is at most, in characters. Default 1200.', '只用于 <code>prepareAll</code>：每段至多多少个字符。默认 1200。']],
    `const text = 'Harl lunges at her across the quay in the downpour.';
const step = K.touch.prepare(s, { text });
// "wet planks" is not written anywhere in the text; "rr-tide" is not a node of this world
const answer = JSON.stringify({ touched: [{ id: 'r-planks', quote: 'lunges at her across the quay in the downpour' }, { id: 'rr-tide', quote: 'the quay' }], not_meant: [] });
const got = K.touch.accept(s, step, answer);
const named = K.query.inPlay(s, { texts: [text] }).nodes.map((n) => n.id);
const read = K.query.inPlay(s, { texts: [text], touched: got.touched, unmeant: got.unmeant }).nodes.map((n) => ({ id: n.id, tie: n.tie }));
return { ...got, named, read };`),
];
