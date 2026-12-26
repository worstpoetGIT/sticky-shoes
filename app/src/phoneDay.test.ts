import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart } from './calc.ts';
import { phoneDay, type Walked } from './phoneDay.ts';

const DAY = '2026-05-04';
const at = (hour: number, minute = 0) => dayStart(DAY).getTime() / 1000 + hour * 3600 + minute * 60;
const walk = (hour: number, minutes: number, steps = 110, metres = 80): Walked[] => Array.from({ length: minutes }, (_, minute) => [at(hour, minute), steps, metres]);

test('a walk: calories from weight and metres, exercise when it was brisk', () => {
  const day = phoneDay(DAY, [...walk(9, 30), ...walk(14, 5, 40, 25)], [], 70, at(20));
  // 2.525 km of walking for 70 kg
  assert.deepEqual([day.calories, day.exercise, day.stand, day.minutes.length], [97, 30, 2, 35]);
  assert.equal(phoneDay(DAY, walk(9, 10, 160, 170), [], 70, at(20)).calories, 113, 'running costs more');
  assert.equal(phoneDay(DAY, walk(9, 10), [], 0, at(20)).calories, null, 'nobody knows without a weight');
});

test('a workout counts once, also when the phone counted steps in it', () => {
  const run = { time: at(9) * 1000, minutes: 30, calories: 300, spans: [[at(9), at(9, 30)]] as [number, number][] };
  const day = phoneDay(DAY, [...walk(9, 30, 160, 170), ...walk(12, 10)], [run], 70, at(20));
  assert.deepEqual([day.calories, day.exercise], [331, 40]);
  // Lifting has no steps, but it is exercise
  const lift = phoneDay(DAY, [], [{ time: at(18) * 1000, end: at(19) * 1000, minutes: 60, calories: 210 }], 70, at(20));
  assert.deepEqual([lift.calories, lift.exercise, lift.minutes[0].slice(0, 3)], [210, 60, [1080, null, 3.5]]);
});

test('only what is of this day, and only until now', () => {
  const night = { time: at(-1) * 1000, minutes: 120, calories: 240, spans: [[at(-1), at(1)]] as [number, number][] };
  assert.deepEqual(phoneDay(DAY, [[at(-1), 100, 70], [at(24), 100, 70]], [night], 70, at(20)).calories, 120);
  assert.equal(phoneDay(DAY, walk(9, 30), [], 70, at(9, 10)).minutes.length, 10);
  assert.deepEqual(phoneDay(DAY, [], [], 70, at(20)), { minutes: [], calories: null, exercise: null, stand: null });
});
