// One day of eating and burning, said so that nobody has to work anything out. Sums and words only, so that it can be tested without a phone.
import { eatenBy, KCAL_PER_KG, mean, wholeDays } from './burn.ts';
import { dayStart, lastDays } from './calc.ts';
import type { Data } from './data';
import { burnedOn, keeps, kindOf, type Burned, type Kind } from './energy.ts';
import { MEALS, mealAt, NUTRIENTS, proteinOf, together, type MealName, type Nutrients } from './foods.ts';
import { mondayOf } from './learn.ts';
import { isIt, SHARE, type Is } from './verdict.ts';
import { eatGoal, extraToday, planOf } from './weight.ts';

const said = (value: number) => Math.round(value).toLocaleString('en');

/** -1 to lose weight, 1 to gain, 0 to stay */
export function aimOfPlan(data: Data): number {
  const plan = planOf(data);
  return plan && typeof plan !== 'string' ? Math.sign(plan.change) : 0;
}

/** So far from what is burned is still the same, when nobody wants to lose or gain */
const EVEN = 150;
/** Gaining faster than this is mostly fat */
const MUCH = 500;
/** So much further below than planned is worth a word */
const FURTHER = 200;
/** A little under what a body needs at rest is no harm */
const NEARLY = 100;

/** `little`: less than is good. `over`: more than fits. */
export type Judged = 'good' | 'little' | 'over';
export function judge(eaten: number, burned: Burned, aim: number): Judged {
  const apart = eaten - burned.all;
  if (aim < 0) return eaten < burned.rest - NEARLY ? 'little' : apart <= 0 ? 'good' : 'over';
  if (aim > 0) return apart < 0 ? 'little' : apart <= MUCH ? 'good' : 'over';
  return apart < -EVEN ? 'little' : apart <= EVEN ? 'good' : 'over';
}

export type Tally = {
  kind: Kind;
  /** Somebody said that all food of today is in */
  done: boolean;
  eaten: number;
  /** 0 is none */
  goal: number;
  /** Eating this much keeps the weight as it is */
  hold: number;
  /** When done: until midnight, with what the watch counted. Before that a usual day. */
  burned: Burned;
  aim: number;
};

/** Null until our app knows what the body burns */
export function tallyOf(data: Data): Tally | null {
  const all = keeps(data);
  if (!all) return null;
  const kind = kindOf(data);
  const usual = (kind === 'gym' && all.gym) || all.normal;
  const done = !!data.settings.logged?.includes(data.today);
  const move = data.days[data.today]?.calories;
  return {
    kind,
    done,
    eaten: Math.round(eatenBy(data.food)[data.today] ?? 0),
    goal: eatGoal(data),
    hold: usual.all + extraToday(data),
    burned: done && move != null ? burnedOn(data, kind, move)! : usual,
    aim: aimOfPlan(data),
  };
}

/** `big` with `name` under it, and what it means */
export type Said = { big: string; name: string; text: string; good: boolean | null };
export function inWords({ done, eaten, goal, hold, burned, aim }: Tally): Said {
  if (!done) {
    const stays = `At ${said(hold)} your weight stays the same.`;
    if (eaten >= hold && aim <= 0) return { big: said(eaten - hold), name: 'kcal more than you burn today', text: 'Your body keeps them. One day does not matter: the week counts.', good: null };
    if (goal && eaten < goal) return { big: said(goal - eaten), name: 'kcal left to eat today', text: `${aim < 0 ? `Stop at ${said(goal)} and you slowly lose weight. ` : aim > 0 ? `Eat ${said(goal)} and you slowly gain weight. ` : ''}${stays}`, good: null };
    if (goal && aim < 0) return { big: 'Goal reached', name: `${said(eaten)} kcal eaten`, text: `That is still ${said(hold - eaten)} under what you burn, so you lose a little. Stop here if you can.`, good: true };
    if (goal && aim > 0) return { big: 'Goal reached', name: `${said(eaten)} kcal eaten`, text: `Enough to gain slowly. ${stays}`, good: true };
    return { big: said(Math.max(0, hold - eaten)), name: 'kcal until you have eaten what you burn', text: stays, good: null };
  }
  const apart = eaten - burned.all;
  const judged = judge(eaten, burned, aim);
  const sums = `You ate ${said(eaten)} and burn about ${said(burned.all)} until midnight.`;
  const big = `≈ ${said(Math.abs(apart))}`;
  if (aim === 0 && judged === 'good') return { big: 'In balance', name: 'eaten about as much as burned', text: `${sums} Your weight stays the same.`, good: true };
  if (apart <= 0) {
    const name = 'kcal deficit today';
    if (aim < 0) return judged === 'good'
      ? { big, name, text: `${sums} Your body takes the rest from its reserves, mostly fat. ${goal - eaten >= FURTHER ? `You could have eaten ${said(goal - eaten)} more and still lose weight.` : 'That is how you lose weight.'}`, good: true }
      : { big, name, text: `${sums} That was too little: under ${said(burned.rest)} you lose muscle and strength too. Eat more tomorrow.`, good: false };
    return { big, name, text: `${sums} ${aim > 0 ? 'Too little to gain weight. Eat more tomorrow.' : 'A day like this now and then is fine.'}`, good: aim > 0 ? false : null };
  }
  const name = 'kcal surplus today';
  if (aim > 0) return { big, name, text: `${sums} ${judged === 'good' ? 'Your body builds with the rest. That is how you gain weight.' : 'That is more than your body can build with, and turns into fat.'}`, good: judged === 'good' };
  return { big, name, text: `${sums} Your body keeps the rest. One day does not matter: the week counts.`, good: null };
}

/**
 * Burned minus eaten. Above 0 is a deficit, below it a surplus. While somebody still eats: where the day ends up at the food goal, and past
 * the goal if nothing more is eaten. Never what it would be right now, which is huge every morning and means nothing. Null without a goal.
 */
export type Deficit = { kcal: number; burned: number; eaten: number; is: 'done' | 'goal' | 'now' };
export function deficitOf({ done, eaten, goal, hold, burned }: Tally): Deficit | null {
  if (done) return { kcal: burned.all - eaten, burned: burned.all, eaten, is: 'done' };
  if (!goal) return null;
  const until = Math.max(goal, eaten);
  return { kcal: hold - until, burned: hold, eaten: until, is: eaten < goal ? 'goal' : 'now' };
}

/** `part`: something was logged, but nobody said that it was all. Then a number would be wrong, and there is none. */
export type DayDeficit = { day: string; is: 'whole' | 'part' | 'none' | 'today'; kcal: number; eaten: number; burned: number; judged: Judged | null };
/** The last seven days with today, the oldest first, and what the whole ones add up to. Null until our app knows what the body burns. */
export function deficitsOf(data: Data): { days: DayDeficit[]; count: number; kcal: number; kilos: number } | null {
  const all = keeps(data);
  if (!all) return null;
  const { today, days, food, settings } = data;
  const eaten = eatenBy(food);
  const whole = wholeDays(data, all.normal.rest);
  const aim = aimOfPlan(data);
  const list = lastDays(today, 7).map((day): DayDeficit => {
    const ate = Math.round(eaten[day] ?? 0);
    const closed = whole.has(day) || (day === today && !!settings.logged?.includes(day) && days[day]?.calories != null);
    if (!closed) return { day, is: day === today ? 'today' : ate > 0 ? 'part' : 'none', kcal: 0, eaten: ate, burned: 0, judged: null };
    const burned = burnedOn(data, kindOf(data, day), days[day].calories!)!;
    return { day, is: 'whole', kcal: burned.all - ate, eaten: ate, burned: burned.all, judged: judge(ate, burned, aim) };
  });
  const known = list.filter((one) => one.is === 'whole');
  const kcal = known.reduce((sum, one) => sum + one.kcal, 0);
  return { days: list, count: known.length, kcal, kilos: Math.round((Math.abs(kcal) / KCAL_PER_KG) * 100) / 100 };
}

/** This week so far, from the days of which all food is known. Null without any. Kcal a day, and kilos a week at this pace. `room`: so much more a day would still be as planned, when it goes too fast. */
export function weekOf(data: Data): { days: number; eaten: number; burned: number; apart: number; kilos: number; judged: Judged; room: number } | null {
  const all = keeps(data);
  if (!all) return null;
  const { today, days, food, settings } = data;
  const whole = wholeDays(data, all.normal.rest);
  const own = lastDays(today, 7).filter((day) => day >= mondayOf(today) && (whole.has(day) || (day === today && settings.logged?.includes(day) && days[day]?.calories != null)));
  if (!own.length) return null;
  const eaten = eatenBy(food);
  const burned = own.map((day) => burnedOn(data, kindOf(data, day), days[day].calories!)!);
  const [ate, burns] = [mean(own.map((day) => eaten[day] ?? 0)), mean(burned.map((one) => one.all))];
  const apart = Math.round((ate - burns) / 10) * 10;
  const goals = own.map((day) => eatGoal(data, dayStart(day).getDay()));
  const room = Math.round((mean(goals) - ate) / 10) * 10;
  const aim = aimOfPlan(data);
  return { days: own.length, eaten: Math.round(ate / 10) * 10, burned: Math.round(burns / 10) * 10, apart, kilos: Math.round((apart * 70) / KCAL_PER_KG) / 10, judged: judge(ate, { ...all.normal, all: burns }, aim), room: aim < 0 && room >= FURTHER ? room : 0 };
}

/** Grams a day, as fibre is counted today: what the health service of the United Kingdom says for adults. The European food authority says at least 25. */
export const FIBRE = 30;
/** Of all kcal, by the European food authority, 2010 */
const FAT = { least: 0.2, most: 0.35 };
/** Nearly there is there */
const THERE = 0.95;

export type Portion = {
  name: 'Protein' | 'Fibre' | 'Fat' | 'Carbs';
  grams: number;
  /** What the bar is full at */
  to: number;
  /** Something was logged without this number, so there was more */
  more: boolean;
  /** Null: nothing to say yet */
  good: boolean | null;
  text: string;
};

const goalToday = (data: Data) => {
  const tally = tallyOf(data);
  return tally?.goal || tally?.hold || eatGoal(data);
};
const eatenToday = (data: Data) => data.food.filter(({ day }) => day === data.today);

/** What is in the food, in the order that matters for losing fat and keeping muscle. `share`: of a day, for a single meal. */
export function plateOf(data: Data, items = eatenToday(data), share = 1, done = !!tallyOf(data)?.done): Portion[] {
  const fives = (value: number) => Math.round(value / 5) * 5;
  const goal = goalToday(data) * share;
  const protein = share === 1 ? proteinOf(data.settings) : fives(proteinOf(data.settings) * share);
  const fibre = Math.round(FIBRE * share);
  if (!goal || !protein) return [];
  const eaten: Nutrients = together(items);
  const [least, most] = [fives((goal * FAT.least) / 9), fives((goal * FAT.most) / 9)];
  const carbs = Math.max(0, fives((goal - 4 * protein - 9 * ((least + most) / 2) - 2 * fibre) / 4));
  const at = (name: (typeof NUTRIENTS)[number]) => ({ grams: Math.round(eaten[name] ?? 0), more: items.some((item) => item[name] === undefined) });
  const reach = (name: 'Protein' | 'Fibre', key: 'protein' | 'fibre', to: number, tip: string): Portion => {
    const { grams, more } = at(key);
    const there = grams >= THERE * to;
    return { name, grams, to, more, good: there ? true : done ? false : null, text: there ? 'Enough' : done ? `${to - grams} g too little. ${tip}` : `${to - grams} g to go` };
  };
  const fat = at('fat');
  const sugar = at('carbs');
  return [
    reach('Protein', 'protein', protein, 'Eggs, fish, chicken, yogurt, tofu and lentils have a lot.'),
    reach('Fibre', 'fibre', fibre, 'Beans, lentils, oats, vegetables and fruit have a lot.'),
    {
      name: 'Fat', ...fat, to: most,
      good: fat.grams > most ? false : fat.grams >= least ? true : done ? false : null,
      text: fat.grams > most ? `${fat.grams - most} g more than you need. Less oil, butter and fried food.` : fat.grams >= least ? `Good. Up to ${most} g is fine` : done ? `${least - fat.grams} g too little. Nuts, fish and olive oil are good ones.` : `${least} to ${most} g is good`,
    },
    {
      name: 'Carbs', ...sugar, to: carbs,
      good: sugar.grams >= 0.6 * carbs && sugar.grams <= 1.15 * carbs ? true : null,
      text: sugar.grams > 1.15 * carbs ? 'More than planned. Fine as long as your calories fit' : done ? 'Fine' : `About ${Math.max(0, carbs - sugar.grams)} g left for energy`,
    },
  ];
}

export type Meal = { name: MealName; kcal: number; aim: number; is: Is; portions: Portion[] };
/** What came before moves a meal, but a big breakfast is no reason to starve at noon */
const ROOM = { least: 0.6, most: 1.4 };
/**
 * Is it good food? Every meal of today for itself, by what the body burns, what it weighs and what was eaten before: what is left of the day
 * is shared by the meals that are left. Nothing in it: not eaten yet, or not written down. `times`: when the meals are.
 */
export function mealsToday(data: Data, times: Record<MealName, number>): (Meal | { name: MealName; aim: number })[] {
  const goal = goalToday(data);
  if (!goal) return [];
  let left = goal;
  let shares = 1;
  return MEALS.map((name) => {
    const items = eatenToday(data).filter(({ time }) => mealAt(new Date(time).getHours() * 60 + new Date(time).getMinutes(), times) === name);
    const share = Math.min(ROOM.most * SHARE[name], Math.max(ROOM.least * SHARE[name], ((left / goal) * SHARE[name]) / shares));
    const aim = Math.round((goal * share) / 10) * 10;
    const kcal = Math.round(together(items).calories);
    left -= kcal;
    shares -= SHARE[name];
    if (!items.length) return { name, aim };
    return { name, kcal, aim, is: isIt(kcal, aim), portions: plateOf(data, items, share, true) };
  });
}
