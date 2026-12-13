// Telling who and what a text brings in: someone it shows without a name ("a red-haired girl with a flashlight") may
// be a person of the world, and something at work in the scene may be a thing of the setting. Code picks the people
// and the things whose texts share the most with the text's words; a focused model call says which of them are
// meant. A stranger the text made up stays a stranger.
// (moved from the session's fight module; its request is unchanged)
import type { Id } from './types';
import type { WorldIndex } from './world-query';
import { aspectReader } from './aspects';
import { settingNodes, heldBy, linksOf, type ComingHolder } from './confrontation';
import { normalizeName } from './values';
import { uniq } from './util';

/** What the caller adds: texts of its own about someone (extra), those someone plays (played: never offered as the
 *  one a newcomer is), and whom an event under way hands an object to (coming). */
export interface Ctx { extra?: (id: Id) => string[]; played?: ReadonlySet<Id>; coming?: readonly ComingHolder[] }

// what telling people apart reads of them besides what they have (linksOf): 常态
const READ = aspectReader(['nature'] as const);

const PER_PERSON = 8;
const MAX_CANDIDATES = 16;
const PER_THING = 5;
const MAX_THINGS = 10;

export interface IdentifyOut { people: { name: string; id: string | null; why?: string }[]; things?: { seen?: number; id: string | null; why?: string }[] }

/** Character pairs of a text (letters and digits only): what two texts share, in any script. singles: each CJK
 *  character too (marked #), for words that differ but share a character: 噪音 and 声音, 头痛 and 头疼 (live, the
 *  noise of an esper-jamming device was described in words none of whose pairs its text has). */
function grams(s: string, singles = false): Set<string> {
  const t = s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const out = new Set<string>();
  for (const w of t.split(' ')) {
    for (let i = 0; i + 1 < w.length; i++) out.add(w.slice(i, i + 2));
    if (singles) for (const ch of w) if (/\p{Script=Han}/u.test(ch)) out.add('#' + ch);
  }
  return out;
}

/** The ids whose texts share the most character pairs with the words (rarer pairs count more), best first. things:
 *  single characters count too, half (the texts were made with them), and a score is for the size of the text, mildly
 *  (a long text would win by its length alone). */
function ranked(texts: Map<Id, Set<string>>, words: string, n: number, things = false): Id[] {
  const df = new Map<string, number>();
  for (const g of texts.values()) for (const x of g) df.set(x, (df.get(x) || 0) + 1);
  const N = texts.size || 1;
  const q = grams(words, things);
  return [...texts.entries()].map(([id, g]) => {
    let s = 0;
    for (const x of q) if (g.has(x)) s += (x.startsWith('#') ? 0.5 : 1) * Math.log(1 + N / (df.get(x) || 1));
    return { id, s: things ? s / Math.sqrt(Math.sqrt(g.size || 1)) : s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.id);
}

/** What the world says about a person, as one text (extra: what the caller's own sources say of them). */
function personText(index: WorldIndex, id: Id, x: Ctx): string {
  const L = index.world;
  const e = L.entities.get(id)!;
  const n = READ({ pack: index.world, state: index.state }, id).nature?.version;
  const nodes = linksOf(L, index.state, id).map((l) => settingNodes(L, index.state).get(l.node)).filter((x) => !!x).map((x) => `${x!.name} ${x!.gist}`);
  const lo = x.extra ? x.extra(id).slice(0, 2).map((t) => t.slice(0, 1500)) : [];
  // what they have on them now is seen too (live: the girl in a white habit with gold trim was not offered as 茵蒂克丝,
  // who wears the 移动教会, "the white habit 茵蒂克丝 wears")
  const held = heldBy(L, index.state, id, x.coming).map((o) => `${index.entityName(o)} ${L.entities.get(o)?.static_description || ''}`);
  return [e.name, ...(e.aliases || []), e.static_description || '', n ? `${n.habits || ''} ${n.uses || ''} ${n.others || ''}` : '', ...nodes, ...held, ...lo].join('\n');
}

/** The people of the world most like the words about each described newcomer, with the ones near the story now
 *  (`near`) always in. Each newcomer gets their best in turn: the first's best, the second's best, the first's
 *  second… (live: a thief and a twin-tailed girl of 风纪委员 who appeared out of thin air; the thief's eight filled the
 *  list, 白井黑子 — the girl's best — was never offered, and the girl was taken for someone else). */
export function whoCandidates(index: WorldIndex, words: string[], x: Ctx = {}, near: Id[] = []): Id[] {
  const L = index.world;
  const texts = new Map([...L.entities.values()].filter((e) => e.kind === 'person').map((e) => [e.id, grams(personText(index, e.id, x))]));
  const lists = words.map((w) => ranked(texts, w, PER_PERSON));
  const picked: Id[] = [];
  for (let i = 0; i < PER_PERSON; i++) for (const l of lists) if (l[i]) picked.push(l[i]);
  // (the people near now include the ones the story brought in, live: the reply's 「寸头混混」 was not offered for the
  // next message's 「那个寸头」, who was then taken for someone of the setting)
  const nearPeople = near.filter((id) => index.entityKind(id) === 'person' && (L.entities.has(id) || (index.state.runtimeEntities.has(id) && !x.played?.has(id))));
  // (more newcomers, more room: each keeps at least four of their own)
  const max = Math.max(MAX_CANDIDATES, Math.min(MAX_CANDIDATES / 2, nearPeople.length) + 4 * lists.length);
  return uniq([...nearPeople.slice(0, MAX_CANDIDATES / 2), ...picked]).slice(0, max);
}

/** The setting's abilities and dangers most like each thing the message shows (its words and what it is), that none
 *  of the fighters has (what they have comes with them), nor the fight already. */
export function thingCandidates(index: WorldIndex, things: string[], fighters: Id[], inFight: Id[] = []): Id[] {
  const L = index.world;
  if (!things.length) return [];
  const theirs = new Set(fighters.flatMap((f) => linksOf(L, index.state, f).map((l) => l.node)));
  const texts = new Map([...settingNodes(L, index.state).values()].filter((n) => (n.kind === 'ability' || n.kind === 'danger') && !theirs.has(n.id) && !inFight.includes(n.id)).map((n) => [n.id, grams(`${n.name} ${n.gist} ${n.text} ${(n.parts || []).map((x) => x.text).join(' ')}`, true)]));
  return uniq(things.flatMap((w) => ranked(texts, w, PER_THING, true))).slice(0, MAX_THINGS);
}

/** The names of what someone has now: their abilities, and what they hold or belong to. */
export function ownNames(index: WorldIndex, id: Id): string[] {
  const L = index.world, N = settingNodes(L, index.state);
  return uniq(linksOf(L, index.state, id).map((l) => (l.via && l.node === l.via ? index.entityName(l.via) : N.get(l.node)?.kind === 'ability' ? N.get(l.node)!.name : ''))).filter(Boolean).slice(0, 10);
}

/** The words of the task a caller fills in: what the text read is called (Msg at the start of a sentence, msg
 *  inside one), what the caller's own sources are called, who makes up a stranger, and a note on those played. */
export interface IdentifyWords { Msg: string; msg: string; sources: string; madeUp: string; playedToo: string }
export const IDENTIFY_WORDS: IdentifyWords = { Msg: 'The text', msg: 'the text', sources: 'the sources given', madeUp: 'a stranger the text made up', playedToo: '' };
/** The task (tuned on live fights). */
export const identifyTask = (w: IdentifyWords): string => `TASK: ${w.Msg} brings people into the scene (often a fight). Say what in it is of this world, though ${w.msg} does not name it.
1. people: for each of new_people (people ${w.msg} brings in without a name: how it calls them, its words about them), whether they are one of the candidates — people of this world, with what the setting and ${w.sources} say about them. id: a candidate's id when ${w.msg}'s words clearly fit that person: their looks, the ability or equipment ${w.msg} shows, what they do or say, together with the time and the place, where that person could be then. null when nobody fits clearly, when two candidates fit as well, or when the words fit anyone (a thug, a passer-by, a girl in a uniform): ${w.madeUp} stays a stranger, and a common look alone never makes them someone known. why: one short sentence.
2. things: for each of seen (n: ${w.msg}'s words about something at work in the fight, and what it was read as), which of things (id | name | gist, of the setting; none is any fighter's own: fighters lists what each has) it is. id: one of things when the words clearly fit it (what it does, how it looks or sounds) and it is at work in this fight — a device running, a weapon or object someone uses, a field or effect on the place. null when none fits clearly, when it is only talked about, when it is what a fighter does with their own powers${w.playedToo}, or when it is what a fighter has or a candidate you name has (their own weapon or device comes with them: a thing that only looks like it is not meant). why: one short sentence.
SHAPE: {"people":[{"name":"","id":null,"why":""}],"things":[{"seen":1,"id":null,"why":""}]}`;

/** The names of the fields the caller's request uses: the text read, and what a source of its own says of a candidate. */
export interface IdentifyKeys { message: string; source: string }
export const IDENTIFY_KEYS: IdentifyKeys = { message: 'text', source: 'source' };

export interface Newcomer { name: string; description?: string; quote: string }
export interface Shown { quote: string; what?: string }

/** The request that says which of the newcomers are people of the world and which of the things shown are things of
 *  the setting, and what its answer gives (null: nobody and nothing of the world is like them). fighters: those in the
 *  scene already (never offered; what they have comes with them); near: the people near the story now (always
 *  offered); inScene: the things of the setting already at work; source: the first text of the caller's about someone. */
export function identifyTurn(a: {
  index: WorldIndex; text: string; timeLabel: string; people: Newcomer[]; shown: Shown[]; fighters: Id[]; near: Id[]; inScene: Id[];
  ctx?: Ctx; source?: (id: Id) => string | undefined; keys?: IdentifyKeys;
}): { input: Record<string, unknown>; people: Id[]; things: Id[];
  accept(out: IdentifyOut): { people: { of: Newcomer; id: Id; why: string }[]; things: { id: Id; why: string }[]; refused: { kind: 'person' | 'thing'; name: string; id: string }[] } } | null {
  const index = a.index, L = index.world, x = a.ctx || {}, keys = a.keys || IDENTIFY_KEYS;
  const people = a.people.length ? whoCandidates(index, a.people.map((p) => `${p.name} ${p.description || ''} ${p.quote}`), x, a.near).filter((id) => !a.fighters.includes(id)) : [];
  // (only the fighters' own are left out: a candidate's — a device one of them carries — may be what is at work, and
  // live it was: the Capacity Down a gang member holds was never offered for the noise in the gang's ambush)
  const things = thingCandidates(index, a.shown.map((t) => `${t.what || ''} ${t.quote}`), a.fighters, a.inScene);
  if (!people.length && !things.length) return null;
  const input = {
    [keys.message]: a.text, time: a.timeLabel,
    // what each fighter has: a thing the text shows that is theirs comes with them (live, a fighter's own
    // flashlight was matched to someone else's flashlight weapon)
    fighters: a.fighters.map((id) => { const has = ownNames(index, id); return `${id} | ${index.entityName(id)}${has.length ? ` | has: ${has.join(', ')}` : ''}`; }),
    new_people: a.people.map((p) => ({ name: p.name, description: p.description || '', words: p.quote })),
    candidates: people.map((id) => {
      const r = index.state.runtimeEntities.get(id);
      if (!L.entities.has(id) && r) return { id, name: r.name, aliases: (r.aliases || []).slice(0, 6), description: (r.description || '').slice(0, 300), introduced: 'earlier in this story' };
      const e = L.entities.get(id)!; const n = READ({ pack: index.world, state: index.state }, id).nature?.version;
      const src = a.source?.(id);
      const held = heldBy(L, index.state, id, x.coming);
      return {
        id, name: e.name, aliases: (e.aliases || []).slice(0, 6), description: (e.static_description || '').slice(0, 300),
        ...(n?.habits ? { habits: n.habits.slice(0, 300) } : {}),
        // what they have in hand now (the world's facts): a gun in the text's hands may be theirs
        ...(held.length ? { holds: held.map((o) => index.entityName(o)) } : {}),
        abilities: linksOf(L, index.state, id).map((l) => settingNodes(L, index.state).get(l.node)).filter((v) => v && v.kind === 'ability').slice(0, 6).map((v) => `${v!.name}: ${v!.gist}`.slice(0, 160)),
        ...(src ? { [keys.source]: src.slice(0, 500) } : {}),
      };
    }),
    // each seen gets an answer, null allowed (asked for a list of the things at work, live the model listed ones it
    // said were not: "read as an ability application, not a device")
    ...(things.length ? { seen: a.shown.map((t, i) => ({ n: i + 1, words: t.quote, what: t.what })), things: things.map((id) => { const n = settingNodes(L, index.state).get(id)!; return `${id} | ${n.name} | ${n.gist}`; }) } : {}),
  };
  return {
    input, people, things,
    accept(out) {
      const got: { of: Newcomer; id: Id; why: string }[] = [], th: { id: Id; why: string }[] = [], refused: { kind: 'person' | 'thing'; name: string; id: string }[] = [];
      const taken = new Set<Id>();
      for (const r of out.people || []) {
        const p = a.people.find((v) => normalizeName(v.name) === normalizeName(r.name || ''));
        if (!p || !r.id) continue;
        if (!people.includes(r.id) || taken.has(r.id)) { refused.push({ kind: 'person', name: String(r.name), id: r.id }); continue; }
        taken.add(r.id);
        got.push({ of: p, id: r.id, why: String(r.why || '') });
      }
      for (const t of out.things || []) {
        if (!t.id) continue;
        if (!things.includes(t.id)) { refused.push({ kind: 'thing', name: '', id: t.id }); continue; }
        if (!th.some((v) => v.id === t.id)) th.push({ id: t.id, why: String(t.why || '') });
      }
      return { people: got, things: th, refused };
    },
  };
}
