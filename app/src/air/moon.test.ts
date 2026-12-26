import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lightAt, nextPhase, riseAndSet } from './moon.ts';

const minutes = (a: number, b: number) => Math.abs(a - b) / 60_000;

test('full and new moons as the almanacs have them', () => {
  const from = Date.UTC(2026, 11, 26, 12);
  assert.ok(minutes(nextPhase(from, 0), Date.UTC(2027, 0, 7, 20, 24)) < 12, new Date(nextPhase(from, 0)).toISOString());
  assert.ok(minutes(nextPhase(from, 180), Date.UTC(2027, 0, 22, 12, 17)) < 12, new Date(nextPhase(from, 180)).toISOString());
  assert.ok(minutes(nextPhase(Date.UTC(2024, 3, 1), 0), Date.UTC(2024, 3, 8, 18, 21)) < 12);
  // Asked just after one, it is the next one
  assert.ok(nextPhase(Date.UTC(2027, 0, 22, 14), 180) > Date.UTC(2027, 1, 18));
});

test('as much light as another app shows', () => {
  const at = (day: number) => lightAt(Date.UTC(2026, 11, day, 10));
  assert.deepEqual([Math.round(at(26).lit * 100) >= 91 && Math.round(at(26).lit * 100) <= 94, at(26).growing], [true, false]);
  assert.ok(Math.abs(at(27).lit - 0.85) < 0.02);
  assert.equal(lightAt(Date.UTC(2027, 0, 14)).growing, true);
});

test('rising and setting over Dublin', () => {
  const { rise, set } = riseAndSet(Date.UTC(2026, 11, 26), 53.35, -6.25);
  assert.ok(minutes(rise!, Date.UTC(2026, 11, 26, 19, 31)) < 6, new Date(rise!).toISOString());
  assert.ok(minutes(set!, Date.UTC(2026, 11, 26, 10, 39)) < 6, new Date(set!).toISOString());
  const next = riseAndSet(Date.UTC(2026, 11, 27), 53.35, -6.25);
  assert.ok(minutes(next.rise!, Date.UTC(2026, 11, 27, 21, 4)) < 6 && minutes(next.set!, Date.UTC(2026, 11, 27, 10, 57)) < 6);
  // Once a month there is a day without
  const month = Array.from({ length: 30 }, (_, day) => riseAndSet(Date.UTC(2027, 0, 1 + day), 53.35, -6.25));
  assert.ok(month.some(({ rise, set }) => rise === null || set === null));
});
