// What common food contains, in kcal per 100 g. Rounded values from public food tables: a brand or a recipe can differ.

/** `grams` of one portion, and what that looks like without scales */
export type Dish = { name: string; kcal: number; grams: number; portion: string };

const dish = (name: string, kcal: number, grams: number, portion: string): Dish => ({ name, kcal, grams, portion });

export const FOODS: Dish[] = [
  dish('Chicken breast, cooked', 165, 120, 'a palm'),
  dish('Chicken breast, raw', 120, 160, 'a small fillet'),
  dish('Chicken thigh, cooked', 200, 120, 'a palm'),
  dish('Chicken curry', 140, 250, 'a bowl'),
  dish('Chicken biryani', 160, 350, 'a plate'),
  dish('Turkey breast, cooked', 135, 120, 'a palm'),
  dish('Beef mince, cooked', 250, 120, 'a palm'),
  dish('Beef steak, cooked', 220, 170, 'a steak'),
  dish('Lamb, cooked', 260, 120, 'a palm'),
  dish('Pork chop, cooked', 230, 140, 'a chop'),
  dish('Ham', 145, 30, 'a slice'),
  dish('Salmon, cooked', 206, 130, 'a fillet'),
  dish('White fish, cooked', 105, 140, 'a fillet'),
  dish('Tuna in water', 116, 110, 'a tin, drained'),
  dish('Prawns, cooked', 99, 100, 'a handful'),
  dish('Egg', 155, 50, 'one egg'),
  dish('Egg white', 52, 33, 'of one egg'),
  dish('Tofu, firm', 144, 120, 'a palm'),
  dish('Paneer', 300, 60, 'two thumbs'),
  dish('Rice, cooked', 130, 180, 'a fist'),
  dish('Rice, dry', 360, 70, 'one person'),
  dish('Brown rice, cooked', 120, 180, 'a fist'),
  dish('Pasta, cooked', 158, 200, 'a bowl'),
  dish('Pasta, dry', 360, 80, 'one person'),
  dish('Potato, boiled', 87, 170, 'one potato'),
  dish('Sweet potato, baked', 90, 150, 'one potato'),
  dish('Chips', 312, 120, 'a portion'),
  dish('Oats, dry', 379, 40, 'a small cup'),
  dish('Bread, white', 265, 35, 'a slice'),
  dish('Bread, wholemeal', 250, 38, 'a slice'),
  dish('Chapati', 300, 40, 'one chapati'),
  dish('Naan', 300, 90, 'one naan'),
  dish('Dosa', 168, 90, 'one dosa'),
  dish('Idli', 130, 40, 'one idli'),
  dish('Dal', 110, 200, 'a bowl'),
  dish('Lentils, cooked', 116, 150, 'a fist'),
  dish('Chickpeas, cooked', 164, 130, 'half a tin'),
  dish('Kidney beans, cooked', 127, 130, 'half a tin'),
  dish('Milk, whole', 63, 250, 'a glass'),
  dish('Milk, low fat', 48, 250, 'a glass'),
  dish('Yogurt', 61, 150, 'a small bowl'),
  dish('Greek yogurt, 0%', 59, 200, 'a bowl'),
  dish('Skyr', 63, 200, 'a bowl'),
  dish('Cottage cheese', 98, 150, 'half a tub'),
  dish('Cheddar', 403, 25, 'a slice'),
  dish('Mozzarella', 280, 60, 'half a ball'),
  dish('Butter', 717, 10, 'a thumb tip'),
  dish('Ghee', 900, 10, 'two teaspoons'),
  dish('Oil', 884, 14, 'a tablespoon'),
  dish('Peanut butter', 588, 20, 'a tablespoon'),
  dish('Almonds', 579, 25, 'a small handful'),
  dish('Cashews', 553, 25, 'a small handful'),
  dish('Peanuts', 567, 25, 'a small handful'),
  dish('Banana', 89, 120, 'one banana'),
  dish('Apple', 52, 180, 'one apple'),
  dish('Orange', 47, 140, 'one orange'),
  dish('Grapes', 69, 100, 'a handful'),
  dish('Berries', 45, 100, 'a handful'),
  dish('Mango', 60, 200, 'one mango'),
  dish('Avocado', 160, 75, 'half of one'),
  dish('Broccoli, cooked', 35, 100, 'a fist'),
  dish('Mixed vegetables, cooked', 60, 120, 'a fist'),
  dish('Salad, no dressing', 17, 80, 'a bowl'),
  dish('Whey protein', 400, 30, 'a scoop'),
  dish('Protein bar', 370, 55, 'one bar'),
  dish('Pizza', 266, 110, 'a slice'),
  dish('Burger', 250, 220, 'one burger'),
  dish('Chocolate', 535, 25, 'a row'),
  dish('Biscuit', 480, 15, 'one biscuit'),
  dish('Honey', 304, 20, 'a tablespoon'),
  dish('Sugar', 387, 4, 'a teaspoon'),
  dish('Orange juice', 45, 250, 'a glass'),
  dish('Cola', 42, 330, 'a can'),
  dish('Beer', 43, 500, 'a pint, nearly'),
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

/** What was eaten before, each once, the newest first: to log it again with a tap */
export function eatenBefore<T extends { name: string }>(food: T[], most = 6): T[] {
  return [...new Map(food.map((item) => [item.name.toLowerCase(), item])).values()]
    .sort((a, b) => food.lastIndexOf(b) - food.lastIndexOf(a))
    .slice(0, most);
}
