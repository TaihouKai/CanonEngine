// Story time: signed relative day + minute of day, normalized to an integer tick.
// Never uses Date.now(), the host timezone or the real calendar for story arithmetic.
import type { PackTime, StoryTime } from './types';

/** The standard day in ticks of one minute. */
export const DAY = 1440;

/** How a world counts time. The ledger's times are whole ticks; the calendar says what one tick is and how ticks make
 *  days and hours, for everything that shows a time to a reader or a model, or reads one from a text.
 *  - tick: what one tick is, in words ("one minute", "one turn of the hourglass").
 *  - day: ticks in a day; null: the world has no days (times are shown as tick numbers).
 *  - hour: ticks in an hour (a time of day is shown as hours and the ticks within the hour); null: no hours (a time of
 *    day is the tick within the day).
 *  - origin: the calendar date of day 0 (proleptic Gregorian), shown with a time when given; only with the standard
 *    day (1440 ticks of one minute).
 *  - scene: ticks after which a scene is over: words a text used for someone ("the blond thug") no longer mean them.
 *  - week: the names of the days of the world's week, day 0's first (any length: a world's own week). Left out, a
 *    calendar with an origin has the seven-day week of its dates; with neither, the world has no days of the week. */
export interface Calendar { tick: string; day: number | null; hour: number | null; origin: { y: number; m: number; d: number } | null; scene: number; week?: string[] }
export const STANDARD_CALENDAR: Calendar = { tick: 'one minute', day: DAY, hour: 60, origin: null, scene: 180 };
/** One tick is a minute, 60 an hour, 1440 a day: clock times and amounts of time as people write them can be read. */
export const isStandard = (c: Calendar): boolean => c.day === DAY && c.hour === 60;

export function toTick(t: PackTime, cal: Calendar = STANDARD_CALENDAR): number {
  return t.day * (cal.day ?? 0) + t.minute;
}

export function fromTick(tick: number, cal: Calendar = STANDARD_CALENDAR): PackTime {
  if (!cal.day) return { day: 0, minute: tick };
  const day = Math.floor(tick / cal.day);
  return { day, minute: tick - day * cal.day };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** "D3 16:00" style label. When an origin calendar date is bound, the date is shown too. A world without days:
 *  "t<tick>"; without hours: "D3 +<tick of the day>". */
export function formatTick(tick: number, origin?: { y: number; m: number; d: number } | null, cal: Calendar = STANDARD_CALENDAR): string {
  if (!cal.day) return `t${tick}`;
  const t = fromTick(tick, cal);
  if (!cal.hour) return `D${t.day} +${t.minute}`;
  const hhmm = `${pad2(Math.floor(t.minute / cal.hour))}:${pad2(t.minute % cal.hour)}`;
  if (origin && isStandard(cal)) {
    // Pure proleptic Gregorian arithmetic in UTC: independent of the host timezone.
    const base = Date.UTC(origin.y, origin.m - 1, origin.d);
    const d = new Date(base + t.day * 86400000);
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())} ${hhmm} (D${t.day})`;
  }
  return `D${t.day} ${hhmm}`;
}

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** The days of the week of this calendar, and which of them day 0 is: the world's own week (day 0 is its first), or
 *  the seven-day week of the date of day 0; null when the calendar knows neither. */
function weekOf(origin: { y: number; m: number; d: number } | null | undefined, cal: Calendar): { names: string[]; first: number } | null {
  if (!cal.day) return null;
  if (cal.week?.length) return { names: cal.week, first: 0 };
  if (!origin || !isStandard(cal)) return null;
  return { names: WEEK, first: (new Date(Date.UTC(origin.y, origin.m - 1, origin.d)).getUTCDay() + 6) % 7 };
}
/** The day of the week a time falls on, by name; null when the calendar has no days of the week. */
export function weekdayOf(tick: number, origin?: { y: number; m: number; d: number } | null, cal: Calendar = STANDARD_CALENDAR): string | null {
  const w = weekOf(origin, cal);
  if (!w) return null;
  const n = w.names.length;
  return w.names[(((fromTick(tick, cal).day + w.first) % n) + n) % n];
}
/** The days from the one a time falls on to the end of the week after, each with its number and its day of the week
 *  (and its date, when the calendar has dates): what a model takes the number of a day named in words from, instead
 *  of counting (live: "Thursday at five", said on a Tuesday, was put on the Friday every time; a date alone does not
 *  tell a model its day of the week either). Empty when the calendar has no days of the week: relative words
 *  ("tomorrow", "in three days") are counted right without it. */
export function daysAhead(tick: number, origin?: { y: number; m: number; d: number } | null, cal: Calendar = STANDARD_CALENDAR): { day: number; weekday: string; date?: string; is?: 'today' | 'tomorrow' }[] {
  const w = weekOf(origin, cal);
  if (!w) return [];
  const today = fromTick(tick, cal).day, n = w.names.length;
  // (to the end of the next week: "next Friday" is in it whichever day today is)
  const left = n - ((((today + w.first) % n) + n) % n);
  const dated = !!origin && isStandard(cal);
  return Array.from({ length: left + n }, (_, k) => {
    const day = today + k;
    const d = dated ? new Date(Date.UTC(origin!.y, origin!.m - 1, origin!.d) + day * 86400000) : null;
    return { day, weekday: weekdayOf(day * cal.day!, origin, cal)!, ...(d ? { date: `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}` } : {}), ...(k === 0 ? { is: 'today' as const } : k === 1 ? { is: 'tomorrow' as const } : {}) };
  });
}

/** The day a text means when it names it by its day of the week, looked up and not counted. `day`: the day number a
 *  model gave for it; `name`: the day of the week it read in the words. When the day given is not a day of that name
 *  (or is already past), it is the day of that name nearest to it among the coming days (daysAhead: from the day of
 *  `tick` to the end of the next week; of two as near, the earlier). The day as given when the calendar has no days
 *  of the week or the name is none of them. Live: in a long review a model that quoted "Saturday at ten" gave the
 *  Friday's number nine times in sixteen, list or no list; the name it read was right every time. */
export function dayNamed(day: number, name: string | null | undefined, tick: number, origin?: { y: number; m: number; d: number } | null, cal: Calendar = STANDARD_CALENDAR): number {
  const want = String(name || '').trim().toLowerCase();
  if (!want) return day;
  const rows = daysAhead(tick, origin, cal).filter((r) => r.weekday.toLowerCase() === want);
  if (!rows.length) return day;
  if (day >= fromTick(tick, cal).day && weekdayOf(day * cal.day!, origin, cal)?.toLowerCase() === want) return day;
  return rows.reduce((best, r) => (Math.abs(r.day - day) < Math.abs(best.day - day) ? r : best)).day;
}

/** How long before `now` a time was, for a model reading history ("3 days ago", "about a year ago"): a day number
 *  alone does not show that something is long over (live: D-313 next to D61 was read as current). */
export function agoLabel(then: number, now: number, cal: Calendar = STANDARD_CALENDAR): string {
  if (!cal.day) return now < then ? 'later' : now === then ? 'now' : `${now - then} ticks ago`;
  const d = Math.floor(now / cal.day) - Math.floor(then / cal.day);
  if (d < 0) return 'later';
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 14) return `${d} days ago`;
  if (!isStandard(cal)) return `${d} days ago`;
  if (d < 60) return `about ${Math.round(d / 7)} weeks ago`;
  if (d < 365) return `about ${Math.round(d / 30)} months ago`;
  const y = Math.round(d / 365);
  return y === 1 ? 'about a year ago' : `about ${y} years ago`;
}

export function formatStoryTime(st: StoryTime | null | undefined, origin?: { y: number; m: number; d: number } | null, cal: Calendar = STANDARD_CALENDAR): string {
  if (!st) return '?';
  if (st.lo === st.hi) return formatTick(st.lo, origin, cal);
  return `${formatTick(st.lo, origin, cal)} – ${formatTick(st.hi, origin, cal)}`;
}

/** When an occurrence happened, for display: an undated backstory is "some time before" its latest possible time. */
export function occurrenceTime(o: { time: StoryTime; undated?: true }, origin?: { y: number; m: number; d: number } | null, lang: 'en' | 'zh' = 'en', cal: Calendar = STANDARD_CALENDAR): string {
  if (!o.undated) return formatStoryTime(o.time, origin, cal);
  return lang === 'zh' ? `${formatTick(o.time.hi, origin, cal)} 之前某时（时间不详）` : `some time before ${formatTick(o.time.hi, origin, cal)} (when is not given)`;
}

/** Parse "D3 16:00", "3 16:00", "day 3 16:00", "-1 08:30" into a tick. */
export function parseTickLabel(s: string): number | null {
  const m = String(s).trim().match(/^(?:d(?:ay)?\s*)?(-?\d+)(?:\s+|\s*[,/]\s*)(\d{1,2}):(\d{2})$/i);
  if (!m) return null;
  const day = Number(m[1]);
  const hh = Number(m[2]);
  const mm = Number(m[3]);
  if (hh > 23 || mm > 59) return null;
  return day * DAY + hh * 60 + mm;
}

/** Parse "YYYY-MM-DD HH:MM" (or "YYYY-MM-DD") relative to a display origin date for day 0. */
/** Find a calendar date for day 0 in a pack's free-text calendar label ("2020-07-19" or "2020年7月19日"). */
export function parseOriginLabel(label: string | undefined | null): { y: number; m: number; d: number } | null {
  const m = String(label || '').match(/(\d{3,6})\s*(?:-|\/|年)\s*(\d{1,2})\s*(?:-|\/|月)\s*(\d{1,2})/);
  if (!m) return null;
  const o = { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  return o.m >= 1 && o.m <= 12 && o.d >= 1 && o.d <= 31 ? o : null;
}

export function parseDateLabel(s: string, origin: { y: number; m: number; d: number } | null): number | null {
  if (!origin) return null;
  const m = String(s).trim().match(/^(\d{1,6})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
  if (!m) return null;
  const day = Math.round((Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - Date.UTC(origin.y, origin.m - 1, origin.d)) / 86400000);
  const hh = m[4] ? Number(m[4]) : 0, mm = m[5] ? Number(m[5]) : 0;
  if (hh > 23 || mm > 59) return null;
  return day * DAY + hh * 60 + mm;
}
