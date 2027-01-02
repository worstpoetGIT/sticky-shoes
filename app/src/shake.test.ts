import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data } from './data';
import { mixLess, mixMore, powderAsked, scoopFrom, scoopOf, scoopsToday, scoopsTyped, shakeId, shakeWith, usualMix } from './shake.ts';
import { isShake } from './foods.ts';

const TODAY = '2026-07-02';
type Item = { id: string; day: string; name: string; calories: number; time?: number; protein?: number; scoops?: number };
const data = (food: Item[] = []) => ({ today: TODAY, food: food.map((item) => ({ time: 1, ...item })), settings: {} }) as unknown as Data;

test('every scoop counts', () => {
  const one = scoopOf(data());
  assert.deepEqual(one, { name: 'Protein shake', calories: 106, protein: 24, fat: 0, carbs: 1, fibre: 1 });
  assert.deepEqual(shakeWith(one, 2), { name: 'Protein shake, 2 scoops', calories: 212, protein: 48, fat: 0, carbs: 2, fibre: 2, scoops: 2 });
  assert.deepEqual(shakeWith(one, 1), { ...one, scoops: 1 });
});

test('the next one is like the last one, by the scoop', () => {
  const at = (day: string, item: Omit<Item, 'id' | 'day'>) => ({ id: shakeId(day), day, ...item });
  // As it was saved up to build 35, and with two scoops
  assert.equal(scoopOf(data([at('2026-07-01', { name: 'Protein shake', calories: 106, protein: 23 })])).protein, 24);
  assert.deepEqual(scoopOf(data([at('2026-07-01', { name: 'Protein shake, 2 scoops', calories: 212, protein: 48, scoops: 2 })])), { name: 'Protein shake', calories: 106, protein: 24 });
  // Corrected in the log, with an odd number: up and down again, and it is still the same
  const own = scoopOf(data([at('2026-07-01', { name: 'Shake with milk, 2 scoops', calories: 301, protein: 51, scoops: 2 })]));
  assert.equal(own.name, 'Shake with milk');
  assert.deepEqual([shakeWith(own, 2).calories, shakeWith(own, 2).protein], [301, 51]);
});

test('it is never counted twice', () => {
  assert.equal(scoopsToday(data()), 0);
  assert.equal(scoopsToday(data([{ id: shakeId(TODAY), day: TODAY, name: 'Protein shake', calories: 106 }])), 1);
  assert.equal(scoopsToday(data([{ id: shakeId(TODAY), day: TODAY, name: 'Protein shake, 3 scoops', calories: 318, scoops: 3 }])), 3);
  assert.equal(scoopsToday(data([{ id: 'x', day: TODAY, name: '1 scoop whey with milk', calories: 200 }])), null);
  assert.equal(scoopsToday(data([{ id: 'x', day: TODAY, name: 'Protein shake with banana', calories: 300 }])), null);
  assert.equal(scoopsToday(data([{ id: 'x', day: TODAY, name: 'Protein bar', calories: 200 }])), 0);
  assert.equal(scoopsToday(data([{ id: shakeId('2026-07-01'), day: '2026-07-01', name: 'Protein shake', calories: 106 }])), 0, 'yesterday');
});

test('a scoop of one’s own powder', () => {
  const having = (scoop: { calories: number; protein: number }, food: Item[] = []) => { const all = data(food); return { ...all, settings: { ...all.settings, scoop } } as Data; };
  const one = scoopOf(having({ calories: 120, protein: 22.5 }));
  assert.deepEqual(one, { name: 'Protein shake', calories: 120, protein: 22.5 });
  assert.deepEqual(shakeWith(one, 2), { name: 'Protein shake, 2 scoops', calories: 240, protein: 45, scoops: 2 });
  assert.equal(scoopOf(having({ calories: 120, protein: 22 }, [{ id: shakeId(TODAY), day: TODAY, name: 'Protein shake', calories: 106, protein: 24, scoops: 1 }])).calories, 120, 'what was set counts, not the last one');
  assert.equal(scoopOf(having({ calories: 106, protein: 24 })).fibre, 1);
});

test('what is a shake, and what is a meal with protein in it', () => {
  const is = (name: string, id = 'x') => isShake({ id, name });
  for (const name of ['Protein shake', 'protein shake with banana', 'Whey', 'Whey protein', '2 scoops of whey', '30 g whey protein', 'Protein powder with milk', 'Protein shake, 3 scoops']) assert.ok(is(name), name);
  for (const name of ['Oats with protein powder', 'Protein bar', 'Chicken', 'Protein pancakes', 'Whey pancakes', 'Protein shake and two bananas with oats']) assert.ok(!is(name), name);
  assert.ok(is('Shake with milk', shakeId(TODAY)), 'the button, whatever it is called');
});

test('the scoops of a shake in words', () => {
  assert.deepEqual(['Whey', '2 scoops of whey', '1 scoop whey protein', 'Protein shake, 3 scoops', '30 g whey protein', 'Protein shake with banana', 'Protein bar'].map(scoopsTyped), [1, 2, 1, 3, null, null, null]);
});

test('the powder of a brand: asked once, then only sums, and never a meal', () => {
  assert.equal(powderAsked('Brand X Vanilla'), '1 scoop of Brand X Vanilla, protein powder, by its label, with water only');
  const scoop = scoopFrom('Brand X Vanilla', { likely: 118.4, protein: 22.46, fat: 1.83, carbs: 2.5, fibre: 0.3 });
  assert.deepEqual(scoop, { name: 'Brand X Vanilla', calories: 118, protein: 22.5, fat: 1.8, carbs: 2.5, fibre: 0.3 });
  assert.ok(!('fibre' in scoopFrom('X', { likely: 1, protein: 1 })));
  const all = data();
  const two = shakeWith(scoopOf({ ...all, settings: { ...all.settings, scoop } } as Data), 2);
  assert.deepEqual(two, { name: 'Brand X Vanilla, 2 scoops', calories: 236, protein: 45, fat: 4, carbs: 5, fibre: 1, scoops: 2 });
  assert.ok(isShake({ id: shakeId(TODAY), name: two.name }));
});

test('what a label says stays with the powder, and only the food goes into the log', () => {
  const all = data();
  const scoop = { name: 'Brand X Vanilla', grams: 31, calories: 121, protein: 23.5, fibre: 0.4, sugar: 1, more: [{ name: 'Creatine', amount: '3 g' }], usual: { scoops: 2, ml: 400 } };
  const own = { ...all, settings: { ...all.settings, scoop } } as Data;
  assert.deepEqual(scoopOf(own), { name: 'Brand X Vanilla', calories: 121, protein: 23.5, fibre: 0.4, sugar: 1 });
  assert.deepEqual(shakeWith(scoopOf(own), 2), { name: 'Brand X Vanilla, 2 scoops', calories: 242, protein: 47, fibre: 1, sugar: 2, scoops: 2 });
  assert.deepEqual([usualMix(own), usualMix(all)], [{ scoops: 2, ml: 400 }, { scoops: 1, ml: 300 }]);
});

test('several shakes in a day, and the last one can be taken back', () => {
  const first = mixMore(undefined, { scoops: 2, time: 1, ml: 400, water: 'a' })!;
  const second = mixMore(first, { scoops: 1, time: 2 })!;
  assert.deepEqual([first.scoops, second.scoops, second.mixed.length], [2, 3, 2]);
  assert.deepEqual(mixLess(second), { scoops: 2, mixed: first.mixed });
  assert.deepEqual(mixLess(first), { scoops: 0, mixed: [], water: 'a' }, 'with its water');
  assert.equal(mixMore({ scoops: 9 }, { scoops: 1, time: 3 }), null, 'a slip of the finger');
  // Logged with an older version
  assert.deepEqual([mixMore({}, { scoops: 1, time: 1 })!.scoops, mixLess({ scoops: 2 }).scoops, mixLess({}).scoops], [2, 1, 0]);
});
