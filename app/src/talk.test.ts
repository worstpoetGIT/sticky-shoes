import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerOf, mealFrom, weighed, type Item } from './talk.ts';

const gravy: Item = { name: 'Curry gravy', grams: 150, said: false, calories: 156, protein: 1.2, fat: 13.6, carbs: 7.6, fibre: 2.2 };
const thigh: Item = { name: 'Chicken thigh', grams: 40, said: true, calories: 78.4, protein: 9.8, fat: 4.4, carbs: 0, fibre: 0 };

test('the log gets the sum of exactly what is on the list', () => {
  assert.deepEqual(mealFrom([gravy, thigh]), { name: '150 g curry gravy, 40 g chicken thigh', calories: 234, protein: 11, fat: 18, carbs: 8, fibre: 2 });
});

test('another weight by hand changes only that food, and is no guess any more', () => {
  const changed = weighed([gravy, thigh], 0, 300);
  assert.deepEqual([changed[0].calories, changed[0].said, changed[1]], [312, true, thigh]);
  assert.deepEqual(weighed([gravy, thigh], 0, 0), [thigh], 'nothing of it was eaten');
});

test('what our app understood goes along, so that a correction is about that', () => {
  assert.deepEqual(answerOf({ items: [gravy, thigh], ask: 'How much curry was it?', say: 'Got it.' }), { app: true, text: 'My list: 150 g Curry gravy (my guess), 40 g Chicken thigh. Got it. How much curry was it?' });
  assert.equal(answerOf({ items: [], ask: 'What did you eat?', say: '' }).text, 'My list: nothing yet. What did you eat?');
});
