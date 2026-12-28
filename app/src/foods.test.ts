import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allFoods, eatenBefore, FOODS, inside, mealsOf, nutrientsOf, proteinGoal, together } from './foods.ts';

test('the list has every food once, with numbers that can be', () => {
  assert.equal(new Set(FOODS.map(({ name }) => name)).size, FOODS.length);
  for (const { name, grams, portion, each } of FOODS) assert.ok(grams > 0 && grams <= 600 && portion && (each === undefined || each > 0), name);
  assert.ok(allFoods().length > 2700);
  for (const { name, kcal, protein, fat, carbs } of allFoods()) {
    assert.ok([kcal, protein, fat, carbs].every((value) => value >= 0) && kcal <= 900 && protein + fat + carbs <= 107, name);
    // What a gram of protein, fat and carbohydrate has. Rounding, and fibre, may differ a little.
    assert.ok(protein * 4 + fat * 9 + carbs * 3.75 <= kcal * 1.12 + 12, name);
  }
});

test('every word for a food leads to one food only', () => {
  const words = FOODS.flatMap(({ name, words }) => [name, ...words]).map((word) => word.toLowerCase());
  assert.deepEqual(words.filter((word, at) => words.indexOf(word) !== at && word !== FOODS.find(({ name }) => name.toLowerCase() === word)?.name.toLowerCase()), []);
});

test('what is in some grams of it', () => {
  const paneer = FOODS.find(({ name }) => name === 'Paneer')!;
  assert.deepEqual(inside(paneer, 200), { calories: 656, protein: 52, fat: 49, carbs: 1.8 });
});

test('what was eaten before, each once', () => {
  const food = ['Soup', 'Bread', 'soup', 'Egg'].map((name, id) => ({ name, id }));
  assert.deepEqual(eatenBefore(food).map(({ id }) => id), [3, 2, 1]);
});

test('of a meal, and for a day', () => {
  assert.deepEqual(together([{ calories: 330, protein: 62, fat: 7 }, { calories: 260, protein: 5 }, { calories: 50 }]), { calories: 640, protein: 67, fat: 7 });
  assert.deepEqual(together([{ calories: 50 }]), { calories: 50 });
  assert.deepEqual([proteinGoal(80), proteinGoal(0)], [130, 0]);
});

test('only what is known is kept with an entry', () => {
  assert.deepEqual(nutrientsOf({ protein: 0, fat: undefined, carbs: 4 }), { protein: 0, carbs: 4 });
});

test('a day of food as breakfast, lunch and dinner', () => {
  const at = (hour: number) => ({ time: new Date(2026, 11, 21, hour, 30).getTime(), hour });
  const found = mealsOf([at(8), at(10), at(13), at(19), at(1), at(3)]).map(({ name, items }) => [name, items.map(({ hour }) => hour)]);
  assert.deepEqual(found, [['Breakfast', [8, 10]], ['Lunch', [13]], ['Dinner', [19, 1, 3]]]);
  assert.deepEqual(mealsOf([at(13)]).map(({ name }) => name), ['Lunch']);
  assert.deepEqual(mealsOf([]), []);
});
