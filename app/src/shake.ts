// The protein shake of the evening: one tick, and it is in the food log. Sums only, so that it can be tested without a phone.
import type { Data } from './data';
import { FOODS, inside, nutrientsOf, type Eaten } from './foods.ts';

const ID = 'shake-';
const NAME = 'Protein shake';
export const shakeId = (day: string) => ID + day;
/** A shake is no meal: the notification for dinner still comes */
export const isShake = (id: string) => id.startsWith(ID);

/** For whoever wants muscles, and whoever has ticked it before */
export const wantsShake = ({ food, settings: { coach } }: Data) =>
  ['Lean and muscular', 'Big and strong'].includes(coach?.look ?? '') || food.some(({ id }) => id.startsWith(ID));

/** `tick`: with this row. `log`: written down among the food, so a tick would count it twice. */
export function hadShake({ food, today }: Data): 'tick' | 'log' | null {
  const own = food.filter(({ day }) => day === today);
  return own.some(({ id }) => id === shakeId(today)) ? 'tick' : own.some(({ name }) => /\bwhey\b|protein (shake|powder)/i.test(name)) ? 'log' : null;
}

/** The same as the last one, which may have been corrected in the log. The first is a scoop of 30 g of whey with water, out of our table. */
export function scoopOf({ food }: Data): Eaten {
  const last = food.filter(({ id }) => id.startsWith(ID)).sort((a, b) => a.time - b.time).at(-1);
  if (last) return { name: last.name, calories: last.calories, ...nutrientsOf(last) };
  const dish = FOODS.find(({ name }) => name === 'Whey protein')!;
  const { calories, ...rest } = inside(dish, dish.grams);
  return { name: NAME, calories: Math.round(calories), ...Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, Math.round(value!)])) };
}
