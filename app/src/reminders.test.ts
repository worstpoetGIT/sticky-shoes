import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data, Settings } from './data';
import { noticesOf, SWITCHES, whenOf, type Reminders, type Switch } from './reminders.ts';

const goals = { move: 0, exercise: 0, stand: 0, steps: 0 };
/** Only these */
const only = (...some: Switch[]): Reminders => ({ on: Object.fromEntries(SWITCHES.map(({ id }) => [id, some.includes(id)])) });
const all = only(...SWITCHES.map(({ id }) => id));
// 25 December 2026 is a Friday
const data = (settings: Partial<Settings>, rest: Partial<Data> = {}): Data => ({
  today: '2026-12-25', days: {}, sleep: [], water: [], food: [], activity: [], lifts: [], setUp: 'no',
  settings: {
    goals: { normal: goals, gym: goals }, gymDays: [5], water: 3000, sleep: 0, food: 0, bottle: 750, profile: { born: 0, height: 0, weight: 0, sex: '' }, target: { weight: 0 },
    reminders: all, ...settings,
  },
  ...rest,
});
const at = (hour: number, minute = 0) => new Date(2026, 11, 25, hour, minute).getTime();
const today = (found: ReturnType<typeof noticesOf>) => found.filter(({ id }) => id.endsWith('2026-12-25'));
const bench = { id: 'a', name: 'Bench press', sets: 1, reps: 8 };
const squat = { id: 'b', name: 'Squat', sets: 1, reps: 8 };
const oats = { name: 'Oats', calories: 380 };

test('the usual ones, and nothing that was turned off', () => {
  const kinds = (reminders?: Reminders) => [...new Set(noticesOf(data({ reminders }), at(6)).map(({ kind }) => kind))];
  const meals = ['breakfast', 'lunch', 'dinner'];
  assert.deepEqual([kinds(), kinds({ on: { gym: false, meals: false } }), kinds(only())].map((found) => found.sort()), [[...meals, 'gym', 'receipt', 'stress', 'stressweek', 'weigh'].sort(), ['receipt', 'stress', 'stressweek', 'weigh'], []]);
  assert.deepEqual([...new Set(noticesOf(data({ reminders: only('water') }), at(6)).map(({ kind }) => kind))], ['water']);
});

test('the gym tells what is still to do, and is quiet once it is done', () => {
  const plan = { gymPlan: { 5: [bench, squat] }, gymAims: { 5: 'Chest and legs' }, reminders: { ...only('gym'), at: { gym: 1095 } } };
  const [first, next] = noticesOf(data(plan), at(6));
  assert.deepEqual([first.body, first.time * 1000, next], ['Chest and legs. Bench press, Squat', at(18, 15), undefined]);
  const set = (exercise: string) => ({ exercise, kg: 60, reps: 8, time: 1 });
  assert.equal(noticesOf(data(plan, { lifts: [{ day: '2026-12-25', sets: [set('Bench press')] }] }), at(6))[0].body, 'Chest and legs. Squat');
  assert.deepEqual(noticesOf(data(plan, { lifts: [{ day: '2026-12-25', sets: [set('Bench press'), set('Squat')] }] }), at(6)), []);
  assert.deepEqual(noticesOf(data(plan), at(19)), [], 'its time is over');
  assert.deepEqual(noticesOf(data({ ...plan, gymOff: ['2026-12-25'] }), at(6)), [], 'not today');
});

test('meals as they were planned, until they are eaten', () => {
  const plan = { foodPlan: { 5: { breakfast: { items: [oats] }, lunch: { words: 'Rice and dal' } } }, reminders: only('meals') };
  assert.deepEqual(today(noticesOf(data(plan), at(6))).map(({ title, body }) => [title, body]), [['Breakfast', 'Oats · 380 kcal'], ['Lunch', 'Rice and dal'], ['Dinner', 'What’s for dinner? Tap to write it down.']]);
  // One switch for all three, and a time for each
  assert.deepEqual(noticesOf(data({ ...plan, reminders: only('gym', 'water') }), at(6)).filter(({ title }) => title === 'Breakfast' || title === 'Lunch'), []);
  assert.deepEqual(today(noticesOf(data({ ...plan, reminders: { ...only('meals'), at: { lunch: 750 } } }), at(6))).map(({ time }) => time * 1000), [at(8), at(12, 30), at(19)]);
  const eaten = { food: [{ ...oats, id: '1', day: '2026-12-25', time: 1 }] };
  assert.deepEqual(today(noticesOf(data(plan, eaten), at(6))).map(({ title }) => title), ['Lunch', 'Dinner']);
});

test('meals without a plan come too, every day, until something is written down around that time', () => {
  const meals = { reminders: only('meals') };
  assert.equal(noticesOf(data(meals), at(6)).length, 3 * 7);
  const ate = (hour: number, minute = 0) => ({ food: [{ ...oats, id: '1', day: '2026-12-25', time: at(hour, minute) }] });
  const left = (hour: number, minute = 0) => today(noticesOf(data(meals, ate(hour, minute)), at(6))).map(({ title }) => title);
  // A late breakfast is not lunch, but whatever was written down shortly before a meal was that meal
  assert.deepEqual([left(7, 30), left(9), left(12, 30), left(18)], [['Lunch', 'Dinner'], ['Lunch', 'Dinner'], ['Dinner'], []]);
});

test('when the next one comes, in words', () => {
  assert.deepEqual([at(13, 45), at(8) + 86_400_000, at(7, 30) + 7 * 86_400_000].map((time) => whenOf(time / 1000, at(10))), ['Today 13:45', 'Tomorrow 08:00', 'Fri 07:30']);
});

test('a protein shake before dinner is no dinner', () => {
  const shake = { food: [{ ...oats, id: 'shake-2026-12-25', day: '2026-12-25', time: at(18, 30) }] };
  assert.deepEqual(today(noticesOf(data({ reminders: only('meals') }, shake), at(6))).map(({ title }) => title), ['Breakfast', 'Lunch', 'Dinner']);
});

test('water, weighing and the receipt', () => {
  const found = noticesOf(data({}), at(6));
  assert.deepEqual(today(found).filter(({ kind }) => kind !== 'water').map(({ kind }) => kind), ['weigh', 'breakfast', 'lunch', 'gym', 'dinner', 'stress']);
  assert.deepEqual(found.filter(({ kind }) => kind === 'receipt').map(({ id }) => id).slice(0, 3), ['receipt-2026-12-28', 'receipt-2027-01-04', 'receipt-2027-01-11']);
  assert.equal(noticesOf(data({ reminders: only('receipt') }), at(6)).length, 8);
  assert.deepEqual(found.filter(({ kind }) => kind === 'weigh').map(({ id }) => id), ['weigh-2026-12-25'], 'only on Friday');
  const done = data({ weights: { '2026-12-25': 80 } }, { water: [{ id: 'x', day: '2026-12-25', time: 1, ml: 3000 }], activity: [{ id: 'y', day: '2026-12-25', time: 1, type: 'strength', minutes: 40, km: 0, calories: 0 }] });
  assert.deepEqual(today(noticesOf(done, at(6))).map(({ kind }) => kind), ['breakfast', 'lunch', 'dinner', 'stress']);
});

test('never more than iOS keeps, each once and in order', () => {
  const day = { breakfast: { words: 'a'.repeat(300) }, lunch: { words: 'b' }, dinner: { words: 'c' } };
  const found = noticesOf(data({ gymDays: [0, 1, 2, 3, 4, 5, 6], foodPlan: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((one) => [one, day])) }), at(0));
  assert.ok(found.length <= 60 && found.length > 30 && new Set(found.map(({ id }) => id)).size === found.length);
  assert.ok(found.every((one, index) => !index || one.time >= found[index - 1].time) && found.every(({ body }) => body.length <= 160));
});

test('on Monday the receipt says what the week was, before that nobody knows', () => {
  const days = Object.fromEntries(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'].map((day) => [day, { steps: 9000, distance: 6000, calories: 400, exercise: 30, stand: 12, goals }])) as unknown as Data['days'];
  const activity = [{ id: 'a', day: '2026-12-22', type: 'outdoor_walk', minutes: 40, km: 3, time: 1 }] as Data['activity'];
  const sleep = ['2026-12-22', '2026-12-23'].map((day) => ({ day, asleep: 432 })) as Data['sleep'];
  const receipts = (today: string, rest: Partial<Data>) => noticesOf(data({ reminders: only('receipt') }, { ...rest, today }), new Date(`${today}T07:00`).getTime()).map(({ body }) => body);
  const monday = receipts('2026-12-28', { days, activity, sleep });
  assert.equal(monday[0], '36,000 steps, 1 workout, 7 h 12 min of sleep a night.');
  assert.equal(monday[1], 'See how your last week went.');
  assert.equal(receipts('2026-12-27', { days, activity, sleep })[0], 'See how your last week went.');
  assert.equal(receipts('2026-12-28', {})[0], 'See how your last week went.');
});

test('after a brunch nobody is asked for breakfast or lunch, only for dinner', () => {
  const brunch = { id: 'b', day: '2026-12-25', time: at(10, 30), name: 'Eggs and pancakes', calories: 900, meal: 'brunch' as const };
  assert.deepEqual(today(noticesOf(data({ reminders: only('meals') }, { food: [brunch] }), at(11))).map(({ kind }) => kind), ['dinner']);
  assert.deepEqual(today(noticesOf(data({ reminders: only('meals') }, { food: [{ ...brunch, meal: undefined }] }), at(11))).map(({ kind }) => kind), ['lunch', 'dinner']);
  // A few nuts are no dinner
  assert.deepEqual(today(noticesOf(data({ reminders: only('meals') }, { food: [{ ...brunch, time: at(18), meal: 'snacks' }] }), at(18, 15))).map(({ kind }) => kind), ['dinner']);
});
