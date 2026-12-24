// What common food contains, in kcal and grams of protein per 100 g. Rounded values from public food tables: a brand or a recipe can differ.

/** `grams` of one portion, and what that looks like without scales */
export type Dish = { name: string; kcal: number; protein: number; grams: number; portion: string };

const dish = (name: string, kcal: number, protein: number, grams: number, portion: string): Dish => ({ name, kcal, protein, grams, portion });

export const FOODS: Dish[] = [
  dish('Chicken breast, cooked', 165, 31, 120, 'a palm'),
  dish('Chicken breast, raw', 120, 23, 160, 'a small fillet'),
  dish('Chicken thigh, cooked', 200, 25, 120, 'a palm'),
  dish('Chicken curry', 140, 12, 250, 'a bowl'),
  dish('Chicken biryani', 160, 8, 350, 'a plate'),
  dish('Turkey breast, cooked', 135, 30, 120, 'a palm'),
  dish('Beef mince, cooked', 250, 26, 120, 'a palm'),
  dish('Beef steak, cooked', 220, 27, 170, 'a steak'),
  dish('Lamb, cooked', 260, 25, 120, 'a palm'),
  dish('Pork chop, cooked', 230, 27, 140, 'a chop'),
  dish('Ham', 145, 21, 30, 'a slice'),
  dish('Salmon, cooked', 206, 22, 130, 'a fillet'),
  dish('White fish, cooked', 105, 23, 140, 'a fillet'),
  dish('Tuna in water', 116, 26, 110, 'a tin, drained'),
  dish('Prawns, cooked', 99, 24, 100, 'a handful'),
  dish('Egg', 155, 13, 50, 'one egg'),
  dish('Egg white', 52, 11, 33, 'of one egg'),
  dish('Tofu, firm', 144, 15, 120, 'a palm'),
  dish('Paneer', 300, 18, 60, 'two thumbs'),
  dish('Rice, cooked', 130, 2.7, 180, 'a fist'),
  dish('Rice, dry', 360, 7, 70, 'one person'),
  dish('Brown rice, cooked', 120, 2.6, 180, 'a fist'),
  dish('Pasta, cooked', 158, 5.8, 200, 'a bowl'),
  dish('Pasta, dry', 360, 13, 80, 'one person'),
  dish('Potato, boiled', 87, 1.9, 170, 'one potato'),
  dish('Sweet potato, baked', 90, 2, 150, 'one potato'),
  dish('Chips', 312, 3.4, 120, 'a portion'),
  dish('Oats, dry', 379, 13, 40, 'a small cup'),
  dish('Bread, white', 265, 9, 35, 'a slice'),
  dish('Bread, wholemeal', 250, 11, 38, 'a slice'),
  dish('Chapati', 300, 10, 40, 'one chapati'),
  dish('Naan', 300, 9, 90, 'one naan'),
  dish('Dosa', 168, 4, 90, 'one dosa'),
  dish('Idli', 130, 4, 40, 'one idli'),
  dish('Dal', 110, 6, 200, 'a bowl'),
  dish('Lentils, cooked', 116, 9, 150, 'a fist'),
  dish('Chickpeas, cooked', 164, 9, 130, 'half a tin'),
  dish('Kidney beans, cooked', 127, 9, 130, 'half a tin'),
  dish('Milk, whole', 63, 3.3, 250, 'a glass'),
  dish('Milk, low fat', 48, 3.4, 250, 'a glass'),
  dish('Yogurt', 61, 3.5, 150, 'a small bowl'),
  dish('Greek yogurt, 0%', 59, 10, 200, 'a bowl'),
  dish('Skyr', 63, 11, 200, 'a bowl'),
  dish('Cottage cheese', 98, 11, 150, 'half a tub'),
  dish('Cheddar', 403, 25, 25, 'a slice'),
  dish('Mozzarella', 280, 20, 60, 'half a ball'),
  dish('Butter', 717, 0.9, 10, 'a thumb tip'),
  dish('Ghee', 900, 0, 10, 'two teaspoons'),
  dish('Oil', 884, 0, 14, 'a tablespoon'),
  dish('Peanut butter', 588, 25, 20, 'a tablespoon'),
  dish('Almonds', 579, 21, 25, 'a small handful'),
  dish('Cashews', 553, 18, 25, 'a small handful'),
  dish('Peanuts', 567, 26, 25, 'a small handful'),
  dish('Banana', 89, 1.1, 120, 'one banana'),
  dish('Apple', 52, 0.3, 180, 'one apple'),
  dish('Orange', 47, 0.9, 140, 'one orange'),
  dish('Grapes', 69, 0.7, 100, 'a handful'),
  dish('Berries', 45, 1, 100, 'a handful'),
  dish('Mango', 60, 0.8, 200, 'one mango'),
  dish('Avocado', 160, 2, 75, 'half of one'),
  dish('Broccoli, cooked', 35, 2.4, 100, 'a fist'),
  dish('Mixed vegetables, cooked', 60, 2.6, 120, 'a fist'),
  dish('Salad, no dressing', 17, 1.4, 80, 'a bowl'),
  dish('Whey protein', 400, 78, 30, 'a scoop'),
  dish('Protein bar', 370, 33, 55, 'one bar'),
  dish('Pizza', 266, 11, 110, 'a slice'),
  dish('Burger', 250, 13, 220, 'one burger'),
  dish('Chocolate', 535, 7, 25, 'a row'),
  dish('Biscuit', 480, 6.5, 15, 'one biscuit'),
  dish('Honey', 304, 0.3, 20, 'a tablespoon'),
  dish('Sugar', 387, 0, 4, 'a teaspoon'),
  dish('Orange juice', 45, 0.7, 250, 'a glass'),
  dish('Cola', 42, 0, 330, 'a can'),
  dish('Beer', 43, 0.5, 500, 'a pint, nearly'),
];

/** Every word typed has to be in the name. Names that begin with it come first. */
export function findFood(typed: string, most = 6): Dish[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found = FOODS.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
  const late = ({ name }: Dish) => (name.toLowerCase().startsWith(words[0]) ? 0 : 1);
  return found.sort((a, b) => late(a) - late(b)).slice(0, most);
}

export const caloriesIn = ({ kcal }: Dish, grams: number) => Math.round((kcal * grams) / 100);
export const proteinIn = ({ protein }: Dish, grams: number) => Math.round((protein * grams) / 100);

/** `protein` in grams. Not there: not known. */
export type Eaten = { name: string; calories: number; protein?: number };
/** Put together once, and then eaten with one tap */
export type Meal = { id: string; name: string; items: Eaten[] };

/** Everything in it together. The protein of what is known, or nothing when none is. */
export function together(items: Eaten[]): Omit<Eaten, 'name'> {
  const known = items.flatMap(({ protein }) => protein ?? []);
  return {
    calories: items.reduce((sum, { calories }) => sum + calories, 0),
    ...(known.length && { protein: known.reduce((sum, grams) => sum + grams, 0) }),
  };
}

/** Grams a day, for someone who trains: 1.6 for every kilo, which is as much as muscles can use */
export const proteinGoal = (kilos: number) => Math.round((kilos * 1.6) / 10) * 10;

/** What was eaten before, each once, the newest first: to log it again with a tap */
export function eatenBefore<T extends { name: string }>(food: T[], most = 6): T[] {
  return [...new Map(food.map((item) => [item.name.toLowerCase(), item])).values()]
    .sort((a, b) => food.lastIndexOf(b) - food.lastIndexOf(a))
    .slice(0, most);
}
