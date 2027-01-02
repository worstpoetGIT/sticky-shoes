// What food contains, and how much of it a meal had. The numbers are from public tables, see foodTable.ts: a brand or a recipe can differ.
import { DAILY, TABLE } from './foodTable.ts';

/** In grams. Not there: not known. */
export type Nutrients = { protein?: number; fat?: number; carbs?: number; fibre?: number; /** Of these only Gemini and labels know something: grams, grams, milligrams, milligrams, micrograms */ sugar?: number; salt?: number; iron?: number; calcium?: number; b12?: number };
export type Eaten = { name: string; calories: number } & Nutrients;
export const NUTRIENTS = ['protein', 'fat', 'carbs', 'fibre'] as const;
/** What there is only a little of. `digits`: behind the point. */
export const SMALL = [
  { key: 'sugar', name: 'Sugar', unit: 'g', digits: 1 },
  { key: 'salt', name: 'Salt', unit: 'g', digits: 1 },
  { key: 'iron', name: 'Iron', unit: 'mg', digits: 1 },
  { key: 'calcium', name: 'Calcium', unit: 'mg', digits: 0 },
  { key: 'b12', name: 'Vitamin B12', unit: 'µg', digits: 1 },
] as const;
/** On a day where not everything was worked out by Gemini */
export const ONLY_SOME = 'Sugar, salt, iron, calcium and B12 are only counted for the food that Gemini worked out, so there was more of them than this.';
const EVERY = [...NUTRIENTS, ...SMALL.map(({ key }) => key)];
/** "Iron 1.2 mg" for all that is known */
export const smallOf = (item: Nutrients) => SMALL.flatMap(({ key, name, unit, digits }) => {
  const value = item[key];
  return value === undefined ? [] : [{ key, name, unit, value: (Math.round(value * 10 ** digits) / 10 ** digits).toLocaleString('en') }];
});
/** Only what is known, to be kept with an entry */
export const nutrientsOf = (item: Nutrients): Nutrients => Object.fromEntries(EVERY.flatMap((name) => (typeof item[name] === 'number' ? [[name, item[name]]] : [])));

/** `kcal` and the rest are for 100 g. `grams` of one portion, and what that looks like without scales. */
export type Dish = {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  /** Not there: nobody measured it */
  fibre?: number;
  grams: number;
  portion: string;
  /** What one of it weighs, when it is something one can count */
  each?: number;
  /** What else it is called */
  words: string[];
  /** Worked out from what goes into it */
  estimate?: true;
  daily: boolean;
};

const numbers = (values: string[]) => {
  const [kcal, protein, fat, carbs] = values.map(Number);
  return { kcal, protein, fat, carbs, ...(values[4] && { fibre: Number(values[4]) }) };
};
/** What is eaten every day comes first, then the whole table */
export const FOODS: Dish[] = DAILY.split('\n').map((line) => {
  const [name, kcal, protein, fat, carbs, fibre, each, grams, portion, words] = line.split('|');
  return {
    name: name.replace('~', ''),
    ...numbers([kcal, protein, fat, carbs, fibre]),
    grams: Number(grams),
    portion,
    ...(each && { each: Number(each) }),
    words: words.split(',').map((word) => word.trim()).filter(Boolean),
    ...(name.endsWith('~') && { estimate: true as const }),
    daily: true,
  };
});
let others: Dish[] | undefined;
/** Read when it is needed for the first time: it is long */
export const allFoods = (): Dish[] => [
  ...FOODS,
  ...(others ??= TABLE.split('\n').map((line) => {
    const [name, ...values] = line.split('|');
    return { name, ...numbers(values), grams: 100, portion: '100 g', words: [], daily: false };
  })),
];

/** What is in that many grams, not rounded */
export const inside = ({ kcal, protein, fat, carbs, fibre }: Dish, grams: number) => ({ calories: (kcal * grams) / 100, protein: (protein * grams) / 100, fat: (fat * grams) / 100, carbs: (carbs * grams) / 100, ...(fibre !== undefined && { fibre: (fibre * grams) / 100 }) });

/** Put together once, and then eaten with one tap */
export type Meal = { id: string; name: string; items: Eaten[] };

/** Everything in it together. Of protein, fat and carbohydrate what is known, or nothing when none is. */
export function together(items: Omit<Eaten, 'name'>[]): Omit<Eaten, 'name'> {
  const sum = (values: number[]) => values.reduce((all, value) => all + value, 0);
  return {
    calories: sum(items.map(({ calories }) => calories)),
    ...Object.fromEntries(EVERY.flatMap((name) => {
      const known = items.flatMap((item) => item[name] ?? []);
      return known.length ? [[name, sum(known)]] : [];
    })),
  };
}

/** Grams a day, for someone who trains: 1.6 for every kilo, which is as much as muscles can use */
export const proteinGoal = (kilos: number) => Math.round((kilos * 1.6) / 10) * 10;
/** One's own, else by the weight */
export const proteinOf = ({ protein, profile }: { protein?: number; profile: { weight: number } }) => protein || proteinGoal(profile.weight);

export const MEALS = ['breakfast', 'brunch', 'lunch', 'dinner', 'snacks'] as const;
export type MealName = (typeof MEALS)[number];
/** Those that the clock knows. Brunch and snacks are whenever somebody says so. */
export type ByClock = Exclude<MealName, 'brunch' | 'snacks'>;
/** When the notifications of these come */
export type MealTimes = Record<ByClock, number>;
/** So long before its notification a meal begins */
export const AHEAD = 90;
/** After midnight it still belongs to dinner */
const MORNING = 4 * 60;
/** Which meal it is by the clock. `minute` after midnight. */
export function mealAt(minute: number, times: MealTimes): ByClock {
  if (minute < MORNING) return 'dinner';
  return (['lunch', 'dinner'] as const).findLast((name) => minute >= times[name] - AHEAD) ?? 'breakfast';
}
type Logged = { time: number; meal?: MealName; id?: string; name?: string };
/** What the entry of the button for scoops begins with, see shake.ts */
export const SHAKE = 'shake-';
const WHEY = /^(\d+\s*(scoops?|g)\s+(of\s+)?)?(whey( protein)?( isolate| concentrate)?( shake| powder)?|protein (shake|powder))( with [\w ]+)?(, \d+ scoops)?$/i;
/** A protein shake is no meal, also when somebody wrote it down as one: it counts for the day, and for no breakfast, lunch or dinner */
export const isShake = ({ id, name }: { id?: string; name?: string }) => !!id?.startsWith(SHAKE) || WHEY.test(name?.trim() ?? '');
/** So close to a brunch, whatever has no meal of its own was part of it, like a recipe of Yum Yum */
const AT_TABLE = 2 * 60 * 60_000;
/** Which meal each of these was: as somebody said, else by the clock. All of one day. */
export function mealsIn<T extends Logged>(food: T[], times: MealTimes): (item: T) => MealName {
  const brunches = food.filter(({ meal }) => meal === 'brunch');
  return ({ time, meal }) => {
    if (meal) return meal;
    const date = new Date(time);
    const clock = mealAt(date.getHours() * 60 + date.getMinutes(), times);
    return clock !== 'dinner' && brunches.some((brunch) => Math.abs(brunch.time - time) <= AT_TABLE) ? 'brunch' : clock;
  };
}
/** What is being eaten now, as the food log asks for it. Whoever had brunch today is not asked for lunch. */
export function mealNow(food: Logged[], now: number, times: MealTimes): MealName {
  const date = new Date(now);
  const clock = mealAt(date.getHours() * 60 + date.getMinutes(), times);
  return clock !== 'dinner' && food.some(({ meal }) => meal === 'brunch') ? 'brunch' : clock;
}
/** When it was eaten. Whoever writes down breakfast at noon had it in the morning. */
export function eatenAt(meal: MealName, now: number, times: MealTimes): number {
  const date = new Date(now);
  const minute = date.getHours() * 60 + date.getMinutes();
  const clock = mealAt(minute, times);
  if (meal === clock || meal === 'snacks' || (meal === 'brunch' && clock !== 'dinner')) return now;
  const usual = new Date(now);
  usual.setHours(0, meal === 'brunch' ? (times.breakfast + times.lunch) / 2 : times[meal], 0, 0);
  return Math.min(now, usual.getTime());
}
/** What was eaten on a day, as its meals: only those there were, and without the shakes */
export function mealsOf<T extends Logged>(all: T[], times: MealTimes): { name: MealName; items: T[] }[] {
  const food = all.filter((item) => !isShake(item));
  const nameOf = mealsIn(food, times);
  return MEALS.map((name) => ({ name, items: food.filter((item) => nameOf(item) === name) })).filter(({ items }) => items.length);
}
