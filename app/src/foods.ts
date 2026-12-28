// What food contains, and how much of it a meal had. The numbers are from public tables, see foodTable.ts: a brand or a recipe can differ.
import { DAILY, TABLE } from './foodTable.ts';

/** In grams. Not there: not known. */
export type Nutrients = { protein?: number; fat?: number; carbs?: number };
export type Eaten = { name: string; calories: number } & Nutrients;
const NUTRIENTS = ['protein', 'fat', 'carbs'] as const;
/** Only what is known, to be kept with an entry */
export const nutrientsOf = (item: Nutrients): Nutrients => Object.fromEntries(NUTRIENTS.flatMap((name) => (typeof item[name] === 'number' ? [[name, item[name]]] : [])));

/** `kcal` and the rest are for 100 g. `grams` of one portion, and what that looks like without scales. */
export type Dish = {
  name: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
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
  return { kcal, protein, fat, carbs };
};
/** What is eaten every day comes first, then the whole table */
export const FOODS: Dish[] = DAILY.split('\n').map((line) => {
  const [name, kcal, protein, fat, carbs, each, grams, portion, words] = line.split('|');
  return {
    name: name.replace('~', ''),
    ...numbers([kcal, protein, fat, carbs]),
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
export const inside = ({ kcal, protein, fat, carbs }: Dish, grams: number) => ({ calories: (kcal * grams) / 100, protein: (protein * grams) / 100, fat: (fat * grams) / 100, carbs: (carbs * grams) / 100 });

/** Put together once, and then eaten with one tap */
export type Meal = { id: string; name: string; items: Eaten[] };

/** Everything in it together. Of protein, fat and carbohydrate what is known, or nothing when none is. */
export function together(items: Omit<Eaten, 'name'>[]): Omit<Eaten, 'name'> {
  const sum = (values: number[]) => values.reduce((all, value) => all + value, 0);
  return {
    calories: sum(items.map(({ calories }) => calories)),
    ...Object.fromEntries(NUTRIENTS.flatMap((name) => {
      const known = items.flatMap((item) => item[name] ?? []);
      return known.length ? [[name, sum(known)]] : [];
    })),
  };
}

/** Grams a day, for someone who trains: 1.6 for every kilo, which is as much as muscles can use */
export const proteinGoal = (kilos: number) => Math.round((kilos * 1.6) / 10) * 10;
/** One's own, else by the weight */
export const proteinOf = ({ protein, profile }: { protein?: number; profile: { weight: number } }) => protein || proteinGoal(profile.weight);

/** By the hour it was logged. After midnight it still belongs to dinner. */
const MEALS = [['Breakfast', 4], ['Lunch', 11], ['Dinner', 16]] as const;
/** What was eaten on a day, as its meals: only those there were */
export function mealsOf<T extends { time: number }>(food: T[]): { name: string; items: T[] }[] {
  const nameAt = (time: number) => MEALS.findLast(([, from]) => new Date(time).getHours() >= from)?.[0] ?? 'Dinner';
  return MEALS.map(([name]) => ({ name, items: food.filter(({ time }) => nameAt(time) === name) })).filter(({ items }) => items.length);
}

/** What was eaten before, each once, the newest first: to log it again with a tap */
export function eatenBefore<T extends { name: string }>(food: T[], most = 6): T[] {
  return [...new Map(food.map((item) => [item.name.toLowerCase(), item])).values()]
    .sort((a, b) => food.lastIndexOf(b) - food.lastIndexOf(a))
    .slice(0, most);
}
