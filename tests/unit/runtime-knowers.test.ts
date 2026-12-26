// RK: who is in a scene, whom its texts concern, and who knows — three things. A program that tells the scene with a
// message (say's scene.with) has said who is in it; someone the texts only name is not, and what that person
// undertook on their own, means privately or has ahead of them is nothing anyone there knows: none of it goes to the
// one who writes the reply, not in what is ARRANGED and not in a refusal that sends a draft back. From a downstream
// game's review of 1.94.1 (nine cases) on the invented school of examples/runtime-host.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, tick } from './fake';
import { createGame, type DayOf, type GameOptions } from '../../src/core/runtime/api';
import { query } from '../../src/core/kernel';

const PACK = readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8');
const NOW = tick(0, 15, 40);
const QUESTION = 'Sora, have you seen Ms. Arai? Where did Ms. Arai go?';
const NOTICE = 'EARLIER-NOTICE-8135: Arai said she would be in her office.';
const DUTY = 'ACTIVITY-9271', USUAL = 'USUAL-PLACE-4410';
const PRIVATELY = 'Privately, Ms. Arai does not mean to come';
const days = { people: ['sora', 'arai'], of: (who: string, d: DayOf) => [{ id: 'day', from: d.from + 7 * 60, to: d.from + 22 * 60, options: [who === 'arai' ? { id: 'post', place: 'dorm', text: USUAL } : { id: 'class', place: 'school', text: 'in lessons' }] }] };
type Kind = 'day' | 'errand' | 'private' | 'shared' | 'promise';

/** One question, one scene; only how the question is read varies (mark), and what Ms. Arai has (kind). */
async function ask(o: { mark?: 'statement' | 'scene' | 'speaker'; kind?: Kind; told?: boolean; withArai?: boolean; scene?: boolean; game?: Partial<GameOptions> } = {}) {
  const { mark = 'statement', kind = 'errand', told = false, withArai = false, scene = true } = o;
  const model = new ScriptedModel();
  const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000, days, ...o.game });
  await g.start(PACK, { at: NOW, players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall.' }], seed: 'absent-day' });
  if (told) await g.establish({ id: 'w-told', entries: [{ type: 'event', id: 'told', title: NOTICE, actors: ['arai'], affected: ['sora'], knownTo: ['sora'] }] });
  const future = kind === 'promise', shared = kind === 'shared' || kind === 'promise';
  if (kind !== 'day') await g.establish({ id: 'w-duty', entries: [{ type: 'consequence', id: 'duty', what: DUTY, by: ['arai'], to: shared ? ['sora', 'hall'] : ['hall'], comes: future ? NOW + 30 : NOW, lapses: tick(0, 17, 0), ...(kind === 'errand' ? { yields: true } : {}), ...(future ? { free: ['arai'] } : {}) }] });
  // the world has her where it has her, whatever the reply is told
  const place = g.whereabouts({ who: 'arai' }).place;
  expect(place).toBe(kind === 'day' || future ? 'dorm' : 'hall');
  expect(g.present({ places: [place!] }).map((p) => p.who)).toContain('arai');
  expect(query.recall(g.world()!, { about: ['arai'], viewer: 'sora' }).map((e) => e.title)).toEqual(told ? [NOTICE] : []);
  model.calls.length = 0;
  if (!withArai) model.on('extract_user', null, { statements: [{ kind: 'spoken_dialogue', quote: QUESTION, summary: QUESTION, entities: mark === 'statement' ? ['sora', 'arai'] : ['sora'], facts: [], event_id: null, time: null, ambiguous: false, stance: null, scope_kind: null, scope_ref: null, scope_label: null, until: null }], references: [], scene_entities: mark === 'scene' ? ['sora', 'arai'] : ['sora'] });
  model.draft(withArai ? 'Ms. Arai nods.' : 'Sora shrugs.');
  model.on('evaluate', () => true, { present: [withArai ? 'arai' : 'sora'] });
  await g.say({ id: 'ask', text: withArai ? 'Ms. Arai, how are you?' : QUESTION, ...(scene ? { scene: withArai ? { place: place!, with: ['arai'] } : { place: 'school', with: ['sora'] } } : {}) });
  const story = JSON.stringify(model.calls.find((c) => c.task === 'draft')!.input);
  if (scene && !withArai) { expect(story).toContain('Sora Minami (here)'); expect(story).toContain('- Ms. Arai (not here).'); }
  if (told) { expect(story).toContain(NOTICE); expect(story).toContain('known to: Sora Minami'); }
  return { story, g, model };
}

describe('who is there, whom the texts concern, who knows', () => {
  it('RK1 someone named who is not in the scene: their usual day is not told, and the one who is there has her own', async () => {
    const { story } = await ask({ kind: 'day' });
    expect(story).not.toContain(USUAL);
    expect(story).toContain('Sora Minami (here): in lessons');
  });

  it('RK2 what she undertook on her own is not told, however the question is read: named in what is said, listed with the scene, or neither; giving way or not', async () => {
    for (const mark of ['speaker', 'statement', 'scene'] as const) for (const kind of ['errand', 'private'] as const) {
      expect((await ask({ mark, kind })).story, `${mark} ${kind}`).not.toContain(DUTY);
    }
  });

  it('RK3 what the one there was told before is told with who knows it; where she went since is not', async () => {
    expect((await ask({ told: true })).story).not.toContain(DUTY);
  });

  it('RK4 what she undertook with the one there is theirs both: it is told; that she privately does not mean to come is hers alone, and is told only with her there', async () => {
    expect((await ask({ kind: 'shared' })).story).toContain(DUTY);
    const promise = (await ask({ kind: 'promise' })).story;
    expect(promise).toContain(`${DUTY} — undertaken by Ms. Arai, with Sora Minami`);
    expect(promise).not.toContain(PRIVATELY);
    expect(promise).not.toMatch(/does not mean to come/i);
    const hers = (await ask({ kind: 'promise', withArai: true })).story;
    expect(hers).toContain(DUTY);
    expect(hers).toContain(PRIVATELY);
  });

  it('RK5 a conversation, where no program says who is there: whoever the texts concern may have to be shown, and what they undertook is told as before, with who knows it said in the heading', async () => {
    const { story } = await ask({ scene: false });
    expect(story).toContain(`${DUTY} — undertaken by Ms. Arai, at`);
    expect(story).toContain('those it is by or with know of it, others do not');
  });

  it('RK6 a reply in which the one there answers for her time: she undertakes nothing in it, and what else she has is neither looked at nor told — the reply is not sent back for it', async () => {
    for (const busy of [true, false]) {
      const model = new ScriptedModel();
      const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000, days });
      await g.start(PACK, { at: NOW, players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall.' }], seed: 'absent-day' });
      const me = g.players()[0];
      if (busy) await g.establish({ id: 'w-duty', entries: [{ type: 'consequence', id: 'duty', what: DUTY, by: ['arai'], to: ['hall'], comes: NOW, lapses: tick(0, 17, 0) }] });
      model.calls.length = 0;
      model.draft('[for-her] "Ms. Arai will see you at half past four in the hall," Sora says.', '[never] Sora shrugs.');
      model.on('evaluate', (i) => String(i.candidate).includes('[for-her]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['arai'], with: [me], what: 'Ms. Arai sees Yui', place: 'hall', at: { day: 0, minute: 16 * 60 + 30 }, until: null, quote: 'Ms. Arai will see you at half past four in the hall' }], present: ['sora'] });
      const turn = await g.say({ id: 'm1', text: 'Sora, when can I see Ms. Arai?', scene: { place: 'school', with: ['sora'] } });
      const stories = model.calls.filter((c) => c.task === 'draft').map((c) => JSON.stringify(c.input));
      // the same whether she is free then or not: nothing of hers decides it
      expect(stories, String(busy)).toHaveLength(1);
      expect(turn.reply).toContain('[for-her]');
      expect(turn.arranged).toEqual([]);
      expect(stories.join('\n')).not.toContain(DUTY);
      expect(query.consequences(g.world()!, {}).map((c) => c.what)).toEqual(busy ? [DUTY] : []);
    }
    // with her there it is her own word: it stands when she is free, and is sent back with what she has when she is not
    const model = new ScriptedModel();
    const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000, days });
    await g.start(PACK, { at: NOW, players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall.' }], seed: 'absent-day' });
    const me = g.players()[0];
    await g.establish({ id: 'w-duty', entries: [{ type: 'consequence', id: 'duty', what: DUTY, by: ['arai'], to: ['hall'], comes: tick(0, 16, 20), lapses: tick(0, 17, 0) }] });
    model.calls.length = 0;
    model.draft('[herself] "Half past four in the hall," Ms. Arai says.', '[other] "Not today," Ms. Arai says.');
    model.on('evaluate', (i) => String(i.candidate).includes('[herself]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['arai'], with: [me], what: 'Ms. Arai sees Yui', place: 'dorm', at: { day: 0, minute: 16 * 60 + 30 }, until: null, quote: 'Half past four in the hall' }], present: ['arai'] });
    model.on('evaluate', (i) => String(i.candidate).includes('[other]'), { present: ['arai'] });
    const turn = await g.say({ id: 'm1', text: 'Ms. Arai, when can I see you?', scene: { place: 'dorm', with: ['arai'] } });
    const stories = model.calls.filter((c) => c.task === 'draft').map((c) => JSON.stringify(c.input));
    expect(turn.reply).toContain('[other]');
    expect(stories[1]).toContain(`has already undertaken \\"${DUTY}\\"`);
  });

  it('RK7 something arranged with her that did not take place stands between her and the player character: told with her there, not with someone else there who only hears her named', async () => {
    const run = async (withArai: boolean) => {
      const model = new ScriptedModel();
      const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000, days });
      await g.start(PACK, { at: NOW, players: [{ name: 'Yui Hara', description: 'A second-year boarder at Linden Hall.' }], seed: 'absent-day' });
      const me = g.players()[0];
      const meet = { type: 'consequence' as const, id: 'meet', what: 'MEETING-5521', by: ['arai'], to: [me, 'hall'], comes: NOW + 20, lapses: NOW + 40 };
      await g.establish({ id: 'w-meet', entries: [meet] });
      let at = await g.advance({ id: 't1', to: NOW + 60 });
      if (at.stopped) { await g.establish({ id: 'w-away', entries: [{ ...meet, away: [me] }] }); at = await g.advance({ id: 't2', to: NOW + 60 }); }
      expect(query.event(g.world()!, `missed:meet:${meet.comes}`)).toBeTruthy();
      model.calls.length = 0;
      model.on('extract_user', null, { statements: [{ kind: 'spoken_dialogue', quote: QUESTION, summary: QUESTION, entities: ['sora', 'arai'], facts: [], event_id: null, time: null, ambiguous: false, stance: null, scope_kind: null, scope_ref: null, scope_label: null, until: null }], references: [], scene_entities: ['sora', 'arai'] });
      model.draft('A shrug.');
      model.on('evaluate', () => true, { present: [withArai ? 'arai' : 'sora'] });
      await g.say({ id: 'ask', text: QUESTION, scene: withArai ? { place: g.whereabouts({ who: 'arai' }).place!, with: ['arai'] } : { place: 'school', with: ['sora'] } });
      return JSON.stringify(model.calls.find((c) => c.task === 'draft')!.input);
    };
    expect(await run(true)).toContain('NOT KEPT (arranged with someone here');
    expect(await run(false)).not.toContain('NOT KEPT (arranged with someone here');
  });
});
