import assert from 'node:assert/strict';
import { test } from 'node:test';
import { moveDay } from './calc.ts';
import { calmed, drawn } from './scale.ts';

const TODAY = '2026-12-25';
const daily = (count: number, of: (ago: number) => number) => Object.fromEntries(Array.from({ length: count }, (_, ago) => [moveDay(TODAY, -ago), of(ago)]));

test('single days hardly move the line, months do', () => {
  const water = calmed(daily(60, (ago) => 80 + (ago % 2 ? 1 : -1)), TODAY);
  assert.ok(Math.abs(water.at(-1)!.calm - 80) < 0.2);
  // 50 grams a day less
  const losing = drawn(daily(200, (ago) => 80 + ago * 0.05), TODAY, '6 months')!;
  assert.ok(Math.abs(losing.change! + 181 * 0.05) < 0.1, String(losing.change));
  assert.ok(losing.line[0].y < losing.line.at(-1)!.y, 'less is lower');
});

test('weighing only on Fridays gives a line in a week too', () => {
  const fridays = { '2026-12-11': 81, '2026-12-18': 80.4, '2026-12-25': 80.2 };
  const week = drawn(fridays, TODAY, 'Week')!;
  assert.deepEqual([week.points.length, week.line.length, week.points[0].x], [1, 2, 1]);
  assert.ok(week.change! < 0 && week.change! > -0.6);
  assert.equal(drawn(fridays, TODAY, 'Month')!.points.length, 3);
});

test('nothing, one weight, and what is taken off', () => {
  assert.equal(drawn({}, TODAY, 'Year'), null);
  assert.equal(drawn({ '2026-11-01': 80 }, TODAY, 'Week'), null);
  const one = drawn({ [TODAY]: 80, '2026-12-24': 0, '2026-12-26': 70 }, TODAY, 'Month')!;
  assert.deepEqual([one.change, one.points.length, Math.round(one.points[0].y * 1000)], [null, 1, 500]);
});

test('the way to the target goes along, and everything stays inside', () => {
  const path = { since: '2026-12-01', from: 80, to: 75, days: 180 };
  const found = drawn(daily(20, () => 80), TODAY, 'Month', path)!;
  assert.equal(found.path.length, 2);
  assert.ok(found.path[1].y > found.path[0].y && found.path[0].x > 0 && found.path[1].x === 1);
  for (const { x, y } of [...found.points, ...found.line, ...found.path]) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1);
  assert.equal(drawn(daily(20, () => 80), TODAY, 'Month', { ...path, since: '2027-01-01' })!.path.length, 0);
});
