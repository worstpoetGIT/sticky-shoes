import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data, Settings } from './data';
import { planOf, type Plan } from './weight.ts';

const goals = { move: 500, exercise: 0, stand: 0, steps: 0 };
const data = (change: Partial<Settings>, days: Data['days'] = {}): Data => ({
  today: '2026-12-22', days, sleep: [], water: [], food: [], activity: [],
  settings: {
    goals: { normal: goals, gym: { ...goals, move: 850 } }, gymDays: [], water: 0, sleep: 0, food: 0, bottle: 750,
    profile: { born: 1996, height: 180, weight: 80, sex: 'male' }, target: { weight: 75, pace: 0.5 }, ...change,
  },
});
const plan = (all: Data) => planOf(all) as Plan;

test('losing half a kilo a week is 550 kcal a day', () => {
  // At rest 1780, by moving 500
  assert.deepEqual(plan(data({})), { change: -5, pace: 0.5, weeks: 10, burn: 2280, move: 500, eat: 1730 });
  assert.equal(plan(data({ gymDays: [5] })).eat, 1780);
});

test('gaining and staying', () => {
  assert.deepEqual(plan(data({ target: { weight: 82, pace: 0.25 } })), { change: 2, pace: 0.25, weeks: 8, burn: 2285 - 5, move: 500, eat: 2560 });
  assert.deepEqual(plan(data({ target: { weight: 80, pace: 0.5 } })), { change: 0, pace: 0.5, weeks: 0, burn: 2280, move: 500, eat: 2280 });
});

test('a food goal or the least to eat leaves the rest to moving', () => {
  assert.deepEqual([plan(data({ food: 2000 })).eat, plan(data({ food: 2000 })).move], [2000, 770]);
  const fast = plan(data({ target: { weight: 70, pace: 1 } }));
  assert.deepEqual([fast.pace, fast.eat, fast.move], [0.8, 1500, 600]);
});

test('what the watch measured goes before the goals', () => {
  const day = (calories: number, full = true) => ({ steps: 1, calories, distance: 1, exercise: 0, stand: 0, goals, full });
  const days = { '2026-12-19': day(700), '2026-12-20': day(800), '2026-12-21': day(900), '2026-12-22': day(50, false) };
  assert.equal(plan(data({}, days)).move, 800);
});

test('no plan without a target, a body, or a healthy one', () => {
  assert.equal(planOf(data({ target: { weight: 0, pace: 0.5 } })), null);
  assert.match(planOf(data({ target: { weight: 59, pace: 0.5 } })) as string, /lowest is 60 kg/);
  assert.match(planOf(data({ profile: { born: 1996, height: 180, weight: 80, sex: '' } })) as string, /About you/);
  assert.match(planOf(data({ profile: { born: 2012, height: 180, weight: 80, sex: 'male' } })) as string, /doctor/);
});
