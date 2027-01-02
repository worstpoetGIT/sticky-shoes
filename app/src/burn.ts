// What the body really burns: from what was eaten and what the scales said. Sums only, so that it can be tested without a phone.
import { average, dayStart, lastDays, moveDay, restingCalories } from './calc.ts';
import type { Data } from './data';

export const KCAL_PER_KG = 7700; // of body fat, the usual rule of thumb
/** Water alone moves the weight by a kilo or two, so less time says nothing */
export const SPAN = 21;
export const WEIGHED = 9;
const WINDOW = 28;
/** Of the days in between, with all food logged and the watch worn */
export const COVERED = 0.8;
/** Less food than this part of what the body burns at rest: something was not logged */
const WHOLE_DAY = 0.6;
/** Kilocalories a day it may be off, by how much the weight jumped around */
const SURE = 200;
/** How long a measurement counts without a new one */
export const KEPT = 90;

export type Burn =
  | { is: 'unknown' }
  /** `ready`: the day it can be there, with food and weight from now on. Null: the weight still jumps too much. */
  | { is: 'learning'; weighed: number; days: number; ready: string | null }
  | { is: 'odd' }
  /** `rest` and `total` in kcal a day, `margin` more or less */
  | { is: 'measured'; rest: number; total: number; margin: number; on: string };

export const between = (a: string, b: string) => Math.round((dayStart(b).getTime() - dayStart(a).getTime()) / 86_400_000);
export const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Kilos a day by a straight line through all weights, and how sure that is. `wide`: how far apart the days are. */
export function slopeOf(points: [number, number][]) {
  const [x, y] = [mean(points.map((point) => point[0])), mean(points.map((point) => point[1]))];
  const wide = points.reduce((sum, point) => sum + (point[0] - x) ** 2, 0);
  const slope = wide ? points.reduce((sum, point) => sum + (point[0] - x) * (point[1] - y), 0) / wide : 0;
  const off = points.reduce((sum, point) => sum + (point[1] - y - slope * (point[0] - x)) ** 2, 0);
  return { slope, error: points.length > 2 && wide ? Math.sqrt(off / (points.length - 2) / wide) : Infinity, wide };
}

/** What was eaten, by day */
export function eatenBy(food: Data['food']) {
  const eaten: Record<string, number> = {};
  for (const item of food) eaten[item.day] = (eaten[item.day] ?? 0) + item.calories;
  return eaten;
}

/**
 * Days of which all food is known, before today. Somebody said so with a tap. From before that was asked: what was logged
 * has to be enough for a day. A forgotten dinner would make the body look as if it burned less.
 */
export function wholeDays({ food, today, days, settings: { logged } }: Data, formula: number): Set<string> {
  const eaten = eatenBy(food);
  const first = logged?.length ? [...logged].sort()[0] : null;
  const said = new Set(logged);
  return new Set(Object.keys(eaten).filter((day) => day < today && days[day]?.calories && (first && day >= first ? said.has(day) : eaten[day] >= WHOLE_DAY * formula)));
}

/** Weights and whole days up to `end`. Food of the last day is left out: it was weighed in the morning. */
export function windowOf(weighed: string[], whole: Set<string>, end: string) {
  const own = weighed.filter((day) => day > moveDay(end, -WINDOW - 1) && day <= end);
  const [first, last] = [own[0], own[own.length - 1]];
  const span = own.length ? between(first, last) : 0;
  const days = span ? lastDays(last, span + 1).slice(0, -1).filter((day) => whole.has(day)) : [];
  return { own, first, last, days, enough: span >= SPAN && own.length >= WEIGHED && days.length >= COVERED * span };
}

function find(data: Data): Burn {
  const { today, days, food, settings: { profile, weights = {} } } = data;
  const year = dayStart(today).getFullYear();
  const formula = restingCalories(profile, year);
  if (!formula) return { is: 'unknown' };

  const eaten = eatenBy(food);
  const whole = wholeDays(data, formula);
  const weighed = Object.keys(weights).filter((day) => weights[day] > 0 && day <= today).sort();

  let jumps = false;
  for (let back = 0; back <= KEPT && weighed.length >= WEIGHED; back++) {
    const { own, first, last, days: used, enough } = windowOf(weighed, whole, moveDay(today, -back));
    if (!enough) continue;
    const { slope, error } = slopeOf(own.map((day) => [between(first, day), weights[day]]));
    const margin = Math.round((error * KCAL_PER_KG) / 10) * 10;
    if (margin > SURE) {
      jumps = true;
      continue;
    }
    const total = mean(used.map((day) => eaten[day])) - slope * KCAL_PER_KG;
    const rest = total - mean(used.map((day) => days[day].calories!));
    const then = restingCalories({ ...profile, weight: mean(own.map((day) => weights[day])) }, year)!;
    // No healthy body is this far from the formula: the food or the weights are wrong
    if (rest / then < 0.7 || rest / then > 1.6) return { is: 'odd' };
    const now = Math.round((rest / then) * formula);
    return { is: 'measured', rest: now, total: Math.round(total), margin, on: last };
  }

  const { own, days: used } = windowOf(weighed, whole, today);
  let ready: string | null = null;
  const [soonWeighed, soonWhole] = [new Set(weighed), new Set(whole)];
  for (let ahead = 0; !jumps && ahead <= 2 * WINDOW; ahead++) {
    const day = moveDay(today, ahead);
    soonWeighed.add(day);
    if (windowOf([...soonWeighed].sort(), soonWhole, day).enough) {
      ready = day;
      break;
    }
    soonWhole.add(day);
  }
  return { is: 'learning', weighed: own.length, days: used.length, ready };
}

const known = new WeakMap<Data, Burn>();
/** The data is a new object after every change */
export function burnOf(data: Data): Burn {
  const found = known.get(data) ?? find(data);
  known.set(data, found);
  return found;
}

/** The average of the last seven days: water moves a single morning by a kilo. A weight from before the first weighing counts as it is. */
export function steadyWeight({ today, settings: { profile, weights = {} } }: Data): number {
  const newest = Object.keys(weights).filter((day) => weights[day] > 0).sort().at(-1);
  if (!newest || weights[newest] !== profile.weight) return profile.weight;
  const week = lastDays(today, 7).map((day) => weights[day]).filter((value) => value > 0);
  return week.length ? Math.round(mean(week) * 100) / 100 : profile.weight;
}

/** Today against yesterday. Null when one of the two was not weighed. */
export function dayChange({ today, settings: { weights = {} } }: Data): number | null {
  const [now, before] = [weights[today], weights[moveDay(today, -1)]];
  return now && before ? Math.round((now - before) * 100) / 100 : null;
}

/** The average of this week's weights against that of the week before, or null */
export function weekChange({ today, settings: { weights = {} } }: Data): number | null {
  const of = (end: string) => lastDays(end, 7).map((day) => weights[day]).filter((value) => value > 0);
  const [now, before] = [of(today), of(moveDay(today, -7))];
  return average(now) === null || average(before) === null ? null : Math.round((mean(now) - mean(before)) * 10) / 10;
}
