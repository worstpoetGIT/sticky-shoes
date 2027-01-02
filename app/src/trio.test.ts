import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Data } from './data';
import { insightOf, rangeOf } from './insights.ts';
import { shownOf } from './shown.ts';
import { partsOf, trioOf } from './trio.ts';

const goals = { move: 400, exercise: 30, stand: 12, steps: 8000 };
const TODAY = '2026-12-22';
const data = (watch?: 'none'): Data => ({
  today: TODAY, sleep: [], food: [], activity: [], lifts: [], setUp: 'yes',
  days: {
    [TODAY]: { steps: 4000, distance: 3000, calories: 100, exercise: 45, stand: 6, goals, full: false },
    '2026-12-21': { steps: 9000, distance: 7000, calories: 200, exercise: 30, stand: 3, goals, full: true },
  },
  water: [{ id: 'a', day: TODAY, time: 0, ml: 750 }, { id: 'b', day: TODAY, time: 1, ml: 750 }, { id: 'c', day: '2026-12-21', time: 0, ml: 3000 }],
  settings: { goals: { normal: goals, gym: goals }, gymDays: [], water: 3000, sleep: 8, food: 0, bottle: 750, profile: { born: 0, height: 0, weight: 0, sex: '' }, ...(watch && { watch }) },
});

test('with a watch its own rings, without one steps, exercise and water', () => {
  assert.deepEqual(trioOf(data(), TODAY, goals).map(({ name, value, goal }) => [name, value, goal]), [['Move', 100, 400], ['Exercise', 45, 30], ['Stand', 6, 12]]);
  assert.deepEqual(trioOf(data('none'), TODAY, goals).map(({ name, value, goal }) => [name, value, goal]), [['Steps', 4000, 8000], ['Exercise', 45, 30], ['Water', 1500, 3000]]);
  // Nothing known is no 0
  assert.deepEqual(trioOf(data('none'), '2026-12-01', goals).map(({ value }) => value), [null, null, null]);
});

test('the widgets and the days that were closed say the same', () => {
  for (const watch of [undefined, 'none'] as const) {
    const all = data(watch);
    assert.deepEqual(shownOf(all).rings, partsOf(trioOf(all, TODAY, goals)));
    assert.equal(shownOf(all).phone, watch === 'none');
  }
  // 9,000 steps, 30 minutes and 3 litres close them all, 200 kcal and 3 hours do not
  const week = (all: Data) => insightOf(all, 'Week', rangeOf('Week', TODAY)).rings;
  assert.deepEqual([week(data('none')), week(data())], [{ closed: 1, of: 1 }, { closed: 0, of: 1 }]);
});

test('no page works the rings out by itself', () => {
  for (const page of ['pages/Today.tsx', 'pages/History.tsx', 'shown.ts', 'insights.ts']) {
    const code = readFileSync(new URL(page, import.meta.url), 'utf8');
    assert.ok(code.includes('trioOf(') && !code.includes('goals.stand,'), page);
  }
});
