import assert from 'node:assert/strict';
import { test } from 'node:test';
import { weatherFrom } from '../sky.ts';
import { forecastFrom } from './forecast.ts';
import { mixed, MODELS } from './mix.ts';

const START = Date.UTC(2026, 11, 26, 13) / 1000;
/** `of`: what each of the five says, for every hour */
const table = (rows: Record<string, (model: number, hour: number) => number | null>, hours = 25) => ({
  time: Array.from({ length: hours }, (_, hour) => START + hour * 3600),
  ...Object.fromEntries(Object.entries(rows).flatMap(([name, of]) => MODELS.map((model, index) => [`${name}_${model}`, Array.from({ length: hours }, (_, hour) => of(index, hour))]))),
});
const answer = (rain: (model: number, hour: number) => number, more = {}) => ({
  current: { time: START + 1800, temperature_2m: 99, weather_code: 95, is_day: 1 },
  minutely_15: { time: [1, 2, 3, 4, 5, 6], ...Object.fromEntries(MODELS.map((model, index) => [`precipitation_${model}`, Array(6).fill(rain(index, 1) / 4)])) },
  hourly: { ...table({ temperature_2m: (model, hour) => 8 + model + hour, weather_code: (model, hour) => (rain(model, hour) ? 61 : 3), cloud_cover: () => 50, precipitation: rain, precipitation_probability: () => 20, wind_direction_10m: (model) => [350, 10, 20, 340, 0][model], is_day: () => 1, wind_speed_10m: () => 20, ...more }), uv_index_best_match: Array(25).fill(2) },
  daily: { ...table({ weather_code: () => 3, cloud_cover_mean: () => 90, temperature_2m_max: (model, day) => (model === 3 && day > 3 ? null : 10 + model), temperature_2m_min: () => 2, precipitation_sum: () => 0 }, 8), time: Array.from({ length: 8 }, (_, day) => Date.UTC(2026, 11, 26 + day) / 1000) },
});
type Plain = Record<'hourly' | 'daily' | 'current', Record<string, number[] & number>>;

test('the average of all, and north is between 350 and 10 degrees', () => {
  const { hourly, daily, current } = mixed(answer(() => 0)) as Plain;
  assert.deepEqual([hourly.temperature_2m[0], hourly.wind_direction_10m[0], hourly.uv_index[0]], [10, 0, 2]);
  assert.deepEqual([daily.temperature_2m_max[0], daily.temperature_2m_max[5]], [12, 11.75], 'who does not look that far does not count');
  assert.deepEqual([current.temperature_2m, current.weather_code], [10.5, 2], 'half past, and not what one alone says');
});

test('one alone makes no rain, two do, and so does one when the others think it likely', () => {
  const one = mixed(answer((model) => (model === 0 ? 3 : 0))) as Plain;
  assert.deepEqual([one.hourly.precipitation[0], one.hourly.weather_code[0], one.current.weather_code], [0, 2, 2]);
  const two = mixed(answer((model) => (model < 2 ? 1 : 0))) as Plain;
  assert.deepEqual([two.hourly.precipitation[0], two.hourly.weather_code[0], two.current.weather_code], [0.4, 61, 61]);
  assert.deepEqual([one.hourly.precipitation_probability[0], two.hourly.precipitation_probability[0]], [20, 40]);
  // As on 26 December at 13:00, when it rained and we said dry
  const likely = mixed(answer((model) => (model === 3 ? 3 : 0), { precipitation_probability: (model: number) => [0, 0, 95, null, 70][model] })) as Plain;
  assert.deepEqual([likely.hourly.precipitation_probability[0], Math.round(likely.hourly.precipitation[0] * 10), likely.hourly.weather_code[0]], [41, 6, 61]);
});

test('page and watch are made of the same mix', () => {
  const mix = mixed(answer((model, hour) => (hour === 4 && model < 3 ? 2 : 0)));
  const page = forecastFrom(mix, null, 'Dublin', { lat: 53.35, lon: -6.25 })!;
  const watch = weatherFrom(mix, 'Dublin')!;
  assert.deepEqual(page.hours.map(({ code }) => code), [watch.code, ...watch.hours.slice(1).map(({ code }) => code)]);
  assert.equal(page.hours[3].code, 61);
  assert.equal(page.hours[0].temperature, watch.temperature);
});

test('an answer of one service stays as it is', () => {
  const plain = { hourly: { time: [1], temperature_2m: [3] } };
  assert.equal(mixed(plain), plain);
  assert.equal(mixed(null), null);
});
