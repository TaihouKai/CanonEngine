// AD: 称呼 in a reply put right in place (src/core/runtime/address.ts). User, 2026-12-16: a wrong form of address is one
// word: replace it where it stands, the reply is not written again. What people call each other is read by requests of
// their own that are not told the form on record; code compares and replaces.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeEngine, tick, at } from './fake';
import { ROOT, ordinary } from './helpers';
import { PROMPTS } from '../../src/core/runtime/prompts';
import { addressPairs, cited, replaceIn, settleSaid, settleUses } from '../../src/core/runtime/address';

const base = JSON.parse(readFileSync(join(ROOT, 'examples', 'demo', 'demo.canon.json'), 'utf8'));
function pack() {
  const p = structuredClone(base);
  p.entities.push({ id: 'tomas', name: 'Tomas', aliases: [], kind: 'person', static_description: 'A net mender on the harbor road.', source_refs: [base.sources[0].id] }); ordinary(p);
  p.relations = [{ people: ['mira', 'tomas'], source_refs: [base.sources[0].id], stages: [{ from_event: null, bond: 'neighbours on the harbor road', views: [
    { who: 'tomas', address: [{ term: 'the medic', use: 'always' }], sees: 'keeps a polite distance from her' },
    { who: 'mira', address: [{ term: 'Tom', use: 'usually' }], sees: 'likes him well enough' }] }] }];
  return JSON.stringify(p);
}
const PROFILE = {
  player: { name: 'Ash', aliases: [], summary: 'a dock worker', public_identity: 'works the piers' }, affiliations: [], places: [], resources: [], goals: [],
  relationships: [{ name: 'Mira', existing_id: 'mira', relation: 'close friend since childhood', basis: 'persona_stated', they: { address: [{ term: 'little crow', use: 'always', when: '' }], sees: 'teases Ash like a brother' }, player: null }],
  knowers: [], uncertain: [],
};
type X = ReturnType<typeof makeEngine>;
async function setup() {
  const x = makeEngine();
  (x.host as any).persona = () => ({ name: 'Ash', description: 'Ash, a dock worker. Mira is a childhood friend.' });
  x.model.on('profile', null, PROFILE);
  await x.engine.bind(pack(), { startTick: tick(1, 6, 0), mode: 'new' });
  await x.engine.reconcile('test');
  x.host.addUser('I look around the harbor.');
  x.model.draft('The harbor at dawn. [W0]');
  await x.engine.runOperation('normal');
  return x;
}
async function turn(x: X, user: string, draft: string, n: number) {
  x.host.addUser(user);
  x.model.draft(draft);
  x.model.on('evaluate', null, { scene_end: at(1, 6, 10 * n), scene_entities: ['mira', 'tomas'] });
  return x.engine.runOperation('normal');
}
const last = (x: X) => String(x.host.chat.at(-1)!.mes ?? (x.host.chat.at(-1) as any).text);
const idx = (x: X) => x.engine.current!.index;

describe('forms of address in a reply are put right where they stand', () => {
  it('AD1 a word is replaced inside what is said in the sentence, never in the narration around it', () => {
    const t = 'Tomas waves. "Doctor, over here," Tomas calls, and the doctor of the next pier looks up too. Then quiet.';
    const q = '"Doctor, over here," Tomas calls, and the doctor of the next pier looks up too.';
    expect(replaceIn(t, q, 'Doctor', 'the medic')).toBe('Tomas waves. "the medic, over here," Tomas calls, and the doctor of the next pier looks up too. Then quiet.');
    // narration that has the same word stays
    expect(replaceIn('“美琴。”黑子看着美琴。', '“美琴。”黑子看着美琴。', '美琴', '姐姐大人')).toBe('“姐姐大人。”黑子看着美琴。');
    expect(replaceIn('「御坂学姐您这一眼是什么意思」黑子说。', '「御坂学姐您这一眼是什么意思」黑子说。', '御坂学姐', '姐姐大人')).toBe('「姐姐大人您这一眼是什么意思」黑子说。');
    // a thought with no speech marks: where it first stands
    expect(replaceIn('The doctor again, Tomas thinks.', 'The doctor again, Tomas thinks.', 'doctor', 'medic')).toBe('The medic again, Tomas thinks.'.replace('The medic', 'The medic'));
    // the word only in the narration of a sentence that has speech: nothing is replaced
    expect(replaceIn('"Over here," Tomas calls to the doctor.', '"Over here," Tomas calls to the doctor.', 'doctor', 'medic')).toBeNull();
    expect(replaceIn('abc', 'not there', 'a', 'b')).toBeNull();
  });

  it('AD2 a turn: the one with a form used always says another word; it is replaced, the review reads the text as kept, nothing is written again', async () => {
    const x = await setup();
    const quote = '"Doctor, the nets are done," Tomas says to Mira.';
    x.model.on('address_uses', null, { uses: [{ by: 'Tomas', to: 'Mira', term: 'Doctor', quote }] });
    expect(await turn(x, 'I walk the harbor road with Mira and Tomas.', `The three of you walk. ${quote} Gulls. [A2]`, 1)).toBe(true);
    expect(last(x)).toContain('"the medic, the nets are done," Tomas says to Mira.');
    expect(last(x)).not.toContain('Doctor');
    // asked without the form on record (told it, a model confirms it), only for the pair that has a form used always
    const asked = x.model.tasks('address_uses').at(-1)!.input;
    expect(asked.pairs).toContain('Tomas → Mira');
    expect(asked.pairs).not.toContain('Mira → Tomas');
    expect(JSON.stringify(asked)).not.toContain('the medic');
    // the review read the text as it is kept; one draft
    expect(String(x.model.tasks('evaluate').at(-1)!.input.candidate)).toContain('"the medic, the nets are done,"');
    expect(x.model.tasks('draft').length).toBe(2);
    expect(x.engine.lastTimings!.fixes!.join(' ')).toContain('address');
    // the rule is no longer among the review's
    expect(PROMPTS.evaluate).not.toContain('wrong_address');
  });

  it('AD3 left alone: a shortening of the form, the form with more to it, an answer whose sentence is not in the text, a pair with no form used always', async () => {
    const x = await setup();
    const pairs = addressPairs(idx(x), ['mira', 'tomas']);
    expect(pairs.map((p) => `${p.by}>${p.to}:${p.forms.map((f) => f.term).join('/')}`).sort()).toEqual(['mira>tomas:Tom', 'tomas>mira:the medic']);
    const c = { index: idx(x), playerText: '' };
    const t = '"Medic!" Tomas shouts. "Our dear the medic of the road," he adds. "Tommy," Mira sighs.';
    const got = settleUses(t, pairs, [
      { by: 'Tomas', to: 'Mira', term: 'medic', quote: '"Medic!" Tomas shouts.' },
      { by: 'Tomas', to: 'Mira', term: 'dear the medic of the road', quote: '"Our dear the medic of the road," he adds.' },
      { by: 'Tomas', to: 'Mira', term: 'Mira', quote: '"Mira!" Tomas whispers.' },
      { by: 'Mira', to: 'Tomas', term: 'Tommy', quote: '"Tommy," Mira sighs.' },
    ], c);
    expect(got.text).toBe(t);
    expect(got.fixes).toEqual([]);
    // a word the player's message has ("call her Doc from now on") is left, whoever says it
    const d = '"Doc, the nets," Tomas says.';
    expect(settleUses(d, pairs, [{ by: 'Tomas', to: 'Mira', term: 'Doc', quote: d }], { ...c, playerText: 'Tomas, call her Doc from now on.' }).text).toBe(d);
    expect(settleUses(d, pairs, [{ by: 'Tomas', to: 'Mira', term: 'Doc', quote: d }], c).text).toBe('"the medic, the nets," Tomas says.');
    // the text speaks of the word itself (said on purpose, and remarked on): nothing of that word is replaced
    const beat = '"Doc," Tomas says, straight-faced. Mira blinks: since when does he say "Doc"? "Doc, the nets," he goes on.';
    const kept = settleUses(beat, pairs, [{ by: 'Tomas', to: 'Mira', term: 'Doc', quote: '"Doc, the nets," he goes on.' }], c);
    expect(kept.text).toBe(beat);
    expect(kept.notes.join(' ')).toContain('speaks of that word itself');
    expect(cited('改口叫“御坂学姐”，这分明是', '御坂学姐')).toBe(true);
    expect(cited('“御坂学姐，初春那边有新情况了。”', '御坂学姐')).toBe(false);
    // no form on record among the people of a reply: nothing is asked
    const y = makeEngine();
    await y.engine.bind(JSON.stringify(base), { startTick: tick(1, 6, 0), mode: 'new' });
    await y.engine.reconcile('test');
    y.host.addUser('I look around.');
    y.model.draft('The harbor at dawn. [W0]');
    await y.engine.runOperation('normal');
    expect(y.model.tasks('address_uses').length + y.model.tasks('address_said').length).toBe(0);
  });

  it('AD4 a form said by someone whose form it is not: replaced by their own form where they have one, noted where they have none; a name is anyone’s', async () => {
    const x = await setup();
    const me = x.engine.playerProfile()!.profile.playerId;
    const pairs = [...addressPairs(idx(x), ['mira', 'tomas', me])];
    expect(pairs.some((p) => p.by === 'mira' && p.to === me && p.forms[0].term === 'little crow')).toBe(true);
    const c = { index: idx(x), playerText: '' };
    const t = '"little crow, hold this," Tomas says. "Tom, behave," Mira says.';
    // Tomas has no form of his own for Ash: noted, the text stays
    const one = settleSaid(t, pairs, [{ term: 'little crow', of: 'Ash', by: 'Tomas', quote: '"little crow, hold this," Tomas says.' }, { term: 'little crow', of: 'Ash', by: 'Mira', quote: '"little crow, hold this," Tomas says.' }], c);
    expect(one.text).toBe(t);
    expect(one.notes.length).toBe(1);
    expect(one.notes[0]).toContain('Tomas calls Ash');
    // the form spoken of, not used
    const ask = `"Why does she say 'little crow'?" Tomas asks.`;
    expect(settleSaid(ask, pairs, [{ term: 'little crow', of: 'Ash', by: 'Tomas', quote: ask }], c).notes).toEqual([]);
    // with a form of his own: replaced
    const withOwn = [...pairs, { by: 'tomas', to: me, forms: [{ term: 'lad', use: 'usually' as const }] }];
    const two = settleSaid(t, withOwn, [{ term: 'little crow', of: 'Ash', by: 'Tomas', quote: '"little crow, hold this," Tomas says.' }], c);
    expect(two.text).toBe('"lad, hold this," Tomas says. "Tom, behave," Mira says.');
    // the player wrote the form themselves: left
    expect(settleSaid(t, withOwn, [{ term: 'little crow', of: 'Ash', by: 'Tomas', quote: '"little crow, hold this," Tomas says.' }], { ...c, playerText: 'Tomas calls me little crow too.' }).text).toBe(t);
    // a turn asks who says a recorded form only when it stands in the reply
    x.model.on('address_said', null, { said: [{ term: 'little crow', of: 'Ash', by: 'Tomas', quote: '"little crow, hold this," Tomas says.' }] });
    expect(await turn(x, 'I help with the nets.', `${t} [A4]`, 1)).toBe(true);
    expect(x.model.tasks('address_said').at(-1)!.input.terms).toEqual([{ term: 'little crow', of: 'Ash' }]);
    expect(last(x)).toContain('"little crow, hold this," Tomas says.');
  });
});
