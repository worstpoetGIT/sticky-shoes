import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data } from './data';
import { shownOf } from './shown.ts';

const goals = { move: 400, exercise: 30, stand: 12, steps: 8000 };
const empty: Data = {
  today: '2026-12-22', days: {}, sleep: [], water: [], food: [], activity: [],
  settings: { goals: { normal: goals, gym: goals }, gymDays: [], water: 3000, sleep: 8, food: 0, bottle: 750, profile: { born: 0, height: 0, weight: 0, sex: '' } },
};

test('the widgets show today, and nothing of yesterday', () => {
  assert.deepEqual(shownOf(empty), { day: '2026-12-22', steps: null, metres: null, rings: [0, 0, 0], phone: false, sleep: null, drinks: [], goal: 3000, bottle: 750 });
  const night = { stages: [], heart: null, oxygen: null, breaths: null, hrv: null };
  const full = shownOf({
    ...empty,
    days: { '2026-12-22': { steps: 6467, distance: 6800, calories: 200, exercise: 45, stand: 6, goals, full: false } },
    sleep: [{ ...night, id: 'a', day: '2026-12-22', start: 1, end: 2, asleep: 400, score: 82 }, { ...night, id: 'b', day: '2026-12-22', start: 3, end: 4, asleep: 20, score: null }],
    water: [{ id: 'x', day: '2026-12-22', time: 0, ml: 750 }, { id: 'y', day: '2026-12-21', time: 0, ml: 500 }],
  });
  assert.deepEqual(full.rings, [0.5, 1.5, 0.5]);
  assert.deepEqual(full.sleep, { minutes: 420, start: 1, end: 2, score: 82 });
  assert.deepEqual(full.drinks, [{ id: 'x', ml: 750, time: 0 }]);
});
