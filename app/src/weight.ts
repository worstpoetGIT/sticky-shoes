// From a target weight to calories a day. Sums only, so that it can be tested without a phone.
import { KCAL_PER_KG, restOf } from './burn.ts';
import { dayStart, isGymDay, lastDays, moveDay } from './calc.ts';
import type { Data, Settings } from './data';

/** A target is for the long run: something to live with, not to get through */
export const MONTHS = [3, 6, 9, 12, 18, 24] as const;
const USUAL_MONTHS = 6;
/** A weight of 0 is no target. `pace` was in kilos a week, up to version 0.3.0 build 20. */
/** `since` and `from`: the day it was set, and the weight on it */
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

/** Kcal a day: what the body burns as things are, the part of it by moving, and what to eat */
export type DayPlan = { burn: number; move: number; eat: number };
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
  normal: DayPlan;
  /** Null without gym days, and until enough of them are measured: then they count like the others */
  gym: DayPlan | null;
};

const daysBetween = (a: string, b: string) => Math.round((dayStart(b).getTime() - dayStart(a).getTime()) / 86_400_000);

export const lowestWeight = (height: number) => Math.ceil(LEAST_BMI * (height / 100) ** 2);

/** So many whole days of a kind have to be measured before our app says what is usual on them */
const ENOUGH_DAYS = 3;
/**
 * Watches count moving too high: the best of seven was off by 27 percent (Shcherbina and others, 2017). So of what a gym
 * day burns more, only half is there to be eaten, and never more than this: enough around the training, and the week still counts.
 */
const PART_BACK = 0.5;
export const MOST_BACK = 200;

/** What moving usually burns on a normal day and on a gym day, as measured in the last four weeks. Null: not enough whole days yet, and never a goal in its place. */
export function usualMoving({ days, today, settings }: Data) {
  const known = lastDays(today, 29).slice(0, -1).filter((id) => days[id]?.full && days[id].calories);
  const of = (kind: 'normal' | 'gym') => {
    const own = known.filter((id) => isGymDay(id, settings) === (kind === 'gym'));
    return own.length >= ENOUGH_DAYS ? own.reduce((sum, id) => sum + days[id].calories!, 0) / own.length : null;
  };
  return { normal: of('normal'), gym: settings.gymDays.length ? of('gym') : null };
}

/** Null without a target; words when there cannot be a plan */
export function planOf(data: Data): Plan | string | null {
  const { profile, target, food, foodGym } = data.settings;
  if (!target.weight) return null;
  const year = dayStart(data.today).getFullYear();
  const resting = restOf(data)?.kcal;
  if (!resting || !profile.sex) return 'Fill in all of About you first.';
  if (year - profile.born < 18) return 'Under 18 a target weight is something for a doctor.';
  const lowest = lowestWeight(profile.height);
  if (target.weight < lowest) return `That is under a healthy weight for your height. The lowest is ${lowest} kg.`;

  // Moving stays as it is. More of it is welcome, but never asked for to make up for a hurry.
  const moving = usualMoving(data);
  if (moving.normal === null) return `Wear your watch, or carry your phone without one, for ${ENOUGH_DAYS} whole days first. Then our app knows how much you move, and what you can eat.`;
  const back = moving.gym === null ? 0 : Math.min(MOST_BACK, PART_BACK * Math.max(0, moving.gym - moving.normal));
  /** One's own food goal for gym days counts from the first of them */
  const ownGym = food > 0 && !!foodGym && data.settings.gymDays.length > 0;
  /** What counts for eating */
  const burns = { normal: resting + moving.normal, gym: moving.gym === null && !ownGym ? null : resting + moving.normal + back };
  const change = Math.round((target.weight - profile.weight) * 100) / 100;
  const tens = (value: number) => Math.round(value / 10) * 10;
  const often = data.settings.gymDays.length / 7;
  /** Over a whole week */
  type Eat = (burn: number, goal: number) => number;
  /** A gym day can have a food goal of its own, next to that of all days */
  const own = { normal: food, gym: food && (foodGym || food) };
  const usual = (of: Eat) => of(burns.normal, own.normal) * (1 - often) + (burns.gym === null ? of(burns.normal, own.normal) : of(burns.gym, own.gym)) * often;
  const each = (eat: Eat) => {
    const day = (burn: number, move: number, goal: number): DayPlan => ({ burn: tens(resting + move), move: tens(move), eat: tens(eat(burn, goal)) });
    return { normal: day(burns.normal, moving.normal!, own.normal), gym: burns.gym === null ? null : day(burns.gym, moving.gym ?? moving.normal!, own.gym) };
  };
  if (!change) return { change, months: 0, longer: false, low: false, until: null, ...each((burn, goal) => goal || burn) };

  // Not less than the body burns at rest, and only a little less than it burns in all: on the quietest day too
  const least = Math.min(burns.normal, burns.gym ?? Infinity);
  const room = change > 0 ? MOST_OVER : Math.min(MOST_UNDER, PART_UNDER * least, least - Math.max(LEAST[profile.sex], resting));
  if (room < LEAST_ROOM) return 'Wear your watch, or carry your phone without one, for a few days first. Then our app knows how much you move, and what you can eat.';
  // Counted from the day it was set, or the end would move on with every day. Late is late: then it takes longer, not harder.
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
    low,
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

/** What to eat on a day of the week, or today: by the plan, else one's own goal. 0 is none. */
export function eatGoal(data: Data, week?: number): number {
  const plan = planOf(data);
  if (plan && typeof plan !== 'string') return dayOf(plan, data, week).eat;
  const { food, foodGym, gymDays } = data.settings;
  return (food && foodGym && (week === undefined ? isGymDay(data.today, data.settings) : gymDays.includes(week)) && foodGym) || food;
}

/** Months that are left of those that were chosen */
export const monthsLeft = ({ today, settings: { target } }: Data) =>
  Math.max(1, monthsOf(target) - (target.since ? Math.max(0, daysBetween(target.since, today)) : 0) / DAYS_A_MONTH);

/** Between which a food goal may be, on a normal day and on a gym day. Null when there is no plan. */
export function foodRange(data: Data) {
  const at = (food: number) => planOf({ ...data, settings: { ...data.settings, food, foodGym: undefined } });
  const plan = at(0);
  if (!plan || typeof plan === 'string') return null;
  const { change, normal, gym } = plan;
  // Too little is raised to the least there may be
  const lowest = change < 0 ? (at(1) as Plan).normal.eat : normal.burn;
  const most = change > 0 ? normal.burn + MOST_OVER : normal.burn;
  return { least: lowest, most, mostGym: Math.max(most, gym?.eat ?? 0) };
}
