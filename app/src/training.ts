import { dayStart, moveDay } from './calc.ts';
import type { Activity } from './data';

/** Huawei's own names for the scores of the watch */
export const stressWord = (score: number) => (score < 30 ? 'Relaxed' : score < 60 ? 'Normal' : score < 80 ? 'Medium' : 'High');

/** The watch's own words for a mood. It gives 1 to 3. */
export const moodWord = (state: number) => (['Unpleasant', 'Neutral', 'Pleasant'] as const)[state - 1] ?? null;

/** Weeks before this one that are needed to know a usual week */
const WEEKS = 2;

export type Training = {
  /** The loads of the last seven days together. Null when no workout in them has one. */
  week: number | null;
  workouts: number;
  /** Workouts in those days for which the watch gave no load */
  without: number;
  /** Null until there are enough weeks to compare with */
  word: string | null;
  /** When the body has recovered from everything, in milliseconds. Null when it has. */
  recovered: number | null;
};

/** Only what the watch says about each workout, added up. Huawei also looks at seven days. */
export function trainingOf({ activity, today }: { activity: Activity[]; today: string }, now = Date.now()): Training {
  const from = moveDay(today, -6);
  const recent = activity.filter(({ day }) => day >= from && day <= today);
  const loads = recent.filter(({ load }) => load);
  const total = (list: Activity[]) => list.reduce((sum, { load }) => sum + (load ?? 0), 0);

  const older = activity.filter(({ day, load }) => load && day < from);
  const first = older.reduce((least, { day }) => (day < least ? day : least), from);
  const weeks = Math.min(4, Math.floor(Math.round((dayStart(from).getTime() - dayStart(first).getTime()) / 86_400_000) / 7));
  let word = null;
  if (weeks >= WEEKS) {
    const start = moveDay(from, -7 * weeks);
    const usual = total(older.filter(({ day }) => day >= start)) / weeks;
    const ratio = usual ? total(loads) / usual : null;
    if (ratio !== null) word = ratio < 0.8 ? 'less than usual' : ratio <= 1.3 ? 'as usual' : ratio <= 1.5 ? 'more than usual' : 'far more than usual';
  }
  const ends = activity.map(({ end, recovery }) => (end && recovery ? end + recovery * 60_000 : 0));
  const recovered = Math.max(0, ...ends);
  return {
    week: loads.length || (weeks >= WEEKS && !recent.length) ? total(loads) : null,
    workouts: recent.length,
    without: recent.length - loads.length,
    word,
    recovered: recovered > now ? recovered : null,
  };
}
