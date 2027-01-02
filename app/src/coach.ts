// How somebody wants their body to be and how they live, and the goals that follow from it. The numbers are worked out here, the same way
// every time. A model of Google only explains them and thinks of meals, see server/src/goals.rs. Sums only, to be tested without a phone.
import { steadyWeight } from './burn.ts';
import type { Data, Settings } from './data';
import { STILL_COUNTS, usualMoving, type Life } from './energy.ts';
import { mondayOf } from './learn.ts';
import { monthsOf, planOf } from './weight.ts';

/** `protein`: grams for a kilo, enough to keep muscles while losing weight, or to build them */
export const LOOKS = [
  ['Lean and light', 'Less weight, easy on the joints', 1.6],
  ['Lean and muscular', 'Less fat, and more muscle', 2],
  ['Big and strong', 'As much muscle as I can get', 2],
  ['Fit and healthy', 'Nothing special, just feel good', 1.6],
] as const;
const USUAL_PROTEIN = 1.6;
const PROTEIN = { least: 1.2, most: 2.2 };

/** `words` as one says it to a friend, or one of LOOKS, or both. Both are empty when somebody was asked and did not want it. `life`: not there until it was asked. */
export type Coach = { look: string; words?: string; life?: Life; advice?: Advice };
/** What Google said to the numbers. `none` of it is needed for them. */
export type Ideas = { why: string; breakfast: string; lunch: string; dinner: string; tip: string };
/** Kcal and grams a day. `of`: what it was worked out from. `unsafe`: that is what the wish comes to, but nobody should eat like that, so it is only shown. */
export type Advice = { of: string; day: string; eat: number; eatGym?: number; protein: number; move: number; moveGym?: number; unsafe?: true; ideas?: Ideas };
export const hasWish = (coach?: Coach): coach is Coach => !!coach && !!(coach.look || coach.words);
/** Something about the day or the meals, for Google to go by */
export const hasLife = (life?: Life) => !!life && [life.work, life.day, life.breakfast, life.lunch, life.dinner].some(Boolean);
/** What our app needs to know for the burn */
export const knowsWork = (life?: Life) => !!life?.job;
export const MOST_WORDS = 600;
export const MOST_LIFE = 300;

const to = (step: number, value: number) => Math.round(value / step) * step;

/** "about 150 g protein": then that, as long as it is good for a body */
export function proteinIn(words: string): number | null {
  const near = /(\d{2,3})\s*(?:g|gr|grams?)\b[^.\d]{0,20}protein|protein[^.\d]{0,20}(\d{2,3})\s*(?:g|gr|grams?)\b/i.exec(words);
  return near ? Number(near[1] ?? near[2]) : null;
}

/** Another name whenever the sums change, so that everybody gets the new numbers at once */
const SUMS = 'as it is wished';
/** New goals are only worked out when one of these changes, and once a week. Null: there is nothing to work out. */
export function reasonFor(data: Data): string | null {
  const { coach, target, profile, gymDays } = data.settings;
  const plan = planOf(data);
  if (!hasWish(coach) || !plan || typeof plan === 'string') return null;
  const { job, hours, days, ...said } = coach.life ?? {};
  // No weight: with one from every morning there would be new goals every morning
  return JSON.stringify([mondayOf(data.today), coach.look, coach.words ?? '', [job, hours, days, said], [profile.born, profile.height, profile.sex], target.weight, monthsOf(target), target.since ?? '', [...gymDays].sort(), ...(plan.guessed ? ['guessed'] : []), ...(plan.fast ? ['fast'] : []), SUMS]);
}

/** So little between the goals of last week and the new ones is no reason to change them */
const SAME = 40;
/** Only another Monday came, and nobody wished for anything else */
const sameWish = (a: string, b: string) => JSON.stringify(JSON.parse(a).slice(1)) === JSON.stringify(JSON.parse(b).slice(1));

export function adviceFor(data: Data): Advice | null {
  const of = reasonFor(data);
  const plan = planOf({ ...data, settings: { ...data.settings, food: 0, foodGym: undefined } });
  const { coach } = data.settings;
  if (!of || !plan || typeof plan === 'string' || !hasWish(coach)) return null;
  const kilos = steadyWeight(data);
  const wanted = proteinIn(coach.words ?? '') ?? (LOOKS.find(([name]) => name === coach.look)?.[2] ?? USUAL_PROTEIN) * kilos;
  const gym = data.settings.gymDays.length > 0;
  const usual = usualMoving(data);
  // What is usual is what the food goal counts on. Moving more than what still counts is welcome, but nothing that has to be.
  // Before it was measured the goals for moving stay as they are: an estimate of a quiet day is nothing to aim at
  const { goals } = data.settings;
  const move = usual.normal === null ? goals.normal.move : to(10, usual.normal);
  const moveGym = usual.normal === null ? goals.gym.move : to(10, Math.min(usual.gym ?? move, usual.normal + STILL_COUNTS));
  const found: Advice = {
    of,
    day: data.today,
    eat: plan.normal.count,
    ...(!plan.safe && { unsafe: true as const }),
    ...(gym && { eatGym: (plan.gym ?? plan.normal).count, moveGym: Math.max(move, moveGym) }),
    protein: to(5, Math.min(PROTEIN.most * kilos, Math.max(PROTEIN.least * kilos, wanted))),
    move,
  };
  const old = coach.advice;
  const near = (a?: number, b?: number) => a === b || (a !== undefined && b !== undefined && Math.abs(a - b) < SAME);
  // Another week with nearly the same numbers: the old ones stay. Whoever changes a wish sees every change.
  if (old && sameWish(old.of, of) && old.unsafe === found.unsafe && near(old.eat, found.eat) && near(old.eatGym, found.eatGym) && near(old.move, found.move) && near(old.moveGym, found.moveGym) && old.protein === found.protein)
    return { ...found, eat: old.eat, eatGym: old.eatGym, move: old.move, moveGym: old.moveGym, ideas: old.ideas };
  return found;
}

/** What Google gets to know: the finished numbers, the wish and what somebody told about their day. No name, no email, no age, no weight. */
export function questionOf({ settings: { coach, gymDays, target, profile } }: Data, { eat, eatGym, protein, unsafe }: Advice) {
  // No meals for a day with too little food
  if (!hasWish(coach) || unsafe) return null;
  const { work = '', day = '', breakfast = '', lunch = '', dinner = '' } = coach.life ?? {};
  return {
    eat,
    eat_gym: eatGym ?? null,
    protein,
    gym_days: gymDays.length,
    lose: target.weight < profile.weight,
    look: coach.look,
    words: coach.words ?? '',
    work, day, breakfast, lunch, dinner,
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
