import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, lastDays, moveDay } from './calc.ts';
import type { Data, Settings } from './data';
import { burnedOn, counted, keeps, scalesOf, type Life } from './energy.ts';

const TODAY = '2026-06-30';
const goals = { move: 500, exercise: 0, stand: 0, steps: 0 };
const profile = { born: 1996, height: 180, weight: 80, sex: 'male' } as const;
const data = (change: Partial<Settings> = {}, normal = 500, gym = 900): Data => {
  const gymDays = change.gymDays ?? [];
  return {
    today: TODAY, sleep: [], water: [], food: [], activity: [], lifts: [], setUp: 'yes',
    days: Object.fromEntries(lastDays(TODAY, 29).map((id) => [id, { steps: 1, calories: gymDays.includes(dayStart(id).getDay()) ? gym : normal, distance: 1, exercise: 0, stand: 0, goals, full: true }])),
    settings: { goals: { normal: goals, gym: goals }, gymDays, water: 0, sleep: 0, food: 0, bottle: 750, profile, target: { weight: 0 }, ...change },
  };
};
const living = (life: Life) => data({ coach: { look: '', life } });

const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const bell = (roll: () => number) => Math.sqrt(-2 * Math.log(roll())) * Math.cos(2 * Math.PI * roll());
/** Someone who really burns `burns` a day, weighs in every morning and logs everything */
function logging({ days: count = 28, burns = 2900, eats = 2500, noise = 0.6, seed = 7 }): Data {
  const roll = dice(seed);
  const all = data();
  const weights: Record<string, number> = {};
  let kilos = 80;
  for (let back = count; back >= 0; back--) {
    const day = moveDay(TODAY, -back);
    weights[day] = Math.round((kilos + noise * bell(roll)) * 10) / 10;
    if (!back) break;
    const ate = Math.round(eats + 300 * (roll() - 0.5));
    kilos += (ate - burns) / 7700;
    all.food.push({ id: day, day, time: 0, name: 'all', calories: ate });
  }
  return { ...all, settings: { ...all.settings, weights, profile: { ...profile, weight: weights[TODAY] } } };
}

test('every part of the day is there, and together they are the whole', () => {
  // At rest 1780. A tenth of all that is burned goes into digesting.
  assert.deepEqual(burnedOn(data(), 'normal'), { rest: 1780, digesting: 250, work: 0, scales: 0, move: 500, counted: 500, all: 2530 });
  for (const normal of [130, 455, 888]) {
    const { rest, digesting, work, scales, counted, all } = keeps(data({ gymDays: [1, 3] }, normal))!.gym!;
    assert.equal(rest + digesting + work + scales + counted, all);
  }
  assert.equal(burnedOn(data({ profile: { ...profile, sex: '' } }), 'normal'), null);
});

test('standing at work burns more than sitting, on the days somebody works', () => {
  const at = (life: Life) => burnedOn(living(life), 'normal')!.work;
  assert.deepEqual([at({}), at({ job: 'none' }), at({ job: 'sitting' })], [0, 0, 0]);
  // 0.15 kcal for a kilo in an hour, 80 kilos, ten hours, five days of seven
  assert.equal(at({ job: 'feet', hours: 10 }), 90);
  assert.equal(at({ job: 'feet', hours: 10, days: [0, 1, 2, 3, 4, 5, 6] }), 120);
  assert.ok(at({ job: 'heavy' }) > 2 * at({ job: 'feet' }));
  // Who trains on days off burns it on the others
  const weekend = data({ gymDays: [0, 6], coach: { look: '', life: { job: 'feet', hours: 10 } } });
  assert.deepEqual([keeps(weekend)!.normal.work, keeps(weekend)!.gym!.work], [120, 0]);
});

test('a watch counts training too high, so only a part of it counts', () => {
  assert.deepEqual([counted(300, 500), counted(500, 500), counted(700, 500), counted(3000, 500), counted(900, null)], [300, 500, 600, 850, 900]);
  const gym = keeps(data({ gymDays: [1, 3] }))!.gym!;
  assert.deepEqual([gym.move, gym.counted], [900, 700], 'what the watch says stays there to be seen');
});

test('the scales count more with every week, and never all at once', () => {
  const at = (days: number) => scalesOf(logging({ days, noise: 0.1 }));
  assert.deepEqual(at(5), { more: 0, part: 0, give: 300 });
  const [early, later, late] = [12, 20, 28].map(at);
  assert.ok(early.part > 0.2 && early.part < later.part && later.part < late.part && late.part < 0.95, JSON.stringify([early, later, late]));
  assert.ok(early.give > later.give && later.give > late.give && late.give >= 90 && early.give < 300);
  // From 2530 by the book towards the 2900 it really is
  assert.ok(early.more > 50 && late.more > 250 && late.more < 400, JSON.stringify([early, late]));
});

test('with it our app is nearer to the truth than the book, for nearly everyone', () => {
  let [better, sum, count] = [0, 0, 0];
  for (const burns of [2200, 2350, 2700, 2900, 3000])
    for (let seed = 1; seed <= 40; seed++) {
      const off = Math.abs(keeps(logging({ burns, seed }))!.normal.all - burns);
      if (off < Math.abs(2530 - burns)) better++;
      sum += off;
      count++;
    }
  assert.ok(better / count > 0.9 && sum / count < 130, `${better / count} ${sum / count}`);
});

test('a log that cannot be is not believed', () => {
  assert.equal(scalesOf(logging({ burns: 2530, eats: 1300, noise: 0 })).part > 0, true, 'little food, and a weight that fits');
  const odd = logging({ noise: 0 });
  const halved = { ...odd, food: odd.food.map((item) => ({ ...item, calories: item.calories / 2 })), settings: { ...odd.settings, logged: odd.food.map(({ day }) => day) } };
  assert.deepEqual(scalesOf(halved), { more: 0, part: 0, give: 300 });
});

test('without three whole days nobody knows what somebody burns', () => {
  assert.equal(keeps({ ...data(), days: {} }), null);
  assert.equal(keeps(data({ gymDays: [1] }))!.gym !== null, true);
});
