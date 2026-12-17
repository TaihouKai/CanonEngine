// A small 2D game on the CanonEngine kernel, with no model anywhere: the same town as the story at the top of the home
// page, as a game. The game is the host. It decides who sees what (by distance: the engine has no space), writes
// what happened into the ledger, and asks the kernel what follows: who knows what, what has come due, and whether a
// line may be said. Every rule of the town below is the game's own data; the engine is only called.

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
      foot: 'No model is used here. The game writes the entries; who knows what, what comes due, which lines may be said and which choices are open are the kernel’s answers (query.knowsOf, query.due, query.check, choose.offer).',
      arrested: 'Captain Voss takes you in.', left: 'You leave Harrow Ford.', endknow: 'What the town knows of you',
      endnone: 'Nobody knows anything about you.', seen: 'Seen by {who}', unseen: 'Nobody saw.',
      knowsC: '{who} knows of {what}', notC: 'not: {c}', happenedC: '{what} has happened',
    },
    kind: { event: 'event', facts: 'fact', learn: 'learns', consequence: 'to come', over: 'settled', relation: 'relation', time: 'time' },
  },
  zh: {
    names: { you: '林渡', maren: '秦娘', voss: '魏校尉', tobin: '小满', hester: '何婶', inn: '客栈', garrison: '守备所', stall: '烧饼摊', river: '河', oven: '烧饼铺' },
    desc: { you: '一个改名换姓赶路的逃兵。', maren: '客栈的老板娘。', voss: '守备队的头领。', tobin: '一个总待在不该待的地方的孩子。', hester: '镇上做烧饼卖烧饼的。' },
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
      foot: '这里没有用任何模型。条目由游戏写进账本；谁知道什么、什么时候到期、哪句话能说、哪些选项可选，都是内核的回答（query.knowsOf、query.due、query.check、choose.offer）。',
      arrested: '魏校尉把你押走了。', left: '你离开了渡口镇。', endknow: '镇上的人知道你什么',
      endnone: '没有人知道你的任何事。', seen: '看见的人：{who}', unseen: '没有人看见。',
      knowsC: '{who}知道「{what}」', notC: '不是：{c}', happenedC: '「{what}」已经发生',
    },
    kind: { event: '事件', facts: '事实', learn: '得知', consequence: '将要发生', over: '已了结', relation: '关系', time: '时间' },
  },
};

const PEOPLE = ['maren', 'voss', 'tobin', 'hester'];
const COLOR = { ink: '#0c1222', paper: '#eef1f5', ground: '#e3e8de', path: '#d3d9e2', water: '#bcdde8', wave: '#86bccc', tree: '#9db497', treeEdge: '#5f7a5a', roof: '#1b2542', ridge: '#33436e', wall: '#ffffff', you: '#ff78ac', kept: '#56d6e2', holds: '#f1b84c', muted: '#535e77' };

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

  let world, entries, s, clock, you, npcs, flags, lastHeld, ended, fresh, dialog, walking;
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
    lastHeld = []; ended = null; fresh = new Set(entries.map((_, i) => i)); dialog = null; walking = null;
    s = K.reduce(world, entries);
    draw(); panel();
  }

  // ---- writing to the ledger, and asking it ----
  function write(...es) {
    for (const e of es) { fresh.add(entries.length); entries.push({ at: clock, ...e }); }
    s = K.reduce(world, entries);
  }
  const happened = (id) => !!K.query.event(s, id);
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
      { key: 'buy', when: () => !npcs.hester.inside, needs: { not: { knows: 'hester', of: 'theft' } }, then: () => act('buy', { affected: ['hester'], places: ['stall'] }, 2, `buy${entries.length}`) },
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
  const witnesses = () => PEOPLE.filter((id) => visible(id) && Math.hypot(npcs[id].x - you.x, npcs[id].y - you.y) <= SIGHT);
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
      if (c.unaware.length) continue;
      const over = { type: 'consequence', id: c.id, over: true };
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
      else write(over);
    }
  }
  function end(how) {
    if (ended) return;
    if (how === 'left') write({ type: 'event', id: 'leave', title: L.ev.leave[0], account: L.ev.leave[1], actors: ['you'], knownTo: witnesses() });
    ended = how; dialog = null; walking = null;
    showEnd();
  }

  // ---- the player ----
  function near(x, y) { return Math.abs(you.x - x) + Math.abs(you.y - y) <= 1; }
  function nearbyThing() {
    for (const id of PEOPLE) if (visible(id) && near(npcs[id].x, npcs[id].y) && !(id === 'tobin' && !flags.fell)) return { who: id };
    if (you.y >= 8 && you.y <= 10 && you.x >= 13 && you.x <= 16) return { what: 'stall' };
    if (near(...RECTS.inn.door)) return { what: 'door' };
    if (you.x === 0 && you.y === 12 && clock > START + 5) return { what: 'west' };
    return null;
  }
  function interact() {
    if (ended) return;
    const n = nearbyThing();
    if (!n) return;
    if (n.who) {
      const line = say(n.who);
      advance(2);
      if (ended) return;
      const choices = offered(CHOICES[n.who]);
      if (n.who === 'hester' && you.y >= 8 && you.y <= 10 && you.x >= 13 && you.x <= 16) choices.push(...offered(CHOICES.stall));
      if (n.who === 'maren' && near(...RECTS.inn.door)) choices.push(...offered(CHOICES.door));   // she keeps the door
      open({ who: n.who, text: line, choices });
    } else {
      const text = n.what === 'stall' ? (npcs.hester.inside ? '' : say('hester')) : n.what === 'door' ? L.lines.door : L.lines.west;
      open({ who: n.what === 'stall' && !npcs.hester.inside ? 'hester' : null, text, choices: offered(CHOICES[n.what]) });
    }
    panel();
  }
  function moveBy(dx, dy) {
    if (ended || dialog) return;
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
    if (ended || dialog) return;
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
    box.innerHTML = `${d.who ? `<b>${esc(L.names[d.who])}</b>` : ''}${d.text ? `<p>${esc(d.text)}</p>` : ''}
      <div class="fg-choices">${d.choices.map((c, i) => `<button type="button" data-i="${i}">${esc(L.opt[c.key])}</button>`).join('')}${d.forced ? '' : `<button type="button" class="bye" data-i="-1">${esc(L.opt.bye)}</button>`}</div>`;
    box.querySelector('button')?.focus({ preventScroll: true });
  }
  function close() { dialog = null; $('.fg-dialog').hidden = true; root.querySelector('.fg-play').focus({ preventScroll: true }); }
  $('.fg-dialog').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !dialog) return;
    const c = dialog.choices[Number(b.dataset.i)];
    close();
    if (c) { c.then(); if (!ended && dialog === null) { panel(); } }
    panel();
  });
  let noteTimer = 0;
  function note(text) { const el = $('.fg-note'); el.textContent = text; el.hidden = false; clearTimeout(noteTimer); noteTimer = setTimeout(() => { el.hidden = true; }, 2600); }
  function showEnd() {
    const box = $('.fg-end');
    const lines = [];
    for (const id of PEOPLE) {
      const ks = ['desertion', 'theft', 'rescue', 'walked'].filter((ev) => knows(id, ev));
      if (ks.length) lines.push(`<li><b>${esc(L.names[id])}</b>: ${ks.map((k) => esc(L.short[k])).join(', ')}</li>`);
    }
    box.innerHTML = `<p class="fg-end-h">${esc(ended === 'arrested' ? L.ui.arrested : L.ui.left)}</p><p>${esc(L.ui.endknow)}</p><ul>${lines.join('') || `<li>${esc(L.ui.endnone)}</li>`}</ul><button type="button" class="btn">${esc(L.ui.again)}</button>`;
    box.hidden = false;
    box.querySelector('button').onclick = () => { box.hidden = true; reset(); root.querySelector('.fg-play').focus({ preventScroll: true }); };
    panel();
  }

  // ---- input ----
  const play = $('.fg-play');
  play.addEventListener('keydown', (e) => {
    const k = e.key;
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], W: [0, -1], S: [0, 1], A: [-1, 0], D: [1, 0] }[k];
    if (dialog && /^[1-9]$/.test(k)) { root.querySelectorAll('.fg-choices button')[Number(k) - 1]?.click(); e.preventDefault(); return; }
    if (dialog && k === 'Escape' && !dialog.forced) { close(); e.preventDefault(); return; }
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
  $('.fg-again').addEventListener('click', () => { $('.fg-end').hidden = true; close(); reset(); });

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
    for (const id of PEOPLE) { const n = npcs[id]; if (!n.inside) token(n.dx, n.dy, COLOR.ink, '#fff', L.names[id], id === 'tobin' && npcs.tobin.y === 2, eyes.includes(id)); }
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
    if (e.type === 'event') return [k.event, e.title + (e.changes || []).map((c) => ' · ' + tr(L.pred[c.predicate] || '', { a: L.names[c.entity], b: L.names[c.set] || c.set })).join('')];
    if (e.type === 'facts') return [k.facts, e.changes.map((c) => tr(L.pred[c.predicate] || '{a}: {p}', { a: L.names[c.entity], b: L.names[c.set] || c.set, p: c.predicate })).join(', ')];
    if (e.type === 'learn') return [k.learn, `${e.who.map((w) => L.names[w]).join(', ')} ← ${L.short[e.event] || e.event}`];
    if (e.type === 'consequence') return e.over ? [k.over, L.c[e.id] || e.id] : [k.consequence, `${e.what} (${tr(L.ui.from, { t: when(e.comes) })})`];
    if (e.type === 'relation') return [k.relation, e.ended ? `${L.names[e.people[0]]} · ${L.names[e.people[1]]}: ×` : `${L.names[e.people[0]]} · ${L.names[e.people[1]]}: ${e.bond}`];
    return null;
  }
  function panel() {
    $('.fg-clock').textContent = when(clock);
    const shown = entries.map((e, i) => [e, i]).filter(([e]) => e.type !== 'time').slice(-5).reverse();
    $('.fg-recs').innerHTML = shown.map(([e, i]) => { const r = entryRow(e); return r ? `<li class="${fresh.has(i) ? 'new' : ''}"><span class="k">${esc(r[0])}</span><span>${esc(r[1])}</span></li>` : ''; }).join('');
    fresh.clear();
    const evs = ['desertion', 'theft', 'rescue', 'walked'].filter(happened);
    $('.fg-know').innerHTML = `<thead><tr><th></th>${evs.map((e) => `<th scope="col">${esc(L.short[e])}</th>`).join('')}</tr></thead><tbody>${PEOPLE.map((p) => `<tr><th scope="row">${esc(L.names[p])}</th>${evs.map((e) => { const y = knows(p, e); return `<td class="${y ? 'y' : 'n'}">${y ? esc(L.ui.yes) : L.ui.no}</td>`; }).join('')}</tr>`).join('')}</tbody>`;
    const coming = K.query.consequences(s, { at: clock });
    $('.fg-come').innerHTML = coming.map((c) => `<li><span class="k">${c.comes <= clock ? esc(L.ui.due) : esc(tr(L.ui.from, { t: when(c.comes) }))}</span><span>${esc(c.what)}${c.unaware.length ? `<small>${esc(tr(L.ui.unaware, { who: c.unaware.map((w) => L.names[w]).join(', ') }))}</small>` : ''}</span></li>`).join('') || `<li><span class="none">${esc(L.ui.nothing)}</span></li>`;
    $('.fg-held').innerHTML = lastHeld.map((h) => `<li><s>${esc(h.text)}</s><span class="why">${esc(L.names[h.who])} · ${esc(L.ui.needs)}: ${h.parts.map((p) => `${esc(p.text)} → <b class="${p.ok ? 'ok' : 'no'}">${esc(p.ok ? L.ui.is : L.ui.isnt)}</b>`).join('; ')}</span></li>`).join('') || `<li><span class="none">${esc(L.ui.none)}</span></li>`;
  }

  function setLang(l) {
    const next = TEXT[l] || TEXT.en;
    if (next === L) return;
    L = next;
    for (const el of root.querySelectorAll('[data-fg]')) el.textContent = L.ui[el.dataset.fg];
    // the world's names and titles are in the language it was made in: a new language starts the town again
    $('.fg-end').hidden = true; close(); reset();
  }
  for (const el of root.querySelectorAll('[data-fg]')) el.textContent = L.ui[el.dataset.fg];
  reset();
  return {
    setLang,
    resume() { if (!running) { running = true; requestAnimationFrame(frame); } },
    pause() { running = false; },
  };
}
