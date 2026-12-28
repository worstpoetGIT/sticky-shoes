// How somebody wants their body to be, and the goals that follow from it. A model of Google works them out, see server/src/goals.rs,
// and this file keeps them within what is good for a body. Sums only, so that it can be tested without a phone.
import { dayStart, lastDays } from './calc.ts';
import { restOf } from './burn.ts';
import type { Data, Settings } from './data';
import { foodRange, MOST_BACK, monthsLeft, monthsOf, planOf, usualMoving } from './weight.ts';

export const LOOKS = [
  ['Lean and light', 'Less weight, easy on the joints'],
  ['Lean and muscular', 'Less fat, and more muscle'],
  ['Big and strong', 'As much muscle as I can get'],
  ['Fit and healthy', 'Nothing special, just feel good'],
] as const;

/** `words` as one says it to a friend, or one of LOOKS, or both. Both are empty when somebody was asked and did not want it. */
export type Coach = { look: string; words?: string; advice?: Advice };
/** Kcal and grams a day. `of`: what it was worked out from. */
export type Advice = { of: string; day: string; eat: number; eatGym?: number; protein: number; move: number; moveGym?: number; why: string };
export const hasWish = (coach?: Coach): coach is Coach => !!coach && !!(coach.look || coach.words);
export const MOST_WORDS = 600;
/** As it comes from the server */
export type Answer = { eat: number; eat_gym: number; protein: number; moving: number; moving_gym: number; why: string };

const MORE_MOVING = 300;
const PROTEIN = { least: 1.2, most: 2.2 };

const within = (value: number, least: number, most: number) => Math.min(Math.max(most, least), Math.max(least, value));
const to = (step: number, value: number) => Math.round(value / step) * step;

/** New goals are only worked out when one of these changes. Null: there is nothing to work out. */
export function reasonFor(data: Data): string | null {
  const { coach, target, profile, gymDays } = data.settings;
  const plan = planOf(data);
  if (!hasWish(coach) || !plan || typeof plan === 'string') return null;
  return JSON.stringify([coach.look, coach.words ?? '', profile.weight, target.weight, monthsOf(target), target.since ?? '', [...gymDays].sort()]);
}

/** Everything that Google gets to know. No name, no email, no days. */
export function questionOf(data: Data) {
  const { coach, target, profile, gymDays, weights = {} } = data.settings;
  const [range, rest, moving] = [foodRange(data), restOf(data), usualMoving(data)];
  if (!hasWish(coach) || !range || !rest || moving.normal === null) return null;
  const week = lastDays(data.today, 7).flatMap((day) => weights[day] || []);
  return {
    male: profile.sex === 'male',
    age: dayStart(data.today).getFullYear() - profile.born,
    height: profile.height,
    weight: profile.weight,
    average: week.length ? week.reduce((sum, kilos) => sum + kilos, 0) / week.length : profile.weight,
    target: target.weight,
    months: monthsLeft(data),
    rest: rest.kcal,
    measured: rest.measured,
    moving: moving.normal,
    moving_gym: moving.gym,
    gym_days: gymDays.length,
    least: range.least,
    most: Math.max(range.least, range.most),
    look: coach.look,
    words: coach.words ?? '',
  };
}

/** Whatever Google says: never less food than a body needs, and never much more moving than is usual */
export function adviceFrom(data: Data, answer: Answer, of: string): Advice | null {
  const [range, moving] = [foodRange(data), usualMoving(data)];
  if (!range || moving.normal === null) return null;
  const { weight } = data.settings.profile;
  const gym = data.settings.gymDays.length > 0;
  const move = (wanted: number, usual: number) => to(10, within(wanted, usual, usual + MORE_MOVING));
  const eat = to(10, within(answer.eat, range.least, range.most));
  return {
    of,
    day: data.today,
    eat,
    ...(gym && { eatGym: to(10, within(answer.eat_gym, eat, Math.min(range.mostGym, eat + MOST_BACK))), moveGym: move(answer.moving_gym, moving.gym ?? moving.normal) }),
    protein: to(5, within(answer.protein, PROTEIN.least * weight, PROTEIN.most * weight)),
    move: move(answer.moving, moving.normal),
    why: answer.why,
  };
}

/** The goals of somebody who takes the advice */
export const taking = ({ goals }: Settings, { eat, eatGym, protein, move, moveGym }: Advice): Partial<Settings> => ({
  food: eat,
  foodGym: eatGym,
  protein,
  goals: { normal: { ...goals.normal, move }, gym: { ...goals.gym, ...(moveGym && { move: moveGym }) } },
  keepMove: true,
});
export function isTaken(settings: Settings, advice: Advice) {
  const { food, foodGym, protein, goals } = taking(settings, advice);
  return settings.food === food && settings.foodGym === foodGym && settings.protein === protein && settings.goals.normal.move === goals!.normal.move && settings.goals.gym.move === goals!.gym.move;
}
