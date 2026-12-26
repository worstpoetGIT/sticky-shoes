import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inWords, judge, outside, type Way } from './outside.ts';
import type { Forecast, Moment } from './sky.ts';

const from = (hour: number, make: (hour: number) => Partial<Moment>): Forecast => {
  const start = new Date(2026, 4, 4, hour).getTime();
  const hours = Array.from({ length: 24 }, (_, index) => {
    const now = (hour + index) % 24;
    return { time: start + index * 3_600_000, code: 3, dark: now < 6 || now > 21, temperature: 11, high: 16, low: 9, feels: 10, humidity: 70, dew: 8, rain: 0, chance: 10, cover: 60, uv: 2, sunrise: 0, sunset: 0, wind: 10, gust: 18, from: 0, visibility: 20, pressure: 1010, aqi: 20, pollen: 1, moon: { lit: 0.5, growing: true, rise: null, set: null, full: 0, fresh: 0 }, ...make(now) } satisfies Moment;
  });
  return { place: 'Here', hours, days: hours, soon: [0, 0, 0, 0, 0] };
};
const say = (forecast: Forecast, way: Way) => inWords(outside(forecast, way));
const points = (more: Partial<Moment>, way: Way) => judge(from(12, () => more).hours[0], way).points;

test('a dry and cool day is good for both', () => {
  assert.deepEqual([say(from(10, () => ({})), 'walk'), say(from(10, () => ({})), 'run')], ['very good now', 'very good now']);
});

test('later when the rain is over, and until it comes', () => {
  assert.equal(say(from(9, (hour) => ({ rain: hour < 14 ? 1.5 : 0, code: hour < 14 ? 61 : 3 })), 'walk'), 'better at 14:00');
  assert.equal(say(from(9, (hour) => ({ rain: hour >= 16 ? 3 : 0 })), 'run'), 'good until 16:00');
});

test('a short wait when it is worth it, and not for a little', () => {
  assert.equal(say(from(13, (hour) => ({ rain: hour === 13 ? 0.2 : 0 })), 'walk'), 'better at 14:00');
  assert.equal(say(from(13, (hour) => ({ wind: hour === 13 ? 28 : 10 })), 'walk'), 'very good now');
});

test('a run minds the heat, a walk the rain', () => {
  assert.ok(points({ feels: 26, temperature: 26 }, 'walk') > points({ feels: 26, temperature: 26 }, 'run') + 25);
  assert.ok(points({ rain: 0.3 }, 'run') > points({ rain: 0.3 }, 'walk'));
  assert.ok(points({ feels: 1 }, 'run') > points({ feels: 1 }, 'walk'));
});

test('how cold it feels decides, and rain makes it worse', () => {
  const verdicts = (way: Way, more: Partial<Moment> = {}) => [8, 4, 2, 1, 0, -1, -2, -8].map((feels) => say(from(10, () => ({ feels, temperature: feels + 3, ...more })), way));
  assert.deepEqual(verdicts('run'), ['very good now', 'very good now', 'good now', 'okay, cold', 'okay, cold', 'not today, too cold', 'not today, too cold', 'not today, too cold']);
  assert.deepEqual(verdicts('walk'), ['very good now', 'good now', 'okay, cold', 'okay, cold', 'okay, cold', 'not today, too cold', 'not today, too cold', 'not today, too cold']);
  // Light rain is nothing at 10 degrees, and too much around zero
  const wet = { rain: 0.2, code: 61 };
  assert.deepEqual([10, 5, 2, -1].map((feels) => say(from(10, () => ({ feels, temperature: feels + 3, ...wet })), 'run')), ['good now', 'okay, light rain', 'not today, cold and wet', 'not today, too cold']);
  // Colder now, warmer later
  assert.equal(say(from(8, (hour) => ({ feels: hour < 12 ? -2 : 5 })), 'run'), 'better at 12:00');
});

test('never into a storm, a gale, or onto ice', () => {
  for (const way of ['walk', 'run'] as const) {
    assert.equal(points({ code: 95 }, way), 0);
    assert.equal(points({ gust: 80 }, way), 0);
    assert.equal(say(from(9, () => ({ code: 95, rain: 5 })), way), 'not today, thunderstorm');
  }
  assert.equal(judge(from(8, () => ({ temperature: 0, feels: 1, humidity: 95 })).hours[0], 'run').why, 'maybe icy');
  assert.ok(points({ temperature: 0, feels: -3, humidity: 95 }, 'run') < 42);
});

test('hot days: in the morning or in the evening', () => {
  const hot = from(12, (hour) => ({ feels: hour >= 11 && hour < 20 ? 32 : 19, temperature: 30, uv: hour < 17 ? 8 : 1 }));
  assert.equal(say(hot, 'run'), 'better at 20:00');
});

test('late in the evening it is about tomorrow', () => {
  assert.match(say(from(23, (hour) => ({ rain: hour < 9 ? 2 : 0 })), 'walk'), /^tomorrow at 9:00$/);
  assert.match(say(from(23, () => ({ rain: 4 })), 'walk'), /^not tomorrow, heavy rain$/);
});
