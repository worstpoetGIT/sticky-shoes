import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, moveDay } from './calc.ts';
import { stressWord, trainingOf } from './training.ts';

const today = '2026-12-22';
const noon = (day: string) => dayStart(day).getTime() + 12 * 3_600_000;
const workout = (ago: number, load: number | null, recovery: number | null = null) => {
  const day = moveDay(today, -ago);
  return { day, time: noon(day) - 3_600_000, end: noon(day), type: 'strength', minutes: 60, km: 0, calories: 400, load, recovery };
};
const training = (...activity: ReturnType<typeof workout>[]) => trainingOf({ activity, today }, noon(today));

test('the last seven days are added up, and one without a load is counted', () => {
  const result = training(workout(8, 500), workout(6, 100), workout(1, 80), workout(0, null));
  assert.deepEqual([result.week, result.workouts, result.without, result.word], [180, 3, 1, null]);
  assert.equal(training().week, null);
  assert.equal(training(workout(0, null)).week, null);
});

test('a week is compared once there are two before it', () => {
  const before = [workout(20, 200), workout(9, 200)];
  assert.equal(training(...before, workout(1, 200)).word, 'as usual');
  assert.equal(training(...before, workout(1, 100)).word, 'less than usual');
  assert.equal(training(...before, workout(1, 280)).word, 'more than usual');
  assert.equal(training(...before, workout(1, 400)).word, 'far more than usual');
  assert.equal(training(...before).week, 0);
  assert.equal(training(workout(12, 200), workout(1, 400)).word, null);
});

test('recovering lasts until the longest recovery is over', () => {
  assert.equal(training(workout(1, 100, 30 * 60), workout(0, 20, 60)).recovered, noon(today) + 6 * 3_600_000);
  assert.equal(training(workout(2, 100, 24 * 60)).recovered, null);
});

test('stress has the names Huawei uses', () => {
  assert.deepEqual([1, 29, 30, 59, 60, 79, 80, 99].map(stressWord), ['Relaxed', 'Relaxed', 'Normal', 'Normal', 'Medium', 'Medium', 'High', 'High']);
});
