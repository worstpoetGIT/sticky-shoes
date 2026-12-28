import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, lastDays } from './calc.ts';
import { adviceFrom, isTaken, questionOf, reasonFor, taking, type Answer } from './coach.ts';
import type { Data, Settings } from './data';
import { eatGoal, foodRange } from './weight.ts';

const TODAY = '2026-12-22';
const goals = { move: 500, exercise: 30, stand: 12, steps: 8000 };
const data = (change: Partial<Settings> = {}): Data => {
  const settings: Settings = {
    goals: { normal: goals, gym: goals }, gymDays: [1, 3, 5], water: 0, sleep: 0, food: 0, bottle: 750,
    profile: { born: 1996, height: 180, weight: 85, sex: 'male' }, target: { weight: 80, months: 6, since: TODAY, from: 85 },
    coach: { look: 'Lean and muscular' }, ...change,
  };
  const days = Object.fromEntries(lastDays(TODAY, 29).map((id) => [id, { steps: 1, calories: settings.gymDays.includes(dayStart(id).getDay()) ? 900 : 500, distance: 1, exercise: 0, stand: 0, goals, full: true }]));
  return { today: TODAY, days, sleep: [], water: [], food: [], activity: [], lifts: [], setUp: 'yes', settings };
};
const answer = (change: Partial<Answer> = {}): Answer => ({ eat: 2100, eat_gym: 2200, protein: 145, moving: 600, moving_gym: 950, why: 'Slow and steady.', ...change });

test('new goals only for a new weight, target or wish', () => {
  const reason = reasonFor(data());
  assert.equal(reasonFor(data({ water: 3000, food: 2100 })), reason);
  for (const change of [{ profile: { born: 1996, height: 180, weight: 84.6, sex: 'male' as const } }, { target: { weight: 79, months: 6, since: TODAY, from: 85 } }, { coach: { look: 'Big and strong' } }, { gymDays: [1] }])
    assert.notEqual(reasonFor(data(change)), reason);
  assert.ok(reasonFor(data({ coach: { look: '', words: 'no more belly' } })), 'words are enough');
  for (const change of [{ coach: undefined }, { coach: { look: '' } }, { target: { weight: 0 } }, { profile: { born: 2012, height: 180, weight: 85, sex: 'male' as const } }]) {
    assert.equal(reasonFor(data(change)), null);
    assert.equal(questionOf(data(change)), null);
  }
});

test('Google gets the average of a week, and no name', () => {
  const question = questionOf(data({ weights: { [TODAY]: 85, '2026-12-20': 86, '2026-11-01': 95 } }))!;
  assert.deepEqual([question.weight, question.average, question.months, question.moving, question.moving_gym], [85, 85.5, 6, 500, 900]);
  assert.deepEqual(Object.keys(question).sort(), ['age', 'average', 'gym_days', 'height', 'least', 'look', 'male', 'measured', 'months', 'most', 'moving', 'moving_gym', 'rest', 'target', 'weight', 'words']);
});

test('advice stays within what is good for a body', () => {
  const all = data();
  const { least, most } = foodRange(all)!;
  const crash = adviceFrom(all, answer({ eat: 1100, eat_gym: 1000, protein: 400, moving: 3000, moving_gym: 100 }), 'x')!;
  assert.deepEqual([crash.eat, crash.eatGym, crash.protein, crash.move, crash.moveGym], [least, least, 185, 800, 900]);
  assert.equal(adviceFrom(all, answer({ eat: 5000 }), 'x')!.eat, most);
  assert.equal(adviceFrom(all, answer({ eat: 2050, eat_gym: 2900 }), 'x')!.eatGym, 2250, 'a gym day is no feast');
  assert.ok(least >= 1800 && most < 2500, `${least} ${most}`);
  const { eatGym, moveGym } = adviceFrom(data({ gymDays: [] }), answer(), 'x')!;
  assert.deepEqual([eatGym, moveGym], [undefined, undefined]);
});

test('what is taken is what is shown everywhere', () => {
  const all = data();
  const advice = adviceFrom(all, answer(), 'x')!;
  assert.equal(isTaken(all.settings, advice), false);
  const taken = { ...all, settings: { ...all.settings, ...taking(all.settings, advice) } };
  assert.ok(isTaken(taken.settings, advice));
  // 22 December 2026 is a Tuesday. A gym day no longer gets hundreds of kilocalories on top by itself.
  assert.deepEqual([eatGoal(taken), eatGoal(taken, 5)], [advice.eat, advice.eatGym]);
  assert.deepEqual([taken.settings.goals.normal, taken.settings.goals.gym.move], [{ ...goals, move: 600 }, 950]);
  // Another weight, and the goals stay until the new ones are taken
  assert.equal(isTaken({ ...taken.settings, food: 2050 }, advice), false);
});
