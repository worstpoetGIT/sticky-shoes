import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, lastDays } from './calc.ts';
import type { Data, Settings } from './data';
import { aimAt, aimOf, eatGoal, pathOf, planOf, type Plan } from './weight.ts';

const goals = { move: 500, exercise: 0, stand: 0, steps: 0 };
const TODAY = '2026-12-22';
const day = (calories: number, full = true) => ({ steps: 1, calories, distance: 1, exercise: 0, stand: 0, goals, full });
/** Four weeks with the watch on: so much by moving on a normal day, and so much on a gym day */
const lived = (gymDays: number[] = [], normal = 500, gym = 850): Data['days'] =>
  Object.fromEntries(lastDays(TODAY, 29).map((id) => [id, day(gymDays.includes(dayStart(id).getDay()) ? gym : normal)]));
const data = (change: Partial<Settings>, days: Data['days'] = lived(change.gymDays)): Data => ({
  today: TODAY, days, sleep: [], water: [], food: [], activity: [],
  settings: {
    goals: { normal: goals, gym: { ...goals, move: 850 } }, gymDays: [], water: 0, sleep: 0, food: 0, bottle: 750,
    profile: { born: 1996, height: 180, weight: 80, sex: 'male' }, target: { weight: 75, months: 6 }, ...change,
  },
});
const plan = (all: Data) => planOf(all) as Plan;

test('five kilos in six months is about 200 kcal a day less', () => {
  // At rest 1780, by moving 500
  assert.deepEqual(plan(data({})), { change: -5, months: 6, longer: false, low: false, until: '2027-06-23', normal: { burn: 2280, move: 500, eat: 2070 }, gym: null });
});

test('a gym day burns more, and half of that is there to be eaten', () => {
  const all = data({ gymDays: [1, 5] });
  const { normal, gym, months } = plan(all);
  assert.deepEqual([normal, gym, months], [{ burn: 2280, move: 500, eat: 2070 }, { burn: 2630, move: 850, eat: 2240 }, 6]);
  // 22 December 2026 is a Tuesday
  assert.deepEqual([eatGoal(all), eatGoal(all, 5), eatGoal(all, 0)], [2070, 2240, 2070]);
  assert.equal(eatGoal(data({ gymDays: [2], gymOff: ['2026-12-22'] })), 2070, 'not today');
  assert.equal(eatGoal(data({ gymDays: [2] })), 2240);
  // However much it was, it is no reason to eat for two
  assert.equal(eatGoal(data({ gymDays: [2] }, lived([2], 500, 2200))), 2270);
});

test('in a hurry it takes longer, and never asks for more moving', () => {
  const fast = plan(data({ target: { weight: 65, months: 3 } }));
  assert.deepEqual([fast.longer, fast.normal.eat, fast.normal.move, fast.months], [true, 1940, 500, 11]);
  // As it was saved before: a kilo a week
  assert.equal(plan(data({ target: { weight: 65, pace: 1 } })).normal.eat, 1940);
});

test('nobody has to live far below what the body burns, whatever the numbers', () => {
  let count = 0;
  for (const sex of ['male', 'female'] as const)
    for (const weight of [55, 70, 90, 120, 160])
      for (const move of [100, 400, 900, 1500])
        for (const more of [0, 300, 900])
          for (const food of [0, 800, 1500, 2200, 2600])
            for (const months of [3, 6, 18, 24]) {
              const all = data({
                gymDays: more ? [1, 3, 5] : [], food,
                profile: { born: 1996, height: 165, weight, sex }, target: { weight: 51, months },
              }, lived(more ? [1, 3, 5] : [], move, move + more));
              const found = planOf(all);
              if (!found || typeof found === 'string') continue;
              for (const day of [found.normal, found.gym]) {
                if (!day) continue;
                count++;
                const why = JSON.stringify({ sex, weight, move, more, food, months, found });
                // Of the extra moving of a gym day a part is left out, because watches count it too high
                const left = day !== found.gym ? 0 : food ? more : more - Math.min(200, more / 2);
                assert.ok(day.burn - day.eat <= 410 + left && day.eat >= (sex === 'male' ? 1500 : 1200) && day.eat >= day.burn - day.move - 10, why);
              }
              assert.ok(Math.abs(found.normal.move - move) <= 5 && (!found.gym || Math.abs(found.gym.move - move - more) <= 5));
            }
  assert.ok(count > 1000);
});

test('the months count from the day the target was set', () => {
  const at = (since: string, weight: number) => data({ target: { weight: 75, months: 6, since, from: 80 }, profile: { born: 1996, height: 180, weight, sex: 'male' } });
  // Halfway in time and weight: the same end as at the start, not six months more
  const half = plan(at('2026-09-22', 77.5));
  assert.deepEqual([half.months, half.longer, Math.abs(half.normal.burn - half.normal.eat - 210) <= 15], [3, false, true]);
  assert.deepEqual(pathOf(at('2026-09-22', 77.5)), { since: '2026-09-22', from: 80, to: 75, days: 183 });
  // Far too late: it takes longer, but not a crash diet
  const late = plan(at('2026-01-01', 80));
  assert.deepEqual([late.longer, late.normal.burn - late.normal.eat <= 350], [true, true]);
  assert.equal(pathOf(data({})), null);
});

test('gaining and staying', () => {
  assert.deepEqual([plan(data({ target: { weight: 82, months: 6 } })).normal.eat, plan(data({ target: { weight: 90, months: 3 } })).normal.eat], [2360, 2530]);
  const stay = plan(data({ target: { weight: 80, months: 6 } }));
  assert.deepEqual([stay.change, stay.months, stay.normal.eat], [0, 0, 2280]);
});

test('an own food goal counts, unless it is too little or leads elsewhere', () => {
  const own = (food: number) => plan(data({ food }));
  assert.deepEqual([own(2100).normal.eat, own(2100).low, own(2100).months], [2100, false, 7]);
  assert.deepEqual([own(1500).normal.eat, own(1500).low], [1940, true]);
  assert.deepEqual([own(2600).normal.eat, own(2600).months], [2600, null]);
  // It counts on gym days too, and they can have one of their own
  assert.deepEqual([plan(data({ food: 2000, gymDays: [1] })).normal.eat, plan(data({ food: 2000, gymDays: [1] })).gym?.eat, plan(data({ food: 2000, foodGym: 2150, gymDays: [1] })).gym?.eat], [2000, 2000, 2150]);
  assert.deepEqual([eatGoal(data({ food: 1500 })), eatGoal(data({ food: 1700, target: { weight: 0 } }))], [1940, 1700]);
});

test('only what the watch measured counts, for each kind of day, and never a goal', () => {
  // Saturday to Monday, and three Fridays
  const days = { '2026-12-19': day(700), '2026-12-20': day(800), '2026-12-21': day(900), '2026-12-22': day(50, false), '2026-12-18': day(1200), '2026-12-11': day(1100), '2026-12-04': day(1000) };
  const found = plan(data({ gymDays: [5] }, days));
  assert.deepEqual([found.normal.move, found.gym?.move], [800, 1100]);
  // Two gym days are too few to say what is usual: they count like the others, whatever the goal for them is
  const { '2026-12-04': _, ...fewer } = days;
  const early = data({ gymDays: [5] }, fewer);
  assert.deepEqual([plan(early).gym, eatGoal(early, 5)], [null, plan(early).normal.eat]);
  // One's own goal for gym days does not wait for that
  assert.equal(eatGoal({ ...early, settings: { ...early.settings, food: 2300, foodGym: 2450 } }, 5), 2450);
  // And too few days of any kind are no plan at all
  assert.match(planOf(data({}, { '2026-12-21': day(900), '2026-12-20': day(800) })) as string, /3 whole days/);
});

test('no plan without a target, a body, or a healthy one', () => {
  assert.equal(planOf(data({ target: { weight: 0 } })), null);
  assert.match(planOf(data({ target: { weight: 59 } })) as string, /lowest is 60 kg/);
  assert.match(planOf(data({ profile: { born: 1996, height: 180, weight: 80, sex: '' } })) as string, /About you/);
  assert.match(planOf(data({ profile: { born: 2012, height: 180, weight: 80, sex: 'male' } })) as string, /doctor/);
});

test('so many kilos in so many months', () => {
  const { settings } = data({ target: { weight: 0 } });
  const lose = aimAt(settings, TODAY, 8.5, false, 6);
  assert.deepEqual(lose, { weight: 71.5, months: 6, since: TODAY, from: 80 });
  assert.deepEqual(aimOf({ ...settings, target: lose }), { kilos: 8.5, gain: false });
  // What is lost on the way does not change what was aimed at
  assert.deepEqual(aimOf({ ...settings, profile: { ...settings.profile, weight: 76 }, target: lose }), { kilos: 8.5, gain: false });
  const gain = aimAt(settings, TODAY, 3, true, 4);
  assert.deepEqual([gain.weight, aimOf({ ...settings, target: gain })], [83, { kilos: 3, gain: true }]);
  assert.deepEqual([aimAt(settings, TODAY, 0, false, 6).weight, aimAt(settings, TODAY, 99, false, 6).weight], [0, 1]);
  assert.deepEqual(aimOf(settings), { kilos: 0, gain: false });
  assert.match(planOf(data({ target: aimAt(settings, TODAY, 30, false, 6) })) as string, /lowest is 60 kg/);
});

test('a weight stays as the scales say it', () => {
  const { settings } = data({ target: { weight: 0 }, profile: { born: 1996, height: 180, weight: 80.65, sex: 'male' } });
  const target = aimAt(settings, TODAY, 5, false, 6);
  assert.deepEqual([target.from, target.weight, aimOf({ ...settings, target }).kilos, plan(data({ ...settings, target })).change], [80.65, 75.65, 5, -5]);
});
