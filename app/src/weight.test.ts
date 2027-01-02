import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, lastDays } from './calc.ts';
import type { Data, Settings } from './data';
import { FOOD_VIEWS } from './foodView.ts';
import { aimAt, aimOf, eatGoal, follow, MONTHS, pathOf, planOf, whyNot, type Plan } from './weight.ts';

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
  // At rest 1780, digesting 250, by moving 500
  assert.deepEqual(plan(data({})), { change: -5, months: 6, safe: true, could: { months: 3, kilos: 17.7 }, fast: false, low: false, guessed: false, until: '2027-06-23', normal: { burn: 2530, move: 500, eat: 2320, count: 2320 }, gym: null });
});

test('a gym day burns more, and half of that is there to be eaten', () => {
  const all = data({ gymDays: [1, 5] });
  const { normal, gym, months } = plan(all);
  assert.deepEqual([normal, gym, months], [{ burn: 2530, move: 500, eat: 2320, count: 2320 }, { burn: 2710, move: 850, eat: 2500, count: 2500 }, 6]);
  // 22 December 2026 is a Tuesday
  assert.deepEqual([eatGoal(all), eatGoal(all, 5), eatGoal(all, 0)], [2320, 2500, 2320]);
  const off = data({ gymDays: [2], gymOff: ['2026-12-22'] });
  const quiet = { ...off, days: { ...off.days, '2026-12-22': { ...off.days['2026-12-22'], calories: 500 } } };
  assert.equal(eatGoal(quiet), 2320, 'not today');
  assert.equal(eatGoal(off), 2500, 'unless the watch has already counted a day like in the gym');
  assert.equal(eatGoal(data({ gymDays: [2] })), 2500);
  // However much it was, it is no reason to eat for two
  assert.equal(eatGoal(data({ gymDays: [2] }, lived([2], 500, 2200))), 2670);
});

test('the count follows every choice of kilos and months exactly, also when it is too little', () => {
  const woman = { born: 1996, height: 166, weight: 62, sex: 'female' as const };
  const man = { born: 1996, height: 180, weight: 80, sex: 'male' as const };
  for (const profile of [woman, man])
    // Measured for weeks, hardly moving, and brand new
    for (const days of [lived([], 200, 200), lived([], 20, 20), {}]) {
      const at = (kilos: number, months: number, food = 0) => plan(data({ profile, food, target: { weight: profile.weight - kilos, months, since: TODAY, from: profile.weight } }, days));
      for (const kilos of [1, 4, 6, 8]) {
        const all = MONTHS.map((months) => at(kilos, months));
        assert.deepEqual(all.map(({ months }) => months), [...MONTHS]);
        all.forEach(({ normal, safe }, index) => {
          assert.ok(Math.abs(normal.burn - normal.count - (kilos * 7700) / (MONTHS[index] * 30.44)) <= 6);
          // In tens: a single kilo over 18 or over 24 months is the same
          assert.ok(!index || normal.count > all[index - 1].normal.count || (kilos === 1 && normal.count === all[index - 1].normal.count), `${all.map(({ normal }) => normal.count)}`);
          // Only what a body can take is ever a goal
          assert.ok(safe ? normal.eat === normal.count : normal.eat > normal.count);
          assert.ok(normal.eat >= (profile.sex === 'male' ? 1500 : 1200));
        });
        assert.equal(at(kilos, 6, 1900).normal.count, at(kilos, 6).normal.count, 'an own goal changes nothing about it');
      }
    }
  const small = (months: number) => plan(data({ profile: woman, target: { weight: 54, months } }, lived([], 200, 200)));
  assert.deepEqual([small(3).safe, small(6).safe, small(12).safe], [false, true, true]);
  // Whoever cannot have it is told why, and what is possible: and that is true
  const why = whyNot(small(3), 3)!;
  assert.match(why, /^Your body burns about 1,[67]\d0 kcal a day, and 1,0\d0 is too little for it\..*Right for you: 8 kg in 6 months or more, or up to \d\.\d kg in 3 months\.$/);
  const { kilos } = small(3).could;
  const less = (kilos: number) => plan(data({ profile: woman, target: { weight: 62 - kilos, months: 3 } }, lived([], 200, 200))).safe;
  assert.deepEqual([less(kilos), less(kilos + 0.2), whyNot(small(6), 6)], [true, false, null]);
});

test('as it was saved before, a kilo a week, is a wish like any other', () => {
  assert.equal(plan(data({ target: { weight: 65, pace: 1 } })).months, 6);
});

test('nobody has to eat much less than the body burns at rest, whatever the numbers', () => {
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
                // With one's own goal for all days a gym day is further below
                const left = day === found.gym && food ? Math.min(350, more / 2) : 0;
                const rest = 10 * weight + 6.25 * 165 - 150 + (sex === 'male' ? 5 : -161);
                assert.ok(day.burn - day.eat <= 760 + left && day.eat >= (sex === 'male' ? 1500 : 1200) && day.eat >= rest - 110, why);
              }
              assert.ok(Math.abs(found.normal.move - move) <= 5 && (!found.gym || Math.abs(found.gym.move - move - more) <= 5));
            }
  assert.ok(count > 1000);
});

test('the months count from the day the target was set', () => {
  const at = (since: string, weight: number) => data({ target: { weight: 75, months: 6, since, from: 80 }, profile: { born: 1996, height: 180, weight, sex: 'male' } });
  // Halfway in time and weight: the same end as at the start, not six months more
  const half = plan(at('2026-09-22', 77.5));
  assert.deepEqual([half.months, half.safe, Math.abs(half.normal.burn - half.normal.eat - 210) <= 15], [3, true, true]);
  assert.deepEqual(pathOf(at('2026-09-22', 77.5)), { since: '2026-09-22', from: 80, to: 75, days: 183 });
  // Far too late: that is no goal for anybody, and what is eaten stays one
  const late = plan(at('2026-01-01', 80));
  assert.deepEqual([!late.safe, late.normal.burn - late.normal.eat <= 750], [true, true]);
  assert.equal(pathOf(data({})), null);
});

test('gaining and staying', () => {
  assert.deepEqual([plan(data({ target: { weight: 82, months: 6 } })).normal.eat, plan(data({ target: { weight: 90, months: 3 } })).normal.eat], [2610, 3370]);
  const stay = plan(data({ target: { weight: 80, months: 6 } }));
  assert.deepEqual([stay.change, stay.months, stay.normal.eat], [0, 0, 2530]);
});

test('an own food goal counts, unless it is too little or leads elsewhere', () => {
  const own = (food: number) => plan(data({ food }));
  assert.deepEqual([own(2250).normal.eat, own(2250).low, own(2250).months], [2250, false, 5]);
  assert.deepEqual([own(1500).normal.eat, own(1500).low], [1780, true]);
  assert.deepEqual([own(2600).normal.eat, own(2600).months], [2600, null]);
  // It counts on gym days too, and they can have one of their own
  assert.deepEqual([plan(data({ food: 2200, gymDays: [1] })).normal.eat, plan(data({ food: 2200, gymDays: [1] })).gym?.eat, plan(data({ food: 2200, foodGym: 2350, gymDays: [1] })).gym?.eat], [2200, 2200, 2350]);
  assert.deepEqual([eatGoal(data({ food: 1500 })), eatGoal(data({ food: 1700, target: { weight: 0 } }))], [1780, 1700]);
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
  assert.equal(eatGoal({ ...early, settings: { ...early.settings, food: 2600, foodGym: 2700 } }, 5), 2700);
  // With too few days of any kind a quiet day stands in for them, and it is said. Neither of the two is taken for a usual one.
  const first = plan(data({}, { '2026-12-21': day(900), '2026-12-20': day(800) }));
  assert.deepEqual([first.guessed, first.normal, found.guessed], [true, plan(data({}, {})).normal, false]);
  assert.ok(first.normal.move < 500 && first.normal.eat < first.normal.burn);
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

test('a new target or other months take the place of an own food goal, or they would change nothing', () => {
  const own = data({ food: 2250, foodGym: 2400, target: { weight: 76, months: 6 } });
  const at = (months: number) => {
    const { settings } = own;
    return (planOf({ ...own, settings: { ...settings, ...follow(aimAt(settings, TODAY, 4, false, months)) } }) as Plan).normal.eat;
  };
  assert.ok(at(6) < at(12) && at(12) < at(24), `${[6, 12, 24].map(at)}`);
  assert.deepEqual([follow({ weight: 76 }).food, follow({ weight: 76 }).foodGym], [0, undefined]);
});

test('one morning with a kilo of water changes nothing much', () => {
  const at = (last: number) => {
    const weights = Object.fromEntries(lastDays(TODAY, 7).map((id, index) => [id, index < 6 ? 80 : last]));
    return plan(data({ weights, profile: { born: 1996, height: 180, weight: last, sex: 'male' } }));
  };
  assert.equal(at(80).change, -5);
  assert.ok(Math.abs(at(81.4).change + 5.2) < 0.01 && Math.abs(at(81.4).normal.eat - at(80).normal.eat) <= 10, JSON.stringify(at(81.4)));
  // Typed in About you, it counts as it is
  assert.equal(plan(data({ weights: { [TODAY]: 80 }, profile: { born: 1996, height: 180, weight: 78, sex: 'male' } })).change, -3);
});

test('the food page begins with the goals', () => {
  assert.deepEqual(FOOD_VIEWS, ['Goals', 'Log', 'Plan']);
});

test('change the kilos or the months, and the food changes too, until it is as little as a body needs', () => {
  const people = [['female', 160, 62], ['female', 163, 72], ['male', 175, 80], ['male', 185, 110]] as const;
  for (const [sex, height, weight] of people) {
    const eat = (kilos: number, months: number) => plan(data({ profile: { born: 1995, height, weight, sex }, target: { weight: weight - kilos, months, since: TODAY, from: weight } }, lived([], 250)));
    const rest = 10 * weight + 6.25 * height - 5 * 31 + (sex === 'male' ? 5 : -161);
    for (const months of [6, 9, 12])
      for (const [more, less] of [[7.5, 6.5], [7.5, 7], [6, 5], [4, 3]]) {
        const [a, b] = [eat(more, months), eat(less, months)];
        assert.ok(a.longer || a.normal.eat < b.normal.eat, `${sex} ${weight}: ${more} and ${less} kg in ${months} months`);
        assert.ok(Math.min(a.normal.eat, b.normal.eat) >= Math.max(sex === 'male' ? 1500 : 1200, rest) - 15);
      }
    assert.ok(eat(6, 6).normal.eat < eat(6, 9).normal.eat && eat(6, 9).normal.eat < eat(6, 12).normal.eat, 'other months');
  }
});
