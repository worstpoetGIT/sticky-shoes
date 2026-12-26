import assert from 'node:assert/strict';
import { test } from 'node:test';
import { kindOf, sentences, warmthOf, type Kind } from './moods.ts';
import type { Forecast, Moment } from './sky.ts';

const moment = (more: Partial<Moment>): Moment => ({
  time: new Date(2026, 4, 4, 10).getTime(), code: 3, dark: false, temperature: 14, high: 16, low: 9, feels: 14, humidity: 70, dew: 8, rain: 0, chance: 10, cover: 60, uv: 2, sunrise: 0, sunset: 0, wind: 8, gust: 12, from: 0,
  visibility: 20, pressure: 1010, aqi: 20, pollen: 1, moon: { lit: 0.5, growing: true, rise: null, set: null, full: 0, fresh: 0 }, ...more,
});
const forecast = (more: Partial<Moment>): Forecast => {
  const hours = Array.from({ length: 24 }, (_, index) => moment({ ...more, time: new Date(2026, 4, 4, 10 + index).getTime() }));
  return { place: 'Here', hours, days: hours, soon: [0, 0, 0, 0, 0] };
};
const USEFUL = ['for a walk', 'for a run', 'to wear'];
const CODES: [Kind, Partial<Moment>][] = [
  ['rain', { code: 63 }], ['shower', { code: 81 }], ['snow', { code: 73 }], ['storm', { code: 95 }], ['fog', { code: 45 }], ['cloud', { code: 3 }],
  ['some', { code: 2 }], ['sun', { code: 0 }], ['night', { code: 0, dark: true }], ['cloudy night', { code: 3, dark: true }], ['wind', { code: 1, wind: 45 }],
];

test('every sky and every temperature has many sentences, and none of them twice', () => {
  for (const [kind, more] of CODES)
    for (const feels of [-5, 3, 11, 18, 25, 33]) {
      assert.equal(kindOf(moment({ ...more, feels })), kind);
      const all = sentences(forecast({ ...more, feels, temperature: feels }));
      const fun = all.filter(({ over }) => !USEFUL.includes(over));
      assert.ok(fun.length >= 11, `${kind} ${feels}: ${fun.length}`);
      assert.equal(new Set(fun.map(({ strong, soft }) => `${strong} ${soft}`)).size, fun.length, kind);
      // They have to fit on the page
      for (const { strong, soft } of fun) assert.ok(strong && soft && `${strong} ${soft}`.length <= 64, `${strong} ${soft}`);
    }
});

test('the useful one first, and again in between', () => {
  const all = sentences(forecast({ code: 0 }));
  assert.deepEqual([0, 4, 8].map((index) => all[index].over), USEFUL);
  assert.equal(all[12]?.over, 'for a walk');
});

test('outdoor plans only on a dry day', () => {
  const says = (more: Partial<Moment>) => sentences(forecast(more)).map(({ strong, soft }) => `${strong} ${soft}`);
  assert.ok(says({ code: 0, feels: 18 }).includes('to eat outside'));
  for (const more of [{ code: 95 }, { code: 63 }, { code: 73 }, { code: 0, dark: true }]) assert.ok(!says({ ...more, feels: 18 }).includes('to eat outside'));
  assert.ok(!says({ code: 95, feels: 30 }).some((line) => /swim|\*/.test(line)));
});

test('another order every time', () => {
  const order = () => sentences(forecast({})).map(({ strong }) => strong).join();
  assert.notEqual(order(), order());
});

test('by what it feels like', () => {
  assert.deepEqual([-1, 0, 8, 15, 22, 28].map((feels) => warmthOf(moment({ feels }))), ['freezing', 'cold', 'cool', 'mild', 'warm', 'hot']);
  assert.equal(warmthOf(moment({ feels: null, temperature: 30 })), 'hot');
});

test('nobody is sent for a run in the cold', () => {
  for (const feels of [-8, -2, 0])
    for (const { over, strong, soft } of sentences(forecast({ feels, temperature: feels + 3 }))) {
      if (over === 'for a walk' || over === 'for a run') assert.match(strong, /^(okay now|not today),$/);
      else assert.doesNotMatch(`${strong} ${soft}`, /\b(run now|go for a walk|walk an extra|walk somewhere)\b/);
    }
});
