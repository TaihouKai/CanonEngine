// The small world the home page tells and keeps: four beats of a story, and the entries each beat puts in the ledger.
// The story is an example written for the page (in each language as its own text). What the page shows of the world is
// not written here: it is what the kernel computes from these entries.
const DAY = 1440;
const TEXT = {
  en: {
    names: { you: 'Ilse', maren: 'Maren', voss: 'Captain Voss', tobin: 'Tobin', inn: 'the inn', town: 'Harrow Ford' },
    desc: { you: 'A deserter travelling under another name.', maren: 'Keeps the inn at the ford.', voss: 'Commands the garrison.', tobin: "The grain merchant's boy." },
    bond0: 'a guest and her landlady',
    beats: [
      'Late on the first day you drag the grain merchant’s boy out of the river above the weir. <mark>The bank is empty.</mark> He coughs, stares at you, and runs home without a word.',
      'That night, at the inn, you tell Maren the truth: you are the deserter the garrison is hunting. She looks at you for a long moment. <mark>Then she bolts the door.</mark>',
      'In the morning Captain Voss comes asking about the new guest. “A cloth trader,” Maren says. He does not believe her. <mark>He says he will be back.</mark>',
      'A month later, you ride back into Harrow Ford. <mark>The inn has a new door.</mark>',
    ],
    drafts: { 0: ['“You’re the deserter off the notices!” the boy gasps.', 'Nobody in Harrow Ford knows who Ilse is. Tobin cannot say this.'], 2: ['“I know exactly who she is,” says Voss.', 'Voss has not learned it. Only Maren knows.'] },
    desertion: ['Ilse is the deserter the garrison hunts', 'Ilse deserted the garrison and travels under another name.'],
    short: { desertion: 'who Ilse is', rescue: 'the rescue' },
    rescue: ['Ilse pulls Tobin out of the river', 'Ilse drags the merchant’s boy out of the river above the weir. Nobody else is on the bank.'],
    confession: ['Ilse tells Maren who she is', 'At the inn Ilse tells Maren she is the deserter the garrison is hunting. Maren bolts the door.'],
    questioning: ['Voss questions the inn', 'Captain Voss asks Maren about her guest. She says a cloth trader. He does not believe her.'],
    bond1: 'she is hiding a deserter, and has chosen to',
    search: 'The garrison searches the inn',
    debt: 'Tobin owes Ilse his life', wanted: 'Ilse is wanted by Captain Voss',
  },
  zh: {
    names: { you: '林渡', maren: '秦娘', voss: '魏校尉', tobin: '小满', inn: '客栈', town: '渡口镇' },
    desc: { you: '一个改名换姓赶路的逃兵。', maren: '渡口客栈的老板娘。', voss: '守备队的头领。', tobin: '粮商家的孩子。' },
    bond0: '住店的客人和老板娘',
    beats: [
      '第一天傍晚，你在堰口上游把粮商家的孩子从河里拖了上来。<mark>岸上一个人也没有。</mark>他呛了几口水，盯着你看了一会儿，一句话没说就跑回了家。',
      '当晚在客栈里，你把实话告诉了秦娘：守备队在抓的那个逃兵就是你。她看了你很久。<mark>然后把门闩上了。</mark>',
      '第二天一早，魏校尉来打听新来的客人。“贩布的。”秦娘说。他不信。<mark>他说他还会再来。</mark>',
      '一个月后，你骑马回到了渡口镇。<mark>客栈的门板是新换的。</mark>',
    ],
    drafts: { 0: ['“你就是告示上那个逃兵！”孩子喊道。', '渡口镇没有人知道林渡的身份，小满说不出这句话。'], 2: ['“她是谁，我清楚得很。”魏校尉说。', '魏校尉并没有得知这件事，知道的只有秦娘。'] },
    desertion: ['林渡就是守备队在抓的逃兵', '林渡从守备队逃了出来，改名换姓赶路。'],
    short: { desertion: '林渡的身份', rescue: '河边救人' },
    rescue: ['林渡把小满从河里救起', '林渡在堰口上游把粮商家的孩子从河里拖了上来。岸上没有别人。'],
    confession: ['林渡向秦娘说出身份', '林渡在客栈里告诉秦娘，自己就是守备队在抓的逃兵。秦娘闩上了门。'],
    questioning: ['魏校尉盘问客栈', '魏校尉向秦娘打听她的客人。她说是贩布的。他不信。'],
    bond1: '她在窝藏一个逃兵，而且是她自己选的',
    search: '守备队搜查客栈',
    debt: '小满欠林渡一条命', wanted: '魏校尉在追捕林渡',
  },
};

/** The world and its beats in one language. `beats[i].entries` is what that beat adds to the ledger. */
export function story(lang) {
  const T = TEXT[lang] || TEXT.en, N = T.names;
  const world = {
    id: 'ford', language: lang,
    predicates: [
      { id: 'wanted_by', value_type: 'entity_ref', description: 'who is hunting them' },
      { id: 'owes_life_to', value_type: 'entity_ref', description: 'whom they owe their life' },
    ],
    entities: [
      ...['you', 'maren', 'voss', 'tobin'].map((id) => ({ id, name: N[id], kind: 'person', description: T.desc[id] })),
      { id: 'inn', name: N.inn, kind: 'place' }, { id: 'town', name: N.town, kind: 'place' },
    ],
    relations: [{ people: ['you', 'maren'], stages: [{ from_event: null, bond: T.bond0, views: [] }] }],
  };
  const start = [
    { type: 'event', at: 0, id: 'desertion', title: T.desertion[0], account: T.desertion[1], actors: ['you'], affected: [], places: [], knownTo: ['you'] },
    { type: 'facts', at: 0, changes: [{ entity: 'you', predicate: 'wanted_by', set: 'voss' }] },
  ];
  // a line a model might have written, and whose not knowing what makes it impossible (the page asks the kernel)
  const draft = (i, who) => ({ text: T.drafts[i][0], why: T.drafts[i][1], who, event: 'desertion' });
  const beats = [
    { text: T.beats[0], draft: draft(0, 'tobin'), entries: [
      { type: 'event', at: 18 * 60, id: 'rescue', title: T.rescue[0], account: T.rescue[1], actors: ['you'], affected: ['tobin'], places: ['town'], knownTo: ['tobin'],
        changes: [{ entity: 'tobin', predicate: 'owes_life_to', set: 'you' }] },
    ] },
    { text: T.beats[1], entries: [
      { type: 'event', at: 22 * 60, id: 'confession', title: T.confession[0], account: T.confession[1], actors: ['you'], affected: ['maren'], places: ['inn'], knownTo: ['maren'] },
      { type: 'learn', at: 22 * 60, who: ['maren'], event: 'desertion' },
      { type: 'relation', at: 22 * 60, people: ['you', 'maren'], bond: T.bond1, because: ['confession'] },
    ] },
    { text: T.beats[2], draft: draft(2, 'voss'), entries: [
      { type: 'event', at: DAY + 10 * 60, id: 'questioning', title: T.questioning[0], account: T.questioning[1], actors: ['voss'], affected: ['maren'], places: ['inn'], knownTo: 'public' },
      { type: 'consequence', at: DAY + 10 * 60, id: 'search', what: T.search, because: ['questioning'], by: ['voss'], to: ['maren', 'inn'], comes: 3 * DAY, hostile: true },
    ] },
    { text: T.beats[3], entries: [{ type: 'time', at: 30 * DAY + 16 * 60 }] },
  ];
  return { world, start, beats, names: N, people: ['maren', 'voss', 'tobin'], secrets: ['desertion', 'rescue'], short: T.short, titles: { rescue: T.rescue[0], confession: T.confession[0], questioning: T.questioning[0] }, facts: { debt: T.debt, wanted: T.wanted } };
}
/** What Maren's talking adds: Voss learns who her guest is, and how she came to know, the morning he asks. */
export const TALKS = ['desertion', 'confession'].map((event) => ({ type: 'learn', at: DAY + 10 * 60 + 5, who: ['voss'], event }));
