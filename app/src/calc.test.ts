import assert from 'node:assert/strict';
import { test } from 'node:test';
import { average, calorieScale, goalsFor, hoursStood, lastDays, mergeMinutes, moveDay, restingCalories, summary, vitals, type Minute, daysToRead, laps, newest, partAt, wearerOf, wokeUp } from './calc.ts';

test('days cross months, years and the change of the clocks', () => {
  assert.equal(moveDay('2026-12-31', 1), '2027-01-01');
  assert.equal(moveDay('2027-03-01', -1), '2027-02-28');
  assert.deepEqual(lastDays('2026-10-26', 3), ['2026-10-24', '2026-10-25', '2026-10-26']);
});

test('a day is added up, and missing stays missing', () => {
  const minutes: Minute[] = [
    [60, 110, 5, 80, 90, null, null],
    [61, 20, null, 10, 150, null, null],
    [200, null, null, null, 60, null, null],
  ];
  assert.deepEqual(summary(minutes, null), { steps: 130, calories: 5, distance: 90, exercise: 1, stand: 1 });
  // One minute with a fast heart is a flight of stairs
  assert.equal(summary(minutes, 30).exercise, 1);
  assert.deepEqual(summary([], 30), { steps: null, calories: null, distance: null, exercise: null, stand: null });
});

test('newer minutes replace older ones', () => {
  assert.deepEqual(mergeMinutes([[2, 1], [1, 1]], [[2, 9]]), [[1, 1], [2, 9]]);
});

test('calories only count when they fit the total of the watch', () => {
  assert.equal(calorieScale(180, 172), 1);
  assert.equal(calorieScale(172_000, 172), 0.001);
  assert.equal(calorieScale(900, 172), null);
  assert.equal(calorieScale(null, 172), null);
});

test('goals, resting calories and averages', () => {
  const [normal, gym] = [300, 600].map((move) => ({ move, exercise: 0, stand: 0, steps: 0 }));
  assert.equal(goalsFor('2026-12-25', { goals: { normal, gym }, gymDays: [5, 6, 0] }).move, 600); // a Friday
  assert.equal(goalsFor('2026-12-25', { goals: { normal, gym }, gymDays: [5], gymOff: ['2026-12-25'] }).move, 300, 'not today');
  assert.equal(goalsFor('2026-12-24', { goals: { normal, gym }, gymDays: [5, 6, 0] }).move, 300);
  assert.equal(restingCalories({ born: 1996, height: 180, weight: 80, sex: 'male' }, 2026), 1780);
  assert.equal(restingCalories({ born: 0, height: 180, weight: 80, sex: 'male' }, 2026), null);
  assert.equal(average([10, null, 20]), 15);
  assert.equal(average([null]), null);
});

test('a resting heart rate of 0 is not a heart rate', () => {
  const minutes: Minute[] = [[1, null, null, null, 60, 97, 58], [2, null, null, null, 70, null, 0], [3, 5, null, null, null, null, null]];
  assert.deepEqual(vitals(minutes), { heart: 65, oxygen: 97, resting: 58 });
  assert.deepEqual(vitals([]), { heart: null, oxygen: null, resting: null });
});

test('an hour without steps is not an hour without a watch', () => {
  const hours = hoursStood([[60, 0, null, null, 60], [125, 12, null, null, null], [126, 0, null, null, null], [190, null, 3, null, null]]);
  assert.deepEqual(hours.slice(0, 5), [null, 0, 1, null, null]);
});

test('a saved day is never asked for again', () => {
  const [full, part] = [{ full: true }, { full: false }];
  const days = { '2026-12-20': full, '2026-12-21': full, '2026-12-22': part, '2026-12-23': part };
  // The first sync of the day, and the ones after it
  assert.deepEqual(daysToRead('2026-12-23', days, '2026-12-22', 45), ['2026-12-23', '2026-12-22']);
  assert.deepEqual(daysToRead('2026-12-23', { ...days, '2026-12-22': full }, '2026-12-23', 45), ['2026-12-23']);
  // Not even one that was never complete, once the watch was read after it
  assert.deepEqual(daysToRead('2026-12-23', { '2026-12-22': full }, '2026-12-23', 45), ['2026-12-23']);
  // Three days without the phone: those are caught up on, once
  assert.deepEqual(daysToRead('2026-12-25', days, '2026-12-22', 45), ['2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22']);
  // A new phone: what the server has is skipped
  assert.deepEqual(daysToRead('2026-12-23', days, null, 5), ['2026-12-23', '2026-12-22', '2026-12-19']);
});

test('falling asleep is no waking up', () => {
  assert.deepEqual(wokeUp([[4, 5], [1, 20], [4, 2], [3, 40], [4, 10], [1, 30]]), { count: 2, minutes: 12 });
  assert.deepEqual(wokeUp([[1, 20], [4, 3], [2, 10]]), { count: 1, minutes: 3 });
  assert.deepEqual(wokeUp([[4, 5]]), { count: 0, minutes: 0 });
});

test('the watch only hears of a complete person', () => {
  const person = { born: 1986, height: 180, weight: 80.4, sex: 'male' as const };
  assert.deepEqual(wearerOf(person, 2026), { height: 180, weight: 80, age: 40, born: 1986, female: false });
  assert.equal(wearerOf({ ...person, sex: '' }, 2026), null);
  assert.equal(wearerOf({ ...person, height: 0 }, 2026), null);
});

test('steps taken while reading are counted', () => {
  const totals = { steps: 4000, calories: 170, distance: 3000 };
  assert.deepEqual(newest(totals, { steps: 4016, distance: 3012 }), { steps: 4016, calories: 170, distance: 3012 });
  assert.deepEqual(newest(totals, { steps: 900, distance: null }), totals);
});

test('a goal reached more than once goes round again', () => {
  assert.deepEqual(laps(0.4), [0.4]);
  assert.deepEqual(laps(1), [1]);
  assert.deepEqual(laps(1.25), [1, 0.25]);
  assert.deepEqual(laps(2), [1, 1]);
  assert.deepEqual(laps(2.5), [1, 1, 0.5]);
  assert.equal(laps(0.998).length, 1);
  assert.equal(laps(500).length, 9);
});

test('every minute of a night belongs to one part', () => {
  const parts = [{ x: 0, minutes: 5 }, { x: 5, minutes: 25 }, { x: 30, minutes: 1 }];
  assert.deepEqual([0, 4, 5, 29, 30, 31].map((minute) => partAt(parts, minute)), [0, 0, 1, 1, 2, 2]);
  assert.equal(partAt([], 0), -1);
});

test('a minute is exercise from the steps on from which the watch counts it, or when the heart stays fast', () => {
  const walked = [58, 59, 60, 120].map((steps, at): Minute => [600 + at, steps, 1, 40, 90, null, null]);
  assert.equal(summary(walked, 30).exercise, 3);
  // Lifting has no steps. 64 % of 190 beats are 122.
  const lifted = (count: number, heart: number) => Array.from({ length: count }, (_, at): Minute => [700 + at, null, 3, null, heart, null, null]);
  assert.deepEqual([lifted(4, 130), lifted(5, 130), lifted(20, 121)].map((minutes) => summary(minutes, 30).exercise), [0, 5, 0]);
  assert.equal(summary([...lifted(3, 130), ...lifted(3, 130).map(([at, ...rest]): Minute => [at + 10, ...rest])], 30).exercise, 0, 'not in a row');
});

test('a height with decimals counts as it is, and only the watch gets whole centimetres', () => {
  const tall = (height: number) => ({ born: 1990, height, weight: 70, sex: 'male' as const });
  assert.ok(restingCalories(tall(177.8), 2026)! > restingCalories(tall(177), 2026)!);
  assert.deepEqual([wearerOf(tall(177.8), 2026)!.height, wearerOf(tall(177.25), 2026)!.height], [178, 177]);
});
