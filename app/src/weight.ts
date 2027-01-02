// From a target weight to calories a day. Sums only, so that it can be tested without a phone.
import { KCAL_PER_KG, steadyWeight } from './burn.ts';
import { dayStart, isGymDay, moveDay } from './calc.ts';
import type { Data, Settings } from './data';
import { burnedOn, guessedMoving, kindOf, usualMoving } from './energy.ts';

/** A target is for the long run: something to live with, not to get through */
export const MONTHS = [3, 6, 9, 12, 18, 24] as const;
const USUAL_MONTHS = 6;
/** A weight of 0 is no target. `pace` was in kilos a week, up to version 0.3.0 build 20. */
/** `since` and `from`: the day it was set, and the weight on it. */
export type Target = { weight: number; months?: number; pace?: number; since?: string; from?: number };
export const monthsOf = ({ months }: Target) => months ?? USUAL_MONTHS;

/** As it is asked: so many kilos to lose or to gain, from the day it was set */
export function aimOf({ target: { weight, from }, profile }: Settings) {
  const change = weight ? Math.round((weight - (from ?? profile.weight)) * 100) / 100 : 0;
  return { kilos: Math.abs(change), gain: change > 0 };
}
/** Counts from today and from the weight of today. No kilos is no target. */
export function aimAt({ profile: { weight } }: Settings, today: string, kilos: number, gain: boolean, months: number): Target {
  const to = Math.max(1, Math.round((weight + (gain ? kilos : -kilos)) * 100) / 100);
  return { weight: kilos && weight ? to : 0, months, since: today, from: weight };
}

/** What was changed last counts: a new target takes the place of one's own food goal, or choosing other months would change nothing */
export const follow = (target: Target): Pick<Settings, 'target' | 'food' | 'foodGym'> => ({ target, food: 0, foodGym: undefined });

/** Never eat less than this without a doctor */
const LEAST = { female: 1200, male: 1500 };
/** Kilocalories a day under what the body burns: as much as doctors use to lose weight, and never so much that somebody eats less than the body burns at rest */
const MOST_UNDER = 750;
const MOST_OVER = 500;
/** So much is easy to keep up for months. Whoever wishes for more gets it, and is told. */
const EASY_UNDER = 400;
const EASY_PART = 0.15;
const EASY_OVER = 250;
/** With less than this between eating and burning nothing would change */
const LEAST_ROOM = 50;
const LEAST_BMI = 18.5;
const DAYS_A_MONTH = 30.44;

/** Kcal a day: what keeps the weight as it is, the usual moving as the watch measures it, and what to eat */
export type DayPlan = { burn: number; move: number; eat: number };
export type Plan = {
  /** Kilos to go. Below 0 is losing. */
  change: number;
  /** How long it takes. Null: never, with this food goal. */
  months: number | null;
  /** The months that were chosen are too few for a body, so it takes longer */
  longer: boolean;
  /** Faster than what is easy to keep up */
  fast: boolean;
  /** One's own food goal is too little to live on for months: `eat` is more than that */
  low: boolean;
  /** Nobody measured yet how much somebody moves: a quiet day stands in for it */
  guessed: boolean;
  /** The day it can be reached */
  until: string | null;
  normal: DayPlan;
  /** Null without gym days, and until enough of them are measured: then they count like the others */
  gym: DayPlan | null;
};

const daysBetween = (a: string, b: string) => Math.round((dayStart(b).getTime() - dayStart(a).getTime()) / 86_400_000);

export const lowestWeight = (height: number) => Math.ceil(LEAST_BMI * (height / 100) ** 2);

/** Null without a target; words when there cannot be a plan */
export function planOf(data: Data): Plan | string | null {
  const { profile, target, food, foodGym } = data.settings;
  if (!target.weight) return null;
  const year = dayStart(data.today).getFullYear();
  // Moving stays as it is. More of it is welcome, but never asked for to make up for a hurry.
  const measured = usualMoving(data);
  const guessed = measured.normal === null;
  const moving = { normal: measured.normal ?? guessedMoving(data), gym: measured.gym };
  const burned = burnedOn(data, 'normal', guessed ? moving.normal : null);
  if (!burned || !profile.sex) return 'Fill in all of About you first.';
  if (year - profile.born < 18) return 'Under 18 a target weight is something for a doctor.';
  const lowest = lowestWeight(profile.height);
  if (target.weight < lowest) return `That is under a healthy weight for your height. The lowest is ${lowest} kg.`;

  /** One's own food goal for gym days counts from the first of them */
  const ownGym = food > 0 && !!foodGym && data.settings.gymDays.length > 0;
  const burns = { normal: burned.all, gym: moving.gym === null && !ownGym ? null : burnedOn(data, 'gym', guessed && moving.gym === null ? moving.normal : null)!.all };
  // By the average of a week: one morning with more water in the body is no reason to eat less
  const change = Math.round((target.weight - steadyWeight(data)) * 100) / 100;
  const tens = (value: number) => Math.round(value / 10) * 10;
  const often = data.settings.gymDays.length / 7;
  /** Over a whole week */
  type Eat = (burn: number, goal: number) => number;
  /** A gym day can have a food goal of its own, next to that of all days */
  const own = { normal: food, gym: food && (foodGym || food) };
  const usual = (of: Eat) => of(burns.normal, own.normal) * (1 - often) + (burns.gym === null ? of(burns.normal, own.normal) : of(burns.gym, own.gym)) * often;
  const each = (eat: Eat) => {
    const day = (burn: number, move: number, goal: number): DayPlan => ({ burn, move: tens(move), eat: tens(eat(burn, goal)) });
    return { normal: day(burns.normal, moving.normal!, own.normal), gym: burns.gym === null ? null : day(burns.gym, moving.gym ?? moving.normal!, own.gym) };
  };
  if (!change) return { change, months: 0, longer: false, fast: false, low: false, guessed, until: null, ...each((burn, goal) => goal || burn) };

  // Not less than the body burns at rest: on the quietest day too. Up to there every wish has its own number.
  const least = Math.min(burns.normal, burns.gym ?? Infinity);
  const floor = least - Math.max(LEAST[profile.sex], burned.rest);
  const room = change > 0 ? MOST_OVER : Math.min(MOST_UNDER, floor);
  const easy = change > 0 ? EASY_OVER : Math.min(EASY_UNDER, EASY_PART * least);
  if (room < LEAST_ROOM) return 'Wear your watch, or carry your phone without one, for a few days first. Then our app knows how much you move, and what you can eat.';
  // Counted from the day it was set, or the end would move on with every day. Late is late: then it is faster, as far as a body can take it, and no further.
  const gone = target.since ? Math.max(0, daysBetween(target.since, data.today)) : 0;
  const wanted = (Math.abs(change) * KCAL_PER_KG) / Math.max(DAYS_A_MONTH, monthsOf(target) * DAYS_A_MONTH - gone);
  const low = change < 0 && food > 0 && food < tens(least - room);
  const apart = low ? room : Math.min(wanted, room);
  // The same distance on every day: who burns more on a gym day eats more on it
  const eat: Eat = (burn, goal) => (!goal || low ? burn + Math.sign(change) * apart : change < 0 ? Math.max(goal, least - room) : goal);
  const gap = Math.sign(change) * usual((burn, goal) => eat(burn, goal) - burn);
  const long = gap > 0 ? (Math.abs(change) * KCAL_PER_KG) / gap : null;
  return {
    change,
    months: long ? Math.max(1, Math.round(long / DAYS_A_MONTH)) : null,
    longer: !food && wanted > room,
    fast: !food && apart > easy,
    low,
    guessed,
    until: long ? moveDay(data.today, Math.round(long)) : null,
    ...each(eat),
  };
}

/** From the weight on the day the target was set to the day it can be reached */
export function pathOf(data: Data) {
  const { since, from, weight: to } = data.settings.target;
  const plan = planOf(data);
  if (!since || !from || from === to || !plan || typeof plan === 'string' || !plan.until) return null;
  return { since, from, to, days: daysBetween(since, plan.until) };
}

/** The numbers of one day of the week, 0 is Sunday. Without one: today. */
export const dayOf = (plan: Plan, { today, settings }: Data, week?: number): DayPlan =>
  ((week === undefined ? isGymDay(today, settings) : settings.gymDays.includes(week)) && plan.gym) || plan.normal;

/** Who has already burned more today than on a usual day may eat more today. Less so far says nothing yet: the day is not over. */
export function extraToday(data: Data): number {
  const move = data.days[data.today]?.calories;
  const kind = kindOf(data);
  // What is usual has to be known first, and one's own food goal stays as it was typed
  if (move == null || data.settings.food || usualMoving(data)[kind] === null) return 0;
  return Math.max(0, burnedOn(data, kind, move)!.all - burnedOn(data, kind)!.all);
}

/** What to eat on a day of the week, or today: by the plan, else one's own goal. 0 is none. */
export function eatGoal(data: Data, week?: number): number {
  const plan = planOf(data);
  if (plan && typeof plan !== 'string') return dayOf(plan, data, week).eat + (week === undefined ? extraToday(data) : 0);
  const { food, foodGym, gymDays } = data.settings;
  return (food && foodGym && (week === undefined ? isGymDay(data.today, data.settings) : gymDays.includes(week)) && foodGym) || food;
}

/** Months that are left of those that were chosen */
export const monthsLeft = ({ today, settings: { target } }: Data) =>
  Math.max(1, monthsOf(target) - (target.since ? Math.max(0, daysBetween(target.since, today)) : 0) / DAYS_A_MONTH);
