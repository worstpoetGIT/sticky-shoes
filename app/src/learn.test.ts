import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, moveDay } from './calc.ts';
import type { Data, Settings } from './data';
import { learned, mondayOf, type Learned } from './learn.ts';

const TODAY = '2026-06-30'; // a Tuesday
const some = { move: 300, exercise: 30, stand: 10, steps: 6000 };
/** Mondays, Wednesdays and Fridays are for the gym, with twice as much of all */
const data = (count: number, settings: Partial<Settings> = {}, times = 1): Data => {
  const days = Object.fromEntries(Array.from({ length: count }, (_, index) => {
    const id = moveDay(TODAY, -index - 1);
    const gym = [1, 3, 5].includes(dayStart(id).getDay()) ? 2 : 1;
    const spread = 1 + ((index % 5) - 2) / 10;
    return [id, { steps: 7000 * gym * spread * times, calories: 1, distance: 1, exercise: 30 * gym * spread * times, stand: 10, heart: 70, goals: some, full: true }];
  }));
  for (const day of Object.values(days)) day.calories = day.steps / 20;
  const sleep = Object.keys(days).map((day) => ({ day, asleep: 400 }));
  return { today: TODAY, days, sleep, settings: { goals: { normal: some, gym: some }, gymDays: [1, 3, 5], sleep: 8, ...settings } } as unknown as Data;
};
const goals = (all: Data) => learned(all) as Extract<Learned, { is: 'ready' }>;

test('waits for two weeks, and says until when', () => {
  assert.deepEqual(learned(data(5)), { is: 'learning', days: 5, ready: '2026-07-09' });
  const idle = data(14);
  idle.days['2026-06-20'].heart = null;
  assert.equal(learned(idle).is, 'learning');
});

test('normal and gym days each get their own, a bit above usual', () => {
  const found = goals(data(28));
  assert.deepEqual(found.goals.normal, { move: 370, exercise: 30, stand: 11, steps: 7500 });
  assert.deepEqual(found.goals.gym, { move: 740, exercise: 65, stand: 11, steps: 14500 });
  assert.equal(found.sleep, 7);
});

test('after the first time a week changes little, up or down', () => {
  const learn = { week: '2026-06-22' };
  assert.equal(goals(data(28, { learn }, 2)).goals.normal.steps, 6500);
  assert.equal(goals(data(28, { learn }, 0.5)).goals.normal.steps, 5500);
  assert.equal(goals(data(28, { learn }, 2)).goals.normal.move, 330);
});

test('never too low to be healthy, and without gym days those stay', () => {
  assert.equal(goals(data(28, {}, 0.1)).goals.normal.steps, 4000);
  assert.deepEqual(goals(data(28, { gymDays: [] })).goals.gym, some);
});

test('weeks begin on Monday', () => {
  assert.deepEqual(['2026-06-28', '2026-06-29', '2026-06-30'].map(mondayOf), ['2026-06-22', '2026-06-29', '2026-06-29']);
});
