import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weatherFrom } from '../sky.ts';
import { forecastFrom, isOld } from './forecast.ts';

const START = Date.UTC(2026, 11, 26, 13) / 1000;
const DAY = Date.UTC(2026, 11, 26) / 1000;
/** It rains a little now, and heavily between 15 and 16 */
const answer = (offset = 0) => {
  const hours = Array.from({ length: 25 }, (_, index) => index);
  const days = Array.from({ length: 8 }, (_, index) => index);
  const flat = (value: number) => hours.map(() => value);
  return {
    utc_offset_seconds: offset,
    current: { time: START + 1800, temperature_2m: 8.4, weather_code: 51, is_day: 1, wind_speed_10m: 18 },
    minutely_15: { time: [], precipitation: [0.4, 0.05, 0.05, 0, 0, 0] },
    hourly: {
      time: hours.map((hour) => START + hour * 3600), temperature_2m: hours.map((hour) => 8 + hour / 10), weather_code: hours.map((hour) => (hour === 3 ? 65 : 2)), cloud_cover: flat(50),
      precipitation: hours.map((hour) => (hour === 3 ? 4 : 0)), precipitation_probability: hours.map((hour) => (hour === 3 ? 90 : 5)), visibility: flat(12_300), wind_speed_10m: flat(20), is_day: hours.map((hour) => (hour < 3 ? 1 : 0)),
    },
    daily: {
      time: days.map((day) => DAY - offset + day * 86_400), weather_code: days.map(() => 3), temperature_2m_max: days.map((day) => 10 + day), temperature_2m_min: days.map((day) => 5 - day), temperature_2m_mean: days.map(() => 7.7),
      sunrise: days.map((day) => DAY + day * 86_400 + 31_200), sunset: days.map((day) => DAY + day * 86_400 + 58_300), precipitation_sum: days.map((day) => day * 2),
    },
  };
};
const air = () => ({ hourly: { time: Array.from({ length: 72 }, (_, hour) => DAY + hour * 3600), european_aqi: Array.from({ length: 72 }, (_, hour) => (hour === 14 ? 41 : 20)), birch_pollen: Array(72).fill(3), grass_pollen: Array(72).fill(null) } });
const DUBLIN = { lat: 53.35, lon: -6.25 };
const clock = (time: number) => new Date(time).getHours();

test('rain is in the hour it falls in, now is measured now', () => {
  const { hours, soon } = forecastFrom(answer(), air(), 'Dublin', DUBLIN)!;
  assert.equal(hours.length, 24);
  assert.deepEqual([hours[0].temperature, hours[0].code, hours[0].rain, hours[0].visibility], [8.4, 51, 0.2, 12.3]);
  assert.deepEqual([hours[1].rain, hours[2].rain, hours[2].code, hours[2].chance, hours[3].rain], [0, 4, 65, 90, 0]);
  assert.deepEqual(soon, [0.2, 0.2, 0, 0, 0]);
  assert.deepEqual([hours[1].aqi, hours[1].pollen], [41, 3]);
});

test('days have their own numbers, and the air is missing where nobody knows it', () => {
  const { days } = forecastFrom(answer(), air(), 'Dublin', DUBLIN)!;
  assert.deepEqual([days.length, days[2].high, days[2].low, days[2].temperature, days[2].rain], [8, 12, 3, 7.7, 4]);
  assert.deepEqual([days[0].aqi, days[5].aqi, days[5].pollen], [41, null, null]);
});

test('how likely it rains today is about what is left of today', () => {
  const { hours, days } = forecastFrom(answer(), null, 'Dublin', DUBLIN)!;
  const left = hours.filter(({ time }) => new Date(time).getDate() === new Date(hours[0].time).getDate()).map(({ chance }) => chance ?? 0);
  assert.equal(days[0].chance, Math.max(...left));
});

test('the page and the watch have the same weather', () => {
  const page = forecastFrom(answer(), null, 'Dublin', DUBLIN)!;
  const watch = weatherFrom(answer(), 'Dublin')!;
  assert.deepEqual([page.hours[0].temperature, page.hours[0].code], [watch.temperature, watch.code]);
  assert.deepEqual(page.hours.slice(1).map(({ code, temperature, chance }) => [code, temperature, chance]), watch.hours.slice(1).map(({ code, temperature, rain }) => [code, temperature, rain]));
  assert.deepEqual(page.days.map(({ high, low, code }) => [high, low, code]), watch.days.map(({ high, low, code }) => [high, low, code]));
  assert.equal(page.hours[0].aqi, null);
});

test('the clock is that of the place', () => {
  const here = forecastFrom(answer(0), null, 'x', DUBLIN)!;
  const east = forecastFrom(answer(5.5 * 3600), null, 'x', { lat: 17.4, lon: 78.5 })!;
  assert.equal(clock(here.hours[0].time), 13);
  assert.equal(clock(east.hours[0].time), 18);
});

test('half an answer is none', () => {
  for (const wrong of [null, {}, { ...answer(), current: {} }, { ...answer(), hourly: {} }, { ...answer(), daily: {} }]) assert.equal(forecastFrom(wrong, null, 'x', DUBLIN), null);
});

test('old after five minutes, or when the hour is over', () => {
  const at = Date.UTC(2026, 11, 26, 13, 10);
  assert.deepEqual([isOld(at, at + 4 * 60_000), isOld(at, at + 5 * 60_000), isOld(at + 49 * 60_000, at + 51 * 60_000)], [false, true, true]);
});
