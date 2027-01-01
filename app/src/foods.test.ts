import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allFoods, eatenAt, FOODS, inside, mealAt, mealNow, mealsIn, mealsOf, nutrientsOf, proteinGoal, together } from './foods.ts';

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
  assert.deepEqual(inside(paneer, 200), { calories: 656, protein: 52, fat: 49, carbs: 1.8, fibre: 0 });
});

test('of a meal, and for a day', () => {
  assert.deepEqual(together([{ calories: 330, protein: 62, fat: 7 }, { calories: 260, protein: 5 }, { calories: 50 }]), { calories: 640, protein: 67, fat: 7 });
  assert.deepEqual(together([{ calories: 50 }]), { calories: 50 });
  assert.deepEqual([proteinGoal(80), proteinGoal(0)], [130, 0]);
});

test('only what is known is kept with an entry', () => {
  assert.deepEqual(nutrientsOf({ protein: 0, fat: undefined, carbs: 4 }), { protein: 0, carbs: 4 });
});

const TIMES = { breakfast: 8 * 60, lunch: 13 * 60 + 45, dinner: 19 * 60 };
test('which meal it is goes by the times of the notifications', () => {
  const at = (hour: number, minute = 0) => mealAt(hour * 60 + minute, TIMES);
  assert.deepEqual([at(4), at(8), at(12, 14), at(12, 15), at(13, 45), at(17, 29), at(17, 30), at(23, 59), at(1), at(3, 59)], ['breakfast', 'breakfast', 'breakfast', 'lunch', 'lunch', 'lunch', 'dinner', 'dinner', 'dinner', 'dinner']);
  assert.equal(mealAt(14 * 60, { ...TIMES, lunch: 16 * 60 }), 'breakfast', 'a late lunch');
});

test('a day of food as breakfast, lunch and dinner', () => {
  const at = (hour: number) => ({ time: new Date(2026, 11, 21, hour, 30).getTime(), hour });
  const found = mealsOf([at(8), at(10), at(13), at(19), at(1), at(3)], TIMES).map(({ name, items }) => [name, items.map(({ hour }) => hour)]);
  assert.deepEqual(found, [['breakfast', [8, 10]], ['lunch', [13]], ['dinner', [19, 1, 3]]]);
  assert.deepEqual(mealsOf([], TIMES), []);
});

test('a meal is what somebody says it was, else what the clock says', () => {
  const at = (hour: number, meal?: 'breakfast' | 'brunch' | 'lunch' | 'dinner') => ({ time: new Date(2031, 4, 8, hour, 30).getTime(), ...(meal && { meal }) });
  const day = [at(8), at(11, 'brunch'), at(12), at(15), at(19), at(13, 'breakfast')];
  assert.deepEqual(day.map(mealsIn(day, TIMES)), ['breakfast', 'brunch', 'brunch', 'lunch', 'dinner', 'breakfast']);
  assert.equal(mealNow([], at(12).time, TIMES), 'lunch');
  assert.equal(mealNow([at(11, 'brunch')], at(12).time, TIMES), 'brunch', 'nobody has lunch after a brunch');
  assert.equal(mealNow([at(11, 'brunch')], at(19).time, TIMES), 'dinner');
});

test('a breakfast that is written down at noon was eaten in the morning', () => {
  const at = (hour: number, minute = 0) => new Date(2031, 4, 8, hour, minute).getTime();
  assert.equal(eatenAt('breakfast', at(13, 5), TIMES), at(0) + TIMES.breakfast * 60_000);
  assert.equal(eatenAt('breakfast', at(9), TIMES), at(9), 'right on time');
  assert.equal(eatenAt('brunch', at(12, 40), TIMES), at(12, 40), 'a late brunch');
  assert.equal(eatenAt('lunch', at(21), TIMES), at(0) + TIMES.lunch * 60_000);
  assert.ok(eatenAt('dinner', at(12), TIMES) <= at(12), 'nothing is eaten in the future');
});
