// The protein shake: a tap for every scoop, and it is in the food log. Sums only, so that it can be tested without a phone.
import type { Data } from './data';
import { isShake, nutrientsOf, SHAKE as ID, type Eaten, type Nutrients } from './foods.ts';

const NAME = 'Protein shake';
export const shakeId = (day: string) => ID + day;

/** What one scoop of somebody's own powder has: as it says on the bag, or as Google knows it. `name`: the brand. */
export type Scoop = { name?: string; calories: number } & Required<Pick<Nutrients, 'protein'>> & Nutrients & {
  /** What it weighs, the sugar in it and the supplements, as it says on the label. Only to be read: none of it goes into the food log. */
  grams?: number;
  sugar?: number;
  more?: { name: string; amount: string }[];
  /** The last shake: most people mix the same one every day */
  usual?: { scoops: number; ml: number };
};
/** One shake of today. `water`: its entry among the drinks. */
export type Mixed = { scoops: number; time: number; ml?: number; water?: string };
/** The same words for the same powder, so that our server knows the answer when anybody asked before */
export const powderAsked = (name: string) => `1 scoop of ${name}, protein powder, by its label, with water only`;
const tenth = (value: number) => Math.round(value * 10) / 10;
export const scoopFrom = (name: string, { likely, ...told }: Nutrients & { likely: number; protein: number }): Scoop => ({
  name,
  calories: Math.round(likely),
  protein: tenth(told.protein),
  ...Object.fromEntries((['fat', 'carbs', 'fibre'] as const).flatMap((key) => (told[key] === undefined ? [] : [[key, tenth(told[key])]]))),
});

/** Today's scoops of this row. Null: a shake was written down among the food, so a scoop here would count it twice. */
export function scoopsToday({ food, today }: Data): number | null {
  const own = food.filter(({ day }) => day === today);
  const row = own.find(({ id }) => id === shakeId(today));
  return row ? (row.scoops ?? 1) : own.some(({ name }) => /\bwhey\b|protein (shake|powder)/i.test(name)) ? null : 0;
}

/** More is a slip of the finger */
export const MOST_SCOOPS = 9;
const NUMBERS = ['calories', 'protein', 'fat', 'carbs', 'fibre'] as const;
/** 30 g of whey with water */
const SCOOP: Eaten = { name: NAME, calories: 106, protein: 24, fat: 0, carbs: 1, fibre: 1 };
const times = (item: Eaten, by: number): Eaten => ({ ...item, ...Object.fromEntries(NUMBERS.flatMap((key) => (item[key] === undefined ? [] : [[key, item[key] * by]]))) });

/** One scoop: as it was set, or else the same as the last one, which may have been corrected in the log */
export function scoopOf({ food, settings: { scoop } }: Data): Eaten {
  // Typed by hand: of another powder nobody knows the rest
  if (scoop) return !scoop.name && scoop.calories === SCOOP.calories && scoop.protein === SCOOP.protein ? SCOOP : { name: scoop.name || NAME, calories: scoop.calories, ...nutrientsOf(scoop) };
  const last = food.filter(({ id }) => id.startsWith(ID)).sort((a, b) => a.time - b.time).at(-1);
  if (!last) return SCOOP;
  const one = times({ name: last.name.replace(/, \d+ scoops$/, ''), calories: last.calories, ...nutrientsOf(last) }, 1 / (last.scoops ?? 1));
  // Up to build 35 a scoop had a gram less
  return one.name === NAME && one.calories === SCOOP.calories && one.protein === 23 ? SCOOP : one;
}
export const shakeWith = (one: Eaten, scoops: number): Eaten & { scoops: number } => ({ ...Object.fromEntries(Object.entries(times(one, scoops)).map(([key, value]) => [key, typeof value === 'number' ? Math.round(value) : value])) as Eaten, name: scoops > 1 ? `${one.name}, ${scoops} scoops` : one.name, scoops });

/** How many scoops somebody wrote down in words, when it is powder and nothing else. Null: nobody can tell. */
export function scoopsTyped(name: string): number | null {
  if (!isShake({ name }) || / with |\d\s*g\b/i.test(name)) return null;
  return Number(/^(\d+)\s*scoops?\b/i.exec(name.trim())?.[1] ?? /, (\d+) scoops$/.exec(name)?.[1] ?? 1) || null;
}

/** Scoops and water are set before it is logged */
export const WATER = { usual: 300, step: 50, most: 2000 };
export const usualMix = ({ settings: { scoop } }: Pick<Data, 'settings'>) => scoop?.usual ?? { scoops: 1, ml: WATER.usual };
/** Of the day, in all. Null: this one does not fit any more. */
export const mixMore = (old: { scoops?: number; mixed?: Mixed[] } | undefined, one: Mixed) => {
  const scoops = (old ? (old.scoops ?? 1) : 0) + one.scoops;
  return scoops > MOST_SCOOPS ? null : { scoops, mixed: [...(old?.mixed ?? []), one] };
};
/** Without the last one. From before version 39 nobody knows the single shakes, so one scoop goes. */
export function mixLess(old: { scoops?: number; mixed?: Mixed[] }): { scoops: number; mixed: Mixed[]; water?: string } {
  const last = old.mixed?.at(-1);
  return { scoops: (old.scoops ?? 1) - (last?.scoops ?? 1), mixed: old.mixed?.slice(0, -1) ?? [], ...(last?.water && { water: last.water }) };
}
