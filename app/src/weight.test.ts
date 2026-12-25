import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data, Settings } from './data';
import { eatGoal, planOf, type Plan } from './weight.ts';

const goals = { move: 500, exercise: 0, stand: 0, steps: 0 };
const data = (change: Partial<Settings>, days: Data['days'] = {}): Data => ({
  today: '2026-12-22', days, sleep: [], water: [], food: [], activity: [],
  settings: {
    goals: { normal: goals, gym: { ...goals, move: 850 } }, gymDays: [], water: 0, sleep: 0, food: 0, bottle: 750,
    profile: { born: 1996, height: 180, weight: 80, sex: 'male' }, target: { weight: 75, months: 6 }, ...change,
  },
});
const plan = (all: Data) => planOf(all) as Plan;

test('five kilos in six months is about 200 kcal a day less', () => {
  // At rest 1780, by moving 500
  assert.deepEqual(plan(data({})), { change: -5, months: 6, longer: false, low: false, until: '2027-06-23', burn: 2280, move: 500, eat: 2070 });
  assert.equal(plan(data({ gymDays: [5] })).burn, 2330);
});

test('in a hurry it takes longer, and never asks for more moving', () => {
  const fast = plan(data({ target: { weight: 65, months: 3 } }));
  assert.deepEqual([fast.longer, fast.eat, fast.move, fast.months], [true, 1940, 500, 11]);
  // The old way: one kilo a week. Now without a word about pace.
  assert.deepEqual(plan(data({ target: { weight: 65, pace: 1 } })).eat, 1940);
});

test('nobody has to live far below what the body burns, whatever the numbers', () => {
  for (const sex of ['male', 'female'] as const)
    for (const weight of [55, 70, 90, 120, 160])
      for (const move of [100, 400, 900, 1500])
        for (const food of [0, 800, 1500, 2200])
          for (const months of [3, 6, 18]) {
            const goal = { ...goals, move };
            const all = data({ goals: { normal: goal, gym: goal }, food, profile: { born: 1996, height: 165, weight, sex }, target: { weight: 51, months } });
            const found = planOf(all);
            assert.ok(found);
            if (typeof found === 'string') continue;
            const why = JSON.stringify({ sex, weight, move, food, months, found });
            assert.ok(found.burn - found.eat <= 410 && found.eat >= (sex === 'male' ? 1500 : 1200) && found.eat >= found.burn - found.move - 10, why);
            assert.ok(Math.abs(found.move - move) <= 5, why);
          }
});

test('gaining and staying', () => {
  assert.deepEqual([plan(data({ target: { weight: 82, months: 6 } })).eat, plan(data({ target: { weight: 90, months: 3 } })).eat], [2360, 2530]);
  const stay = plan(data({ target: { weight: 80, months: 6 } }));
  assert.deepEqual([stay.change, stay.months, stay.eat], [0, 0, 2280]);
});

test('an own food goal counts, unless it is too little or leads elsewhere', () => {
  const own = (food: number) => plan(data({ food }));
  assert.deepEqual([own(2100).eat, own(2100).low, own(2100).months], [2100, false, 7]);
  assert.deepEqual([own(1500).eat, own(1500).low], [1940, true]);
  assert.deepEqual([own(2600).eat, own(2600).months], [2600, null]);
  assert.deepEqual([eatGoal(data({ food: 1500 })), eatGoal(data({ food: 1700, target: { weight: 0 } }))], [1940, 1700]);
});

test('what the watch measured goes before the goals', () => {
  const day = (calories: number, full = true) => ({ steps: 1, calories, distance: 1, exercise: 0, stand: 0, goals, full });
  const days = { '2026-12-19': day(700), '2026-12-20': day(800), '2026-12-21': day(900), '2026-12-22': day(50, false) };
  assert.equal(plan(data({}, days)).move, 800);
});

test('no plan without a target, a body, or a healthy one', () => {
  assert.equal(planOf(data({ target: { weight: 0 } })), null);
  assert.match(planOf(data({ target: { weight: 59 } })) as string, /lowest is 60 kg/);
  assert.match(planOf(data({ profile: { born: 1996, height: 180, weight: 80, sex: '' } })) as string, /About you/);
  assert.match(planOf(data({ profile: { born: 2012, height: 180, weight: 80, sex: 'male' } })) as string, /doctor/);
});
