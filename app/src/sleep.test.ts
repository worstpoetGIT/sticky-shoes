import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Night } from './data';
import { placeIn, reviewOf } from './sleep.ts';

const night = (stages: [number, number][], more: Partial<Night> = {}): Night => ({
  day: '2026-01-02', start: 0, end: 0, stages, asleep: stages.filter(([kind]) => kind !== 4).reduce((sum, [, minutes]) => sum + minutes, 0),
  score: 80, heart: 60, oxygen: 96, breaths: 14, hrv: 50, ...more,
});

test('one night is as the watch shows it: awake before falling asleep does not count', () => {
  const review = reviewOf([[night([[4, 5], [1, 100], [4, 9], [3, 90], [4, 8], [2, 60], [4, 3], [1, 40]], { ranges: { heart: [55, 66], oxygen: null, breaths: null, hrv: [40, 70] }, breathing: 1 })]])!;
  assert.deepEqual(review.woke, { count: 3, minutes: 20 });
  assert.deepEqual([review.asleep, review.minutes([3]), review.minutes([1, 5]), review.minutes([2])], [290, 90, 140, 60]);
  assert.deepEqual([review.body.heart, review.ranges.heart, review.breathing], [60, [55, 66], 1]);
});

test('of more nights the average, without days that have none and without ranges', () => {
  const review = reviewOf([[night([[1, 300], [3, 60]])], [], [night([[1, 200], [3, 100]], { heart: 64, hrv: null })]])!;
  assert.deepEqual([review.nights, review.asleep, review.minutes([3]), review.body.heart, review.body.hrv], [2, 330, 80, 62, 50]);
  assert.deepEqual([review.ranges, review.breathing], [{}, null]);
});

test('a night in two parts is one, measured in the longer one', () => {
  const review = reviewOf([[night([[1, 60]], { heart: 70 }), night([[1, 200], [2, 50]], { heart: 58 })]])!;
  assert.deepEqual([review.nights, review.asleep, review.body.heart], [1, 310, 58]);
  assert.equal(reviewOf([[], []]), null);
});

test('in words where it lies', () => {
  assert.equal(placeIn(64, [56, 67]), 'within your range\n56–67');
  assert.equal(placeIn(67, [56, 67]), 'within your range\n56–67');
  assert.equal(placeIn(70, [56, 67]), 'above your range\n56–67');
  assert.equal(placeIn(30, [37, 71]), 'below your range\n37–71');
  assert.equal(placeIn(30, null), '');
});
