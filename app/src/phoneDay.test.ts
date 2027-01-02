import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, hoursStood } from './calc.ts';
import { phoneDay, withMetres, type Walked } from './phoneDay.ts';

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

test('an hour with a workout is an hour stood, also with the phone on the bench', () => {
  const gym = { time: at(18, 30) * 1000, end: at(19, 30) * 1000, minutes: 60, calories: 210 };
  const day = phoneDay(DAY, walk(9, 5), [gym], 70, at(22));
  assert.equal(day.stand, 3);
  const hours = hoursStood(day.minutes, true);
  assert.deepEqual([hours[9], hours[10], hours[18], hours[19], hours[20]], [1, null, 1, 1, null], 'the chart says the same');
  assert.equal(hoursStood(day.minutes)[18], null, 'with a watch only steps count, as before');
  // Steps in the same hour do not make two of it
  assert.equal(phoneDay(DAY, walk(18, 5), [gym], 70, at(22)).stand, 2);
});

test('only what is of this day, and only until now', () => {
  const night = { time: at(-1) * 1000, minutes: 120, calories: 240, spans: [[at(-1), at(1)]] as [number, number][] };
  assert.deepEqual(phoneDay(DAY, [[at(-1), 100, 70], [at(24), 100, 70]], [night], 70, at(20)).calories, 120);
  assert.equal(phoneDay(DAY, walk(9, 30), [], 70, at(9, 10)).minutes.length, 10);
  assert.deepEqual(phoneDay(DAY, [], [], 70, at(20)), { minutes: [], calories: null, exercise: null, stand: null });
});

test('steps without metres, as some Android phones count them, are worth calories too', () => {
  const minutes = [...walk(9, 30, 110, 0), ...walk(18, 10, 160, 0)];
  const counted = { steps: 4900, metres: 0, minutes };
  const found = withMetres(counted, 175);
  // 30 minutes of walking at 4.8 km an hour, and 10 of running at 9.2
  assert.deepEqual([Math.round(found.metres), Math.round(found.minutes[0][2]), Math.round(found.minutes[30][2])], [3931, 80, 154]);
  assert.deepEqual([phoneDay(DAY, minutes, [], 70, at(20)).calories, phoneDay(DAY, found.minutes, [], 70, at(20)).calories], [0, 194]);
  // What the phone measured stays, and without a height nobody knows
  const measured = { ...counted, metres: 3000, minutes: walk(9, 30) };
  assert.equal(withMetres(measured, 175), measured);
  assert.equal(withMetres(counted, 0), counted);
});
