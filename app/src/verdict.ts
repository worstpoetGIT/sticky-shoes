// What our app thinks of one meal, in plain words. By the calories, because these decide about the weight.
import { dayStart } from './calc.ts';
import { MEALS, type MealName } from './foods.ts';

/** So much of a day belongs to each meal */
export const SHARE: Record<MealName, number> = { breakfast: 0.25, lunch: 0.4, dinner: 0.35 };
export type Is = 'little' | 'good' | 'much';
/** Near the mark is on the mark */
export const isIt = (kcal: number, aim: number): Is => (kcal < 0.75 * aim ? 'little' : kcal <= 1.15 * aim ? 'good' : 'much');

/** Lists of different length, so that it takes long until the same words come together again */
const LITTLE = [
  'Are you mad or what? This is not enough for you.',
  'That was a snack. Where is the actual meal?',
  'A pigeon eats more than this, and it does not go to the gym.',
  'Starving yourself is not a diet. Go and eat something proper.',
  'Your muscles saw this plate and handed in their notice.',
  'Not sufficient. Not even close. Back to the kitchen.',
  'Who are you punishing with this? Eat.',
];
const LOSING = [
  'You are really good to go. This is happy weight loss.',
  'Right on the mark. Your belly has no chance against this.',
  'Look at you, eating like somebody with a plan.',
  'Exactly enough. The weight goes, the good mood stays.',
  'Spot on. The scales are already nervous.',
];
const FITTING = ['Right on the mark. Exactly what you need.', 'Look at you, eating like somebody with a plan.', 'Spot on. Do that again tomorrow.'];
/** For whoever asked for it like this */
const BRUTAL = [
  'Do you imagine yourself getting married like this, fat and with that belly?',
  'That was a meal for two. Where is the other person?',
  'Your wedding suit called. It does not know you any more.',
  'Your belly says thank you. Nobody else does.',
  'You wanted to lose weight, not to collect it.',
  'Was that lunch or a farewell party for your waist?',
  'Keep eating like this and your belt files a complaint.',
  'Look down. If you cannot see your feet, this plate is why.',
];
/** For everybody else: honest about the plate, and nothing about the body */
const MUCH = ['That was more than this meal needed. Go lighter on the next one.', 'A plate for two. The next one can be for one.', 'Too much this time. A long walk would suit it.'];

/** The same words for the same meal, and others for the next one */
export function verdictOf({ is, meal, day, losing, brutal }: { is: Is; meal: MealName; day: string; losing: boolean; brutal: boolean }): string {
  const date = dayStart(day);
  const count = Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const lines = is === 'little' ? LITTLE : is === 'good' ? (losing ? LOSING : FITTING) : brutal && losing ? BRUTAL : MUCH;
  const line = lines[(count * MEALS.length + MEALS.indexOf(meal)) % lines.length];
  return line === BRUTAL[5] ? line.replace('lunch', meal) : line;
}
