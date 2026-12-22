// From a target weight to calories a day. Sums only, so that it can be tested without a phone.
import { dayStart, lastDays, restingCalories } from './calc.ts';
import type { Data } from './data';

export const PACES = [0.25, 0.5, 0.75, 1] as const;
/** `pace` in kilos a week. A weight of 0 is no target. */
export type Target = { weight: number; pace: number };

const KCAL_PER_KG = 7700; // of body fat, the usual rule of thumb
/** Never eat less than this without a doctor */
const LEAST = { female: 1200, male: 1500 };
/** Of the body, in a week */
const FASTEST = 0.01;
const LEAST_BMI = 18.5;

export type Plan = {
  /** Kilos to go. Below 0 is losing. */
  change: number;
  /** Kilos a week, after the limit */
  pace: number;
  weeks: number;
  /** All in kcal a day: what the body burns in all, the part of it by moving, and what to eat */
  burn: number;
  move: number;
  eat: number;
};

export const lowestWeight = (height: number) => Math.ceil(LEAST_BMI * (height / 100) ** 2);

/** What moving usually burns: measured over the last two weeks, or the goals until there are enough whole days */
export function usualMoving({ days, today, settings: { goals, gymDays } }: Data) {
  const known = lastDays(today, 15).slice(0, -1).flatMap((id) => (days[id]?.full && days[id].calories) || []);
  if (known.length >= 3) return known.reduce((sum, value) => sum + value, 0) / known.length;
  return (goals.normal.move * (7 - gymDays.length) + goals.gym.move * gymDays.length) / 7;
}

/** Null without a target; words when there cannot be a plan */
export function planOf(data: Data): Plan | string | null {
  const { profile, target, food } = data.settings;
  if (!target.weight) return null;
  const year = dayStart(data.today).getFullYear();
  const resting = restingCalories(profile, year);
  if (!resting || !profile.sex) return 'Fill in all of About you first.';
  if (year - profile.born < 18) return 'Under 18 a target weight is something for a doctor.';
  const lowest = lowestWeight(profile.height);
  if (target.weight < lowest) return `That is under a healthy weight for your height. The lowest is ${lowest} kg.`;

  const change = target.weight - profile.weight;
  const pace = Math.min(target.pace, FASTEST * profile.weight);
  const extra = (Math.sign(change) * pace * KCAL_PER_KG) / 7;
  const tens = (value: number) => Math.round(value / 10) * 10;
  // With a food goal that is what is eaten, and moving has to do the rest
  const eat = food || Math.max(LEAST[profile.sex], resting + usualMoving(data) + extra);
  const move = tens(Math.max(0, eat - extra - resting));
  return { change, pace, weeks: change ? Math.ceil(Math.abs(change) / pace) : 0, burn: resting + move, move, eat: tens(eat) };
}
