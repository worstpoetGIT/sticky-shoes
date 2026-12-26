import assert from 'node:assert/strict';
import { test } from 'node:test';
import { phaseName, scaleOf, windName } from './stats.ts';

test('the scale has round numbers and holds everything', () => {
  assert.deepEqual(scaleOf([5, 9]), [4, 6, 8, 10]);
  assert.deepEqual(scaleOf([0, 100], 0, 100), [0, 50, 100]);
  assert.deepEqual(scaleOf([0, 0.4], 0, 3), [0, 1, 2, 3]);
  assert.deepEqual(scaleOf([null, null]), [0, 1]);
  for (const [low, high] of [[-12, 3], [998, 1031], [0, 74], [7, 7]]) {
    const marks = scaleOf([low, high]);
    assert.ok(marks[0] <= low && marks[marks.length - 1] >= high && marks.length <= 6, String(marks));
    assert.ok(marks.every(Number.isInteger));
  }
});

test('winds and moons by their names', () => {
  assert.deepEqual([0, 248, 349, 360, -90].map(windName), ['N', 'WSW', 'N', 'N', 'W']);
  const moon = (lit: number, growing: boolean) => phaseName({ lit, growing, rise: null, set: null, full: 0, fresh: 0 });
  assert.deepEqual([moon(0.92, false), moon(0.3, true), moon(0.5, true), moon(1, true), moon(0, false)], ['WANING GIBBOUS', 'WAXING CRESCENT', 'FIRST QUARTER', 'FULL MOON', 'NEW MOON']);
});
