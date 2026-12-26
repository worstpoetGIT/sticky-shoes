import assert from 'node:assert/strict';
import { test } from 'node:test';
import { whatToWear, whenToGo } from './advice.ts';
import type { Forecast, Moment } from './sky.ts';

/** From this hour on: rain, temperature and more for every one of them */
const from = (hour: number, make: (hour: number) => Partial<Moment>): Forecast => {
  const start = new Date(2026, 4, 4, hour).getTime();
  const hours = Array.from({ length: 24 }, (_, index) => {
    const now = (hour + index) % 24;
    return { time: start + index * 3_600_000, code: 3, dark: now < 6 || now > 21, temperature: 14, high: 16, low: 9, feels: 14, humidity: 70, dew: 8, rain: 0, chance: 10, cover: 60, uv: 2, sunrise: 0, sunset: 0, wind: 8, gust: 12, from: 0, visibility: 20, pressure: 1010, aqi: 20, pollen: 1, moon: { lit: 0.5, growing: true, rise: null, set: null, full: 0, fresh: 0 }, ...make(now) } satisfies Moment;
  });
  return { place: 'Here', hours, days: hours, soon: [0, 0, 0, 0, 0] };
};
const say = ({ strong, soft }: { strong: string; soft: string }) => `${strong} ${soft}`;

test('it waits for the rain to end, and says how it is then', () => {
  assert.equal(say(whenToGo(from(9, (hour) => ({ rain: hour < 14 ? 2 : 0 })))), 'to go out at 14:00, dry, 14° and hardly any wind');
});

test('now, when it does not get better, and when rain comes', () => {
  assert.equal(say(whenToGo(from(10, () => ({})))), 'to go out now, it stays dry today');
  assert.equal(say(whenToGo(from(10, (hour) => ({ rain: hour === 17 ? 1 : 0 })))), 'to go out now, rain comes at 17:00');
});

test('wet all day, or too late', () => {
  assert.equal(say(whenToGo(from(9, () => ({ rain: 1 })))), 'to train inside today, rain until the evening');
  assert.match(say(whenToGo(from(22, (hour) => ({ temperature: hour === 11 ? 16 : 5, feels: hour === 11 ? 16 : 2 })))), /^to go out tomorrow at 11:00, dry, 16°/);
});

test('not into the midday sun', () => {
  const words = say(whenToGo(from(12, (hour) => ({ uv: hour < 17 ? 9 : 2, temperature: 21, feels: 21 }))));
  assert.equal(words, 'to go out at 17:00, the sun is too strong now');
});

test('clothes for the coldest of the next hours', () => {
  assert.equal(say(whatToWear(from(9, () => ({ feels: -4 })))), 'warm coat, hat, gloves, it feels like −4° at its coldest');
  assert.equal(say(whatToWear(from(9, () => ({ feels: 9, rain: 1 })))), 'rain jacket, long sleeves, and shoes with grip');
  assert.equal(say(whatToWear(from(9, () => ({ feels: 25, uv: 7 })))), 't-shirt, shorts, sun cream, it feels like 25° at its coldest');
});
