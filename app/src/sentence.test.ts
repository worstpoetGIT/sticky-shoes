import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FOODS } from './foods.ts';
import { inWords, mealOf, needsNobody, partsOf } from './sentence.ts';

/** "~" in front of grams that were not said */
const read = (text: string, typing = false) => partsOf(text, typing).map(({ dish, grams, about }) => `${dish?.name ?? '?'} ${about ? '~' : ''}${grams}`);
const all = (cases: Record<string, string[]>) => {
  for (const [text, parts] of Object.entries(cases)) assert.deepEqual(read(text), parts, text);
};

test('a third of a potato and 150 grams of tofu', () => {
  const lunch = ['Potato, boiled ~57', 'Tofu 150'];
  all({
    'today for lunch I had a 1/3rd of a potato boiled with 150 grams of tofu': lunch,
    '1/3 potato, boiled, 150g tofu': lunch,
    '⅓ boiled potato + tofu 150 g': lunch,
    'a third of a potato and 150 g tofu': lunch,
  });
  assert.deepEqual(mealOf(partsOf('1/3 potato, boiled, 150g tofu')), { calories: 265, protein: 27, fat: 13, carbs: 11, fibre: 4 });
  // One letter wrong
  assert.deepEqual(read('100 g panner'), ['Paneer 100']);
});

test('how much: counted, weighed, or as one takes it', () => {
  all({
    '2 rotis with dal and a bowl of curd': ['Chapati ~90', 'Dal ~200', 'Yogurt ~150'],
    'one and a half chapatis': ['Chapati ~68'],
    'half an avocado on toast': ['Avocado ~73', 'Toast ~30'],
    'rice 200g paneer 100g': ['Rice, cooked 200', 'Paneer 100'],
    'rice 200, paneer 100': ['Rice, cooked 200', 'Paneer 100'],
    '10 almonds': ['Almonds ~12'],
    '2 tbsp peanut butter': ['Peanut butter ~40'],
    'toast 2 slices, poha 1 bowl': ['Toast ~60', 'Poha ~200'],
    'bowl of 170ml of granola with 200 ml low fat milk': ['Granola ~77', 'Milk, low fat 200'],
    '1 cup oats with 250ml milk': ['Oats, dry ~80', 'Milk, whole 250'],
    'half a tin of chickpeas': ['Chickpeas, cooked ~120'],
    '1.5 litre milk': ['Milk, whole 1500'],
    'a small bowl of rice': ['Rice, cooked ~150'],
    'a pizza': ['Pizza ~350'],
    '2 slices of pizza': ['Pizza ~220'],
    'omelette with 3 eggs': ['Egg omelette ~180'],
  });
});

test('two foods in one breath, and one that has two words', () => {
  all({
    'dal rice with curd': ['Dal ~200', 'Rice, cooked ~180', 'Yogurt ~150'],
    'a cup of tea with milk': ['Tea, with milk ~200'],
    'porridge with milk and a banana': ['Porridge, with milk ~250', 'Banana ~100'],
    'curd rice': ['Curd rice ~250'],
    'a glass of water': [],
    'chicken with salt and pepper': ['Chicken breast, cooked ~120'],
  });
});

test('what it does not know it says', () => {
  all({ 'lamb shank 300g': ['? 300'], xyzzy: ['? ~100'], '': [] });
  // Of a "ham sandwich" the sandwich counts, and not only the ham
  all({ 'ham sandwich': ['Ham sandwich ~160'] });
  assert.deepEqual(partsOf('caesar salad')[0].missed, ['caesar']);
  assert.deepEqual(partsOf('chicken biryani')[0].missed, []);
  assert.deepEqual(mealOf(partsOf('xyzzy and 100 g paneer')).calories, 328);
});

test('every food is found by its name and by all of its other names, finished or being typed', () => {
  for (const dish of FOODS) {
    for (const name of [dish.name, ...dish.words])
      for (const typing of [false, true]) assert.deepEqual(partsOf(name, typing).map((part) => part.dish?.name), [dish.name], `${name} ${typing}`);
    const [part] = partsOf(`150 g ${dish.name.toLowerCase().replace(/,/g, '')}`);
    assert.deepEqual([part.dish, part.grams, part.about], [dish, 150, false]);
  }
});

test('while the last word is being typed', () => {
  assert.deepEqual([read('200 g pan', true), read('2 idl', true)], [['Paneer 200'], ['Idli ~90']]);
});

test('what was changed by hand is written so that it reads the same again', () => {
  const parts = partsOf('1/3 potato boiled, 150 g tofu');
  assert.equal(inWords(parts), '57 g potato boiled, 150 g tofu');
  assert.deepEqual(partsOf(inWords(parts)).map(({ dish, grams }) => [dish, grams]), parts.map(({ dish, grams }) => [dish, grams]));
});

test('where it is from is not a food', () => {
  all({
    'chicken biryani from a takeaway, 400 g': ['Chicken biryani 400'],
    'a pizza from the takeaway': ['Pizza ~350'],
  });
});

test('nobody is asked about what the phone knows', () => {
  const free = (text: string) => needsNobody(text, partsOf(text));
  for (const text of ['200 g rice', '2 eggs', '2 bananas and 150 g paneer']) assert.ok(free(text), text);
  for (const text of ['rice', 'a bowl of dal', '200 g dal makhani special', '2 eggs and something else', 'chicken biryani from a takeaway, 400 g', '']) assert.ok(!free(text), text);
});
