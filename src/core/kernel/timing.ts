// Reading story time from a text, and how far a text moves the clock. The reader (a model) lists each expression of
// time in the text as evidence — a time the story reaches ("now"), a stated amount of time that passes ("elapsed"),
// or a time that is only spoken of ("mentioned": a plan, an appointment, another day) — and estimates when the text
// ends. Whether a time is reached or only spoken of is a reading of the text, so it is the reader's; code checks each
// item against the text (the quote is there, its clock or duration is the one the item gives) and works out from the
// checked items how late the text can end. An estimate past that is taken back: an overestimate is permanent (the
// clock never goes back), an underestimate is corrected by the next text.
// (generated once from the session's review rule and scenetime.ts; edited here from now on)
import type { PackTime, StoryTime } from './types';
import { type Calendar, STANDARD_CALENDAR, formatTick, isStandard, toTick } from './time';
import { normalizeText } from './util';

const TEXTS = { text: 'the text', before: 'the text before it' };

/** The words of the rule a caller fills in: the names of its two answer fields (end, evidence), what the text is
 *  called (text, thisText), how a time is written (format), where stated times and expressions are looked for
 *  (statedIn, evidenceIn), sentences about the caller's own inputs (inputs) and its own precision field. */
export interface TimeRuleWords { end: string; text: string; thisText: string; format: string; statedIn: string; inputs: string; evidence: string; evidenceIn: string; precision: string }

/** How to read the time a text ends at and the expressions of time in it (tuned on live replies). */
export const timeRule = (w: TimeRuleWords): string => `${w.end}: story time when ${w.text} ends (${w.format}). lo is the MINIMUM time the depicted events actually need, added to the time the scene starts: add up everything ${w.text} shows in order — dialogue, actions, fighting, movement. Spoken dialogue takes about as long as saying it: a short line a few seconds, a dozen lines of small talk about 1-2 minutes; a single action beat or fight moment under a minute, a whole fight a few minutes; moving by distance (across a room seconds, down the street a few minutes, a train ride to another district 15-30); only a long conversation with many long speeches 10-20 minutes; a whole meal shown from sitting down to leaving 30-60 (a meal already under way before ${w.thisText} counts only what ${w.thisText} shows: eating while talking takes as long as the talk); walking/travel by distance; waiting lasts as long as what the text says fills it (reading two articles while waiting is several minutes); sleeping until the stated waking. Activity that runs "until" a part of the day ("一直写到天黑", "until evening") ends at that part of the day's usual clock time for the date (dark in September about 18:00-18:30), not a guessed duration. Time the text does not state (lingering, unstated filler) goes into hi, never into lo; when unsure, keep lo low — an overestimate can never be taken back. An explicit time, duration or skip ${w.statedIn} ("13点51分", "大概2分钟", "two hours later", "傍晚") anchors ${w.end} and wins over estimates. A clock someone in ${w.text} reads or states as the time now ("都快十一点了", "已经三点了", "it's 11:30") is the time at that point of ${w.text}: lo is that time plus only what ${w.text} shows after it. ${w.precision}${w.inputs} ${w.evidence}: every expression of time ${w.evidenceIn} — clock times, parts of the day, other days, amounts of time, skips — each once, in the order they come, judged by what it says in its sentence, inside dialogue or not and however the dialogue is marked: quote — the words exactly as written, a short run that contains the expression; kind — "now" where the story reaches that time at that point: a clock someone reads or states as the time now ("都快十一点了", a phone showing "八点二十出头", 「都已经八点了！」), the narration arriving at a time ("等到八点，她终于来了", "傍晚时分", "第二天早上", "天已经黑了", "一觉睡到天亮"), with at: {lo, hi} the time it means, as ${w.end} gives times ("八点二十出头" 8:20 to 8:30, "快十一点" a few minutes before 11:00, a part of the day its usual clock span for the date); "elapsed" where a stated amount of time passes in the story ("又走了十分钟", "两小时后，雨停了", "等了一个半小时"), with minutes; "mentioned" where a time is only spoken of and the story does not get there in ${w.thisText} — a plan, an appointment, a deadline, another day, the past, a question ("明天八点见", "约好三点在校门口集合", "八点前必须赶到", "昨晚十点的事", "今晚有空吗"). Not an expression of time: a word that only looks like one ("一点点" is "a little"), a name. [] when there is none. ${w.end} agrees with it: it is not before a time the story reaches.`;

/** How the standard calendar writes a time for a model. */
export const STANDARD_TIME_FORMAT = "{day, minute} with minute = minutes after midnight on a 24-hour clock: noon / 中午12点 is 720, 12:10 is 730, midnight is 0; 晚上/下午 hours are after 12:00; a time after midnight is on the next day, day + 1";

/** What a model is told of the list of the coming days (time.daysAhead), wherever it is given one. */
export const DAYS_AHEAD_WORDS = 'days_ahead, when given, lists the coming days, each with its number and its day of the week: a day that a text names in words (a day of the week, "next Friday", a date) is the one listed there; take its number from the list and do not count. ';

/** The words of `read`, by the world's calendar. */
export function readTimeWords(cal: Calendar): TimeRuleWords {
  const std = isStandard(cal);
  const format = std ? STANDARD_TIME_FORMAT
    : cal.day ? `{day, minute} where "minute" is the ticks into the day: one tick is ${cal.tick}, a day is ${cal.day} ticks${cal.hour ? `, an hour ${cal.hour} ticks` : ''}; a time after the day turns is on the next day, day + 1. Wherever this rule says minutes or gives clock times, they are of the reader's own world: turn them into ticks of this world by what a tick is, and give "minutes" in ticks`
      : `a number of ticks: one tick is ${cal.tick}, and this world has no days. Wherever this rule says minutes or gives clock times, they are of the reader's own world: turn them into ticks by what a tick is, and give "minutes" in ticks`;
  return {
    end: 'ends', text: 'the text', thisText: 'this text', format, statedIn: 'in before or in the text', evidence: 'time_evidence', evidenceIn: 'in before and the text', precision: '',
    inputs: `${cal.day ? 'clock gives now as a label with the day number ("D2 16:25": D3 is the next day). ' : ''}${cal.week?.length || cal.origin ? DAYS_AHEAD_WORDS : ''}before, when given, is the text that came just before this one and that it answers; now is the time before BOTH, so time that passes in before (a wait, a trip, a skip it states) is not in now yet: an explicit time, duration or skip in before counts exactly as one in the text, and the text ends after it. flashback=true if the text is framed as a flashback.`,
  };
}

/** Most a text may advance the clock beyond what its checked evidence states (live finding: 12:10 -> 14:43 over 11
 *  short continuous replies, +20–40 min each): a ninth of a scene, 20 minutes on the standard calendar. */
export const untimedAdvanceMax = (cal: Calendar = STANDARD_CALENDAR): number => Math.max(1, Math.round(cal.scene / 9));
export const UNTIMED_ADVANCE_MAX = untimedAdvanceMax();
/** How long a text may run on after a time it reaches before its estimated end is taken back (live: a reply ending a
 *  meal, with "都快十一点了" in it, was given 23:20): 10 minutes on the standard calendar. */
export const clockReadingSlack = (cal: Calendar = STANDARD_CALENDAR): number => Math.max(1, Math.round(cal.scene / 18));
export const CLOCK_READING_SLACK = clockReadingSlack();
/** How far a stated clock may lie from the time an item gives it ("八点二十出头" is 8:20 to 8:35, not 8:50). */
const CLOCK_TOLERANCE = 15;

export interface TimeEvidence {
  quote: string;
  kind: 'now' | 'elapsed' | 'mentioned';
  /** now: the time the story reaches there (a part of the day as its span); plain ticks in a world without days */
  at?: { lo: PackTime | number; hi: PackTime | number } | null;
  /** elapsed: the minutes that pass */
  minutes?: number | null;
}

/** A checked item, at its place in the told order (the player's message first, then the reply). */
export interface CheckedTime { pos: number; quote: string; kind: 'now' | 'elapsed'; lo: number; hi: number; minutes: number }

const HALF_DAY = 720;
/** Half a day of this calendar (a world without days has none: nothing is "after midnight"). */
const halfDay = (cal: Calendar): number => (cal.day ? cal.day / 2 : Infinity);

/** Clock times written in a text, as minutes on a 12-hour dial ("八点二十" 500, "11:30 pm" 690, "三点半" 210, "nearly
 *  ten" 600, "half past nine" 570). An hour in words or bare digits counts only where the words say it is a time of
 *  day ("until six", "at ten at night"; not "ten minutes", "at ten paces"). Used to check the clock an item gives
 *  against its own quote; it decides nothing about whether the time is reached. */
export function dialClocks(text: string): number[] {
  const t = String(text).normalize('NFKC');
  const out: number[] = [];
  const num = (s: string): number | null => {
    if (/^\d{1,2}$/.test(s)) return Number(s);
    const d: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
    const m = s.match(/^([零〇一二两三四五六七八九])?(十)?([零〇一二两三四五六七八九])?$/);
    if (!m || !s) return null;
    if (!m[2]) return m[1] && !m[3] ? d[m[1]] : null;
    return (m[1] ? d[m[1]] : 1) * 10 + (m[3] ? d[m[3]] : 0);
  };
  const push = (h: number | null, m: number | null) => { if (h !== null && m !== null && h <= 24 && m <= 59) out.push(((h % 12) * 60 + m) % HALF_DAY); };
  for (const m of t.matchAll(/(\d{1,2})\s*[:：]\s*(\d{2})/g)) push(Number(m[1]), Number(m[2]));
  const N = '[零〇一二两三四五六七八九十0-9]{1,3}';
  for (const m of t.matchAll(new RegExp(`(${N})点(?:(半)|(一刻)|(三刻)|零?(${N})分?)?`, 'g'))) push(num(m[1]), m[2] ? 30 : m[3] ? 15 : m[4] ? 45 : m[5] ? num(m[5]) : 0);
  for (const m of t.matchAll(/\b(\d{1,2})\s*(?:o'?clock|a\.?m\.?|p\.?m\.?)/gi)) push(Number(m[1]), 0);
  const EN: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  const H = `${Object.keys(EN).join('|')}|\\d{1,2}`, hour = (s: string): number => EN[s.toLowerCase()] ?? Number(s);
  const dial = (h: number, min: number) => { if (h >= 1 && h <= 24) out.push((((h % 12) * 60 + min) % HALF_DAY + HALF_DAY) % HALF_DAY); };
  const parts = new Set<number>();
  for (const m of t.matchAll(new RegExp(`\\b(half|quarter) (past|to) (${H})\\b`, 'gi'))) { dial(hour(m[3]), (m[1].toLowerCase() === 'half' ? 30 : 15) * (m[2].toLowerCase() === 'past' ? 1 : -1)); parts.add(m.index! + m[0].length); }
  for (const m of t.matchAll(new RegExp(`\\b(${Object.keys(EN).join('|')})\\s*o'?clock`, 'gi'))) dial(hour(m[1]), 0);
  // an hour a word of time leads to, with nothing counted after it
  for (const m of t.matchAll(new RegExp(`\\b(?:nearly|almost|about|around|at|by|until|till|past|gone|towards?|before|after|struck|strikes) (${H})(?=\\s*(?:$|[^\\sa-z0-9:：]|(?:when|sharp|at night|in the (?:morning|evening|afternoon))\\b))`, 'gi'))) {
    if (!parts.has(m.index! + m[0].length)) dial(hour(m[1]), 0);
  }
  for (const m of t.matchAll(/\b(noon|midday|midnight)\b/gi)) dial(12, 0);
  return out;
}

/** Minutes the durations written in a text add up to ("走了十分钟" 10, "一个半小时" 90, "half an hour" 30); null when the
 *  text has no unit of time. Only used to check an item's minutes against its own quote. */
export function writtenMinutes(text: string): number | null {
  const t = String(text).normalize('NFKC');
  if (!/分钟|分|小时|钟头|天|夜|周|星期|月|minute|hour|day|night|week|month/i.test(t)) return null;
  const cn: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 半: 0.5, 几: 3 };
  const n = (s: string): number => {
    if (/^\d+$/.test(s)) return Number(s);
    if (s.includes('十')) { const [a, b] = s.split('十'); return (a ? cn[a] ?? 1 : 1) * 10 + (b ? cn[b] ?? 0 : 0); }
    return cn[s] ?? 0;
  };
  const unit: Record<string, number> = { 分钟: 1, 小时: 60, 钟头: 60, 天: 1440, 周: 10080, 星期: 10080, 月: 43200, minute: 1, hour: 60, day: 1440, week: 10080, month: 43200 };
  const en: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, twenty: 20, thirty: 30, several: 3, 'a few': 3 };
  let sum = 0;
  for (const m of t.matchAll(/(\d+|[一二两三四五六七八九十半几]+)\s*(?:个)?(半)?(分钟|小时|钟头|天|周|星期|月)(半)?|半(小时)/g)) {
    if (m[3]) sum += (n(m[1]) + (m[2] || m[4] ? 0.5 : 0)) * unit[m[3]];
    else if (m[5]) sum += 30;
  }
  for (const m of t.matchAll(/\b(\d+|an?|one|two|three|four|five|six|ten|twenty|thirty|several|a few) (minute|hour|day|week|month)s?\b|\b(half an hour)\b/gi)) {
    if (m[3]) sum += 30;
    else sum += (/^\d+$/.test(m[1]) ? Number(m[1]) : en[m[1].toLowerCase()] ?? 1) * unit[m[2].toLowerCase()];
  }
  return Math.round(sum);
}

/** A time the reviewer put on the clock's day more than half a day before the clock: a clock time after midnight
 *  written with the day before midnight (live: 02:40 after 19:25, given the same day; every reroll failed as "time
 *  moves backwards"). It is the next day. A time given on an earlier day is a past day, as written. */
export function pastMidnight(lo: number, hi: number, clockTick: number, cal: Calendar = STANDARD_CALENDAR): { lo: number; hi: number } | null {
  const day = cal.day;
  if (!day || Math.floor(hi / day) !== Math.floor(clockTick / day) || clockTick - hi <= halfDay(cal)) return null;
  return { lo: lo + day, hi: hi + day };
}

const tickOf = (t: unknown, cal: Calendar): number | null => {
  if (typeof t === 'number') return Number.isFinite(t) ? Math.round(t) : null;
  const x = t as PackTime | null | undefined;
  return x && Number.isFinite(x.day) && Number.isFinite(x.minute) ? toTick(x, cal) : null;
};

/** The reader's items checked against the text (`before`: a text that came just before it and is read with it, such
 *  as the message a reply answers). An item whose quote is in neither text, or whose minutes are not a written amount
 *  of time, is left out (and said so): it then lifts nothing. A time reached whose clock is not the one its quote
 *  writes is read as the clock the quote writes, at its first reading from the current time on. On a
 *  calendar that is not the standard one, clocks and amounts as people write them cannot be read by code: only the
 *  quote is checked. */
export function checkTimeEvidence(list: unknown, replyText: string, playerText: string, clockTick: number, cal: Calendar = STANDARD_CALENDAR, words: { text: string; before: string } = TEXTS): { items: CheckedTime[]; mentioned: string[]; warnings: string[] } {
  const items: CheckedTime[] = [];
  const mentioned: string[] = [];
  const warnings: string[] = [];
  const standard = isStandard(cal);
  const label = (t: number) => formatTick(t, null, cal);
  const player = normalizeText(playerText).toLowerCase();
  const reply = normalizeText(replyText).toLowerCase();
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    const e = raw as TimeEvidence;
    const quote = normalizeText(String(e.quote || '')).slice(0, 200);
    const q = quote.toLowerCase();
    if (e.kind === 'mentioned') { if (quote) mentioned.push(quote); continue; }
    if (e.kind !== 'now' && e.kind !== 'elapsed') continue;
    const inPlayer = q.length >= 2 ? player.indexOf(q) : -1;
    const inReply = q.length >= 2 ? reply.indexOf(q) : -1;
    if (inPlayer < 0 && inReply < 0) { warnings.push(`time evidence 「${quote}」 (${e.kind}) left out: not in ${words.text}${words.before ? ` or ${words.before}` : ''}`); continue; }
    const pos = inPlayer >= 0 ? inPlayer : player.length + 1 + inReply;
    if (e.kind === 'now') {
      let lo = tickOf(e.at?.lo, cal), hi = tickOf(e.at?.hi, cal);
      if (lo === null && hi === null) { warnings.push(`time evidence 「${quote}」 (now) left out: no time given`); continue; }
      lo ??= hi!; hi ??= lo;
      if (hi < lo) [lo, hi] = [hi, lo];
      ({ lo, hi } = pastMidnight(lo, hi, clockTick, cal) ?? { lo, hi });
      if (hi < clockTick - (cal.hour ?? Math.round(cal.scene / 3))) { warnings.push(`time evidence 「${quote}」 (now) left out: ${label(hi)} is before the current time ${label(clockTick)}`); continue; }
      const clocks = standard ? dialClocks(quote) : [];
      const fits = (c: number) => {
        if (hi! - lo! >= HALF_DAY) return true;
        const off = (((c - lo!) % HALF_DAY) + HALF_DAY) % HALF_DAY;
        return off <= hi! - lo! + CLOCK_TOLERANCE || off >= HALF_DAY - CLOCK_TOLERANCE;
      };
      if (clocks.length && !clocks.some(fits)) {
        // The time given is not the clock the quote writes. One clock in the quote: the time is that clock, at its
        // first reading from the current time on (live: "It is nearly ten" at 20:30 given as 23:30). Several: no
        // telling which is reached, and the item is left out.
        if (new Set(clocks).size !== 1) { warnings.push(`time evidence 「${quote}」 (now) left out: ${label(lo)}–${label(hi)} is not the clock it writes`); continue; }
        let t = clockTick - (((clockTick % HALF_DAY) + HALF_DAY) % HALF_DAY) + clocks[0];
        if (t < clockTick - CLOCK_TOLERANCE) t += HALF_DAY;
        warnings.push(`time evidence 「${quote}」 (now): given as ${label(lo)}–${label(hi)}, which is not the clock it writes; read as ${label(t)}`);
        lo = hi = t;
      }
      items.push({ pos, quote, kind: 'now', lo: Math.max(lo, clockTick), hi: Math.max(hi, clockTick), minutes: 0 });
    } else {
      const minutes = Math.round(Number(e.minutes));
      if (!Number.isFinite(minutes) || minutes <= 0) continue;
      const written = standard ? writtenMinutes(quote) : 0;
      if (written === null) { warnings.push(`time evidence 「${quote}」 (elapsed ${minutes}) left out: the quote writes no amount of time`); continue; }
      if (written > 0 && minutes > written * 1.5 + 5) { warnings.push(`time evidence 「${quote}」 (elapsed ${minutes}) left out: the quote writes ${written} minutes`); continue; }
      items.push({ pos, quote, kind: 'elapsed', lo: 0, hi: 0, minutes });
    }
  }
  items.sort((a, b) => a.pos - b.pos);
  return { items, mentioned, warnings };
}

/** The end of a reply from the reviewer's estimate and the checked evidence. The evidence, in told order from where the
 *  reply starts (Horae's time when later than the clock), gives the latest time the text accounts for: a time reached
 *  sets it, a stated amount adds to it. The estimate may run UNTIMED_ADVANCE_MAX past that (CLOCK_READING_SLACK after a
 *  time reached) and not further; it is never earlier than where the reply starts, unless a time the reply reaches is
 *  earlier than Horae's (the reply's own text wins). `bound` is that latest end when the text reaches a time (kept with
 *  the reply: Horae later than it is not followed). A flashback is left as it is; a time leap starts at its target. */
export function settleSceneEnd(a: { estimate: StoryTime | null; items: CheckedTime[]; clockTick: number; floor: number | null; flashback: boolean; leap: boolean; calendar?: Calendar; words?: { text: string; outside: string } }): { end: StoryTime | null; bound: number | null; note: string | null } {
  if (a.flashback) return { end: a.estimate, bound: null, note: null };
  const cal = a.calendar || STANDARD_CALENDAR, untimed = untimedAdvanceMax(cal), slack = clockReadingSlack(cal);
  const show = (t: number) => formatTick(t, null, cal);
  const next = a.estimate && pastMidnight(a.estimate.lo, a.estimate.hi, a.clockTick, cal);
  const est = next ? { ...a.estimate!, ...next } : a.estimate;
  const moved = next ? `estimate ${show(a.estimate!.lo)} is after midnight: ${show(next.lo)}` : null;
  const floor = a.floor !== null && a.floor > a.clockTick ? a.floor : null;
  if (a.leap) {
    if (floor === null || (est && est.lo >= floor)) return { end: est, bound: null, note: moved };
    return { end: { lo: floor, hi: Math.max(est?.hi ?? floor, floor), precision: 'approx' }, bound: null, note: `scene end from the time leap: ${show(floor)}` };
  }
  const start = floor ?? a.clockTick;
  let lo = start, hi = start;
  const reached = a.items.some((x) => x.kind === 'now');
  for (const x of a.items) {
    if (x.kind === 'now') { lo = x.lo; hi = x.hi; } else { lo += x.minutes; hi += x.minutes; }
  }
  const upper = hi + (reached ? slack : untimed);
  const lower = floor === null ? null : reached ? Math.max(a.clockTick, Math.min(floor, upper)) : floor;
  const e = est ?? { lo: a.clockTick, hi: a.clockTick, precision: 'approx' as const };
  let endLo = lower !== null ? Math.max(e.lo, lower) : e.lo;
  if (endLo > upper) endLo = upper;
  const bound = reached ? upper : null;
  if (endLo === e.lo && est) return { end: est, bound, note: moved };
  const endHi = Math.max(endLo, Math.min(Math.max(e.hi, endLo), upper + untimed));
  const why = endLo < e.lo ? `estimate ${show(e.lo)} is past what the text accounts for (${show(upper)})` : `${a.words?.text || TEXTS.text} starts at ${show(endLo)} (${a.words?.outside || 'the outside clock'})`;
  return { end: { lo: endLo, hi: endHi, precision: 'approx' }, bound, note: `scene end ${show(endLo)}: ${why}` };
}

/** For a debug line: the checked items in told order. */
export const evidenceLine = (items: CheckedTime[], cal: Calendar = STANDARD_CALENDAR) => items.map((x) => x.kind === 'now' ? `「${x.quote}」 now ${formatTick(x.lo, null, cal)}` : `「${x.quote}」 +${x.minutes}`).join('; ');
