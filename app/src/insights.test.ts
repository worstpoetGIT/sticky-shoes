import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDays, moveDay } from './calc.ts';
import { insightOf, newestOf, rangeOf, wrapNow, yearOf, yearsOf } from './insights.ts';

const goals = { move: 300, exercise: 30, stand: 12, steps: 8000 };
const dayOf = (steps: number, more = {}) => ({ steps, calories: 400, distance: steps * 0.7, exercise: 40, stand: 12, heart: 70, goals, full: true, ...more });
/** Invented: `count` days up to and with `today` */
function make(today: string, count: number, steps: (day: string) => number, more = {}): any {
  return {
    today,
    days: Object.fromEntries(lastDays(today, count).map((day) => [day, dayOf(steps(day))])),
    sleep: [], water: [], food: [], activity: [], lifts: [],
    settings: { goals: { normal: goals, gym: goals }, gymDays: [], water: 3000, sleep: 8, food: 0, profile: { born: 0, height: 0, weight: 80, sex: '' }, target: { weight: 75, pace: 0.5 } },
    ...more,
  };
}
const number = (insight: ReturnType<typeof insightOf>, id: string) => insight.numbers.find((one) => one.id === id);

test('a week goes from Monday to Sunday, a month from its first day to its last', () => {
  assert.deepEqual(rangeOf('Week', '2026-03-04'), { from: '2026-03-02', to: '2026-03-08' });
  assert.deepEqual(rangeOf('Week', '2026-03-08', -1), { from: '2026-02-23', to: '2026-03-01' });
  assert.deepEqual(rangeOf('Month', '2026-03-31', -1), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(rangeOf('Month', '2026-01-15', -1), { from: '2025-12-01', to: '2025-12-31' });
  // The clocks change on the 29th
  assert.deepEqual(rangeOf('Week', '2026-03-29'), { from: '2026-03-23', to: '2026-03-29' });
});

test('averages against the week before', () => {
  const data = make('2026-03-09', 15, (day) => (day >= '2026-03-02' ? 9000 : 6000), {
    sleep: lastDays('2026-03-08', 14).map((day) => ({ day, asleep: day >= '2026-03-02' ? 400 : 480, heart: 55, hrv: 50 })),
  });
  const week = insightOf(data, 'Week', newestOf(data, 'Week'));
  assert.equal(week.over, true);
  assert.deepEqual([number(week, 'steps')?.value, number(week, 'steps')?.change, number(week, 'steps')?.days, number(week, 'steps')?.tone], [9000, 3000, 7, 'good']);
  assert.deepEqual([number(week, 'sleep')?.change, number(week, 'sleep')?.tone], [-80, 'bad']);
  assert.equal(number(week, 'heart')?.tone, 'same');
  assert.equal(week.headline, 'You walked more but slept less than the week before.');
});

test('today is not over, so it counts for the night only', () => {
  const data = make('2026-03-05', 4, (day) => (day === '2026-03-05' ? 100 : 7000), { sleep: [{ day: '2026-03-05', asleep: 420 }] });
  const week = insightOf(data, 'Week', rangeOf('Week', data.today));
  assert.equal(week.over, false);
  assert.deepEqual([number(week, 'steps')?.value, number(week, 'steps')?.days, number(week, 'steps')?.change], [7000, 3, null]);
  assert.equal(number(week, 'sleep')?.value, 420);
  assert.equal(number(week, 'workouts')?.change, null);
  assert.equal(week.headline, '');
});

test('two days are not enough to compare with', () => {
  const data = make('2026-03-09', 9, () => 5000);
  const week = insightOf(data, 'Week', rangeOf('Week', data.today, -1));
  assert.equal(number(week, 'steps')?.change, null);
});

test('workouts, kilos, records and rings', () => {
  const activity = [['2026-03-03', 50], ['2026-03-05', 60], ['2026-03-06', 2], ['2026-02-24', 45]].map(([day, minutes]) => ({ day, minutes, type: 'strength', km: 0 }));
  const lifts = [['2026-02-24', 60], ['2026-03-03', 65]].map(([day, kg]) => ({ day, sets: [{ exercise: 'Squat', kg, reps: 10, time: 0 }] }));
  const data = make('2026-03-09', 15, () => 6000, { activity, lifts });
  data.days['2026-03-04'].stand = 3;
  const week = insightOf(data, 'Week', rangeOf('Week', data.today, -1));
  // Two minutes are no workout
  assert.deepEqual([number(week, 'workouts')?.value, number(week, 'workouts')?.change, number(week, 'training')?.value], [2, 1, 110]);
  assert.deepEqual([number(week, 'lifted')?.value, number(week, 'lifted')?.change], [650, 50]);
  assert.deepEqual(week.records.map(({ kg }) => kg), [65]);
  assert.deepEqual(week.rings, { closed: 6, of: 7 });
  assert.equal(week.headline, 'You trained more often than the week before.');
});

test('the whole week together, and each of its workouts', () => {
  const activity = [['2026-03-03', 50], ['2026-03-05', 60], ['2026-03-06', 2], ['2026-02-24', 45]].map(([day, minutes], id) => ({ id: `${id}`, day, minutes, type: 'outdoor_walk', km: 3, time: Date.parse(`${day}T12:00`) }));
  const week = insightOf(make('2026-03-09', 15, (day) => (day >= '2026-03-02' ? 9000 : 6000), { activity }), 'Week', rangeOf('Week', '2026-03-02'));
  assert.deepEqual([week.total?.steps, week.total?.km.toFixed(1)], [63_000, '44.1']);
  assert.deepEqual(week.workouts.map(({ id }) => id), ['1', '0']);
});

test('losing weight is good for someone who wants to weigh less', () => {
  const data = make('2026-03-09', 15, () => 6000);
  data.settings.weights = { '2026-02-25': 81, '2026-03-04': 80, '2026-03-06': 80.4 };
  const weight = number(insightOf(data, 'Week', rangeOf('Week', data.today, -1)), 'weight');
  assert.deepEqual([weight?.value, weight?.change, weight?.tone], [80.2, -0.8, 'good']);
});

test('a month knows its best weekday', () => {
  const data = make('2026-04-01', 40, (day) => (new Date(`${day}T12:00`).getDay() === 0 ? 2000 : new Date(`${day}T12:00`).getDay() === 6 ? 12_000 : 7000));
  const month = insightOf(data, 'Month', newestOf(data, 'Month'));
  assert.deepEqual(month.weekdays, { most: [6, 12_000], least: [0, 2000] });
  assert.equal(insightOf(data, 'Week', newestOf(data, 'Week')).weekdays, null);
});

test('without a full week there is still the running one', () => {
  assert.deepEqual(newestOf(make('2026-03-05', 3, () => 1), 'Week'), rangeOf('Week', '2026-03-05'));
});

test('the wrap is there from the 30th of December to the 14th of January', () => {
  assert.deepEqual(
    ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-14', '2027-01-15', '2027-12-29', '2027-12-30'].map(wrapNow),
    [null, 2026, 2026, 2026, 2026, null, null, 2027],
  );
});

test('a year has only its own days', () => {
  const data = make('2027-01-03', 20, (day) => (day === '2026-12-28' ? 15_000 : 5000), {
    water: [{ day: '2026-12-30', ml: 750 }, { day: '2026-12-30', ml: 750 }, { day: '2027-01-02', ml: 750 }],
    sleep: [{ day: '2026-12-30', asleep: 400 }, { day: '2026-12-31', asleep: 500 }, { day: '2027-01-01', asleep: 600 }],
    activity: [
      { day: '2026-12-29', minutes: 60, type: 'strength', km: 0 }, { day: '2026-12-30', minutes: 30, type: 'outdoor_walk', km: 3 },
      { day: '2026-12-31', minutes: 60, type: 'strength', km: 0 }, { day: '2027-01-01', minutes: 300, type: 'yoga', km: 0 },
    ],
    lifts: [{ day: '2026-12-29', sets: [{ exercise: 'Squat', kg: 60, reps: 10, time: 0 }, { exercise: 'squat', kg: 70, reps: 5, time: 0 }] }],
  });
  assert.deepEqual(yearsOf(data), [2027, 2026]);
  const year = yearOf(data, 2026);
  assert.deepEqual([year.days, year.from, year.steps, year.best?.day], [17, '2026-12-15', 16 * 5000 + 15_000, '2026-12-28']);
  assert.equal(year.byMonth, false);
  assert.equal(year.bars.length, 17);
  assert.deepEqual(year.water, { ml: 1500, days: 1 });
  assert.deepEqual([year.sleep?.nights, year.sleep?.average, year.sleep?.longest.day], [2, 450, '2026-12-31']);
  assert.deepEqual([year.workouts?.count, year.workouts?.minutes, year.workouts?.top.map(({ type }) => type)], [3, 150, ['strength', 'outdoor_walk']]);
  assert.deepEqual([year.lifted?.kg, year.lifted?.best.map(({ kg }) => kg)], [950, [70]]);
  assert.deepEqual([year.rings, year.kind, year.heart?.beats], [17, 'The Lifter', 17 * 70 * 1440]);
});

test('a year with next to nothing does not break', () => {
  const year = yearOf(make('2026-12-31', 1, () => 0), 2026);
  assert.deepEqual([year.best, year.water, year.workouts, year.lifted, year.sleep, year.weight, year.kind], [null, null, null, null, null, null, 'The Mover']);
  assert.equal(yearOf({ ...make('2026-12-31', 1, () => 0), days: {} }, 2026).days, 0);
});

test('months are compared once there are three of them', () => {
  const year = yearOf(make('2026-12-31', 100, () => 1000), 2026);
  assert.equal(year.byMonth, true);
  assert.deepEqual([year.bars.length, year.bars[0].steps, year.bars[10].steps], [12, 0, 30_000]);
  assert.equal(moveDay(year.from, 99), '2026-12-31');
});
