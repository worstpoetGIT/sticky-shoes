import { moveDay } from './calc.ts';
import type { Activity, Night } from './data';
import { apart } from './naps.ts';

/** Nights before the last one that are needed to know what is usual */
export const NEEDED = 3;
/** From here on, what is usual hardly moves anymore */
export const SETTLED = 14;
const LOOK_BACK = 28;

export type Part = { name: string; value: number; unit: string; usual: number | null; points: number; share: number };
export type Readiness =
  | { is: 'no night' }
  | { is: 'learning'; missing: number }
  | { is: 'ready'; score: number; word: string; level: 'good' | 'fair' | 'low'; parts: Part[]; nights: number };

const clamp = (points: number) => Math.round(Math.min(100, Math.max(0, points)));
const mean = (values: number[]) => values.reduce((total, value) => total + value, 0) / values.length;

/** How far from usual, in usual differences between nights. The floor keeps a few very equal nights from exaggerating. */
function away(value: number, before: number[], floor: number) {
  const usual = mean(before);
  const spread = Math.sqrt(before.reduce((total, one) => total + (one - usual) ** 2, 0) / Math.max(1, before.length - 1));
  return (value - usual) / Math.max(spread, floor);
}

const WORDS = [[85, 'Ready for a hard day', 'good'], [70, 'Ready for a normal day', 'good'], [55, 'Keep it moderate', 'fair'], [0, 'Take it easy', 'low']] as const;

/** Every hour of rest that is still needed after waking up costs this many points */
const PER_HOUR = 2.5;

/** Minutes of rest the workouts before this moment still ask for, as the watch said after each of them */
export const restLeft = (activity: Activity[], at: number) =>
  Math.round(Math.max(0, ...activity.map(({ end, recovery }) => (end && recovery && end <= at ? (end + recovery * 60_000 - at) / 60_000 : 0))));

/**
 * Last night's sleep score, the heart rate and its variability in that sleep against the nights before, and the rest
 * that the workouts still asked for when waking up. The same all day: what is done today counts tomorrow.
 * Our own sum, not Huawei's: as usual is 75 points, and every usual difference is worth 20.
 */
export function readinessOf({ sleep, activity, today }: { sleep: Night[]; activity: Activity[]; today: string }): Readiness {
  // A nap does not stand for the night
  const longest = new Map<string, Night>();
  for (const night of apart(sleep).nights) if (night.asleep > (longest.get(night.day)?.asleep ?? 0)) longest.set(night.day, night);
  const last = longest.get(today);
  if (!last || last.asleep < 120) return { is: 'no night' };
  const from = moveDay(today, -LOOK_BACK);
  const before = [...longest.values()].filter(({ day, asleep }) => day >= from && day < today && asleep >= 120);
  const known = (what: 'heart' | 'hrv') => before.map((night) => night[what]).filter((value) => value !== null && value > 0) as number[];

  const parts: (Omit<Part, 'share'> & { weight: number })[] = [];
  const score = last.score || clamp((100 * last.asleep) / 480);
  parts.push({ name: 'Sleep', value: score, unit: '', usual: null, points: score, weight: 0.35 });
  const [hrvs, hearts] = [known('hrv'), known('heart')];
  if (last.hrv && hrvs.length >= NEEDED) {
    const points = clamp(75 + 20 * away(Math.log(last.hrv), hrvs.map(Math.log), 0.08));
    parts.push({ name: 'HRV', value: last.hrv, unit: 'ms', usual: Math.round(Math.exp(mean(hrvs.map(Math.log)))), points, weight: 0.3 });
  }
  if (last.heart && hearts.length >= NEEDED) {
    const points = clamp(75 - 20 * away(last.heart, hearts, 2));
    parts.push({ name: 'Heart rate', value: last.heart, unit: 'bpm', usual: Math.round(mean(hearts)), points, weight: 0.2 });
  }
  if (parts.length === 1) return { is: 'learning', missing: Math.max(1, NEEDED - Math.max(hrvs.length, hearts.length)) };

  const rest = restLeft(activity, last.end * 1000);
  parts.push({ name: 'Rest left', value: rest, unit: 'min', usual: null, points: clamp(100 - (PER_HOUR * rest) / 60), weight: 0.15 });

  // Without a value from the watch the others count for more
  const whole = parts.reduce((sum, { weight }) => sum + weight, 0);
  const total = clamp(parts.reduce((sum, { points, weight }) => sum + points * weight, 0) / whole);
  const [, word, level] = WORDS.find(([least]) => total >= least)!;
  return { is: 'ready', score: total, word, level, parts: parts.map(({ weight, ...part }) => ({ ...part, share: Math.round((100 * weight) / whole) })), nights: Math.max(hrvs.length, hearts.length) };
}
