import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data } from './data';
import { scoopOf, scoopsToday, shakeId, shakeWith, wantsShake } from './shake.ts';

const TODAY = '2026-07-02';
type Item = { id: string; day: string; name: string; calories: number; time?: number; protein?: number; scoops?: number };
const data = (food: Item[] = [], look = 'Lean and muscular') => ({ today: TODAY, food: food.map((item) => ({ time: 1, ...item })), settings: { coach: { look } } }) as unknown as Data;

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

test('only for whoever wants it', () => {
  assert.deepEqual([wantsShake(data()), wantsShake(data([], 'Fit and healthy')), wantsShake(data([{ id: shakeId('2026-07-01'), day: '2026-07-01', name: 'Protein shake', calories: 106 }], 'Fit and healthy'))], [true, false, true]);
});
