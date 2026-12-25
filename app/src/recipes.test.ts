import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eat, merge, search, type Change } from './recipes.ts';

const pulao = (scope = 'u:1', more = {}): Change => ({
  scope, id: 'a', kind: 'recipe', deleted: false,
  data: { saved_at: 5, stomachs: 2, recipe: { title: ' One-pot chicken pulao ', base_servings: 4, servings_estimated: true, nutrition: { per_serving: { kcal: 612, protein_g: 38.4 } }, ...more } },
});

test('one serving is what Yum Yum shows for one stomach, however many are cooked for', () => {
  const [recipe] = merge([], [pulao()]);
  assert.deepEqual(recipe, { id: 'a', scope: 'u:1', name: 'One-pot chicken pulao', calories: 612, protein: 38, saved: 5 });
  assert.deepEqual(eat(recipe, '1'), { name: 'One-pot chicken pulao', calories: 612, protein: 38 });
  assert.deepEqual(eat(recipe, '1½'), { name: 'One-pot chicken pulao, 1½ servings', calories: 918, protein: 57 });
  assert.deepEqual(eat(recipe, '½'), { name: 'One-pot chicken pulao, ½ serving', calories: 306, protein: 19 });
});

test('a recipe without calories is there, but nothing is invented for it', () => {
  const [recipe] = merge([], [pulao('u:1', { nutrition: null })]);
  assert.equal(recipe.calories, undefined);
  assert.equal(eat(recipe, '1'), null);
});

test('shared with the family it moves, and is not there twice', () => {
  const known = merge([], [pulao()]);
  const moved = merge(known, [pulao('h:9'), { ...pulao(), deleted: true, data: null }]);
  assert.deepEqual(moved.map(({ scope }) => scope), ['h:9']);
  assert.deepEqual(merge(moved, [], ['h:9']), []);
});

test('only recipes, the newest first, and broken ones are left out', () => {
  const later = { ...pulao(), id: 'b', data: { saved_at: 9, recipe: { title: 'Dal' } } };
  const all = merge([], [pulao(), later, { ...pulao(), id: 'c', kind: 'shop_item' }, { ...pulao(), id: 'd', data: {} }]);
  assert.deepEqual(all.map(({ name }) => name), ['Dal', 'One-pot chicken pulao']);
  assert.deepEqual(search(all, 'PULAO one').map(({ id }) => id), ['a']);
  assert.equal(search(all, ' ').length, 2);
});
