import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDays, moveDay } from './calc.ts';
import type { Data, Settings } from './data';
import { forecastOf, LINES, MERCILESS, wordsOf } from './forecast.ts';

const TODAY = '2026-07-02';
const goals = { move: 500, exercise: 0, stand: 0, steps: 0 };
/** Burns 2530 on every day, and wants to go from 80 to 75 kilos */
const data = (eaten: number, change: Partial<Settings> = {}, whole = 6): Data => ({
  today: TODAY, sleep: [], water: [], activity: [], lifts: [], setUp: 'yes',
  days: Object.fromEntries(lastDays(TODAY, 29).map((id) => [id, { steps: 1, calories: 500, distance: 1, exercise: 0, stand: 0, goals, full: id !== TODAY }])),
  food: lastDays(moveDay(TODAY, -1), whole).map((day) => ({ name: 'All', calories: eaten, id: day, day, time: 0 })),
  settings: { goals: { normal: goals, gym: goals }, gymDays: [], water: 0, sleep: 0, food: 0, bottle: 750, profile: { born: 1996, height: 180, weight: 80, sex: 'male' }, target: { weight: 75, months: 6 }, logged: lastDays(moveDay(TODAY, -1), whole), ...change } as Settings,
});

test('where the weight goes when every week is like this one', () => {
  // 400 a day under what is burned. 45 days ahead is 16 August, so it is said for 1 September, in 61 days.
  const down = forecastOf(data(2130))!;
  assert.deepEqual([down.way, down.date, down.kilos, down.change, down.days], ['down', '1 September', 77, 3, 6]);
  assert.equal(forecastOf(data(2510))!.way, 'stuck');
  const up = forecastOf(data(3030))!;
  assert.deepEqual([up.way, up.kilos, up.change], ['fatter', 84, 4]);
  assert.equal(forecastOf(data(3030, { target: { weight: 90, months: 6 } }))!.way, 'up');
  assert.equal(forecastOf(data(2130, { target: { weight: 85, months: 6 } }))!.way, 'thinner');
  assert.deepEqual([2130, 2530, 2930].map((kcal) => forecastOf(data(kcal, { target: { weight: 0, months: 6 } }))!.way), ['less', 'same', 'more']);
});

test('a target that is near has a date of its own', () => {
  const near = forecastOf(data(2130, { target: { weight: 79, months: 6 } }))!;
  // A kilo is 7700, at 400 a day that is 19 days
  assert.deepEqual([near.way, near.kilos, near.date], ['there', 79, '21 July']);
});

test('nobody is told a goal for starving, and nothing before it is known', () => {
  assert.equal(forecastOf(data(1100))!.way, 'starving');
  assert.ok(LINES.starving.every((line) => !/[{\d]/.test(line)));
  assert.equal(forecastOf(data(2130, {}, 2)), null);
});

test('every line is filled in, and the next day has another one', () => {
  for (const eaten of [2130, 2510, 3030, 1100])
    for (const brutal of [true, false]) {
      const forecast = forecastOf(data(eaten))!;
      const said = lastDays(TODAY, 30).map((day) => wordsOf(forecast, day, brutal));
      assert.ok(said.every((line) => !/[{}]|NaN|undefined|null/.test(line)), said.find((line) => /[{}]/.test(line)));
      said.slice(1).forEach((line, at) => assert.notEqual(line, said[at]));
    }
  const body = /\b(belly|fat|fatter|wedding|trousers|round)\b/;
  assert.ok(LINES.fatter.concat(LINES.stuck).every((line) => !body.test(line)), 'about the body only for whoever asked for it');
  assert.ok(Object.values(MERCILESS).every((lines) => lines!.length > 3));
});
