import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayStart, lastDays, moveDay } from './calc.ts';
import { adviceFor, hasLife, isTaken, proteinIn, questionOf, reasonFor, taking } from './coach.ts';
import type { Data, Settings } from './data';
import { eatGoal, planOf, type Plan } from './weight.ts';

const TODAY = '2026-12-22';
const goals = { move: 500, exercise: 30, stand: 12, steps: 8000 };
const profile = { born: 1996, height: 180, weight: 85, sex: 'male' as const };
const data = (change: Partial<Settings> = {}, today = TODAY): Data => {
  const settings: Settings = {
    goals: { normal: goals, gym: goals }, gymDays: [1, 3, 5], water: 0, sleep: 0, food: 0, bottle: 750,
    profile, target: { weight: 80, months: 6, since: TODAY, from: 85 }, coach: { look: 'Lean and muscular' }, ...change,
  };
  const days = Object.fromEntries(lastDays(today, 29).map((id) => [id, { steps: 1, calories: settings.gymDays.includes(dayStart(id).getDay()) ? 900 : 500, distance: 1, exercise: 0, stand: 0, goals, full: true }]));
  return { today, days, sleep: [], water: [], food: [], activity: [], lifts: [], setUp: 'yes', settings };
};
const life = { job: 'feet' as const, hours: 9, work: 'Nurse', day: 'Up at 7', breakfast: 'Toast', lunch: 'Rice', dinner: 'Soup' };

test('new goals for another target, wish or day, and not for a weight from this morning', () => {
  const reason = reasonFor(data());
  assert.equal(reasonFor(data({ water: 3000, food: 2100, profile: { ...profile, weight: 84.2 } })), reason);
  for (const change of [{ profile: { ...profile, height: 178 } }, { target: { weight: 79, months: 6, since: TODAY, from: 85 } }, { coach: { look: 'Big and strong' } }, { coach: { look: 'Lean and muscular', life } }, { gymDays: [1] }])
    assert.notEqual(reasonFor(data(change)), reason);
  assert.deepEqual([reasonFor(data({}, moveDay(TODAY, 5))) === reason, reasonFor(data({}, moveDay(TODAY, 6))) === reason], [true, false], 'again on Monday');
  assert.ok(reasonFor(data({ coach: { look: '', words: 'no more belly' } })), 'words are enough');
  for (const change of [{ coach: undefined }, { coach: { look: '' } }, { target: { weight: 0 } }, { profile: { ...profile, born: 2012 } }]) {
    assert.equal(reasonFor(data(change)), null);
    assert.equal(adviceFor(data(change)), null);
  }
});

test('the numbers are those of the plan, the same every time', () => {
  const advice = adviceFor(data())!;
  const { normal, gym } = planOf(data()) as Plan;
  assert.deepEqual([advice.eat, advice.eatGym, advice.protein, advice.move, advice.moveGym], [normal.eat, gym!.eat, 170, 500, 900]);
  assert.deepEqual(adviceFor(data()), advice);
  assert.deepEqual(adviceFor(data({ food: 1700 })), advice, 'an own goal does not change what is good');
  const { eatGym, moveGym } = adviceFor(data({ gymDays: [] }))!;
  assert.deepEqual([eatGym, moveGym], [undefined, undefined]);
  // Three gym days, of which two were huge, are no goal for every week
  const huge = data();
  for (const day of Object.values(huge.days)) if (day.calories === 900) day.calories = 1900;
  assert.equal(adviceFor(huge)!.moveGym, 1200);
  // Standing all day needs more food
  assert.ok(adviceFor(data({ coach: { look: 'Lean and muscular', life } }))!.eat > advice.eat);
});

test('protein by the wish, within what is good for a body', () => {
  assert.deepEqual(['about 150 g protein', 'protein: 160g a day', 'I weigh 85 kg', 'I eat 200 g rice. More protein'].map(proteinIn), [150, 160, null, null]);
  const at = (look: string, words?: string) => adviceFor(data({ coach: { look, words } }))!.protein;
  assert.deepEqual([at('Fit and healthy'), at('', 'no more belly'), at('Big and strong', '150 g protein'), at('Fit and healthy', '400 g protein')], [135, 135, 150, 185]);
});

test('nearly the same numbers a week later are no new goals', () => {
  const first = { ...adviceFor(data())!, ideas: { why: '', breakfast: 'Oats', lunch: '', dinner: '', tip: '' } };
  const later = data({ coach: { look: 'Lean and muscular', advice: first }, profile: { ...profile, weight: 84.4 } }, moveDay(TODAY, 6));
  const next = adviceFor(later)!;
  assert.deepEqual([next.eat, next.ideas, next.of === first.of], [first.eat, first.ideas, false]);
  const far = adviceFor(data({ coach: { look: 'Lean and muscular', advice: { ...first, eat: first.eat - 200 } } }))!;
  assert.deepEqual([far.eat, far.ideas], [first.eat, undefined]);
});

test('Google gets the goals and what was told, but no name, age or weight', () => {
  const all = data({ coach: { look: 'Lean and muscular', life } });
  const question = questionOf(all, adviceFor(all)!)!;
  assert.deepEqual(Object.keys(question).sort(), ['breakfast', 'day', 'dinner', 'eat', 'eat_gym', 'gym_days', 'look', 'lose', 'lunch', 'protein', 'words', 'work']);
  assert.deepEqual([question.work, question.dinner, question.lose], ['Nurse', 'Soup', true]);
  assert.deepEqual([hasLife({}), hasLife({ job: 'feet' }), hasLife(life)], [false, false, true]);
});

test('what is taken is what is shown everywhere', () => {
  const all = data();
  const advice = adviceFor(all)!;
  assert.equal(isTaken(all.settings, advice), false);
  const taken = { ...all, settings: { ...all.settings, ...taking(all.settings, advice) } };
  assert.ok(isTaken(taken.settings, advice));
  // 22 December 2026 is a Tuesday
  assert.deepEqual([eatGoal(taken), eatGoal(taken, 5)], [advice.eat, advice.eatGym]);
  assert.deepEqual([taken.settings.goals.normal, taken.settings.goals.gym.move], [{ ...goals, move: 500 }, 900]);
  assert.equal(isTaken({ ...taken.settings, food: 2050 }, advice), false);
});
