// What to eat on every day of the week. Sums only, so that it can be tested without a phone.
import { together, type Eaten } from './foods.ts';

export const SLOTS = [
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'lunch', name: 'Lunch' },
  { id: 'dinner', name: 'Dinner' },
] as const;
export type Slot = (typeof SLOTS)[number]['id'];
/** In one's own words, or as food with calories, or both */
export type Planned = { words?: string; items?: Eaten[] };
export type DayMenu = Partial<Record<Slot, Planned>>;
/** By the day of the week, 0 is Sunday */
export type FoodPlan = Record<string, DayMenu>;

const some = (planned?: Planned) => !!planned?.words || !!planned?.items?.length;
export const isPlanned = (menu?: DayMenu) => SLOTS.some(({ id }) => some(menu?.[id]));

/** Calories and protein of all that has them. Null: only words so far. */
export function sumOf(menu?: DayMenu) {
  const items = SLOTS.flatMap(({ id }) => menu?.[id]?.items ?? []);
  return items.length ? together(items) : null;
}

/** What is planned for a day, and which of it is logged. The same food in two meals has to be eaten twice. */
export function menuOf(menu: DayMenu | undefined, eaten: { name: string }[]) {
  const left = eaten.map(({ name }) => name.toLowerCase());
  return SLOTS.filter(({ id }) => some(menu?.[id])).map(({ id, name }) => {
    const { words = '', items = [] } = menu![id]!;
    const open = items.filter((item) => {
      const at = left.indexOf(item.name.toLowerCase());
      if (at >= 0) left.splice(at, 1);
      return at < 0;
    });
    return { id, name, words, items, open, done: items.length > 0 && !open.length };
  });
}

export const change = (plan: FoodPlan, day: number, slot: Slot, part: Planned): FoodPlan => ({
  ...plan,
  [day]: { ...plan[day], [slot]: { ...plan[day]?.[slot], ...part } },
});
export const itemsOf = (plan: FoodPlan, day: number, slot: Slot) => plan[day]?.[slot]?.items ?? [];
/** One more food in a meal, with nothing but what a plan needs */
export const addTo = (plan: FoodPlan, day: number, slot: Slot, { name, calories, protein }: Eaten) =>
  change(plan, day, slot, { items: [...itemsOf(plan, day, slot), { name, calories, ...(protein !== undefined && { protein }) }] });
/** One day for the whole week */
export const everyDay = (menu: DayMenu): FoodPlan => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((day) => [day, menu]));
