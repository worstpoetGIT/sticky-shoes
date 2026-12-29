// The recipes of Yum Yum, and what one serving of them has. Sums only, so that it can be tested without a phone.
import { nutrientsOf, type Eaten, type Nutrients } from './foods.ts';

/** What is in one serving, which Yum Yum calls a stomach. Not there: Yum Yum could not work it out. */
export type Recipe = { id: string; scope: string; name: string; calories?: number; saved: number } & Nutrients;
/** As its server sends it, one for everything that changed */
export type Change = { scope: string; id: string; kind: string; deleted: boolean; data: unknown };

type Entry = {
  saved_at?: number;
  recipe?: {
    title?: string;
    nutrition?: { per_serving?: { kcal?: number; protein_g?: number; fat_g?: number; carbs_g?: number; fibre_g?: number } } | null;
  };
};
const whole = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined);

function recipeOf({ scope, id, data }: Change): Recipe | null {
  const { recipe, saved_at } = (data ?? {}) as Entry;
  const name = typeof recipe?.title === 'string' ? recipe.title.trim() : '';
  if (!name) return null;
  const { kcal, protein_g, fat_g, carbs_g, fibre_g } = recipe!.nutrition?.per_serving ?? {};
  const [calories, protein, fat, carbs, fibre] = [kcal, protein_g, fat_g, carbs_g, fibre_g].map(whole);
  return {
    id,
    scope,
    name,
    ...(calories && { calories, ...nutrientsOf({ protein, fat, carbs, fibre }) }),
    saved: typeof saved_at === 'number' ? saved_at : 0,
  };
}

/** What is known, with what changed. A recipe that is shared with the family moves: it is gone in one place and new in another. */
export function merge(known: Recipe[], changes: Change[], gone: string[] = []): Recipe[] {
  const key = ({ scope, id }: { scope: string; id: string }) => `${scope} ${id}`;
  const all = new Map(known.filter(({ scope }) => !gone.includes(scope)).map((recipe) => [key(recipe), recipe]));
  for (const change of changes) {
    if (change.kind !== 'recipe') continue;
    const recipe = change.deleted ? null : recipeOf(change);
    if (recipe) all.set(key(change), recipe);
    else all.delete(key(change));
  }
  return [...all.values()].sort((a, b) => b.saved - a.saved);
}

/** Every word typed has to be in the name */
export function search(recipes: Recipe[], typed: string) {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  return recipes.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
}

export const PORTIONS = ['½', '1', '1½', '2', '3'] as const;
export type Portion = (typeof PORTIONS)[number];
const TIMES: Record<Portion, number> = { '½': 0.5, '1': 1, '1½': 1.5, '2': 2, '3': 3 };

/** That much of it, as it is logged. Null without calories. */
export function eat({ name, calories, ...rest }: Recipe, portion: Portion): Eaten | null {
  if (!calories) return null;
  const times = TIMES[portion];
  return {
    name: times === 1 ? name : `${name}, ${portion} ${times > 1 ? 'servings' : 'serving'}`,
    calories: Math.round(calories * times),
    ...Object.fromEntries(Object.entries(nutrientsOf(rest)).map(([name, grams]) => [name, Math.round(grams * times)])),
  };
}
