import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDays, moveDay } from './calc.ts';
import type { Data, Settings } from './data';
import type { Eaten } from './foods.ts';
import { deficitOf, deficitsOf, FIBRE, inWords, plateOf, tallyOf, weekOf } from './tally.ts';

/** A Thursday */
const TODAY = '2026-07-02';
const goals = { move: 500, exercise: 0, stand: 0, steps: 0 };
/** Burns 2530 on a usual day, and wants to lose five kilos: 2320 to eat */
const data = (eaten: number | Eaten[], change: Partial<Settings> = {}, move = 500): Data => ({
  today: TODAY, sleep: [], water: [], activity: [], lifts: [], setUp: 'yes',
  days: Object.fromEntries(lastDays(TODAY, 29).map((id) => [id, { steps: 1, calories: id === TODAY ? move : 500, distance: 1, exercise: 0, stand: 0, goals, full: id !== TODAY }])),
  food: (Array.isArray(eaten) ? eaten : [{ name: 'All', calories: eaten }]).map((item, index) => ({ ...item, id: `${index}`, day: TODAY, time: 0 })),
  settings: { goals: { normal: goals, gym: goals }, gymDays: [], water: 0, sleep: 0, food: 0, bottle: 750, profile: { born: 1996, height: 180, weight: 80, sex: 'male' }, target: { weight: 75, months: 6 }, ...change },
});
const say = (...all: Parameters<typeof data>) => inWords(tallyOf(data(...all))!);
const done = { logged: [TODAY] };

test('during the day: what is left, and where the weight would stay', () => {
  assert.deepEqual(say(1100), { big: '1,220', name: 'kcal left to eat today', text: 'Stop at 2,320 and you slowly lose weight. At 2,530 your weight stays the same.', good: null });
  assert.equal(say(2400).big, 'Goal reached');
  assert.match(say(2400).text, /still 130 under what you burn/);
  assert.deepEqual([say(2700).big, say(2700).name], ['170', 'kcal more than you burn today']);
  assert.match(say(1100, { target: { weight: 85, months: 6 } }).text, /slowly gain/);
  // Nobody wants to change anything
  assert.deepEqual([say(1100, { target: { weight: 0 } }).big, say(1100, { target: { weight: 0 } }).text], ['1,430', 'At 2,530 your weight stays the same.']);
});

test('after the last meal: what the day did', () => {
  assert.deepEqual([say(2300, done).big, say(2300, done).name, say(2300, done).good], ['≈ 230', 'kcal deficit today', true]);
  assert.match(say(2300, done).text, /^You ate 2,300 and burn about 2,530 until midnight\. .*mostly fat/);
  assert.deepEqual([say(2700, done).big, say(2700, done).name, say(2700, done).good], ['≈ 170', 'kcal surplus today', null]);
  assert.deepEqual([say(1500, done).good, /too little/.test(say(1500, done).text)], [false, true]);
  assert.equal(say(2500, { ...done, target: { weight: 0 } }).big, 'In balance');
  assert.deepEqual([say(2300, { ...done, target: { weight: 85, months: 6 } }).good, say(2800, { ...done, target: { weight: 85, months: 6 } }).good], [false, true]);
  assert.match(say(2000, done).text, /could have eaten 320 more/);
  // Then it counts what the watch really measured today
  assert.deepEqual([say(2300, done, 300).big, say(2300, done, 900).big], ['≈ 30', '≈ 430']);
});

test('nothing without a body or days with the watch', () => {
  assert.equal(tallyOf({ ...data(1000), days: {} }), null);
  assert.equal(weekOf({ ...data(1000), days: {} }), null);
});

test('the week counts whole days only', () => {
  const all = data(2300);
  const with_ = (calories: number[], logged?: string[]): Data => ({ ...all, settings: { ...all.settings, logged }, food: calories.map((kcal, index) => ({ id: `${index}`, day: moveDay(TODAY, -index), time: 0, name: 'x', calories: kcal })) });
  // Thursday, Wednesday, Tuesday, Monday, and the Sunday before
  assert.equal(weekOf(with_([2300]))?.days, undefined, 'today is not over');
  assert.deepEqual(weekOf(with_([900, 2300, 2400, 2200, 5000])), { days: 3, eaten: 2300, burned: 2530, apart: -230, kilos: -0.2, judged: 'good', room: 0 });
  // Far under the goal of 2320 on every day
  assert.deepEqual([1900, 2100, 2200].map((kcal) => weekOf(with_([0, kcal, kcal, kcal]))!.room), [420, 220, 0]);
  assert.equal(weekOf(with_([2300, 2300, 2300, 2300], [moveDay(TODAY, -3), TODAY]))!.days, 2);
});

test('the deficit: burned minus eaten, never a huge one in the morning', () => {
  const of = (...all: Parameters<typeof data>) => deficitOf(tallyOf(data(...all))!);
  // Nothing eaten yet, and half of it: both end up at the goal
  assert.deepEqual([of([]), of(1100)?.kcal], [{ kcal: 210, burned: 2530, eaten: 2320, is: 'goal' }, 210]);
  assert.deepEqual([of(2400)?.kcal, of(2400)?.is, of(2700)?.kcal], [130, 'now', -170]);
  assert.deepEqual([of(2300, done)?.kcal, of(2300, done)?.is, of(2300, done, 900)?.kcal], [230, 'done', 430]);
  assert.equal(of(1100, { target: { weight: 0 } }), null);
});

test('the deficit of every day, and only of days that are all logged', () => {
  const all = data([]);
  const week = (logged: string[] | undefined, ...calories: number[]) => deficitsOf({ ...all, settings: { ...all.settings, logged }, food: calories.flatMap((kcal, back) => (kcal ? [{ id: `${back}`, day: moveDay(TODAY, -back), time: 0, name: 'x', calories: kcal }] : [])) })!;
  // Today is open, then a good day, too much, too little, nothing, and one that nobody closed
  const said = week([1, 2, 3].map((back) => moveDay(TODAY, -back)), 900, 2300, 2900, 1500, 0, 800);
  assert.deepEqual(said.days.map(({ is }) => is), ['none', 'part', 'none', 'whole', 'whole', 'whole', 'today']);
  assert.deepEqual(said.days.slice(3, 6).map(({ kcal, judged }) => [kcal, judged]), [[1030, 'little'], [-370, 'over'], [230, 'good']]);
  assert.deepEqual([said.count, said.kcal, said.kilos], [3, 890, 0.12]);
  assert.deepEqual([week([TODAY], 2300).days[6].is, week([TODAY], 2300).kcal], ['whole', 230]);
  assert.equal(deficitsOf({ ...all, days: {} }), null);
});

const meal = (protein: number, fibre: number | undefined, fat: number, carbs: number): Eaten => ({ name: 'Meal', calories: 4 * protein + 9 * fat + 4 * carbs, protein, fat, carbs, ...(fibre !== undefined && { fibre }) });
const plate = (...all: Parameters<typeof data>) => Object.fromEntries(plateOf(data(...all)).map((one) => [one.name, one]));

test('is it good food', () => {
  const open = plate([meal(60, 10, 30, 100)], { protein: 150 });
  assert.deepEqual([open.Protein.text, open.Fibre.text, open.Protein.good, open.Fat.good], ['90 g to go', `${FIBRE - 10} g to go`, null, null]);
  const little = plate([meal(60, 10, 30, 100)], { protein: 150, ...done });
  assert.deepEqual([little.Protein.good, little.Fibre.good, little.Fat.good], [false, false, false]);
  assert.match(little.Fibre.text, /^20 g too little\. Beans/);
  const good = plate([meal(150, 32, 70, 250)], { protein: 150, ...done });
  assert.deepEqual(Object.values(good).map((one) => one.good), [true, true, true, true]);
  assert.match(plate([meal(100, 10, 140, 100)]).Fat.text, /more than you need/);
  // The parts together are the calories of the goal
  const { Protein, Fat, Carbs, Fibre } = good;
  assert.ok(Math.abs(4 * Protein.to + 9 * (Fat.to * (27.5 / 35)) + 4 * Carbs.to + 2 * Fibre.to - 2320) < 40, JSON.stringify(good));
});

test('what is not known is said', () => {
  const some = plate([meal(40, undefined, 20, 60), meal(40, 9, 20, 60)]);
  assert.deepEqual([some.Fibre.grams, some.Fibre.more, some.Protein.more], [9, true, false]);
  assert.deepEqual(plateOf(data([], { profile: { born: 0, height: 0, weight: 0, sex: '' }, target: { weight: 0 } })), []);
});
