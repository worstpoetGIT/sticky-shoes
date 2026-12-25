// From a target weight to calories a day. Sums only, so that it can be tested without a phone.
import { KCAL_PER_KG, restOf } from './burn.ts';
import { dayStart, lastDays, moveDay } from './calc.ts';
import type { Data } from './data';

/** A target is for the long run: something to live with, not to get through */
export const MONTHS = [3, 6, 9, 12, 18] as const;
const USUAL_MONTHS = 6;
/** A weight of 0 is no target. `pace` was in kilos a week, up to version 0.3.0 build 20. */
export type Target = { weight: number; months?: number; pace?: number };
export const monthsOf = ({ months }: Target) => months ?? USUAL_MONTHS;

/** Never eat less than this without a doctor */
const LEAST = { female: 1200, male: 1500 };
/** Kilocalories a day under what the body burns: less than half of what doctors call the most, so that it can be kept up for months */
const MOST_UNDER = 400;
const PART_UNDER = 0.15;
const MOST_OVER = 250;
/** With less than this between eating and burning nothing would change */
const LEAST_ROOM = 50;
const LEAST_BMI = 18.5;
const DAYS_A_MONTH = 30.44;

export type Plan = {
  /** Kilos to go. Below 0 is losing. */
  change: number;
  /** How long it takes. Null: never, with this food goal. */
  months: number | null;
  /** The months that were chosen are too few for a body, so it takes longer */
  longer: boolean;
  /** One's own food goal is too little to live on for months: `eat` is more than that */
  low: boolean;
  /** The day it can be reached */
  until: string | null;
  /** All in kcal a day: what the body burns as things are, the part of it by moving, and what to eat */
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
  const resting = restOf(data)?.kcal;
  if (!resting || !profile.sex) return 'Fill in all of About you first.';
  if (year - profile.born < 18) return 'Under 18 a target weight is something for a doctor.';
  const lowest = lowestWeight(profile.height);
  if (target.weight < lowest) return `That is under a healthy weight for your height. The lowest is ${lowest} kg.`;

  // Moving stays as it is. More of it is welcome, but never asked for to make up for a hurry.
  const moving = usualMoving(data);
  const burn = resting + moving;
  const change = Math.round((target.weight - profile.weight) * 10) / 10;
  const tens = (value: number) => Math.round(value / 10) * 10;
  const days = (kcal: number) => (Math.abs(change) * KCAL_PER_KG) / kcal;
  const shared = { change, burn: tens(burn), move: tens(moving) };
  if (!change) return { ...shared, months: 0, longer: false, low: false, until: null, eat: tens(food || burn) };

  // Not less than the body burns at rest, and only a little less than it burns in all
  const room = change > 0 ? MOST_OVER : Math.min(MOST_UNDER, PART_UNDER * burn, burn - Math.max(LEAST[profile.sex], resting));
  if (room < LEAST_ROOM) return 'Wear your watch for a few days first. Then our app knows how much you move, and what you can eat.';
  const wanted = (Math.abs(change) * KCAL_PER_KG) / (monthsOf(target) * DAYS_A_MONTH);
  const low = change < 0 && food > 0 && food < tens(burn - room);
  const apart = food && !low ? Math.sign(change) * (food - burn) : Math.min(low ? room : wanted, room);
  const long = apart > 0 ? days(apart) : null;
  return {
    ...shared,
    months: long ? Math.max(1, Math.round(long / DAYS_A_MONTH)) : null,
    longer: !food && wanted > room,
    low,
    until: long ? moveDay(data.today, Math.round(long)) : null,
    eat: tens(burn + Math.sign(change) * apart),
  };
}

/** What to eat in a day: by the plan, else one's own goal. 0 is none. */
export function eatGoal(data: Data): number {
  const plan = planOf(data);
  return plan && typeof plan !== 'string' ? plan.eat : data.settings.food;
}
