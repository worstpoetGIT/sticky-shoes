// The protein shake: a tap for every scoop, and it is in the food log. Sums only, so that it can be tested without a phone.
import type { Data } from './data';
import { nutrientsOf, type Eaten } from './foods.ts';

const ID = 'shake-';
const NAME = 'Protein shake';
export const shakeId = (day: string) => ID + day;
/** A shake is no meal: the notification for dinner still comes */
export const isShake = (id: string) => id.startsWith(ID);

/** For whoever wants muscles, and whoever has had it before */
export const wantsShake = ({ food, settings: { coach } }: Data) =>
  ['Lean and muscular', 'Big and strong'].includes(coach?.look ?? '') || food.some(({ id }) => id.startsWith(ID));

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

/** One scoop, the same as the last one, which may have been corrected in the log */
export function scoopOf({ food }: Data): Eaten {
  const last = food.filter(({ id }) => id.startsWith(ID)).sort((a, b) => a.time - b.time).at(-1);
  if (!last) return SCOOP;
  const one = times({ name: last.name.replace(/, \d+ scoops$/, ''), calories: last.calories, ...nutrientsOf(last) }, 1 / (last.scoops ?? 1));
  // Up to build 35 a scoop had a gram less
  return one.name === NAME && one.calories === SCOOP.calories && one.protein === 23 ? SCOOP : one;
}
export const shakeWith = (one: Eaten, scoops: number): Eaten & { scoops: number } => ({ ...Object.fromEntries(Object.entries(times(one, scoops)).map(([key, value]) => [key, typeof value === 'number' ? Math.round(value) : value])) as Eaten, name: scoops > 1 ? `${one.name}, ${scoops} scoops` : one.name, scoops });
