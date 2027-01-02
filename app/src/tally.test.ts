import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDays, moveDay } from './calc.ts';
import type { Data, Settings } from './data';
import type { Eaten } from './foods.ts';
import { deficitOf, deficitsOf, FIBRE, inWords, mealsToday, plateOf, tallyOf } from './tally.ts';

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

test('every meal is looked at for itself', () => {
  const times = { breakfast: 480, lunch: 780, dinner: 1140 };
  const all = data([{ ...meal(20, 4, 10, 40) }, { ...meal(60, 12, 30, 105) }, { ...meal(5, 1, 5, 20) }], { protein: 150 });
  all.food = all.food.map((item, at) => ({ ...item, time: new Date(2026, 6, 2, [8, 13, 14][at], 10).getTime() }));
  const [breakfast, lunch, dinner] = mealsToday(all, times);
  // A quarter of 2320 is 580. Of the 1990 that are left, lunch gets 40 parts of 75, and dinner all the rest.
  assert.deepEqual([breakfast.name, breakfast.aim, 'is' in breakfast && [breakfast.kcal, breakfast.is]], ['breakfast', 580, [330, 'little']]);
  assert.deepEqual([lunch.aim, 'is' in lunch && [lunch.kcal, lunch.is, lunch.portions[0].grams]], [1060, [1075, 'good', 65]]);
  assert.deepEqual(dinner, { name: 'dinner', aim: 920 });
});

test('a big breakfast makes the rest of the day smaller, and never tiny', () => {
  const times = { breakfast: 480, lunch: 780, dinner: 1140 };
  const all = data([meal(60, 5, 90, 200)], { protein: 150 });
  all.food = all.food.map((item) => ({ ...item, time: new Date(2026, 6, 2, 8, 10).getTime() }));
  const [breakfast, lunch, dinner] = mealsToday(all, times);
  assert.equal('is' in breakfast && breakfast.is, 'much');
  assert.deepEqual([lunch.aim, dinner.aim], [560, 490], 'six tenths of what is usual');
});

test('who burns more today may eat more today, in the same number everywhere, and a quiet morning takes nothing away', () => {
  const of = (move: number, change: Partial<Settings> = {}) => tallyOf(data(1100, change, move))!;
  assert.deepEqual([of(100).goal, of(500).goal, of(100).hold], [2320, 2320, 2530]);
  // Half of what is above a usual day counts, and never more than 350
  assert.deepEqual([of(700).goal, of(700).hold], [2420, 2630]);
  assert.deepEqual([of(3000).goal, of(3000).hold], [2670, 2880]);
  assert.equal(of(700, { food: 2300 }).goal, 2300, 'one’s own goal stays');
  // By the weight of these days
  assert.ok(of(500, { profile: { born: 1996, height: 180, weight: 95, sex: 'male' } }).hold > 2530);
});

test('a brunch gets what belongs to breakfast and lunch, and both are gone', () => {
  const times = { breakfast: 480, lunch: 780, dinner: 1140 };
  const at = (hour: number, minute = 0) => new Date(2026, 6, 2, hour, minute).getTime();
  const all = data([{ ...meal(80, 12, 45, 170) }, { ...meal(24, 1, 0, 1) }], { protein: 150 });
  all.food = [{ ...all.food[0], time: at(11, 15), meal: 'brunch' }, { ...all.food[1], time: at(12, 10) }];
  const [brunch, dinner, ...rest] = mealsToday(all, times);
  // 65 of 100 parts of 2320. The soup an hour later, without a meal of its own, was part of it.
  assert.deepEqual([rest.length, brunch.name, brunch.aim, 'is' in brunch && [brunch.kcal, brunch.is]], [0, 'brunch', 1510, [1505, 'good']]);
  assert.deepEqual([dinner.name, dinner.aim], ['dinner', 820]);
});

test('snacks have a part of their own, and dinner makes up for them', () => {
  const times = { breakfast: 480, lunch: 780, dinner: 1140 };
  const at = (hour: number) => new Date(2026, 6, 2, hour).getTime();
  const all = data([meal(40, 8, 18, 64), meal(60, 12, 28, 100), meal(4, 1, 30, 50)], { protein: 150 });
  const [breakfast, lunch, snacks] = all.food;
  const without = mealsToday({ ...all, food: [{ ...breakfast, time: at(8) }, { ...lunch, time: at(13) }] }, times);
  const day = mealsToday({ ...all, food: [{ ...breakfast, time: at(8) }, { ...lunch, time: at(13) }, { ...snacks, time: at(16), meal: 'snacks' }] }, times);
  assert.deepEqual([without, day].map((one) => one.map(({ name }) => name)), [['breakfast', 'lunch', 'dinner'], ['breakfast', 'lunch', 'snacks', 'dinner']]);
  const had = day[2];
  assert.deepEqual('is' in had && [had.kcal, had.is, had.portions], [486, 'much', []]);
  assert.ok(day[3].aim < without[2].aim - 200, `${day[3].aim} ${without[2].aim}`);
});

test('a protein shake is in the numbers of the day and in no meal', () => {
  const times = { breakfast: 480, lunch: 780, dinner: 1140 };
  const at = (hour: number) => new Date(2026, 6, 2, hour).getTime();
  const all = data([meal(40, 8, 18, 64), meal(48, 2, 0, 2)], { protein: 150 });
  const [breakfast, powder] = all.food;
  const shake = { ...powder, id: 'shake-2026-07-02', name: 'Protein shake, 2 scoops', time: at(8) };
  const plain = { ...all, food: [{ ...breakfast, time: at(8) }] };
  const day = { ...all, food: [...plain.food, shake] };
  const [without, withIt] = [mealsToday(plain, times), mealsToday(day, times)];
  const kcal = (one: (typeof withIt)[number]) => ('is' in one ? one.kcal : null);
  assert.deepEqual(withIt.map(kcal), without.map(kcal), 'no meal has it');
  // The day has it: 48 g more protein, and the meals that are left need less
  assert.equal(plateOf(day)[0].grams - plateOf(plain)[0].grams, 48);
  assert.equal(tallyOf(day)!.eaten - tallyOf(plain)!.eaten, Math.round(shake.calories));
  const protein = (one: (typeof withIt)[number]) => ('is' in one ? one.portions[0].to : 0);
  assert.ok(protein(withIt[0]) < protein(without[0]));
  assert.ok(withIt[2].aim < without[2].aim);
  // Also when somebody wrote it down as breakfast, and for a shake alone there is no meal at all
  assert.deepEqual(mealsToday({ ...day, food: [plain.food[0], { ...shake, meal: 'breakfast' }] }, times), withIt);
  assert.ok(mealsToday({ ...all, food: [shake] }, times).every((one) => !('is' in one)));
});
