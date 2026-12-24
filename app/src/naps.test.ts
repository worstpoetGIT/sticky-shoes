import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart } from './naps.ts';

/** From and to in hours of the 5th of March, the evening before is negative */
const slept = (from: number, to: number, day = '2026-03-05') => {
  const at = (hours: number) => new Date(2026, 2, 5, 0, hours * 60).getTime() / 1000;
  return { day, start: at(from), end: at(to), asleep: (to - from) * 60 };
};

test('a nap in the afternoon is not the night', () => {
  const [night, nap] = [slept(-0.5, 7), slept(14, 14.5)];
  assert.deepEqual(apart([night, nap]), { nights: [night], naps: [nap] });
  assert.deepEqual(apart([nap, night]), { nights: [night], naps: [nap] });
});

test('up for a while in the night: both parts are the night', () => {
  const [first, second, third] = [slept(-1, 2), slept(3, 6), slept(7, 7.5)];
  assert.deepEqual(apart([first, second, third]).naps, []);
});

test('asleep again long after getting up is a nap', () => {
  const [night, late] = [slept(-1, 6), slept(9.5, 10.5)];
  assert.deepEqual(apart([night, late]).naps, [late]);
});

test('only a nap that day: the night is not known', () => {
  const nap = slept(15, 16);
  assert.deepEqual(apart([nap]), { nights: [], naps: [nap] });
});

test('a short night is a night, and so is a long sleep after a night shift', () => {
  assert.equal(apart([slept(3, 5)]).nights.length, 1);
  assert.equal(apart([slept(9.5, 16)]).nights.length, 1);
});

test('every day by itself', () => {
  const all = [slept(-1, 7), slept(23, 30, '2026-03-06'), slept(38, 38.5, '2026-03-06')];
  const { nights, naps } = apart(all);
  assert.deepEqual([nights.length, naps.length], [2, 1]);
  assert.deepEqual(apart([]), { nights: [], naps: [] });
});
