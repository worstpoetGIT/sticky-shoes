import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Activity } from './data';
import { readinessOf, restLeft } from './readiness.ts';

const night = (day: string, score: number | null, heart: number | null, hrv: number | null, asleep = 440) =>
  ({ day, score, heart, hrv, asleep, start: 0, end: 1_000_000, stages: [], oxygen: null, breaths: null });
const week = [night('2026-12-18', 70, 52, 40), night('2026-12-19', 80, 50, 44), night('2026-12-20', 90, 54, 48), night('2026-12-21', 75, 52, 44)];
const today = '2026-12-22';
const score = (...last: ReturnType<typeof night>[]) => {
  const result = readinessOf({ sleep: [...week, ...last], activity: [], today });
  assert.equal(result.is, 'ready');
  return result.is === 'ready' ? result : null!;
};

test('a night like the others is a normal day', () => {
  const result = score(night(today, 80, 52, 44));
  assert.equal(result.score, 81);
  assert.deepEqual(result.parts.map(({ usual }) => usual), [null, 44, 52, null]);
  assert.equal(result.nights, 4);
});

test('a high heart rate and a low variability pull it down, the other way round lifts it', () => {
  assert.ok(score(night(today, 80, 60, 32)).score < 62);
  assert.ok(score(night(today, 80, 46, 56)).score > 85);
});

test('a nap does not count as the night', () => {
  assert.equal(score(night(today, 80, 52, 44), night(today, 20, 90, 20, 40)).score, 81);
});

test('without a value from the watch the others decide', () => {
  assert.deepEqual(score(night(today, 80, null, 44)).parts.map(({ name }) => name), ['Sleep', 'HRV', 'Rest left']);
});

test('no score without a night, or before it knows what is usual', () => {
  assert.deepEqual(readinessOf({ sleep: week, activity: [], today }), { is: 'no night' });
  assert.deepEqual(readinessOf({ sleep: [week[3], night(today, 80, 52, 44)], activity: [], today }), { is: 'learning', missing: 2 });
  assert.deepEqual(readinessOf({ sleep: week.map((one) => ({ ...one, day: one.day.replace('12-', '10-') })).concat(night(today, 80, 52, 44)), activity: [], today }), { is: 'learning', missing: 3 });
});

test('a hard workout the day before pulls it down, one after waking up does not', () => {
  const up = 1_000_000_000;
  const hard = (end: number, recovery?: number) => ({ id: 'a', day: today, time: 0, type: 'strength', minutes: 60, km: 0, calories: 0, end, recovery }) as Activity;
  assert.equal(restLeft([hard(up - 600 * 60_000, 1800), hard(up - 60_000, 30)], up), 1200);
  assert.equal(restLeft([hard(up + 60_000, 1800), hard(up - 600 * 60_000, 500), hard(up - 60_000)], up), 0);
  const of = (activity: Activity[]) => {
    const result = readinessOf({ sleep: [...week, night(today, 80, 52, 44)], activity, today });
    return result.is === 'ready' ? result.score : 0;
  };
  // 20 hours to go: 50 points less in what counts for 15%, so 7.5
  assert.ok([7, 8].includes(of([]) - of([hard(up - 600 * 60_000, 1800)])));
});
