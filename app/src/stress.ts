// How stressful a day, a week or a month was, from the scores that the watch takes about every half hour. Sums and words only, to be tested without a phone.
import { average, dayStart, isGymDay, lastDays, moveDay } from './calc.ts';
import type { Data, Stress } from './data';
import { mondayOf } from './learn.ts';
import { quipFor, type Mood, type Quip, type Report } from './quips.ts';
import { stressWord } from './training.ts';

/** Fewer scores than this say nothing about a day */
const ENOUGH = 3;
/** So many points more or less are worth a word */
const DIFFERENT = 5;
/** Days of each kind, before two kinds are compared */
const OF_A_KIND = 2;
const PARTS = [['Morning', 5], ['Afternoon', 12], ['Evening', 17]] as const;
const LEVELS: Mood[] = ['Relaxed', 'Normal', 'Medium', 'High'];
const SHORT_NIGHT = 6.5 * 60;

export const atTime = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
const dayName = (day: string, weekday: 'short' | 'long' = 'long') => dayStart(day).toLocaleDateString('en-GB', { weekday });

export type Moment = { day: string; minute: number; score: number };
export type Summary = {
  report: Report;
  /** Of which there are enough scores */
  days: number;
  average: number;
  word: Mood;
  high: Moment;
  low: Moment;
  /** Before: the week before a day, the week before a week, the month before a month */
  before: number | null;
  /** Percent of the scores, together 100 */
  shares: { word: Mood; part: number }[];
  /** Parts of a day, days of a week, weekdays of a month, each with its average */
  parts: { name: string; score: number }[];
  hardest: { name: string; score: number } | null;
  calmest: { name: string; score: number } | null;
  /** Only what was seen together: it does not say why */
  with: string[];
};

/** Awake only: asleep nearly everyone is relaxed, and that would hide the day. */
function awake({ days, sleep }: Data, day: string): Moment[] {
  const night = sleep.filter((one) => one.day === day).sort((a, b) => b.asleep - a.asleep)[0];
  const up = night ? new Date(night.end * 1000) : null;
  const from = up ? up.getHours() * 60 + up.getMinutes() : PARTS[0][1] * 60;
  return (days[day]?.stress ?? []).filter(([minute]) => minute >= from).map(([minute, score]: Stress) => ({ day, minute, score }));
}
const mean = (list: Moment[]) => average(list.map(({ score }) => score))!;
const known = (data: Data, days: string[]) => days.map((day) => awake(data, day)).filter((list) => list.length >= ENOUGH);
/** Every day counts the same, however many scores it has */
const together = (lists: Moment[][]) => average(lists.map(mean));

/** Whole percent that together are always 100 */
function sharesOf(all: Moment[]) {
  const exact = LEVELS.map((word) => (100 * all.filter(({ score }) => stressWord(score) === word).length) / all.length);
  const parts = exact.map(Math.floor);
  const order = exact.map((value, index) => [value - parts[index], index]).sort((a, b) => b[0] - a[0]);
  for (let left = 100 - parts.reduce((sum, part) => sum + part, 0), at = 0; left > 0; left--, at++) parts[order[at][1]]++;
  return LEVELS.map((word, index) => ({ word, part: parts[index] }));
}

function togetherWith(data: Data, lists: Moment[][]): string[] {
  const { settings, sleep } = data;
  const asleep = (day: string) => sleep.filter((one) => one.day === day).reduce((sum, one) => sum + one.asleep, 0);
  const works = settings.coach?.life?.job && settings.coach.life.job !== 'none' ? (settings.coach.life.days ?? [1, 2, 3, 4, 5]) : null;
  const compare = (name: string, is: (day: string) => boolean, may: (day: string) => boolean = () => true) => {
    const own = lists.filter(([{ day }]) => may(day));
    const [yes, no] = [own.filter(([{ day }]) => is(day)), own.filter(([{ day }]) => !is(day))];
    if (yes.length < OF_A_KIND || no.length < OF_A_KIND) return [];
    const [a, b] = [together(yes)!, together(no)!];
    return Math.abs(a - b) < DIFFERENT ? [] : [`${name}: ${a}, on the others ${b}`];
  };
  return [
    ...compare('After short nights', (day) => asleep(day) < SHORT_NIGHT, (day) => asleep(day) > 0),
    ...(settings.gymDays.length ? compare('On gym days', (day) => isGymDay(day, settings)) : []),
    ...(works ? compare('On work days', (day) => works.includes(dayStart(day).getDay())) : []),
  ];
}

const daysOfMonth = (day: string) => {
  const date = dayStart(day);
  const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Array.from({ length: last }, (_, index) => `${day.slice(0, 8)}${String(index + 1).padStart(2, '0')}`);
};
export const isLastOfMonth = (day: string) => moveDay(day, 1).endsWith('-01');

/** Of the day, the week or the month that `day` is in. Null while there are too few scores. */
export function summaryOf(data: Data, report: Report, day = data.today): Summary | null {
  const monday = mondayOf(day);
  const own = report === 'day' ? [day] : report === 'week' ? lastDays(moveDay(monday, 6), 7) : daysOfMonth(day);
  const lists = known(data, own);
  if (!lists.length) return null;
  const all = lists.flat();
  const earlier = known(data, report === 'day' ? lastDays(moveDay(day, -1), 7) : report === 'week' ? lastDays(moveDay(monday, -1), 7) : daysOfMonth(moveDay(own[0], -1)));
  const parts = report === 'day'
    ? PARTS.flatMap(([name, from], index) => {
      const some = all.filter(({ minute }) => minute >= from * 60 && minute < (PARTS[index + 1]?.[1] ?? 24) * 60);
      return some.length ? [{ name, score: mean(some) }] : [];
    })
    : report === 'week'
      ? lists.map((list) => ({ name: dayName(list[0].day), score: mean(list) }))
      : [1, 2, 3, 4, 5, 6, 0].flatMap((week) => {
        const some = lists.filter(([one]) => dayStart(one.day).getDay() === week);
        return some.length ? [{ name: dayName(some[0][0].day), score: together(some)! }] : [];
      });
  const total = together(lists)!;
  return {
    report,
    days: lists.length,
    average: total,
    word: stressWord(total),
    high: all.reduce((best, one) => (one.score > best.score ? one : best)),
    low: all.reduce((best, one) => (one.score < best.score ? one : best)),
    before: earlier.length >= ENOUGH ? together(earlier) : null,
    shares: sharesOf(all),
    parts,
    hardest: parts.length > 1 ? parts.reduce((best, one) => (one.score > best.score ? one : best)) : null,
    calmest: parts.length > 1 ? parts.reduce((best, one) => (one.score < best.score ? one : best)) : null,
    with: report === 'day' ? [] : togetherWith(data, lists),
  };
}

const BEFORE: Record<Report, string> = { day: 'your usual', week: 'the week before', month: 'the month before' };
/** Against the time before, or nothing when that is not known */
export function thanBefore({ average: now, before, report }: Summary): string {
  if (before === null) return '';
  const apart = now - before;
  return Math.abs(apart) < DIFFERENT ? `About the same as ${BEFORE[report]} (${before})` : `${Math.abs(apart)} ${apart < 0 ? 'calmer' : 'higher'} than ${BEFORE[report]} (${before})`;
}

/** Only the numbers, for a notification */
export function numbersOf(found: Summary): string {
  const { average: all, high, low, hardest, calmest, report } = found;
  if (report === 'day') return `${all} on average. Peak ${high.score} at ${atTime(high.minute)}, calmest ${low.score} at ${atTime(low.minute)}.`;
  const than = thanBefore(found);
  const apart = hardest && calmest && hardest.name !== calmest.name && hardest.score > calmest.score;
  return `${all} on average${than ? `, ${than[0].toLowerCase()}${than.slice(1)}` : ''}.${apart ? ` Hardest: ${hardest.name} (${hardest.score}). Calmest: ${calmest.name} (${calmest.score}).` : ''}`;
}

/** What Google wrote for one report. `mood`: what it was written for. */
export type Written = Quip & { mood: Mood };
export type Kept = Record<string, Written>;
export const idOf = (report: Report, day: string) => `${report} ${report === 'day' ? day : report === 'week' ? mondayOf(day) : day.slice(0, 7)}`;

/** Title and text of a notification. Ours when nothing was written, or for another kind of day than it became. */
export function toldOf(data: Data, report: Report, day: string, written: Kept = {}): { title: string; body: string } {
  const found = summaryOf(data, report, day);
  if (!found) return { title: 'We’ve got nothing 🤷', body: report === 'day' ? 'Your watch saw too little of you today. Wear it a bit snugger tomorrow.' : `Too few stress scores ${report === 'week' ? 'last week' : 'this month'}. Wear your watch snugly and it measures by itself.` };
  const fresh = written[idOf(report, day)];
  const { title, line } = fresh?.mood === found.word ? fresh : quipFor(report, found.word, day);
  const month = report === 'month' ? `${dayStart(day).toLocaleDateString('en-GB', { month: 'long' })}. ` : '';
  return { title, body: `${month}${numbersOf(found)} ${line}` };
}

/** The day of the last score that the watch took by itself, or null. By hand does not count. */
export function lastByItself({ days, today }: Data): { day: string; minute: number } | null {
  for (let back = 0; back < 60; back++) {
    const day = moveDay(today, -back);
    const last = (days[day]?.stress ?? []).filter(([, , own]) => !own).at(-1);
    if (last) return { day, minute: last[0] };
  }
  return null;
}

/** In the hours before a report comes, its words are asked for */
const EARLY = 60;
/** Which reports still need their words. `minutes`: when they come, after midnight. */
export function wantsLines(data: Data, now: Date, minutes: { day: number; week: number }, written: Kept): { report: Report; day: string; mood: Mood }[] {
  const { today } = data;
  const late = now.getHours() * 60 + now.getMinutes();
  const evening = late >= minutes.day - EARLY && late < minutes.day;
  const all: { report: Report; day: string }[] = [
    ...(evening ? [{ report: 'day' as const, day: today }] : []),
    ...(evening && isLastOfMonth(today) ? [{ report: 'month' as const, day: today }] : []),
    ...(dayStart(today).getDay() === 1 && late < minutes.week ? [{ report: 'week' as const, day: moveDay(today, -1) }] : []),
  ];
  return all.flatMap(({ report, day }) => {
    const mood = summaryOf(data, report, day)?.word;
    return mood && written[idOf(report, day)]?.mood !== mood ? [{ report, day, mood }] : [];
  });
}
