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

test('the sentence says the same as the line on the page', () => {
  const wet = from(9, (hour) => ({ rain: hour < 14 ? 2 : 0, code: hour < 14 ? 61 : 3 }));
  assert.equal(say(whenToGo(wet)), 'better at 14:00, dry, 14° and hardly any wind');
  assert.equal(whenToGo(wet).over, 'for a walk');
  assert.equal(whenToGo(wet, 'run').over, 'for a run');
  assert.equal(say(whenToGo(from(10, () => ({})), 'run')), 'very good now, dry, 14° and hardly any wind');
  assert.equal(say(whenToGo(from(10, (hour) => ({ rain: hour >= 17 ? 3 : 0 })))), 'good now, rain comes at 17:00');
  assert.equal(say(whenToGo(from(9, () => ({ rain: 3 })))), 'not today, heavy rain. inside is fine too');
  assert.match(say(whenToGo(from(23, (hour) => ({ rain: hour < 10 ? 2 : 0 })))), /^tomorrow at 10:00, dry/);
});

test('clothes for the coldest of the next hours', () => {
  assert.equal(say(whatToWear(from(9, () => ({ feels: -4 })))), 'warm coat, hat, gloves, it feels like −4° at its coldest');
  assert.equal(say(whatToWear(from(9, () => ({ feels: 9, rain: 1 })))), 'rain jacket, long sleeves, and shoes with grip');
  assert.equal(say(whatToWear(from(9, () => ({ feels: 25, uv: 7 })))), 't-shirt, shorts, sun cream, it feels like 25° at its coldest');
});
