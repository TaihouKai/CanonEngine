// WD: the days of the week. A calendar knows them from the world's own week (calendar.week, day 0's first) or from
// the date of day 0; a model that reads times from a text is given the coming days with their numbers, so that a day
// named in words is looked up and not counted (live: "Thursday at five", said on a Tuesday, was read as the Friday).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers';
import { ScriptedModel, tick } from './fake';
import * as K from '../../src/core/kernel/api';
import { STANDARD_CALENDAR, dayNamed, daysAhead, weekdayOf } from '../../src/core/kernel/time';
import { createGame } from '../../src/core/runtime/api';

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

describe('the days of the week', () => {
  it('WD1 by the world\'s own week, or by the date of day 0; neither: none', () => {
    const own = { ...STANDARD_CALENDAR, week: WEEK };
    expect([0, 1, 6, 7, -1].map((d) => weekdayOf(tick(d, 12, 0), null, own))).toEqual(['Monday', 'Tuesday', 'Sunday', 'Monday', 'Sunday']);
    // 2020-07-19 was a Sunday
    const origin = { y: 2020, m: 7, d: 19 };
    expect([0, 1, 2, 8].map((d) => weekdayOf(tick(d, 0, 0), origin))).toEqual(['Sunday', 'Monday', 'Tuesday', 'Monday']);
    expect(weekdayOf(tick(3, 9, 0))).toBeNull();
    expect(daysAhead(tick(3, 9, 0))).toEqual([]);
    // a world's own week of any length holds over the date
    const market = { ...STANDARD_CALENDAR, week: ['Firstday', 'Midday', 'Market'] };
    expect(weekdayOf(tick(5, 0, 0), origin, market)).toBe('Market');
    // the coming days: from today to the end of the next week, each with its number (and its date, with an origin)
    expect(daysAhead(tick(1, 19, 10), null, own)).toEqual([
      { day: 1, weekday: 'Tuesday', is: 'today' }, { day: 2, weekday: 'Wednesday', is: 'tomorrow' }, { day: 3, weekday: 'Thursday' }, { day: 4, weekday: 'Friday' }, { day: 5, weekday: 'Saturday' }, { day: 6, weekday: 'Sunday' },
      ...WEEK.map((weekday, k) => ({ day: 7 + k, weekday })),
    ]);
    expect(daysAhead(tick(2, 8, 0), origin).slice(0, 3)).toEqual([{ day: 2, weekday: 'Tuesday', date: '2020-07-21', is: 'today' }, { day: 3, weekday: 'Wednesday', date: '2020-07-22', is: 'tomorrow' }, { day: 4, weekday: 'Thursday', date: '2020-07-23' }]);
    expect(daysAhead(tick(2, 8, 0), origin).at(-1)).toEqual({ day: 14, weekday: 'Sunday', date: '2020-08-02' });
    expect(daysAhead(tick(4, 0, 0), null, market).map((d) => d.weekday)).toEqual(['Midday', 'Market', 'Firstday', 'Midday', 'Market']);
  });

  it('WD2 a world says its week; the time query gives the day, and the step that reads a text is given the coming days', () => {
    const def = { entities: [{ id: 'a', name: 'Anna', kind: 'person' as const }] };
    const s = K.reduce(K.createWorld({ ...def, calendar: { week: WEEK }, start: tick(1, 19, 10) }), []);
    expect(K.query.time(s)).toMatchObject({ label: 'D1 19:10', weekday: 'Tuesday', calendar: { week: WEEK } });
    expect(K.query.time(s, tick(3, 17, 0)).weekday).toBe('Thursday');
    const asked = K.read.prepare(s, { text: '"Thursday at five, then," Anna says.' });
    const input = JSON.parse(asked.messages[1].content.replace(/^INPUT[^\n]*\n/, ''));
    expect(input.days_ahead.slice(0, 3)).toEqual([{ day: 1, weekday: 'Tuesday', is: 'today' }, { day: 2, weekday: 'Wednesday', is: 'tomorrow' }, { day: 3, weekday: 'Thursday' }]);
    expect(asked.messages[0].content).toContain('days_ahead, when given, lists the coming days');
    // dated: the seven-day week of its dates
    const dated = K.reduce(K.createWorld({ ...def, calendar: { origin: { y: 2020, m: 7, d: 19 } }, start: tick(2, 8, 0) }), []);
    expect(K.query.time(dated)).toMatchObject({ label: '2020-07-21 08:00 (D2)', weekday: 'Tuesday' });
    // a world that says neither is asked as before
    const plain = K.reduce(K.createWorld({ ...def, start: tick(1, 19, 10) }), []);
    expect(K.query.time(plain).weekday).toBeNull();
    const before = K.read.prepare(plain, { text: 'Anna waits.' });
    expect(JSON.parse(before.messages[1].content.replace(/^INPUT[^\n]*\n/, '')).days_ahead).toBeUndefined();
    expect(before.messages[0].content).not.toContain('days_ahead');
    expect(() => K.createWorld({ ...def, calendar: { week: [] } })).toThrow(/week/);
    expect(() => K.createWorld({ ...def, calendar: { day: null, week: WEEK } })).toThrow(/week/);
  });

  it('WD3 a game on a pack with a week: the review, the reading of the player\'s message and the GM are told; on a pack without one, nothing changes', async () => {
    const raw = JSON.parse(readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8'));
    const run = async (pack: object, origin?: { y: number; m: number; d: number }) => {
      const model = new ScriptedModel();
      const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000 });
      await g.start(JSON.stringify(pack), { at: tick(1, 19, 10), players: [{ name: 'Yui Hara', description: 'A boarder.' }], ...(origin ? { origin } : {}) });
      model.draft('Sora nods. "Thursday at five, then."');
      await g.say({ id: 'm1', text: 'I ask Sora to meet me on Thursday at five.' });
      const task = (name: string) => model.calls.filter((c) => c.task === name).at(-1)!;
      return { evaluate: task('evaluate'), extract: task('extract_user'), draft: JSON.stringify(task('draft').input) };
    };
    const x = await run(raw);
    expect(x.evaluate.input.days_ahead.slice(0, 3)).toEqual([{ day: 1, weekday: 'Tuesday', is: 'today' }, { day: 2, weekday: 'Wednesday', is: 'tomorrow' }, { day: 3, weekday: 'Thursday' }]);
    expect(x.extract.input.days_ahead).toHaveLength(13);
    expect(x.draft).toContain('committed story time D1 19:10, a Tuesday.');
    const { week: _w, ...calendar } = raw.calendar;
    const y = await run({ ...raw, calendar });
    expect(y.evaluate.input.days_ahead).toBeUndefined();
    expect(y.extract.input.days_ahead).toBeUndefined();
    expect(y.draft).toContain('committed story time D1 19:10. ');
    // with a date for day 0 (2027-03-01, a Monday) and no week of its own: the week of its dates
    const z = await run({ ...raw, calendar }, { y: 2027, m: 3, d: 1 });
    expect(z.evaluate.input.days_ahead[2]).toEqual({ day: 3, weekday: 'Thursday', date: '2027-03-04' });
    expect(z.draft).toContain(', a Tuesday.');
  });
  it('WD4 a day named by its day of the week is looked up by the name, whatever number the reading gave', async () => {
    // 2020-07-19 (day 0) was a Sunday; now is Wednesday D3: Saturday is D6, the next one D13
    const origin = { y: 2020, m: 7, d: 19 }, now = tick(3, 16, 40);
    expect(dayNamed(5, 'Saturday', now, origin)).toBe(6);
    expect(dayNamed(6, ' saturday ', now, origin)).toBe(6);
    expect(dayNamed(12, 'Saturday', now, origin)).toBe(13);
    expect(dayNamed(13, 'Saturday', now, origin)).toBe(13);
    expect(dayNamed(-1, 'Saturday', now, origin)).toBe(6);   // a Saturday, but past
    expect(dayNamed(5, '', now, origin)).toBe(5);
    expect(dayNamed(5, null, now, origin)).toBe(5);
    expect(dayNamed(5, 'Caturday', now, origin)).toBe(5);
    expect(dayNamed(5, 'Saturday', now)).toBe(5);   // a calendar with no days of the week
    expect(dayNamed(1, 'Market', tick(4, 0, 0), null, { ...STANDARD_CALENDAR, week: ['Firstday', 'Midday', 'Market'] })).toBe(5);

    // in a game: the review quotes "Saturday at ten" and gives the Friday's number (live, nine times in sixteen)
    const raw = readFileSync(join(ROOT, 'examples/runtime-host/linden-hall.canon.json'), 'utf8');
    const model = new ScriptedModel();
    const g = createGame({ complete: (messages, c) => (c.story ? model.generateDraft({ messages } as any) : model.runTask(c.task!, messages)), questionTimeoutMs: 5000, replyTimeoutMs: 5000 });
    await g.start(raw, { at: tick(1, 16, 30), players: [{ name: 'Yui Hara', description: 'A boarder.' }] });
    const me = g.players()[0];
    model.draft('[sat] Sora checks her planner. "Fine, Saturday at ten, then. In the hall."');
    model.on('evaluate', (i) => String(i.candidate).includes('[sat]'), { arrangements: [{ id: null, status: 'made', answer: 'yes', who: ['sora'], with: [me], what: 'Sora meets Yui in the assembly hall', place: 'hall', on: 'Saturday', at: { day: 4, minute: 600 }, until: { day: 4, minute: 660 }, quote: 'Fine, Saturday at ten, then.' }], present: ['sora'] });
    const said = await g.say({ id: 'm1', text: 'I ask Sora to meet me in the hall on Saturday at ten.', scene: { place: 'dorm', with: ['sora'] } });
    expect(said.arranged).toMatchObject([{ status: 'made', by: ['sora'], place: 'hall', comes: tick(5, 10, 0), lapses: tick(5, 11, 0) }]);
    // moved to another named day, the number again the old day's
    model.draft('[sun] "Sunday at ten instead? All right, Sunday."');
    model.on('evaluate', (i) => String(i.candidate).includes('[sun]'), { arrangements: [{ id: said.arranged[0].id, status: 'changed', answer: 'yes', who: ['sora'], with: [me], what: 'Sora meets Yui in the assembly hall', place: 'hall', on: 'Sunday', at: { day: 5, minute: 600 }, until: { day: 5, minute: 660 }, quote: 'All right, Sunday.' }], present: ['sora'] });
    const moved = await g.say({ id: 'm2', text: 'I ask her whether Sunday at ten would do instead.', scene: { place: 'dorm', with: ['sora'] } });
    expect(moved.arranged).toMatchObject([{ status: 'changed', comes: tick(6, 10, 0), lapses: tick(6, 11, 0) }]);
  });
});
