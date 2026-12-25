import assert from 'node:assert/strict';
import test from 'node:test';
import { thinned, zonesOf } from './zones.ts';

test('time in every zone, and none below the first', () => {
  // 40 years: the highest is 180
  const { seconds, starts } = zonesOf([80, 90, 107, 108, 126, 144, 162, 200], 800, 40)!;
  assert.deepEqual(starts, [90, 108, 126, 144, 162]);
  assert.deepEqual(seconds, [200, 100, 100, 100, 200]);
});

test('nothing is made up', () => {
  assert.equal(zonesOf([100, 110, 120], 600, null), null);
  assert.equal(zonesOf([100, 0], 600, 40), null);
  assert.equal(zonesOf([100, 110, 120], 0, 40), null);
});

test('a long workout is kept short', () => {
  const beats = Array.from({ length: 7200 }, (_, at) => 100 + (at % 2) * 10);
  const short = thinned(beats);
  assert.ok(short.length <= 1500 && short.every((beat) => beat === 104 || beat === 105 || beat === 106), String(short.length));
  assert.deepEqual(thinned([1, 2]), [1, 2]);
});
