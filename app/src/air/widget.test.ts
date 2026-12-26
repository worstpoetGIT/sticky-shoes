import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { signOf } from './sign.ts';
import type { Forecast, Moment } from './sky.ts';
import { comes, widgetOf } from './widget.ts';

const START = new Date(2026, 4, 4, 9).getTime();
const from = (make: (index: number) => Partial<Moment>): Forecast => {
  const hours = Array.from({ length: 24 }, (_, index) => ({
    time: START + index * 3_600_000, code: 3, dark: false, temperature: 7.4, high: 16, low: 9, feels: 2.8, humidity: 70, dew: 8, rain: 0, chance: 10, cover: 60, uv: 2, sunrise: 0, sunset: 0, wind: 10, gust: 18, from: 0,
    visibility: 20, pressure: 1010, aqi: 20, pollen: 1, moon: { lit: 0.5, growing: true, rise: null, set: null, full: 0, fresh: 0 }, ...make(index),
  }) satisfies Moment);
  return { place: 'Dublin', hours, days: hours, soon: [0, 0, 0, 0, 0] };
};
const say = (make: (index: number) => Partial<Moment>) => {
  const { sign, what, when } = comes(from(make).hours);
  return [sign, what, when];
};
const rain = { rain: 1, code: 61 };

test('what comes next, in the words of the design', () => {
  assert.deepEqual(say((hour) => (hour < 2 ? rain : {})), ['rain', 'rain', 'next 2 hrs']);
  assert.deepEqual(say((hour) => (hour < 1 ? rain : {})), ['rain', 'rain', 'this hour']);
  assert.deepEqual(say(() => ({ rain: 2, code: 73 })), ['snow', 'snow', 'all day']);
  assert.deepEqual(say((hour) => (hour === 3 ? { rain: 4, code: 95 } : {})), ['storm', 'storm 10%', 'in 3 hrs']);
  assert.deepEqual(say((hour) => (hour === 1 ? { rain: 1, code: 81 } : {})), ['shower', 'showers 10%', 'in 1 hr']);
  assert.deepEqual(say(() => ({ code: 0 })), ['sun', 'dry', 'next 12 hrs']);
  // Nobody sees it falling, but it is likely: then it is not "dry"
  assert.deepEqual(say((hour) => (hour === 4 ? { chance: 60, code: 80 } : {})), ['shower', 'showers 60%', 'in 4 hrs']);
  assert.deepEqual(say((hour) => ({ chance: hour === 5 ? 25 : 5 })), ['cloud', 'rain 25%', 'in 5 hrs']);
});

test('every hour has its own sentence, from that hour on', () => {
  const { place, hours } = widgetOf(from((hour) => ({ temperature: 7.4 + hour, feels: 2.8 + hour, ...(hour >= 2 && hour < 4 ? rain : {}) })));
  assert.deepEqual([place, hours.length], ['Dublin', 18]);
  assert.deepEqual(hours[0], { time: START / 1000, now: '7°', degrees: 7, low: 7, high: 16, feels: '3°', sign: 'rain', what: 'rain 10%', when: 'in 2 hrs', wear: 'rain jacket, jumper, hat', run: 'better at 13:00', walk: 'better at 13:00' });
  assert.deepEqual([hours[1].when, hours[2].when, hours[3].when, hours[4].what], ['in 1 hr', 'next 2 hrs', 'this hour', 'dry']);
  assert.equal(hours[4].time, START / 1000 + 4 * 3600);
});

test('the widget turns its page by the real clock, also for a place far away', () => {
  assert.equal(widgetOf({ ...from(() => ({})), shift: 19_800_000 }).hours[0].time, (START - 19_800_000) / 1000);
  assert.equal(widgetOf(from(() => ({ temperature: -3.2, feels: null }))).hours[0].now, '−3°');
  assert.equal(widgetOf(from(() => ({ feels: null }))).hours[0].feels, null);
});

test('there is a picture for every sign', () => {
  const config = readFileSync(new URL('../../targets/live/expo-target.config.js', import.meta.url), 'utf8');
  const signs = new Set([0, 2, 3, 45, 61, 73, 81, 95].flatMap((code) => [true, false].map((dark) => signOf({ code, dark }))));
  for (const sign of signs) assert.ok(config.includes(`'${sign}'`), sign);
});
