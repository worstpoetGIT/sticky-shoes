import assert from 'node:assert/strict';
import { test } from 'node:test';
import { against, bestOf, doneBefore, EXERCISES, findExercise, lastTime, records, setText, volumeOf, type Lifts } from './lifts.ts';

const day = (id: string, ...sets: [string, number, number][]): Lifts => ({ day: id, sets: sets.map(([exercise, kg, reps], time) => ({ exercise, kg, reps, time })) });
const LIFTS = [
  day('2026-01-05', ['Squat', 60, 8], ['Squat', 60, 7], ['Pull-up', 0, 6]),
  day('2026-01-01', ['Squat', 55, 8], ['Bench press', 40, 10]),
  day('2026-01-08', ['Squat', 62.5, 5], ['Pull-up', 0, 5]),
];

test('every exercise is there once', () => assert.equal(new Set(EXERCISES.map((name) => name.toLowerCase())).size, EXERCISES.length));

test('own exercises come first, the newest before the older ones', () => {
  assert.deepEqual(doneBefore(LIFTS), ['Pull-up', 'Squat', 'Bench press']);
  assert.deepEqual(findExercise('', LIFTS, 4), ['Pull-up', 'Squat', 'Bench press', 'Incline bench press']);
  assert.deepEqual(findExercise('press ben', LIFTS), ['Bench press', 'Incline bench press']);
  assert.deepEqual(findExercise('xyz', LIFTS), []);
});

test('the last time is the day before this one, whatever the order they came in', () => {
  assert.equal(lastTime(LIFTS, 'squat', '2026-01-08')?.day, '2026-01-05');
  assert.equal(lastTime(LIFTS, 'Squat', '2026-01-08')?.sets.length, 2);
  assert.equal(lastTime(LIFTS, 'Squat', '2026-01-01'), null);
});

test('the best set, all kilos, and how it reads', () => {
  const { sets } = LIFTS[0];
  assert.deepEqual([bestOf(sets)?.reps, bestOf([])], [8, null]);
  assert.equal(volumeOf(sets), 60 * 15);
  assert.deepEqual([setText({ kg: 62.5, reps: 5 }), setText({ kg: 0, reps: 6 })], ['62.5 kg × 5', '6 times']);
});

test('stronger is more kilos, or as many kilos more often', () => {
  const one = (kg: number, reps: number) => day('x', ['Squat', kg, reps]).sets;
  assert.equal(against(one(62.5, 3), one(60, 8)), 'stronger');
  assert.equal(against(one(60, 9), one(60, 8)), 'stronger');
  assert.equal(against(one(60, 8), one(60, 8)), 'same');
  assert.equal(against(one(55, 12), one(60, 8)), 'less');
  assert.equal(against(one(60, 8), []), null);
});

test('a record needs a day before it', () => {
  assert.deepEqual(records(LIFTS, '2026-01-08', '2026-01-08').map(({ exercise, kg }) => [exercise, kg]), [['Squat', 62.5]]);
  assert.deepEqual(records(LIFTS, '2026-01-01', '2026-01-31'), []);
});
