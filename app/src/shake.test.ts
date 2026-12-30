import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data } from './data';
import { hadShake, scoopOf, wantsShake, shakeId } from './shake.ts';

const TODAY = '2026-07-02';
type Item = { id: string; day: string; name: string; calories: number; time?: number; protein?: number };
const data = (food: Item[] = [], look = 'Lean and muscular') => ({ today: TODAY, food: food.map((item) => ({ time: 1, ...item })), settings: { coach: { look } } }) as unknown as Data;

test('a scoop out of our table, and after that the same as the last one', () => {
  assert.deepEqual(scoopOf(data()), { name: 'Protein shake', calories: 106, protein: 23, fat: 0, carbs: 1, fibre: 1 });
  const before = [{ id: shakeId('2026-06-30'), day: '2026-06-30', name: 'Protein shake', calories: 106, protein: 23 }, { id: shakeId('2026-07-01'), day: '2026-07-01', name: 'Shake with milk', calories: 240, protein: 48, time: 2 }];
  assert.deepEqual(scoopOf(data(before)), { name: 'Shake with milk', calories: 240, protein: 48 });
});

test('it is never counted twice', () => {
  assert.equal(hadShake(data()), null);
  assert.equal(hadShake(data([{ id: shakeId(TODAY), day: TODAY, name: 'Protein shake', calories: 106 }])), 'tick');
  assert.equal(hadShake(data([{ id: 'x', day: TODAY, name: '1 scoop whey with milk', calories: 200 }])), 'log');
  assert.equal(hadShake(data([{ id: 'x', day: TODAY, name: 'Protein shake with banana', calories: 300 }])), 'log');
  assert.equal(hadShake(data([{ id: 'x', day: TODAY, name: 'Protein bar', calories: 200 }])), null);
  assert.equal(hadShake(data([{ id: shakeId('2026-07-01'), day: '2026-07-01', name: 'Protein shake', calories: 106 }])), null, 'yesterday');
});

test('only for whoever wants it', () => {
  assert.deepEqual([wantsShake(data()), wantsShake(data([], 'Fit and healthy')), wantsShake(data([{ id: shakeId('2026-07-01'), day: '2026-07-01', name: 'Protein shake', calories: 106 }], 'Fit and healthy'))], [true, false, true]);
});
