import assert from 'node:assert/strict';
import { test } from 'node:test';
import { change, everyDay, isPlanned, menuOf, sumOf, type FoodPlan } from './menu.ts';

const egg = { name: 'Egg, 100 g', calories: 155, protein: 13 };
const rice = { name: 'Rice', calories: 234 };

test('writing a plan changes only that meal', () => {
  let plan: FoodPlan = change({}, 1, 'breakfast', { items: [egg] });
  plan = change(plan, 1, 'breakfast', { words: 'with tea' });
  plan = change(plan, 1, 'dinner', { items: [rice] });
  assert.deepEqual(plan, { 1: { breakfast: { items: [egg], words: 'with tea' }, dinner: { items: [rice] } } });
  assert.deepEqual([isPlanned(plan[1]), isPlanned(plan[2]), isPlanned({ lunch: { words: '', items: [] } })], [true, false, false]);
  assert.deepEqual([sumOf(plan[1]), sumOf({ lunch: { words: 'soup' } })], [{ calories: 389, protein: 13 }, null]);
  assert.equal(Object.keys(everyDay(plan[1])).length, 7);
});

test('what is logged is ticked off, the same food in two meals only once', () => {
  const day = { breakfast: { items: [egg] }, lunch: { words: 'salad' }, dinner: { items: [egg, rice] } };
  const at = (names: string[]) => menuOf(day, names.map((name) => ({ name }))).map(({ id, open, done }) => [id, open.length, done]);
  assert.deepEqual(at([]), [['breakfast', 1, false], ['lunch', 0, false], ['dinner', 2, false]]);
  assert.deepEqual(at(['egg, 100 g']), [['breakfast', 0, true], ['lunch', 0, false], ['dinner', 2, false]]);
  assert.deepEqual(at(['Egg, 100 g', 'Rice', 'Egg, 100 g']), [['breakfast', 0, true], ['lunch', 0, false], ['dinner', 0, true]]);
  assert.deepEqual(menuOf(undefined, []), []);
});
