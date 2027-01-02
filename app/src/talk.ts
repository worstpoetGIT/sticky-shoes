// What somebody ate, told in their own words, and what Gemini made of it. Sums only, so that it can be tested without a phone. See server/src/talk.rs.
import { nutrientsOf, together, type Eaten, type Nutrients } from './foods.ts';

/** One food of the meal. `said`: the amount is no guess. All numbers are for `grams`. */
export type Item = { name: string; grams: number; said: boolean; calories: number; protein: number; fat: number; carbs: number; fibre: number } & Nutrients;
export type Turn = { app?: true; text: string };
export type Heard = { items: Item[]; ask: string; say: string; left: number };

/** The list again as the last thing our app said, so that a correction is about exactly this, also when a weight was changed by hand */
export const answerOf = ({ items, ask, say }: Pick<Heard, 'items' | 'ask' | 'say'>): Turn => ({
  app: true,
  text: [`My list: ${items.length ? items.map(({ name, grams, said }) => `${Math.round(grams)} g ${name}${said ? '' : ' (my guess)'}`).join(', ') : 'nothing yet'}.`, say, ask].filter(Boolean).join(' '),
});

/** Another weight of the same food needs no question */
export const weighed = (items: Item[], index: number, grams: number): Item[] =>
  grams <= 0
    ? items.filter((_, at) => at !== index)
    : items.map((item, at) => (at !== index ? item : { ...item, ...Object.fromEntries(Object.entries({ calories: item.calories, ...nutrientsOf(item) }).map(([name, value]) => [name, (value * grams) / item.grams])), grams, said: true }));

/** All of it together, for the food log. The name says what was understood, and is read again as the same. */
export function mealFrom(items: Item[]): Eaten {
  const { calories, protein = 0, fat = 0, carbs = 0, fibre = 0, ...small } = together(items);
  const name = items.map(({ name, grams }) => `${Math.round(grams)} g ${name.charAt(0).toLowerCase()}${name.slice(1)}`).join(', ');
  // Of the small ones a whole number would be too rough
  return { name, calories: Math.round(calories), protein: Math.round(protein), fat: Math.round(fat), carbs: Math.round(carbs), fibre: Math.round(fibre), ...Object.fromEntries(Object.entries(small).map(([name, value]) => [name, Math.round(value * 100) / 100])) };
}
