// A small 2D game on the CanonEngine kernel: the same town as the story at the top of the home page, as a game. The
// game is the host. It decides who sees what (by distance: the engine has no space), writes what happened into the
// ledger, and asks the kernel what follows: who knows what, what has come due, and whether a line may be said. Every
// rule of the town below is the game's own data; the engine is only called.
// What you say to someone in your own words goes to a model (ford-free.js): a run recorded in advance, or the
// visitor's own connection. The model thinks for that person from what the kernel says they know, and what it
// writes reaches the ledger only through the kernel's checks.
import { PROVIDERS, backRequest, complete, loadConnection, saveConnection, signature, writeRequest } from './ford-free.js';

const T = 32, COLS = 30, ROWS = 17, SIGHT = 5;
const DAY = 1440, START = 8 * 60;

const TEXT = {
  en: {
    names: { you: 'Ilse', maren: 'Maren', voss: 'Captain Voss', tobin: 'Tobin', hester: 'Hester', inn: 'the inn', garrison: 'the garrison', stall: 'the bread stall', river: 'the river', oven: 'the bakehouse' },
    desc: { you: 'A deserter travelling under another name.', maren: 'Keeps the inn.', voss: 'Commands the garrison.', tobin: 'A boy who is always somewhere he should not be.', hester: 'Bakes and sells the town’s bread.' },
    labels: { inn: 'Inn', garrison: 'Garrison', stall: 'Bread', oven: 'Bakehouse', weir: 'weir' },
    ev: {
      desertion: ['Ilse is the deserter the garrison hunts', 'Ilse deserted the garrison at Kell and travels under another name.'],
      arrive: ['Ilse arrives in Harrow Ford', 'A stranger walks into Harrow Ford by the west road.'],
      fell: ['Tobin falls into the river', 'Skipping stones above the weir, Tobin slips and goes under.'],
      rescue: ['Ilse pulls Tobin out of the river', 'Ilse wades in and drags the boy to the bank.'],
      walked: ['Ilse watches Tobin struggle and walks on', 'Tobin claws his way out by himself. He saw who watched.'],
      buy: ['Ilse buys a loaf from Hester', 'Two coppers for a warm loaf.'],
      theft: ['Ilse takes a loaf from Hester’s stall', 'A loaf goes into Ilse’s coat, unpaid.'],
      room: ['Ilse takes a room at the inn', 'Two coppers a night, paid in advance.'],
      confession: ['Ilse tells Maren who she is', 'In the back room Ilse tells Maren she is the deserter the garrison hunts. Maren bolts the door.'],
      tobin_told: ['Tobin tells Hester who took her bread', 'Tobin runs to Hester with what he saw.'],
      report: ['Hester reports the theft to the garrison', 'Hester tells Captain Voss a stranger has been taking her bread.'],
      gossip: ['Hester tells the street about the thief', 'By evening the whole street has heard about the stranger and the bread.'],
      questioning: ['Captain Voss asks at the inn about the new guest', 'Voss asks Maren who her guest is.'],
      covered: ['Maren covers for her guest', '“A cloth trader,” Maren says. Voss does not quite believe her.'],
      betrayal: ['Maren tells Voss who her guest is', '“I hid a deserter,” Maren says later, “I won’t hide a thief.” She tells Voss everything.'],
      sleep: ['Ilse sleeps at the inn', ''],
      arrest: ['The garrison arrests Ilse', 'Voss and two of his men take Ilse in.'],
      leave: ['Ilse leaves Harrow Ford', 'She takes the west road out of town.'],
    },
    // the town's own fixed event, as a history pack's HARD one: it comes whatever the player does
    canon: ['The garrison searches the inn', 'Captain Voss and his men turn the inn upside down, looking for the deserter.'],
    c: {
      tobin_tells: 'Tobin tells Hester what he saw', report: 'Hester reports the theft to the garrison', gossip: 'Hester tells the street about the thief',
      question: 'Captain Voss asks at the inn about the new guest', arrest: 'The garrison comes for Ilse',
    },
    bond: 'she hides a deserter, by her own choice',
    pred: { wanted_by: '{a} is wanted by {b}', owes_life_to: '{a} owes his life to {b}', lodges_at: '{a} lodges at {b}' },
    short: { desertion: 'who Ilse is', theft: 'the theft', rescue: 'the rescue', walked: 'the walk-on' },
    lines: {
      hester_thief: '“Thief! Don’t you come near my bread.”',
      hester_plain: '“Fresh loaves, still warm. Two coppers.”',
      tobin_quiet: '“I didn’t see anything. Honest.”',
      tobin_tell: '“I saw you take that bread! I’m telling Hester!”',
      tobin_owes: '“You pulled me out of the river. I won’t forget it.”',
      tobin_watched: '“You just watched me. You just stood there and watched.”',
      tobin_plain: '“Are you new? Nobody’s ever new here.”',
      maren_cold: '“I hid a deserter. I won’t hide a thief.”',
      maren_warm: '“Keep your head down. If Voss asks, you sell cloth.”',
      maren_heard: '“Hester says a stranger’s been taking her bread. That wouldn’t be you?”',
      maren_plain: '“A room? Two coppers a night.”',
      voss_deserter: '“Ilse Varga. Deserter. You’re coming with me.”',
      voss_thief: '“Bread thief. Pay Hester double, or a night in the cell.”',
      voss_plain: '“Move along, traveller.”',
      river: 'Tobin is in the water above the weir, going under.',
      door: 'The inn door. Your room is upstairs.',
      west: 'The west road out of Harrow Ford.',
    },
    opt: { rescue: 'Wade in and pull him out', walk: 'Walk on', buy: 'Buy a loaf (2 coppers)', steal: 'Take a loaf while nobody is looking', room: 'Take a room', confess: 'Tell her who you really are', sleep: 'Sleep until morning', leave: 'Leave Harrow Ford', bye: 'Leave', again: 'Start again' },
    ui: {
      start: 'Click to play', talk: 'Space', hint: 'Arrow keys or WASD to walk · Space to talk · or click where to go', again: 'Start again',
      head: 'The world, as the game wrote it', written: 'Written by the game', knows: 'Who knows what', come: 'Still to come', held: 'Held back at the last word',
      none: 'Nothing yet.', nothing: 'Nothing is waiting.', yes: 'knows', no: '—', due: 'due', from: 'from {t}', unaware: 'not ready: {who} does not know why',
      needs: 'needs', is: 'yes', isnt: 'no', day: 'Day {d}',
      foot: 'Walking, the bread and the river use no model: the game writes the entries, and who knows what, what comes due, which lines may be said and which choices are open are the kernel’s answers (query.knowsOf, query.due, query.check, choose.offer). What you say or do to someone goes to a model: it is given only what that person knows (deliberate), and what it writes goes into the ledger only through the kernel’s checks (read, foresee). What the town’s fixed event needs is given to them as fixed: a text that ends one of those lives is found in code (read → broken) and sent back.',
      arrested: 'Captain Voss takes you in.', left: 'You leave Harrow Ford.', endknow: 'What the town knows of you',
      endnone: 'Nobody knows anything about you.', seen: 'Seen by {who}', unseen: 'Nobody saw.',
      knowsC: '{who} knows of {what}', notC: 'not: {c}', happenedC: '{what} has happened',
      fixed: 'fixed', fixedNeeds: 'needs {who} alive: whatever you try, they live until then', died: '{a} is dead', dead: 'dead',
    },
    kind: { event: 'event', facts: 'fact', learn: 'learns', consequence: 'to come', over: 'settled', relation: 'relation', time: 'time', knows: 'knows', grudge: 'grudge' },
    free: {
      said: '{you} says to {who}: “{line}”', you: '{you}: “{line}”',
      did: 'What {you} tries on {who} (only tried: how it goes is not written yet): {line}', youDid: '{you} tries: {line}',
      dies: '{who} dies', needs: 'the town needs {who} alive until “{ev}” ({t})', noFix: 'the model wrote the death a second time; nothing was written',
      doGo: 'Do', doTag: 'do', back: 'Sent back by the kernel', backWhy: '{why}: what you do is an attempt',
      bg: 'Harrow Ford is a small town on a river. Maren keeps the inn; Captain Voss commands the garrison and keeps order in the town; Hester bakes bread and sells it from a stall in the street; Tobin is a boy of the town. Ilse came in by the west road this morning, and nobody in town has seen her before.',
      rules: 'Harrow Ford is a small town on a river. Maren keeps the inn; Captain Voss commands the garrison, which is hunting a deserter; Ilse is a woman who came to town today; Hester sells bread in the street; Tobin is a boy of the town. Word travels fast in a small town, but only through the mouths of those who know. Only small things that come within a day: word passed on, questions asked, someone reported, help given.',
      // the game's own word to the kernel's steps (prompt.add): in this town, who Ilse is is an event of the ledger
      readAdd: ['In this game who Ilse really is, is the event "desertion": whoever in the text is told, or works out, that she is the deserter learns of that event (learned, event "desertion"); this is not a knows entry.'],
      foreseeAdd: ['Passing on who Ilse really is, is passing on the event "desertion": it is then in because.'],
      ph: 'Say something to {who}, or do something…', go: 'Say', tries: 'Recorded with a real model. Pick a line:', none: 'No recorded run fits this moment (a recording is shown only where the model would be asked the same thing).',
      own: 'Use my own API key and say anything', live: 'Live · {model}', change: 'change', replay: 'Replay of a real run: the model’s answers were recorded; the kernel’s checks run now.',
      steps: { think: '{who} thinks it over, knowing only what {who} knows (deliberate)', write: 'the answer is written from that', read: 'the kernel reads the exchange and checks it (read)', foresee: 'what will come of it (foresee)', back: 'the draft is sent back: it kills someone the town needs (read · fixed → broken)', again: 'written again: the attempt falls short', check: 'what was foreseen for whom the town needs is read too (read · fixed)' },
      head: 'What the model did this turn', kept: 'Kept back by {who}', dropped: 'Not taken by the kernel', allIn: 'Everything the model read was taken.', failed: 'The request failed: {msg}',
      keys: { title: 'Play live with your own key', prov: 'Provider', url: 'Base URL', model: 'Model', key: 'API key', remember: 'Remember in this browser', go: 'Play live', back: 'Back to the replays',
        note: 'Your key stays in your browser. Requests go from your browser straight to the provider you pick, never through a server of ours. Each line you say makes about four requests.' },
    },
  },
  zh: {
    names: { you: '林渡', maren: '秦娘', voss: '魏校尉', tobin: '小满', hester: '何婶', inn: '客栈', garrison: '守备所', stall: '烧饼摊', river: '河', oven: '烧饼铺' },
    desc: { you: '一个改名换姓赶路的女逃兵。', maren: '客栈的老板娘。', voss: '守备队的头领。', tobin: '一个总待在不该待的地方的孩子。', hester: '镇上做烧饼卖烧饼的。' },
    labels: { inn: '客栈', garrison: '守备所', stall: '烧饼', oven: '烧饼铺', weir: '堰' },
    ev: {
      desertion: ['林渡就是守备队在抓的逃兵', '林渡从凯尔的守备队逃了出来，改名换姓赶路。'],
      arrive: ['林渡来到渡口镇', '一个外乡人从西边的路走进了渡口镇。'],
      fell: ['小满掉进了河里', '小满在堰口上游打水漂，脚下一滑，沉了下去。'],
      rescue: ['林渡把小满从河里救起', '林渡蹚进水里，把孩子拖上了岸。'],
      walked: ['林渡看着小满挣扎，走开了', '小满自己扒着石头爬了上来。他看见了是谁在旁边看着。'],
      buy: ['林渡向何婶买了一个烧饼', '两文钱，一个热烧饼。'],
      theft: ['林渡从何婶的摊上拿走一个烧饼', '一个烧饼进了林渡的怀里，没给钱。'],
      room: ['林渡在客栈住下', '一晚两文，先付。'],
      confession: ['林渡向秦娘说出身份', '在后屋，林渡告诉秦娘，自己就是守备队在抓的逃兵。秦娘闩上了门。'],
      tobin_told: ['小满告诉何婶是谁拿了烧饼', '小满跑去把看见的事告诉了何婶。'],
      report: ['何婶向守备所报了偷窃', '何婶告诉魏校尉，有个外乡人在偷她的烧饼。'],
      gossip: ['何婶在街上说起了那个贼', '到了傍晚，整条街都听说了外乡人和烧饼的事。'],
      questioning: ['魏校尉到客栈打听新来的客人', '魏校尉问秦娘，她的客人是谁。'],
      covered: ['秦娘替客人遮掩', '“贩布的。”秦娘说。魏校尉不太信。'],
      betrayal: ['秦娘把客人的身份告诉了魏校尉', '“逃兵我藏，贼我不藏。”秦娘说。她把什么都告诉了魏校尉。'],
      sleep: ['林渡在客栈睡了一夜', ''],
      arrest: ['守备队抓走了林渡', '魏校尉带着两个手下把林渡押走了。'],
      leave: ['林渡离开了渡口镇', '她从西边的路出了镇。'],
    },
    canon: ['守备队搜查客栈', '魏校尉带着手下把客栈翻了个底朝天，搜那个逃兵。'],
    c: {
      tobin_tells: '小满把看见的告诉何婶', report: '何婶去守备所报案', gossip: '何婶在街上说起那个贼',
      question: '魏校尉到客栈打听新来的客人', arrest: '守备队来抓林渡',
    },
    bond: '她在窝藏一个逃兵，而且是她自己选的',
    pred: { wanted_by: '{b}在追捕{a}', owes_life_to: '{a}欠{b}一条命', lodges_at: '{a}住在{b}' },
    short: { desertion: '林渡的身份', theft: '偷烧饼', rescue: '河边救人', walked: '见死不救' },
    lines: {
      hester_thief: '“贼！别靠近我的烧饼。”',
      hester_plain: '“刚出炉的烧饼，还热着。两文一个。”',
      tobin_quiet: '“我什么都没看见。真的。”',
      tobin_tell: '“我看见你拿烧饼了！我要告诉何婶！”',
      tobin_owes: '“是你把我从河里拉上来的。我记着呢。”',
      tobin_watched: '“你就那么看着。你就站在那儿看着。”',
      tobin_plain: '“你是新来的？这儿从来没有新来的人。”',
      maren_cold: '“逃兵我藏，贼我不藏。”',
      maren_warm: '“低着头过日子。魏校尉要是问，你就是贩布的。”',
      maren_heard: '“何婶说有个外乡人偷她的烧饼。不会是你吧？”',
      maren_plain: '“住店？一晚两文。”',
      voss_deserter: '“林渡。逃兵。跟我走。”',
      voss_thief: '“偷烧饼的。赔何婶双倍，要么去牢里过一夜。”',
      voss_plain: '“走你的路，外乡人。”',
      river: '小满在堰口上游的水里，正往下沉。',
      door: '客栈的门。你的房间在楼上。',
      west: '出渡口镇往西的路。',
    },
    opt: { rescue: '蹚进水里把他拉上来', walk: '走开', buy: '买一个烧饼（两文）', steal: '趁没人注意拿一个', room: '住店', confess: '告诉她你的真实身份', sleep: '睡到天亮', leave: '离开渡口镇', bye: '离开', again: '重新开始' },
    ui: {
      start: '点一下开始玩', talk: '空格', hint: '方向键或 WASD 走动 · 空格键说话 · 也可以点击要去的地方', again: '重新开始',
      head: '游戏写下的世界', written: '游戏写进账本的', knows: '谁知道什么', come: '还没到来的事', held: '最后一句话之前被拦下的',
      none: '还没有。', nothing: '没有等着发生的事。', yes: '知道', no: '—', due: '到期', from: '{t} 起', unaware: '还不会发生：{who}不知道起因',
      needs: '需要', is: '是', isnt: '否', day: '第 {d} 天',
      foot: '走动、烧饼、河边这些不用模型：条目由游戏写进账本，谁知道什么、什么时候到期、哪句话能说、哪些选项可选，都是内核的回答（query.knowsOf、query.due、query.check、choose.offer）。你对人说的话、做的事交给模型：模型只拿到这个人知道的事（deliberate），它写出的东西要过内核的检查才进账本（read、foresee）。镇子的固定事件需要的人，作为 fixed 交给这两步：写死了其中一人的文字，由代码查出来（read → broken）并退回。',
      arrested: '魏校尉把你押走了。', left: '你离开了渡口镇。', endknow: '镇上的人知道你什么',
      endnone: '没有人知道你的任何事。', seen: '看见的人：{who}', unseen: '没有人看见。',
      knowsC: '{who}知道「{what}」', notC: '不是：{c}', happenedC: '「{what}」已经发生',
      fixed: '固定', fixedNeeds: '需要{who}活着：不管你做什么，他们都会活到那时', died: '{a}死了', dead: '已死',
    },
    kind: { event: '事件', facts: '事实', learn: '得知', consequence: '将要发生', over: '已了结', relation: '关系', time: '时间', knows: '知道', grudge: '记恨' },
    free: {
      said: '{you}对{who}说：“{line}”', you: '{you}：“{line}”',
      did: '{you}对{who}尝试做的事（只是尝试，结果还没写）：{line}', youDid: '{you}尝试：{line}',
      dies: '{who}死了', needs: '镇子需要{who}活到「{ev}」（{t}）', noFix: '模型第二次还是写死了人；什么都没有写进账本',
      doGo: '做', doTag: '做', back: '被内核退回', backWhy: '{why}：你做的事只是尝试',
      bg: '渡口镇是河边的一个小镇。秦娘开着客栈；魏校尉管着守备所，也管镇上的治安；何婶做烧饼，在街边摆摊卖；小满是镇上的孩子。林渡是个外乡女子，今天早上从西边的路走进镇子，镇上谁也没见过她。',
      rules: '渡口镇是河边的一个小镇。秦娘开着客栈；魏校尉管着守备所，守备队正在追捕一个逃兵；林渡是今天刚到的外乡女子；何婶在街边卖烧饼；小满是镇上的孩子。小镇不大，话传得快，但只经知情的人的嘴传。只写一天之内会发生的小事：传话、打听、告发、帮忙。',
      readAdd: ['在这个游戏里，林渡的真实身份就是事件 "desertion"：文字里谁被告知、或者自己看出她就是那个逃兵，谁就得知了这个事件（learned，event 为 "desertion"），不要写成 knows。'],
      foreseeAdd: ['把林渡的真实身份传出去，就是把事件 "desertion" 传出去：这时它要写进 because。'],
      ph: '对{who}说点什么，或者做点什么……', go: '说', tries: '用真模型录下的对局，点一句试试：', none: '这个局面没有录下的对局（只有模型会被问到同一个问题时，才放录像）。',
      own: '用我自己的 API key，想说什么说什么', live: '实时 · {model}', change: '换', replay: '真实运行的回放：模型的回答是录下来的，内核的检查是现在现跑的。',
      steps: { think: '{who}在想，只凭{who}知道的事（deliberate）', write: '照这个心思写出回答', read: '内核读这段对话并检查（read）', foresee: '推演会引出什么（foresee）', back: '初稿被退回：它写死了镇子需要的人（read · fixed → broken）', again: '重写：这次尝试没有成', check: '推演出的、牵涉镇子需要的人的后果，也要读一遍（read · fixed）' },
      head: '模型这一轮', kept: '{who}没说出口的', dropped: '内核没收下的', allIn: '模型读出的都收下了。', failed: '请求失败：{msg}',
      keys: { title: '用你自己的 key 实时玩', prov: '服务商', url: 'Base URL', model: '模型', key: 'API key', remember: '在这个浏览器里记住', go: '开始实时玩', back: '回到回放',
        note: 'key 只留在你的浏览器里，请求从你的浏览器直接发给你选的服务商，不经过我们的服务器。每说一句大约发 4 个请求。' },
    },
  },
};

const PEOPLE = ['maren', 'voss', 'tobin', 'hester'];
// The town's fixed event (the game's data, as a HARD event is a history pack's): on the morning of the fourth day the
// garrison searches the inn, whatever the player has done. It needs Voss and Maren, so until then their lives are what
// the kernel's read is told must not end (fixed): a text that ends one is sent back, and the act stays an attempt.
const CANON = { id: 'search', at: 3 * DAY + 9 * 60, needs: ['voss', 'maren'] };
const SECRETS = ['desertion', 'theft', 'rescue', 'walked'];
const COLOR = { dead: '#8e97a6', ink: '#0c1222', paper: '#eef1f5', ground: '#e3e8de', path: '#d3d9e2', water: '#bcdde8', wave: '#86bccc', tree: '#9db497', treeEdge: '#5f7a5a', roof: '#1b2542', ridge: '#33436e', wall: '#ffffff', you: '#ff78ac', kept: '#56d6e2', holds: '#f1b84c', muted: '#535e77' };

// ---- the town: the game's own map ----
const RECTS = {
  inn: { x: 2, y: 6, w: 6, h: 5, door: [4, 10] },
  garrison: { x: 22, y: 6, w: 6, h: 5, door: [24, 10] },
  oven: { x: 5, y: 13, w: 4, h: 3, door: [6, 13] },
};
const STALL = { x: 14, y: 9, w: 2, h: 1 };
const TREES = [[1, 4], [7, 3], [26, 4], [28, 5], [0, 15], [12, 15], [19, 15], [27, 14], [29, 16], [3, 4], [16, 4], [23, 15]];
const WEIR = [18, 19, 20, 21];
const PATHS = (() => {
  const p = new Set();
  for (let x = 0; x < COLS; x++) p.add(`${x},12`);
  for (let y = 3; y < ROWS; y++) { p.add(`10,${y}`); p.add(`11,${y}`); }
  for (let y = 3; y < 12; y++) p.add(`20,${y}`);
  for (const [x, y] of [[4, 11], [24, 11], [6, 12], [14, 10], [15, 10], [14, 11], [15, 11]]) p.add(`${x},${y}`);
  return p;
})();
const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
function blocked(x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return true;
  if (y <= 2) return true;
  if (Object.values(RECTS).some((r) => inRect(r, x, y)) || inRect(STALL, x, y)) return true;
  return TREES.some(([a, b]) => a === x && b === y);
}
function route(from, to, occupied) {
  const key = (x, y) => `${x},${y}`;
  const prev = new Map([[key(...from), null]]);
  const q = [from];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === to[0] && y === to[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (prev.has(k) || blocked(nx, ny)) continue;
      if (occupied?.has(k) && !(nx === to[0] && ny === to[1])) continue;
      prev.set(k, [x, y]); q.push([nx, ny]);
    }
  }
  if (!prev.has(key(...to))) return null;
  const out = [];
  for (let c = to; c && !(c[0] === from[0] && c[1] === from[1]); c = prev.get(key(...c))) out.unshift(c);
  return out;
}

// ---- the world the kernel keeps ----
function worldDef(L) {
  const N = L.names;
  return {
    id: 'harrow-ford', language: L === TEXT.zh ? 'zh' : 'en', calendar: { tick: 'one minute', day: DAY, hour: 60 },
    predicates: [
      { id: 'wanted_by', value_type: 'entity_ref', description: 'who is hunting them' },
      { id: 'owes_life_to', value_type: 'entity_ref', description: 'whom they owe their life' },
      { id: 'lodges_at', value_type: 'entity_ref', description: 'where they have a room' },
      { id: 'alive', value_type: 'boolean', description: 'whether they are alive' },
    ],
    entities: [
      ...['you', ...PEOPLE].map((id) => ({ id, name: N[id], kind: 'person', description: L.desc[id] })),
      ...['inn', 'garrison', 'stall', 'river', 'oven'].map((id) => ({ id, name: N[id], kind: 'place' })),
    ],
  };
}

export function startGame(root, K, getLang) {
  let L = TEXT[getLang()] || TEXT.en;
  const $ = (sel) => root.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tr = (s, v = {}) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  const canvas = $('canvas'), ctx = canvas.getContext('2d');
  canvas.height = ROWS * T;
  // on a narrow screen the map is not shrunk to nothing: a window of it follows you
  let view = COLS, camX = 0;
  const fit = () => { const w = canvas.parentElement.clientWidth; view = w && w < 620 ? 13 : COLS; if (canvas.width !== view * T) canvas.width = view * T; };

  let world, entries, s, clock, you, npcs, flags, lastHeld, ended, fresh, dialog, walking, lastTurn, gen = 0, keysOpen = false, told = {}, lastWords = null;
  // gone: who the ledger says is dead; deeds: the events of what the player did in her own words
  let gone = new Set(), deeds = [];
  // free talk: the recorded runs (loaded with the game), the visitor's connection, and what was asked live
  let replays = null, conn = loadConnection();
  const liveLog = [], used = new Set();
  root.__fordLog = liveLog;
  import('./ford-replays.js').then((m) => { replays = m.default; if (dialog && !dialog.busy) open(dialog); }).catch(() => { replays = { en: [], zh: [] }; });
  const when = (tick) => { const d = Math.floor(tick / DAY) + 1, m = tick % DAY; return `${tr(L.ui.day, { d })} · ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

  function reset() {
    world = K.createWorld(worldDef(L));
    entries = [
      { type: 'event', at: 0, id: 'desertion', title: L.ev.desertion[0], account: L.ev.desertion[1], actors: ['you'], knownTo: [] },
      { type: 'facts', at: 0, changes: [{ entity: 'you', predicate: 'wanted_by', set: 'voss' }] },
      { type: 'event', at: START, id: 'arrive', title: L.ev.arrive[0], account: L.ev.arrive[1], actors: ['you'], places: [], knownTo: 'public' },
    ];
    clock = START; you = { x: 0, y: 12, dx: 0, dy: 12 };
    npcs = {
      maren: { x: 5, y: 11 }, voss: { x: 25, y: 11 }, tobin: { x: 8, y: 3 }, hester: { x: 15, y: 8 },
    };
    for (const n of Object.values(npcs)) { n.dx = n.x; n.dy = n.y; n.inside = false; }
    flags = { fell: false, room: false, done: new Set() };
    lastHeld = []; ended = null; fresh = new Set(entries.map((_, i) => i)); dialog = null; walking = null; lastTurn = null; gen++; used.clear(); told = {}; lastWords = null; gone = new Set(); deeds = [];
    s = K.reduce(world, entries);
    draw(); panel();
  }

  // ---- writing to the ledger, and asking it ----
  function write(...es) {
    for (const e of es) { fresh.add(entries.length); entries.push({ at: clock, ...e }); }
    s = K.reduce(world, entries);
    gone = new Set(PEOPLE.filter((id) => { const f = K.query.fact(s, id, 'alive'); return f.known && f.value === false; }));
  }
  /** What the kernel's read is told must not come about in a text: the death of whom the fixed event still needs. */
  const fixedLines = () => (clock >= CANON.at ? [] : CANON.needs.filter((w) => !gone.has(w)).map((w) => ({
    ref: `canon:${CANON.id}`, entity: w, predicate: 'alive', value: false, only_by: tr(L.free.needs, { who: L.names[w], ev: L.canon[0], t: when(CANON.at) }),
  })));
  const happened = (id) => !!K.query.event(s, id);
  /** A column's name: the game's own short name, or the title the model gave a deed (cut short). */
  const shortOf = (id) => { if (L.short[id]) return L.short[id]; const t = K.query.event(s, id)?.title || id; return [...t].length > 14 ? `${[...t].slice(0, 13).join('')}…` : t; };
  const knows = (who, ev) => happened(ev) && K.query.knowsOf(s, who, ev, clock);

  // A condition is data: what has to be so for a line to be said or a choice offered. The kernel answers it
  // (query.check), part by part; the game only puts each part into words for the panel.
  const check = (c) => K.query.check(s, c, clock);
  function partText(p) {
    const t = p.test;
    const text = t.happened ? tr(L.ui.happenedC, { what: L.short[t.happened] || t.happened })
      : t.knows ? tr(L.ui.knowsC, { who: L.names[t.knows], what: L.short[t.of] || t.of })
      : t.fact ? tr(L.pred[t.fact[1]], { a: L.names[t.fact[0]], b: L.names[t.is] || t.is })
      : JSON.stringify(t);
    return p.wanted ? text : tr(L.ui.notC, { c: text });
  }
  const owes = { fact: ['tobin', 'owes_life_to'], is: 'you' };
  const lodges = { fact: ['you', 'lodges_at'], is: 'inn' };

  // ---- what each person says: the first line whose condition holds; the ones before it were held back ----
  const LINES = {
    hester: [{ key: 'hester_thief', needs: { knows: 'hester', of: 'theft' } }, { key: 'hester_plain' }],
    tobin: [
      { key: 'tobin_quiet', needs: { all: [{ knows: 'tobin', of: 'theft' }, owes] } },
      { key: 'tobin_tell', needs: { knows: 'tobin', of: 'theft' }, then: () => schedule('tobin_tells', { by: ['tobin'], to: ['hester'], informs: ['hester'], because: ['theft'], comes: clock + 15 }) },
      { key: 'tobin_owes', needs: owes },
      { key: 'tobin_watched', needs: { knows: 'tobin', of: 'walked' } },
      { key: 'tobin_plain' },
    ],
    maren: [
      { key: 'maren_cold', needs: { all: [{ knows: 'maren', of: 'desertion' }, { knows: 'maren', of: 'theft' }] } },
      { key: 'maren_warm', needs: { knows: 'maren', of: 'desertion' } },
      { key: 'maren_heard', needs: { knows: 'maren', of: 'theft' } },
      { key: 'maren_plain' },
    ],
    voss: [
      { key: 'voss_deserter', needs: { knows: 'voss', of: 'desertion' }, then: () => end('arrested') },
      { key: 'voss_thief', needs: { knows: 'voss', of: 'theft' } },
      { key: 'voss_plain' },
    ],
  };
  const CHOICES = {
    stall: [
      { key: 'buy', when: () => !npcs.hester.inside && !gone.has('hester'), needs: { not: { knows: 'hester', of: 'theft' } }, then: () => act('buy', { affected: ['hester'], places: ['stall'] }, 2, `buy${entries.length}`) },
      { key: 'steal', needs: { not: { happened: 'theft' } }, then: steal },
    ],
    maren: [
      { key: 'room', needs: { not: lodges }, then: takeRoom },
      { key: 'confess', needs: { all: [lodges, { not: { knows: 'maren', of: 'desertion' } }] }, then: confess },
    ],
    door: [{ key: 'sleep', needs: lodges, then: sleep }],
    river: [{ key: 'rescue', then: () => riverChoice(true) }, { key: 'walk', then: () => riverChoice(false) }],
    west: [{ key: 'leave', then: () => end('left') }],
  };

  function say(who) {
    const held = [];
    for (const line of LINES[who]) {
      const r = line.needs ? check(line.needs) : { ok: true, parts: [] };
      if (r.ok) { lastHeld = held; line.then?.(); return L.lines[line.key]; }
      held.push({ who, text: L.lines[line.key], parts: r.parts.map((p) => ({ ok: p.ok, text: partText(p) })) });
    }
    lastHeld = held;
    return '';
  }
  // what is open to you: the kernel keeps the choices whose needs hold (choose.offer); where you stand is the game's
  const offered = (list) => {
    const here = (list || []).filter((c) => !c.when || c.when());
    if (!here.length) return [];
    const open = new Set(K.choose.offer(s, { options: here.map((c) => ({ id: c.key, text: c.key, ...(c.needs ? { needs: c.needs } : {}) })), at: clock }).open.map((o) => o.id));
    return here.filter((c) => open.has(c.key));
  };

  // ---- acts: what the game decides happened, and who saw it ----
  const visible = (id) => !npcs[id].inside;
  const witnesses = () => PEOPLE.filter((id) => visible(id) && !gone.has(id) && Math.hypot(npcs[id].x - you.x, npcs[id].y - you.y) <= SIGHT);
  function act(id, o, minutes = 1, uid = id) {
    const seen = o.knownTo ?? witnesses();
    write({ type: 'event', id: uid, title: L.ev[id][0], account: L.ev[id][1], actors: ['you'], ...o, knownTo: seen });
    advance(minutes);
    return seen;
  }
  function schedule(key, o) {
    if (flags.done.has(key)) return;
    flags.done.add(key);
    write({ type: 'consequence', id: key, what: L.c[key], ...o });
  }
  function hesterKnows() {
    schedule('report', { by: ['hester'], to: ['garrison'], informs: ['voss'], because: ['theft'], comes: clock + 40 });
    schedule('gossip', { by: ['hester'], informs: ['maren', 'tobin'], because: ['theft'], comes: clock + 60 });
  }
  function steal() {
    const seen = act('theft', { affected: ['hester'], places: ['stall'] }, 1, 'theft');
    if (seen.includes('hester')) hesterKnows();
    note(seen.length ? tr(L.ui.seen, { who: seen.map((w) => L.names[w]).join(', ') }) : L.ui.unseen);
  }
  function takeRoom() {
    flags.room = true;
    write({ type: 'event', id: 'room', title: L.ev.room[0], account: L.ev.room[1], actors: ['you'], affected: ['maren'], places: ['inn'], knownTo: 'public',
      changes: [{ entity: 'you', predicate: 'lodges_at', set: 'inn' }] });
    schedule('question', { by: ['voss'], to: ['maren', 'inn'], because: ['room'], comes: clock + 90 });
    advance(2);
  }
  function confess() {
    write({ type: 'event', id: 'confession', title: L.ev.confession[0], account: L.ev.confession[1], actors: ['you'], affected: ['maren'], places: ['inn'], knownTo: ['maren'] },
      { type: 'learn', who: ['maren'], event: 'desertion' },
      { type: 'relation', people: ['you', 'maren'], bond: L.bond });
    advance(10);
  }
  function riverChoice(save) {
    if (save) {
      act('rescue', { affected: ['tobin'], places: ['river'], changes: [{ entity: 'tobin', predicate: 'owes_life_to', set: 'you' }], knownTo: [...new Set(['tobin', ...witnesses()])] }, 6);
    } else {
      act('walked', { affected: ['tobin'], places: ['river'], knownTo: [...new Set(['tobin', ...witnesses()])] }, 1);
    }
    npcs.tobin.y = 3;
  }
  function sleep() {
    const morning = (Math.floor(clock / DAY) + 1) * DAY + 7 * 60;
    write({ type: 'event', id: `sleep${Math.floor(clock / DAY)}`, title: L.ev.sleep[0], actors: ['you'], places: ['inn'], knownTo: ['maren'] });
    advance(morning - clock, true);
    write({ type: 'time' });
  }

  // ---- time passes: people go about their day, and what has come due happens ----
  function target(id) {
    if (gone.has(id)) return [npcs[id].x, npcs[id].y];
    const m = clock % 60;
    if (id === 'hester') return m < 30 ? [15, 8] : [6, 12];
    if (id === 'voss') { const d = clock % DAY; return d >= 570 && d < 630 ? [17, 11] : [25, 11]; }
    if (id === 'tobin') return flags.fell ? (Math.floor(clock / 20) % 2 ? [13, 11] : [17, 10]) : [8, 3];
    return [npcs[id].x, npcs[id].y];
  }
  function stepPeople() {
    const occ = new Set([`${you.x},${you.y}`, ...Object.values(npcs).map((n) => `${n.x},${n.y}`)]);
    for (const id of PEOPLE) {
      const n = npcs[id], [tx, ty] = target(id);
      if (n.x === tx && n.y === ty) { n.inside = id === 'hester' && tx === 6 && ty === 12; continue; }
      n.inside = false;
      occ.delete(`${n.x},${n.y}`);
      const r = route([n.x, n.y], [tx, ty], occ);
      if (r?.length && !occ.has(`${r[0][0]},${r[0][1]}`)) { n.x = r[0][0]; n.y = r[0][1]; }
      occ.add(`${n.x},${n.y}`);
    }
  }
  function advance(minutes, jump = false) {
    const to = clock + minutes;
    while (clock < to && !ended) {
      clock = jump ? to : clock + 1;
      if (!jump) stepPeople(); else for (const id of PEOPLE) { const [x, y] = target(id); npcs[id].x = npcs[id].dx = x; npcs[id].y = npcs[id].dy = y; npcs[id].inside = id === 'hester' && x === 6 && y === 12; }
      settle();
    }
  }
  // What has come due is staged by the game's own rules: it writes the event down and settles the consequence.
  function settle() {
    for (const c of K.query.due(s, { at: clock })) {
      // a grudge is what someone means to do when they can: the game stages no act for it (a model writes one, or none)
      if (c.kind === 'grudge' || c.unaware.length) continue;
      const over = { type: 'consequence', id: c.id, over: true };
      if (c.by.some((w) => gone.has(w))) { write(over); continue; }   // the dead do nothing
      if (c.id === 'tobin_tells') { write({ type: 'event', id: 'tobin_told', title: L.ev.tobin_told[0], account: L.ev.tobin_told[1], actors: ['tobin'], affected: ['hester'], causes: ['theft'], knownTo: ['hester'] }, { type: 'learn', who: ['hester'], event: 'theft' }, over); hesterKnows(); }
      else if (c.id === 'report') write({ type: 'event', id: 'report', title: L.ev.report[0], account: L.ev.report[1], actors: ['hester'], affected: ['voss'], places: ['garrison'], causes: ['theft'], knownTo: ['voss'] }, { type: 'learn', who: ['voss'], event: 'theft' }, over);
      else if (c.id === 'gossip') write({ type: 'event', id: 'gossip', title: L.ev.gossip[0], account: L.ev.gossip[1], actors: ['hester'], causes: ['theft'], knownTo: 'public' }, { type: 'learn', who: [...PEOPLE], event: 'theft' }, over);
      else if (c.id === 'question') {
        write({ type: 'event', id: 'questioning', title: L.ev.questioning[0], account: L.ev.questioning[1], actors: ['voss'], affected: ['maren'], places: ['inn'], causes: ['room'], knownTo: ['maren'] }, over);
        if (knows('maren', 'desertion') && knows('maren', 'theft')) {
          write({ type: 'event', id: 'betrayal', title: L.ev.betrayal[0], account: L.ev.betrayal[1], actors: ['maren'], affected: ['you'], places: ['inn'], causes: ['questioning', 'theft'], knownTo: ['voss'] },
            { type: 'learn', who: ['voss'], event: 'desertion' }, { type: 'relation', people: ['you', 'maren'], ended: true });
          schedule('arrest', { by: ['voss'], to: ['you'], because: ['betrayal'], hostile: true, comes: clock + 30 });
        } else if (knows('maren', 'desertion')) write({ type: 'event', id: 'covered', title: L.ev.covered[0], account: L.ev.covered[1], actors: ['maren'], affected: ['voss'], places: ['inn'], causes: ['questioning', 'confession'], knownTo: ['voss'] });
      } else if (c.id === 'arrest') { write({ type: 'event', id: 'arrest', title: L.ev.arrest[0], account: L.ev.arrest[1], actors: ['voss'], affected: ['you'], causes: c.because, knownTo: 'public' }, over); end('arrested'); }
      else stage(c, over);
    }
  }
  // What a model foresaw is staged the same way for every one: it happens, those who do it and those it informs know
  // of it, and those it informs learn of its causes. The garrison taking you in is the end of the game only when
  // Voss knows who you are.
  const person = (x) => x === 'you' || PEOPLE.includes(x);
  // What was told in an event is passed on with it: whoever hears of Ilse telling Maren who she is, hears who she is
  // (told: the events someone learned of in an exchange, by the exchange's events; the game's own record).
  function stage(c, over) {
    const ev = `${c.id}-done`, passed = [...new Set(c.because.flatMap((b) => [b, ...(told[b] || [])]))];
    told[ev] = passed;
    write({ type: 'event', id: ev, title: c.what, actors: c.by, affected: c.to.filter(person), causes: c.because, knownTo: [...new Set([...c.by, ...c.informs, ...c.to.filter(person)])] },
      ...passed.flatMap((b) => { const who = c.informs.filter((w) => !knows(w, b)); return who.length ? [{ type: 'learn', who, event: b }] : []; }), over);
    note(c.what);
    if (c.hostile && c.to.includes('you') && (c.by.includes('voss') || c.by.includes('garrison')) && (knows('voss', 'desertion') || deeds.some((d) => knows('voss', d)))) end('arrested');
  }
  function end(how) {
    if (ended) return;
    if (how === 'left') write({ type: 'event', id: 'leave', title: L.ev.leave[0], account: L.ev.leave[1], actors: ['you'], knownTo: witnesses() });
    ended = how; dialog = null; walking = null; $('.fg-dialog').hidden = true;
    showEnd();
  }

  // ---- the player ----
  function near(x, y) { return Math.abs(you.x - x) + Math.abs(you.y - y) <= 1; }
  function nearbyThing() {
    for (const id of PEOPLE) if (visible(id) && !gone.has(id) && near(npcs[id].x, npcs[id].y) && !(id === 'tobin' && !flags.fell)) return { who: id };
    if (you.y >= 8 && you.y <= 10 && you.x >= 13 && you.x <= 16) return { what: 'stall' };
    if (near(...RECTS.inn.door)) return { what: 'door' };
    if (you.x === 0 && you.y === 12 && clock > START + 5) return { what: 'west' };
    return null;
  }
  function interact() {
    if (ended) return;
    lastWords = null;
    const n = nearbyThing();
    if (!n) return;
    if (n.who) {
      const line = say(n.who);
      advance(2);
      if (ended) return;
      open({ who: n.who, text: line, choices: choicesWith(n.who) });
    } else {
      const here = !npcs.hester.inside && !gone.has('hester');
      const text = n.what === 'stall' ? (here ? say('hester') : '') : n.what === 'door' ? L.lines.door : L.lines.west;
      open({ who: n.what === 'stall' && here ? 'hester' : null, text, choices: offered(CHOICES[n.what]) });
    }
    panel();
  }
  function choicesWith(who) {
    const choices = offered(CHOICES[who]);
    if (who === 'hester' && you.y >= 8 && you.y <= 10 && you.x >= 13 && you.x <= 16) choices.push(...offered(CHOICES.stall));
    if (who === 'maren' && near(...RECTS.inn.door)) choices.push(...offered(CHOICES.door));   // she keeps the door
    return choices;
  }
  function moveBy(dx, dy) {
    if (ended || dialog || keysOpen) return;
    lastWords = null;
    const nx = you.x + dx, ny = you.y + dy;
    if (blocked(nx, ny) || PEOPLE.some((id) => visible(id) && npcs[id].x === nx && npcs[id].y === ny)) return;
    you.x = nx; you.y = ny;
    advance(1);
    riverCheck();
    panel();
  }
  function riverCheck() {
    if (flags.fell || ended) return;
    if (Math.hypot(you.x - 8, you.y - 3) <= 4) {
      flags.fell = true;
      npcs.tobin.y = 2; npcs.tobin.dy = 2;
      write({ type: 'event', id: 'fell', title: L.ev.fell[0], account: L.ev.fell[1], actors: ['tobin'], places: ['river'], knownTo: ['tobin', ...witnesses()] });
      walking = null;
      open({ who: null, text: L.lines.river, choices: offered(CHOICES.river), forced: true });
    }
  }
  function walkTo(x, y) {
    if (ended || dialog || keysOpen) return;
    const goal = PEOPLE.find((id) => visible(id) && npcs[id].x === x && npcs[id].y === y);
    let dest = [x, y];
    if (blocked(x, y) || goal) {
      const around = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b]).filter(([a, b]) => !blocked(a, b));
      around.sort((p, q) => Math.hypot(p[0] - you.x, p[1] - you.y) - Math.hypot(q[0] - you.x, q[1] - you.y));
      if (!around.length) return;
      dest = around[0];
    }
    const occ = new Set(PEOPLE.filter(visible).map((id) => `${npcs[id].x},${npcs[id].y}`));
    const r = route([you.x, you.y], dest, occ);
    if (!r) return;
    walking = { path: r, talk: goal || (blocked(x, y) && (inRect(STALL, x, y) || (x === RECTS.inn.door[0] && y === RECTS.inn.door[1]))) };
  }
  let lastStep = 0;
  function walkTick(t) {
    if (!walking || t - lastStep < 85) return;
    lastStep = t;
    const next = walking.path.shift();
    if (next) {
      if (PEOPLE.some((id) => visible(id) && npcs[id].x === next[0] && npcs[id].y === next[1])) { walking = null; return; }
      moveBy(next[0] - you.x, next[1] - you.y);
    }
    if (walking && !walking.path.length) { const talk = walking.talk; walking = null; if (talk) interact(); }
  }

  // ---- the dialog over the map ----
  function open(d) {
    dialog = d;
    const box = $('.fg-dialog');
    box.hidden = false;
    const F = L.free, talk = d.who && PEOPLE.includes(d.who) && !d.forced && !ended && !gone.has(d.who);
    const steps = d.busy ? `<ol class="fg-steps">${d.busy.map((k, i) => `<li class="${i < d.busy.length - 1 ? 'done' : 'now'}">${esc(tr(F.steps[k], { who: L.names[d.who] }))}</li>`).join('')}</ol>` : '';
    box.innerHTML = `${d.who ? `<b>${esc(L.names[d.who])}</b>` : ''}${d.said ? `<p class="fg-said">${esc(tr(d.act ? F.youDid : F.you, { you: L.names.you, line: d.said }))}</p>` : ''}${d.text ? `<p>${esc(d.text)}</p>` : ''}${d.error ? `<p class="fg-err">${esc(tr(F.failed, { msg: d.error }))}</p>` : ''}
      ${d.busy ? steps : `<div class="fg-choices">${d.choices.map((c, i) => `<button type="button" data-i="${i}">${esc(L.opt[c.key])}</button>`).join('')}${d.forced ? '' : `<button type="button" class="bye" data-i="-1">${esc(L.opt.bye)}</button>`}</div>${talk ? freeArea(d.who) : ''}`}`;
    if (!d.busy && !d.keep) (box.querySelector('.fg-say input') || box.querySelector('button'))?.focus({ preventScroll: true });
  }
  function close() { if (dialog?.busy) return; dialog = null; $('.fg-dialog').hidden = true; root.querySelector('.fg-play').focus({ preventScroll: true }); }
  $('.fg-dialog').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !dialog || dialog.busy) return;
    if (b.dataset.t !== undefined) { const rec = tries(dialog.who)[Number(b.dataset.t)]; if (rec) freeTurn(dialog.who, rec.line, rec, !!rec.act); return; }
    if (b.dataset.k === 'keys') { openKeys(); return; }
    if (b.type === 'submit') return;
    const c = dialog.choices[Number(b.dataset.i)];
    close();
    if (c) { c.then(); if (!ended && dialog === null) { panel(); } }
    panel();
  });
  $('.fg-dialog').addEventListener('submit', (e) => {
    e.preventDefault();
    const line = e.target.querySelector('input')?.value.trim();
    if (line && dialog && !dialog.busy && conn) freeTurn(dialog.who, line.slice(0, 200), null, e.submitter?.name === 'do');
  });

  // ---- free talk ----
  const said = (who, line, act) => tr(act ? L.free.did : L.free.said, { you: L.names.you, who: L.names[who], line });
  const thinkStep = (who, line, act) => K.deliberate.prepare(s, { people: [who], leave: ['you'], text: said(who, line, act), background: L.free.bg });
  /** The recorded runs that fit this moment: the model would be asked the very same thing about this person. */
  function tries(who) {
    const all = (replays?.[L === TEXT.zh ? 'zh' : 'en'] || []).filter((r) => r.who === who && !used.has(r.id));
    return all.filter((r) => signature(thinkStep(who, r.line, !!r.act)) === r.sig);
  }
  function freeArea(who) {
    const F = L.free;
    if (conn) return `<form class="fg-say"><input type="text" maxlength="200" autocomplete="off" placeholder="${esc(tr(F.ph, { who: L.names[who] }))}"><button type="submit" class="btn" name="say">${esc(F.go)}</button><button type="submit" class="btn" name="do">${esc(F.doGo)}</button></form>
      <p class="fg-mode">${esc(tr(F.live, { model: conn.model }))} · <button type="button" class="fg-link" data-k="keys">${esc(F.change)}</button></p>`;
    const ts = tries(who);
    return `<div class="fg-tries"><p class="fg-mode">${esc(ts.length ? F.tries : F.none)}</p>${ts.map((r, i) => `<button type="button" class="fg-try${r.act ? ' do' : ''}" data-t="${i}">${r.act ? `<b>${esc(F.doTag)}</b> ${esc(r.line)}` : `“${esc(r.line)}”`}</button>`).join('')}</div>
      <p class="fg-mode"><button type="button" class="fg-link" data-k="keys">${esc(F.own)}</button></p>`;
  }
  /** One exchange: the model thinks for the person from what the kernel lists they know (deliberate), the answer is
   *  written from that mind, the kernel reads the exchange into entries and checks them (read), and says what may
   *  come of it (foresee). The game decides who heard it: those in sight. act: the player did something rather than
   *  said it; how it goes is the model's to write, and read is told what the town's fixed event needs (fixed): a
   *  draft that ends one of those lives is sent back once, with the kernel's why. rec: a recorded run to replay. */
  async function freeTurn(who, line, rec, act = false) {
    const my = gen, busy = [], base = { who, said: line, act, choices: [], keep: true };
    const id = rec ? rec.id : `l${Math.random().toString(36).slice(2, 8)}`;
    const calls = rec ? rec.calls.slice() : [], log = { id, who, line, ...(act ? { act: true } : {}), sig: '', calls: [] };
    const show = (k) => { busy.push(k); open({ ...base, busy }); };
    const ask = async (kind, messages, maxTokens) => {
      if (rec) { await new Promise((ok) => setTimeout(ok, 450)); const c = calls.shift(); if (!c || c.kind !== kind) throw new Error('recording does not fit'); return c; }
      const t0 = Date.now(), out = await complete(conn, messages, maxTokens);
      log.calls.push({ kind, text: out.text, cut: out.cut, ms: Date.now() - t0 });
      return out;
    };
    const run = async (kind, step, accept) => {
      let a = await ask(kind, step.messages, step.maxTokens), r = accept(step, a.text, { cut: a.cut });
      if (!r.ok && r.retry) { a = await ask(kind, r.retry, step.maxTokens); r = accept(step, a.text, { cut: a.cut }); }
      return r;
    };
    const clean = (t) => t.trim().replace(/^\s*<think>[\s\S]*?<\/think>\s*/i, '');
    const lang = L === TEXT.zh ? 'zh' : 'en', moment = said(who, line, act), fixed = fixedLines();
    try {
      show('think');
      const think = thinkStep(who, line, act);
      log.sig = signature(think);
      const d = await run('deliberate', think, (st, t, o) => K.deliberate.accept(s, st, t, o));
      if (my !== gen) return;
      if (!d.ok) throw new Error(d.problems.join('; '));
      const mind = d.minds.find((m) => m.who === who) || d.minds[0];
      show('write');
      const req = writeRequest(lang, L.names, who, moment, mind, act);
      let reply = clean((await ask('write', req, 600)).text);
      if (my !== gen) return;
      show('read');
      const readIt = (text) => run('read', K.read.prepare(s, { text: `${moment}\n${text}`, at: clock, idPrefix: id, prompt: { add: L.free.readAdd }, ...(fixed.length ? { fixed } : {}) }), (st, t, o) => K.read.accept(s, st, t, o));
      let r = await readIt(reply);
      if (my !== gen) return;
      const back = [];
      if (r.ok && r.broken?.length) {
        const b = r.broken[0];
        back.push({ text: reply, why: b.only_by, code: `read(…, { fixed }) → broken: ${b.entity}.${b.predicate} = false` });
        show('back');
        reply = clean((await ask('write', backRequest(lang, L.names, who, req, reply, tr(L.free.dies, { who: L.names[b.entity] }), b.only_by), 600)).text);
        if (my !== gen) return;
        show('again');
        r = await readIt(reply);
        if (my !== gen) return;
        if (r.ok && r.broken?.length) throw new Error(L.free.noFix);
      }
      const dropped = r.ok ? [...r.notes, ...r.contradictions.map((c) => `${c.quote}: ≠ ${JSON.stringify(c.actual)}`)] : r.problems;
      const heard = [...new Set(['you', who, ...witnesses()])];
      const written = r.ok ? r.entries.map((e) => (e.type === 'event' ? { ...e, knownTo: heard } : e)) : [];
      write(...written);
      const events = written.filter((e) => e.type === 'event').map((e) => e.id);
      const learnt = [...new Set(written.filter((e) => e.type === 'learn').map((e) => e.event))];
      for (const ev of events) told[ev] = learnt;
      if (act) deeds.push(...events);
      if (events.length) {
        show('foresee');
        const f = await run('foresee', K.foresee.prepare(s, { events, idPrefix: `${id}f`, background: L.free.rules, limit: 2, leave: ['you'], prompt: { add: L.free.foreseeAdd }, ...(fixed.length ? { fixed } : {}) }), (st, t, o) => K.foresee.accept(s, st, t, o));
        if (my !== gen) return;
        if (f.ok) {
          // a consequence is a sentence the game will stage as it stands: one that touches whom the town needs is read
          // first, with the same fixed lines, and one that would end such a life is not taken
          const keep = [];
          for (const e of f.entries) {
            if (e.type === 'consequence' && fixed.some((x) => e.to?.includes(x.entity) || e.by?.includes(x.entity) || e.what.includes(L.names[x.entity]))) {
              show('check');
              const c = await run('read', K.read.prepare(s, { text: e.what, at: clock, idPrefix: `${e.id}r`, fixed }), (st, t, o) => K.read.accept(s, st, t, o));
              if (my !== gen) return;
              if (c.ok && c.broken?.length) { dropped.push(`"${e.what}" left out: ${c.broken[0].only_by}`); continue; }
            }
            keep.push(e);
          }
          write(...keep); dropped.push(...f.notes);
        } else dropped.push(...f.problems);
      }
      if (rec) used.add(rec.id); else liveLog.push(log);
      lastHeld = [];
      lastTurn = { who, kept: (mind?.reads || []).filter((x) => x.surface === 'keep').map((x) => x.what), dropped, back, replay: !!rec };
      lastWords = { who, said: line, act, reply };   // shown on the end screen if this exchange ends the game
      advance(3);
      if (!ended && who === 'voss' && knows('voss', 'desertion')) end('arrested');
      if (ended) return;
      open({ who, said: line, act, text: reply, choices: gone.has(who) ? [] : choicesWith(who) });
    } catch (err) {
      if (my !== gen) return;
      open({ ...base, keep: false, error: String(err?.message || err).slice(0, 240), choices: choicesWith(who) });
    }
    panel();
  }

  // ---- the visitor's own connection ----
  function openKeys() {
    keysOpen = true;
    const K2 = L.free.keys, box = $('.fg-keys'), c = conn || { provider: 'deepseek', ...PROVIDERS[0] };
    box.hidden = false;
    box.innerHTML = `<form><b>${esc(K2.title)}</b>
      <label><span>${esc(K2.prov)}</span><select name="provider">${PROVIDERS.map((p) => `<option value="${p.id}"${p.id === c.provider ? ' selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>
      <label><span>${esc(K2.url)}</span><input name="baseUrl" type="url" required value="${esc(c.baseUrl)}"></label>
      <label><span>${esc(K2.model)}</span><input name="model" required value="${esc(c.model)}"></label>
      <label><span>${esc(K2.key)}</span><input name="apiKey" type="password" autocomplete="off" required value="${esc(c.apiKey || '')}"></label>
      <label class="fg-chk"><input name="remember" type="checkbox"${localStorage.getItem('canon-ford-connection') ? ' checked' : ''}> ${esc(K2.remember)}</label>
      <p class="fg-mode">${esc(K2.note)}</p>
      <div class="fg-choices"><button type="submit">${esc(K2.go)}</button><button type="button" class="bye" data-k="back">${esc(K2.back)}</button></div></form>`;
    const f = box.querySelector('form');
    f.provider.addEventListener('change', () => { const p = PROVIDERS.find((x) => x.id === f.provider.value); f.baseUrl.value = p.baseUrl; f.model.value = p.model; });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      conn = { provider: f.provider.value, baseUrl: f.baseUrl.value.trim(), model: f.model.value.trim(), apiKey: f.apiKey.value.trim() };
      saveConnection(conn, f.remember.checked);
      closeKeys();
    });
    box.querySelector('[data-k="back"]').addEventListener('click', () => { conn = null; saveConnection(null); closeKeys(); });
    (f.apiKey.value ? f.querySelector('button') : f.apiKey).focus({ preventScroll: true });
  }
  function closeKeys() {
    keysOpen = false; $('.fg-keys').hidden = true;
    if (dialog && !dialog.busy) open({ ...dialog, keep: false }); else root.querySelector('.fg-play').focus({ preventScroll: true });
  }
  let noteTimer = 0;
  function note(text) { const el = $('.fg-note'); el.textContent = text; el.hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { el.hidden = true; }, 2600); }
  function showEnd() {
    const box = $('.fg-end');
    const lines = [];
    for (const id of PEOPLE) {
      if (gone.has(id)) continue;
      const ks = [...SECRETS, ...deeds].filter((ev) => knows(id, ev));
      if (ks.length) lines.push(`<li><b>${esc(L.names[id])}</b>: ${ks.map((k) => esc(shortOf(k))).join(', ')}</li>`);
    }
    const words = lastWords ? `<p class="fg-said">${esc(tr(lastWords.act ? L.free.youDid : L.free.you, { you: L.names.you, line: lastWords.said }))}</p><p class="fg-last">${esc(lastWords.reply)}</p>` : '';
    box.innerHTML = `${words}<p class="fg-end-h">${esc(ended === 'arrested' ? L.ui.arrested : L.ui.left)}</p><p>${esc(L.ui.endknow)}</p><ul>${lines.join('') || `<li>${esc(L.ui.endnone)}</li>`}</ul><button type="button" class="btn">${esc(L.ui.again)}</button>`;
    box.hidden = false;
    box.querySelector('button').onclick = () => { box.hidden = true; reset(); root.querySelector('.fg-play').focus({ preventScroll: true }); };
    panel();
  }

  // ---- input ----
  const play = $('.fg-play');
  play.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === 'Escape' && keysOpen) { closeKeys(); e.preventDefault(); return; }
    if (e.target.closest('input, select, textarea') || keysOpen) return;
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] }[k];
    if (dialog && /^[1-9]$/.test(k)) { root.querySelectorAll('.fg-choices button')[Number(k) - 1]?.click(); e.preventDefault(); return; }
    if (dialog && k === 'Escape' && !dialog.forced && !dialog.busy) { close(); e.preventDefault(); return; }
    if (dir) { e.preventDefault(); walking = null; moveBy(...dir); }
    else if ((k === ' ' || k === 'Enter' || k === 'e' || k === 'E') && !dialog && e.target === play) { e.preventDefault(); interact(); }
  });
  canvas.addEventListener('click', (e) => {
    $('.fg-start').hidden = true;
    play.focus({ preventScroll: true });
    const r = canvas.getBoundingClientRect();
    const x = Math.floor(camX + ((e.clientX - r.left) / r.width) * view), y = Math.floor(((e.clientY - r.top) / r.height) * ROWS);
    walkTo(x, y);
  });
  $('.fg-start').addEventListener('click', () => { $('.fg-start').hidden = true; play.focus({ preventScroll: true }); });
  $('.fg-again').addEventListener('click', () => { $('.fg-end').hidden = true; dialog = null; $('.fg-dialog').hidden = true; reset(); });

  // ---- drawing: a map on paper, people as tokens ----
  function draw() {
    fit();
    camX = Math.max(0, Math.min(COLS - view, you.dx - (view - 1) / 2));
    ctx.setTransform(1, 0, 0, 1, -Math.round(camX * T), 0);
    ctx.fillStyle = COLOR.ground; ctx.fillRect(0, 0, COLS * T, canvas.height);
    for (const k of PATHS) { const [x, y] = k.split(',').map(Number); ctx.fillStyle = COLOR.path; ctx.fillRect(x * T, y * T, T, T); }
    ctx.fillStyle = COLOR.water; ctx.fillRect(0, 0, COLS * T, 3 * T);
    ctx.strokeStyle = COLOR.wave; ctx.lineWidth = 2;
    for (let y = 0; y < 3; y++) for (let x = 0; x < COLS; x += 2) { ctx.beginPath(); ctx.moveTo(x * T + 8 + (y % 2) * 16, y * T + 16); ctx.quadraticCurveTo(x * T + 16 + (y % 2) * 16, y * T + 10, x * T + 24 + (y % 2) * 16, y * T + 16); ctx.stroke(); }
    for (const x of WEIR) { ctx.fillStyle = '#8b97ab'; ctx.fillRect(x * T + 2, 2 * T + 8, T - 4, T - 14); ctx.strokeStyle = COLOR.ink; ctx.lineWidth = 1.5; ctx.strokeRect(x * T + 2, 2 * T + 8, T - 4, T - 14); }
    label(L.labels.weir, 20 * T, 2 * T + 2, COLOR.ink, 15, 600);
    ctx.lineWidth = 2;
    for (const [x, y] of TREES) {
      ctx.fillStyle = 'rgba(12,18,34,0.10)'; ctx.beginPath(); ctx.ellipse(x * T + 18, y * T + 26, 12, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = COLOR.tree; ctx.strokeStyle = COLOR.treeEdge; ctx.beginPath(); ctx.arc(x * T + 16, y * T + 14, 12, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const [id, r] of Object.entries(RECTS)) {
      ctx.fillStyle = 'rgba(12,18,34,0.16)'; ctx.fillRect(r.x * T + 5, r.y * T + 6, r.w * T, r.h * T);
      ctx.fillStyle = COLOR.roof; ctx.fillRect(r.x * T, r.y * T, r.w * T, r.h * T);
      ctx.strokeStyle = COLOR.ridge; ctx.lineWidth = 2;
      for (let k = 1; k < r.h * 2; k++) { ctx.beginPath(); ctx.moveTo(r.x * T + 4, r.y * T + k * 16); ctx.lineTo(r.x * T + r.w * T - 4, r.y * T + k * 16); ctx.stroke(); }
      ctx.strokeStyle = COLOR.ink; ctx.strokeRect(r.x * T + 1, r.y * T + 1, r.w * T - 2, r.h * T - 2);
      const [dx, dy] = r.door; ctx.fillStyle = COLOR.holds; ctx.fillRect(dx * T + 7, dy * T + (dy === r.y ? -2 : T - 8), 18, 10);
      ctx.font = `700 19px Archivo, 'PingFang SC', 'Microsoft YaHei', sans-serif`;
      const lw = ctx.measureText(L.labels[id]).width + 18;
      ctx.fillStyle = COLOR.roof; ctx.fillRect((r.x + r.w / 2) * T - lw / 2, (r.y + r.h / 2) * T - 16, lw, 28);
      label(L.labels[id], (r.x + r.w / 2) * T, (r.y + r.h / 2) * T + 5, '#ffffff', 19, 700);
    }
    for (let i = 0; i < STALL.w * 4; i++) { ctx.fillStyle = i % 2 ? COLOR.wall : COLOR.holds; ctx.fillRect(STALL.x * T + i * 8, STALL.y * T + 4, 8, 12); }
    ctx.fillStyle = '#c99a52'; ctx.fillRect(STALL.x * T, STALL.y * T + 16, STALL.w * T, 14);
    ctx.strokeRect(STALL.x * T + 1, STALL.y * T + 4, STALL.w * T - 2, 26);
    // who can see you now: what the game will put in knownTo if you do something here
    const eyes = ended ? [] : witnesses();
    for (const id of eyes) {
      const n = npcs[id];
      ctx.fillStyle = 'rgba(86,214,226,0.10)'; ctx.strokeStyle = 'rgba(10,101,119,0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.arc(n.dx * T + 16, n.dy * T + 16, SIGHT * T, 0, 7); ctx.fill(); ctx.stroke(); ctx.setLineDash([]);
    }
    for (const id of PEOPLE) { const n = npcs[id]; if (!n.inside) token(n.dx, n.dy, gone.has(id) ? COLOR.dead : COLOR.ink, '#fff', gone.has(id) ? `${L.names[id]} · ${L.ui.dead}` : L.names[id], id === 'tobin' && npcs.tobin.y === 2 && !gone.has(id), eyes.includes(id)); }
    token(you.dx, you.dy, COLOR.you, COLOR.ink, L.names.you);
    const n = !dialog && !ended && nearbyThing();
    if (n) { const [x, y] = n.who ? [npcs[n.who].dx, npcs[n.who].dy] : [you.dx, you.dy]; bubble(L.ui.talk, x * T + 16, y * T - 6); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  function bubble(text, x, y) {
    ctx.font = `700 15px Archivo, 'PingFang SC', 'Microsoft YaHei', sans-serif`;
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = COLOR.holds; ctx.strokeStyle = COLOR.ink; ctx.lineWidth = 1.5;
    ctx.fillRect(x - w / 2, y - 17, w, 22); ctx.strokeRect(x - w / 2, y - 17, w, 22);
    label(text, x, y, COLOR.ink, 15, 700);
  }
  function label(text, x, y, color, size, weight = 500) { ctx.font = `${weight} ${size}px Archivo, 'PingFang SC', 'Microsoft YaHei', sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = color; ctx.fillText(text, x, y); }
  function token(x, y, fill, ink, name, sinking, sees) {
    const cx = x * T + 16, cy = y * T + 16;
    ctx.fillStyle = 'rgba(12,18,34,0.18)'; ctx.beginPath(); ctx.ellipse(cx + 2, cy + 12, 11, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = fill; ctx.strokeStyle = sees ? '#0a6577' : COLOR.ink; ctx.lineWidth = sees ? 3 : 2;
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill(); ctx.stroke();
    if (sinking) { ctx.strokeStyle = COLOR.wave; ctx.lineWidth = 2; for (const r of [17, 22]) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); } }
    label([...name][0], cx, cy + 6, ink, 16, 700);
    ctx.font = `600 15px Archivo, 'PingFang SC', 'Microsoft YaHei', sans-serif`;
    const w = ctx.measureText(name).width + 10;
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(cx - w / 2, cy + 16, w, 19);
    label(name, cx, cy + 31, COLOR.ink, 15, 600);
  }
  let running = false;
  function frame(t) {
    const ease = (a, b) => (Math.abs(b - a) < 0.02 ? b : a + (b - a) * 0.35);
    you.dx = ease(you.dx, you.x); you.dy = ease(you.dy, you.y);
    for (const n of Object.values(npcs)) { n.dx = ease(n.dx, n.x); n.dy = ease(n.dy, n.y); }
    walkTick(t);
    draw();
    if (running) requestAnimationFrame(frame);
  }

  // ---- the world beside the map ----
  function entryRow(e) {
    const k = L.kind;
    const change = (c) => (c.predicate === 'alive' ? (c.set === false ? tr(L.ui.died, { a: L.names[c.entity] || c.entity }) : '') : tr(L.pred[c.predicate] || '', { a: L.names[c.entity], b: L.names[c.set] || c.set }));
    if (e.type === 'event') return [k.event, e.title + (e.changes || []).map(change).filter(Boolean).map((t) => ' · ' + t).join('')];
    if (e.type === 'facts') return [k.facts, e.changes.map((c) => (L.pred[c.predicate] || c.predicate === 'alive' ? change(c) : `${L.names[c.entity] || c.entity}: ${c.predicate}`)).filter(Boolean).join(', ')];
    if (e.type === 'learn') return [k.learn, `${e.who.map((w) => L.names[w]).join(', ')} ← ${L.short[e.event] || K.query.event(s, e.event)?.title || e.event}`];
    if (e.type === 'knows') return [k.knows, `${L.names[e.knower] || e.knower} ← ${e.about || ''}`];
    if (e.type === 'grudge') return [k.grudge, `${L.names[e.holder] || e.holder} → ${L.names[e.target] || e.target}${e.why ? `: ${e.why}` : ''}`];
    if (e.type === 'consequence') return e.over ? [k.over, L.c[e.id] || entries.find((x) => x.type === 'consequence' && x.id === e.id && x.what)?.what || e.id] : [k.consequence, `${e.what} (${tr(L.ui.from, { t: when(e.comes) })})`];
    if (e.type === 'relation') return [k.relation, `${L.names[e.people[0]]} · ${L.names[e.people[1]]}: ${e.ended ? '×' : e.bond || (e.views || []).map((v) => v.sees).filter(Boolean).join('; ')}`];
    return null;
  }
  function panel() {
    $('.fg-clock').textContent = when(clock);
    // what a model foresaw shows once it happens as the event it became, not also as settled
    const staged = (e) => e.type === 'consequence' && e.over && entries.some((x) => x.id === `${e.id}-done`);
    const shown = entries.map((e, i) => [e, i]).filter(([e]) => e.type !== 'time' && !staged(e)).slice(-5).reverse();
    $('.fg-recs').innerHTML = shown.map(([e, i]) => { const r = entryRow(e); return r ? `<li class="${fresh.has(i) ? 'new' : ''}"><span class="k">${esc(r[0])}</span><span>${esc(r[1])}</span></li>` : ''; }).join('');
    fresh.clear();
    const evs = [...SECRETS, ...deeds.slice(-2)].filter(happened);
    $('.fg-know').innerHTML = `<thead><tr><th></th>${evs.map((e) => `<th scope="col">${esc(shortOf(e))}</th>`).join('')}</tr></thead><tbody>${PEOPLE.map((p) => `<tr><th scope="row">${esc(L.names[p])}</th>${gone.has(p) ? `<td class="n" colspan="${evs.length || 1}">${esc(L.ui.dead)}</td>` : evs.map((e) => { const y = knows(p, e); return `<td class="${y ? 'y' : 'n'}">${y ? esc(L.ui.yes) : L.ui.no}</td>`; }).join('')}</tr>`).join('')}</tbody>`;
    const coming = K.query.consequences(s, { at: clock });
    // the town's fixed event first: it is not in the ledger (nothing has caused it), it is the game's own data
    const canon = clock < CANON.at ? `<li class="fixed"><span class="k">${esc(L.ui.fixed)} · ${esc(when(CANON.at))}</span><span>${esc(L.canon[0])}<small>${esc(tr(L.ui.fixedNeeds, { who: CANON.needs.map((w) => L.names[w]).join(L === TEXT.zh ? '、' : ', ') }))}</small></span></li>` : '';
    $('.fg-come').innerHTML = canon + coming.map((c) => `<li><span class="k">${c.comes <= clock ? esc(L.ui.due) : esc(tr(L.ui.from, { t: when(c.comes) }))}</span><span>${esc(c.what)}${c.unaware.length ? `<small>${esc(tr(L.ui.unaware, { who: c.unaware.map((w) => L.names[w]).join(', ') }))}</small>` : ''}</span></li>`).join('') || `<li><span class="none">${esc(L.ui.nothing)}</span></li>`;
    const m = $('.fg-model');
    m.hidden = !lastTurn; $('.fg-model-h').hidden = !lastTurn; $('.fg-model-h').textContent = L.free.head;
    if (lastTurn) {
      const F = L.free, nm = L.names[lastTurn.who];
      const back = lastTurn.back.length ? `<div class="rec-sub">${esc(F.back)}</div><ul class="recs back">${lastTurn.back.map((b) => `<li><s>${esc(b.text)}</s><span class="why">${esc(tr(F.backWhy, { why: b.why }))}</span><code>${esc(b.code)}</code></li>`).join('')}</ul>` : '';
      m.innerHTML = `${lastTurn.replay ? `<p class="fg-mode">${esc(F.replay)}</p>` : ''}${back}${lastTurn.kept.length ? `<div class="rec-sub">${esc(tr(F.kept, { who: nm }))}</div><ul class="recs">${lastTurn.kept.map((t) => `<li><span>${esc(t)}</span></li>`).join('')}</ul>` : ''}
        <div class="rec-sub">${esc(F.dropped)}</div><ul class="recs back">${lastTurn.dropped.map((t) => `<li><span class="why">${esc(plain(t))}</span></li>`).join('') || `<li><span class="none">${esc(F.allIn)}</span></li>`}</ul>`;
    }
    $('.fg-held').innerHTML = lastHeld.map((h) => `<li><s>${esc(h.text)}</s><span class="why">${esc(L.names[h.who])} · ${esc(L.ui.needs)}: ${h.parts.map((p) => `${esc(p.text)} → <b class="${p.ok ? 'ok' : 'no'}">${esc(p.ok ? L.ui.is : L.ui.isnt)}</b>`).join('; ')}</span></li>`).join('') || `<li><span class="none">${esc(L.ui.none)}</span></li>`;
  }

  // the kernel's notes name people and events by id, in English: put the names in, and the common ones in Chinese
  function plain(t) {
    // a place's English name has its article ("the inn"): a word already after "the" is the word, not the id
    const after = (str, at) => /\bthe\s$/i.test(str.slice(Math.max(0, at - 4), at));
    let out = t.replace(/[A-Za-z][\w.-]*\w/g, (w, at, str) => (L.names[w] && (w === 'you' || PEOPLE.includes(w) || RECTS[w] || w === 'stall' || w === 'river') ? (after(str, at) && /^the /.test(L.names[w]) ? w : L.names[w]) : K.query.event(s, w) ? `“${K.query.event(s, w).title}”` : w));
    if (L === TEXT.zh) {
      out = out.replace(/ left out: /g, ' 没收下：').replace(/(\S+) has no reason to know of (“[^”]*”)/g, '$1没有理由知道$2')
        .replace(/what (\S+) does is decided by someone else \(leave\)/g, '$1做什么由玩家决定').replace(/it is expected already/g, '已经在预期中')
        .replace(/ is nobody known, left out/g, ' 不是认得的人，去掉了').replace(/ is no known event, left out/g, ' 不是认得的事件，去掉了')
        .replace(/^settled: (.+) is nothing expected, left out$/, '了结：$1 不是预期中的事，去掉了');
    }
    return out.replace(/"“/g, '“').replace(/”"/g, '”');
  }
  function setLang(l) {
    const next = TEXT[l] || TEXT.en;
    if (next === L) return;
    L = next;
    for (const el of root.querySelectorAll('[data-fg]')) el.textContent = L.ui[el.dataset.fg];
    // the world's names and titles are in the language it was made in: a new language starts the town again
    $('.fg-end').hidden = true; dialog = null; $('.fg-dialog').hidden = true; keysOpen = false; $('.fg-keys').hidden = true; reset();
  }
  for (const el of root.querySelectorAll('[data-fg]')) el.textContent = L.ui[el.dataset.fg];
  reset();
  return {
    setLang,
    resume() { if (!running) { running = true; requestAnimationFrame(frame); } },
    pause() { running = false; },
  };
}
