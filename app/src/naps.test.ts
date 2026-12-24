import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apart, asleepIn, joined, partsOf } from './naps.ts';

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

test('what the watch calls a nap is one, also right after the night', () => {
  const [night, nap] = [{ ...slept(-1, 6), stages: [[1, 420]] as [number, number][] }, { ...slept(7, 7.5), stages: [[5, 30]] as [number, number][] }];
  assert.deepEqual(apart([night, nap]), { nights: [night], naps: [nap] });
  assert.deepEqual(apart([nap]), { nights: [], naps: [nap] });
});

test('a nap in which you woke up is one nap', () => {
  const parts = [slept(14.5, 15), slept(14, 14.25), slept(18, 18.5)];
  const [first, second] = joined(parts);
  assert.deepEqual([first.start, first.end, asleepIn(first), first.gaps.length], [parts[1].start, parts[0].end, 45, 1]);
  assert.deepEqual([asleepIn(second), second.gaps], [30, []]);
  assert.deepEqual(joined([]), []);
});

test('asleep and awake by turns', () => {
  const [first, second, third] = [slept(14, 14.25), slept(14.5, 15), slept(15.5, 16)];
  const [nap] = joined([first, second, third]);
  assert.deepEqual(partsOf(nap), [
    { start: first.start, end: first.end, awake: false },
    { start: first.end, end: second.start, awake: true },
    { start: second.start, end: second.end, awake: false },
    { start: second.end, end: third.start, awake: true },
    { start: third.start, end: third.end, awake: false },
  ]);
  assert.deepEqual(partsOf(joined([first])[0]), [{ start: first.start, end: first.end, awake: false }]);
  // Awake within one piece, as the stages of it say
  const [one] = joined([{ ...slept(14, 15), stages: [[5, 20], [4, 10], [5, 30]] }]);
  assert.deepEqual([partsOf(one).map(({ awake }) => awake), asleepIn(one)], [[false, true, false], 50]);
});
