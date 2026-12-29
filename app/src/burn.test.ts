import assert from 'node:assert/strict';
import { test } from 'node:test';
import { burnOf, dayChange, weekChange, wholeDays } from './burn.ts';
import { moveDay, restingCalories } from './calc.ts';
import type { Data } from './data';

const TODAY = '2026-06-30';
const profile = { born: 1996, height: 180, weight: 80, sex: 'male' } as const;
/** The same made-up numbers every time */
const dice = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const bell = (roll: () => number) => Math.sqrt(-2 * Math.log(roll())) * Math.cos(2 * Math.PI * roll());

/** Someone who really burns `burns` a day, and whose weight jumps by `noise` kilos from water */
function person({ days: count = 28, burns = 2700, eats = 2200, noise = 0.6, moves = 600, every = 1, logged = 1, seed = 7 }): Data {
  const roll = dice(seed);
  const data = { today: TODAY, days: {}, sleep: [], water: [], food: [], activity: [], settings: { profile, weights: {} } } as unknown as Data;
  let kilos = 80;
  for (let back = count; back >= 0; back--) {
    const day = moveDay(TODAY, -back);
    if (back % every === 0) data.settings.weights![day] = Math.round((kilos + noise * bell(roll)) * 10) / 10;
    if (!back) break;
    const [ate, moved] = [eats + 300 * (roll() - 0.5), moves + 200 * (roll() - 0.5)];
    kilos += (ate - burns - (moved - moves)) / 7700;
    data.days[day] = { calories: Math.round(moved) } as Data['days'][string];
    data.food.push({ id: day, day, time: 0, name: 'all', calories: Math.round(ate * (back % 10 < logged * 10 ? 1 : 0.2)) });
  }
  return data;
}

test('finds what someone really burns, more or less', () => {
  const off = Array.from({ length: 200 }, (_, seed) => burnOf(person({ seed: seed + 1 }))).flatMap((burn) => (burn.is === 'measured' ? [burn.total - 2700] : []));
  assert.ok(off.length > 180, `${off.length}`);
  const mean = off.reduce((sum, value) => sum + value, 0) / off.length;
  const spread = Math.sqrt(off.reduce((sum, value) => sum + value ** 2, 0) / off.length);
  assert.ok(Math.abs(mean) < 40 && spread < 160, `${mean} ${spread}`);
});

test('without jumps it is exact, and only the part at rest is new', () => {
  const burn = burnOf(person({ noise: 0 }));
  assert.ok(burn.is === 'measured' && Math.abs(burn.total - 2700) < 25 && Math.abs(burn.rest - 2100) < 40, JSON.stringify(burn));
});

test('before that it is the formula, with the day it can be ready', () => {
  const start = person({ days: 0 });
  assert.deepEqual(burnOf(start), { is: 'learning', weighed: 1, days: 0, ready: moveDay(TODAY, 21) });
  const half = burnOf(person({ days: 10 }));
  assert.deepEqual(half, { is: 'learning', weighed: 11, days: 10, ready: moveDay(TODAY, 11) });
});

test('too little food in the log, or too few weights, measures nothing', () => {
  assert.equal(burnOf(person({ logged: 0.5 })).is, 'learning');
  assert.equal(burnOf(person({ every: 5 })).is, 'learning');
  assert.equal(burnOf(person({ every: 3, noise: 0 })).is, 'measured');
  const wild = burnOf(person({ noise: 3 }));
  assert.ok(wild.is === 'learning' && wild.ready === null);
});

test('once somebody says when a day is complete, only that counts', () => {
  const all = person({ logged: 0.5, noise: 0 });
  const said = (logged?: string[]) => wholeDays({ ...all, settings: { ...all.settings, logged } }, restingCalories(profile, 2026)!);
  const [yesterday, before] = [moveDay(TODAY, -1), moveDay(TODAY, -2)];
  assert.ok(said().has(yesterday) && said().has(before));
  // From the first tap on, a day without one does not count, whatever was logged
  assert.deepEqual([said([before]).has(before), said([before]).has(yesterday), said([before]).has(moveDay(TODAY, -3))], [true, false, true]);
  assert.equal(said([TODAY]).has(TODAY), false, 'today is not over');
  assert.equal(said([]).size, said().size);
});

test('numbers that no body can have are not believed', () => {
  assert.equal(burnOf(person({ burns: 1300, eats: 1300, noise: 0 })).is, 'odd');
  assert.equal(burnOf({ ...person({}), settings: { ...person({}).settings, profile: { ...profile, sex: '' } } }).is, 'unknown');
});

test('it stays for a while when nothing is weighed any more', () => {
  const old = person({ noise: 0 });
  assert.equal(burnOf({ ...old, today: moveDay(TODAY, 40) }).is, 'measured');
  assert.equal(burnOf({ ...old, today: moveDay(TODAY, 120) }).is, 'learning');
});

test('this week against the last', () => {
  const change = weekChange(person({ noise: 0 }))!;
  assert.ok(change < -0.3 && change > -0.6, `${change}`);
  assert.equal(weekChange(person({ days: 3 })), null);
});

test('today against yesterday, as the scales say it', () => {
  const at = (weights: Record<string, number>) => dayChange({ ...person({}), settings: { ...person({}).settings, weights } });
  assert.equal(at({ [TODAY]: 80.65, [moveDay(TODAY, -1)]: 81.3 }), -0.65);
  assert.equal(at({ [TODAY]: 80, [moveDay(TODAY, -1)]: 80 }), 0);
  assert.deepEqual([at({ [TODAY]: 80 }), at({ [moveDay(TODAY, -1)]: 80 }), at({ [TODAY]: 80, [moveDay(TODAY, -2)]: 81 })], [null, null, null]);
});
