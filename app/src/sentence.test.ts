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

test('gravy is no bowl of meat, and the meat in a curry counts once', () => {
  const gravy = 'Curry gravy, without meat';
  for (const text of ['gravy with 30 grams of chicken', 'chicken curry gravy with 30 g of chicken', 'chicken gravy with 30g chicken', 'chicken curry with 30 grams of chicken', 'curry gravy with 30 g chicken', 'only gravy of chicken curry with 30 g chicken'])
    assert.deepEqual(read(text), [`${gravy} ~150`, 'Chicken breast, cooked 30'], text);
  assert.ok(mealOf(partsOf('gravy with 30 grams of chicken')).protein! < 15);
  all({
    'a bowl of chicken curry': ['Chicken curry ~250'],
    // However it is said: a lot of curry, and only so much chicken
    'chicken curry with 30 grams of chicken thighs': [`${gravy} ~150`, 'Chicken thigh, cooked 30'],
    'chicken curry 30 grams of chicken thighs': [`${gravy} ~150`, 'Chicken thigh, cooked 30'],
    'chicken curry of 30 grams of chicken thighs': [`${gravy} ~150`, 'Chicken thigh, cooked 30'],
    'chicken curry 30g chicken thighs': [`${gravy} ~150`, 'Chicken thigh, cooked 30'],
    '2 bananas, 200g of rice with cucumber and with chicken curry of 40 grams of chicken thighs': ['Banana ~200', 'Rice, cooked 200', 'Cucumber ~100', `${gravy} ~150`, 'Chicken thigh, cooked 40'],
    'chicken curry 250 g, chicken thighs': ['Chicken curry 250', 'Chicken thigh, cooked ~120'],
    'mutton curry 200 g chicken 100 g': ['Lamb curry 200', 'Chicken breast, cooked 100'],
    '250 g chicken curry with 50 g chicken': [`${gravy} 200`, 'Chicken breast, cooked 50'],
    // Next to it, and not in it
    'chicken curry, 100 g chicken breast': ['Chicken curry ~250', 'Chicken breast, cooked 100'],
    'chicken curry with rice': ['Chicken curry ~250', 'Rice, cooked ~180'],
    'mutton curry with 80 g rice': ['Lamb curry ~250', 'Rice, cooked 80'],
  });
});

test('so much meat in a curry, however somebody says it', () => {
  const ways = [
    'chicken curry which has 40g of chicken thighs',
    'chicken curry that has 40 g chicken thighs',
    'chicken curry which had only 40g of chicken thighs',
    'chicken curry which contains 40 grams of chicken thighs',
    'chicken curry containing about 40 g of chicken thighs',
    'chicken curry, which has 40g of chicken thighs',
    'chicken curry (40 g of chicken thighs)',
    'chicken curry with just 40g chicken thighs in it',
    'chicken curry and it has 40g of chicken thighs',
    'chicken curry, 40g of chicken thighs in it',
    'chicken curry where the chicken is 40g',
    'chicken curry made with 40g of chicken thighs',
    'chicken curry made from 40g chicken thighs',
    'chicken curry but only 40g of chicken thighs',
    'chicken curry having 40g of chicken thighs',
    'chicken curry in which there is 40g of chicken thighs',
    'chicken curry including 40g chicken thighs',
    'chicken gravy which has 40g of chicken thighs',
    'gravy which has 40g of chicken thighs',
    '40g of chicken thighs in chicken curry',
    '40 g chicken thighs in curry',
    '40g of chicken thighs with chicken curry',
    '40g chicken thighs with gravy',
    'chicken curry with 2 pieces of chicken',
    'a bowl of chicken curry which has 40g of chicken thighs',
    '400 g of chicken curry which has 40g of chicken thighs',
    'chicken thighs curry with 40g chicken',
    'mutton curry which has 60g of mutton',
    'fish curry which has 80g of fish',
    'egg curry which has 2 eggs',
    'chicken masala which has 40g of chicken thighs',
    'chicken curry. it has 40g of chicken thighs',
  ];
  for (const text of ways) {
    const parts = partsOf(text);
    assert.deepEqual([parts.length, parts.filter(({ dish }) => dish?.name === 'Curry gravy, without meat').length], [2, 1], `${text}: ${read(text)}`);
    const meat = parts.find(({ dish }) => dish?.name !== 'Curry gravy, without meat')!;
    assert.ok(/^(Chicken|Lamb|White fish|Egg)/.test(meat.dish!.name) && meat.grams <= 100, `${text}: ${read(text)}`);
    assert.ok(mealOf(parts).protein! < 32, text);
  }
  assert.deepEqual(read('chicken biryani which has 50g of chicken'), ['Rice, cooked ~300', 'Chicken breast, cooked 50']);
  // Two foods next to each other stay two
  assert.deepEqual(read('grilled chicken 150 g, chicken curry 200 g'), ['Chicken breast, cooked 150', 'Chicken curry 200']);
  assert.deepEqual(read('chicken curry and 100 g grilled chicken'), ['Chicken curry ~250', 'Chicken breast, cooked 100']);
});

test('a very long text is read in a moment', () => {
  for (const text of ['chicken curry '.repeat(400), `curry ${'( '.repeat(3000)}`, `curry ${'which has only '.repeat(700)}`, `curry${' '.repeat(9000)}x`]) {
    const begin = performance.now();
    partsOf(text);
    assert.ok(performance.now() - begin < 1500, `${text.slice(0, 20)}: ${Math.round(performance.now() - begin)} ms`);
  }
});
