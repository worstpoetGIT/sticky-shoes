import assert from 'node:assert/strict';
import { test } from 'node:test';
import { caloriesIn, eatenBefore, findFood, FOODS } from './foods.ts';

test('the list has every food once, with numbers that can be', () => {
  assert.equal(new Set(FOODS.map(({ name }) => name)).size, FOODS.length);
  for (const { name, kcal, grams } of FOODS) assert.ok(kcal >= 10 && kcal <= 900 && grams > 0 && grams <= 500, name);
});

test('finds by any word, and what begins with it first', () => {
  assert.deepEqual(findFood('chicken bre').map(({ name }) => name), ['Chicken breast, cooked', 'Chicken breast, raw']);
  assert.equal(findFood('rice')[0].name, 'Rice, cooked');
  assert.deepEqual([findFood(''), findFood('  '), findFood('xyz')], [[], [], []]);
});

test('200 g of chicken and 200 g of rice', () => {
  assert.equal(caloriesIn(findFood('chicken breast, cooked')[0], 200), 330);
  assert.equal(caloriesIn(findFood('rice, cooked')[0], 200), 260);
});

test('what was eaten before, each once', () => {
  const food = ['Soup', 'Bread', 'soup', 'Egg'].map((name, id) => ({ name, id }));
  assert.deepEqual(eatenBefore(food).map(({ id }) => id), [3, 2, 1]);
});
