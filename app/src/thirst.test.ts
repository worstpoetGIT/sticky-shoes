import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Data, Settings } from './data';
import { noticesOf } from './reminders.ts';
import { hoursOf, thirstWords } from './thirst.ts';

const goals = { move: 0, exercise: 0, stand: 0, steps: 0 };
const DAY = '2026-12-25';
const at = (hour: number, minute = 0) => new Date(2026, 11, 25, hour, minute).getTime();
const drank = (...times: [hour: number, minute: number, ml: number][]) => times.map(([hour, minute, ml], index) => ({ id: `${index}`, day: DAY, time: at(hour, minute), ml }));
const data = (water: Data['water'] = [], more: Partial<Settings> = {}) => ({
  today: DAY, days: {}, sleep: [], water, food: [], activity: [], lifts: [], setUp: 'yes',
  settings: { goals: { normal: goals, gym: goals }, gymDays: [5], water: 3000, sleep: 0, food: 0, bottle: 750, profile: { born: 0, height: 0, weight: 0, sex: '' }, target: { weight: 0 }, reminders: { on: { water: true } }, ...more },
}) as unknown as Data;
const waters = (all: Data, now: number, day = DAY) => noticesOf(all, now).filter(({ kind, id }) => kind === 'water' && id.includes(day));
const clock = (time: number) => new Date(time * 1000).toTimeString().slice(0, 5);

test('every hour from six to one at night, until the goal is reached', () => {
  assert.deepEqual(waters(data(), at(5)).map(({ time }) => clock(time)), Array.from({ length: 20 }, (_, index) => `${String((6 + index) % 24).padStart(2, '0')}:00`));
  assert.deepEqual(waters(data(drank([8, 0, 3000])), at(8, 30)), []);
  assert.deepEqual(waters(data([], { water: 0 }), at(6)), [], 'no goal');
  assert.deepEqual(waters(data([], { reminders: { on: { water: false } } }), at(6)), [], 'turned off');
  assert.deepEqual(waters(data([], { reminders: {} }), at(6)), [], 'only for whoever turned it on');
});

test('the hour begins again with every drink, and so does the patience', () => {
  const found = waters(data(drank([10, 20, 750], [14, 45, 750])), at(15));
  assert.deepEqual(found.map(({ time }) => clock(time)).slice(0, 3), ['15:45', '16:45', '17:45']);
  assert.ok(found.every(({ body }) => body.includes('1,500 ml')));
  assert.deepEqual(hoursOf(DAY, [at(14, 45)]).slice(0, 3).map(({ ignored }) => ignored), [0, 1, 2]);
  assert.equal(clock(waters(data(drank([4, 30, 250])), at(5))[0].time), '06:00', 'not before six');
  assert.deepEqual(waters(data(drank([22, 30, 250])), at(22, 31)).map(({ time }) => clock(time)), ['23:30', '00:30'], 'and after one it is quiet');
});

test('ignored it gets rude, and never says the same twice on a day', () => {
  for (let ahead = 0; ahead < 60; ahead++) {
    const day = new Date(Date.UTC(2026, 11, 25 + ahead)).toISOString().slice(0, 10);
    const said = hoursOf(day, []).map(({ minutes, ignored }) => thirstWords(day, minutes, ignored, 2250));
    assert.equal(new Set(said.map(({ title }) => title)).size, said.length);
    assert.ok(said.every(({ title, body }) => title.length <= 42 && body.length <= 110 && !/[{}]/.test(title + body)));
  }
  const [kind, firm, rude] = [0, 1, 2].map((ignored) => thirstWords(DAY, 600, ignored, 500).title);
  assert.equal(new Set([kind, firm, rude]).size, 3);
});

test('the water of today always fits, and pushes out no meal of the next days', () => {
  const all = noticesOf(data([], { gymDays: [0, 1, 2, 3, 4, 5, 6] }), at(5));
  assert.ok(all.length <= 60 && new Set(all.map(({ id }) => id)).size === all.length);
  assert.equal(all.filter(({ id }) => id.startsWith(`water-${DAY}`)).length, 20);
  assert.ok(all.filter(({ kind }) => kind === 'dinner').length >= 5);
  assert.ok(all.every((one, index) => !index || one.time >= all[index - 1].time));
});

test('after midnight it says what yesterday was short of, and only to whoever missed it', () => {
  const night = (water: Data['water']) => ({ ...data(water), today: '2026-12-26' });
  const now = new Date(2026, 11, 26, 0, 5).getTime();
  const [one, ...more] = waters(night(drank([12, 0, 2000])), now);
  assert.deepEqual([clock(one.time), more.length, one.body.includes('1,000 ml')], ['01:00', 0, true]);
  assert.deepEqual(waters(night(drank([12, 0, 3000])), now), [], 'reached');
  assert.deepEqual(waters(night([...drank([12, 0, 2000]), { id: 'n', day: '2026-12-26', time: now, ml: 250 }]), now), [], 'just drank');
});
