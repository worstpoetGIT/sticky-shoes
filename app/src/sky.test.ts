import assert from 'node:assert/strict';
import test from 'node:test';
import { addressFor, coarse, nowOf, signOf, skyDuring, skyWord, weatherFrom } from './sky.ts';

const answer = () => ({
  current: { time: 1798200000, temperature_2m: 13.7, relative_humidity_2m: 82, apparent_temperature: 11.4, weather_code: 3, wind_speed_10m: 17.3, wind_direction_10m: 208, uv_index: 0.05 },
  hourly: { time: [1798200000, 1798203600], temperature_2m: [13.7, 13.9], weather_code: [3, 61], cloud_cover: [90, 80], precipitation_probability: [2, 70], uv_index: [0, 0.1] },
  daily: { weather_code: [53, 63, null, 3], temperature_2m_max: [14.6, 13.2, 1, 1], temperature_2m_min: [11.6, 5.2, 1, 1], sunrise: [1798187983, 1798274398], sunset: [1798215027, 1798301470] },
});

test('the answer of the service becomes the weather of the watch', () => {
  const weather = weatherFrom(answer(), 'Dublin')!;
  assert.deepEqual([weather.place, weather.temperature, weather.wind_from, weather.hours.length], ['Dublin', 13.7, 208, 2]);
  // The rain that stands at the end of the hour falls in it
  assert.deepEqual(weather.hours.map(({ code, rain }) => [code, rain]), [[61, 70], [61, 0]]);
  assert.deepEqual(weather.days.map((day) => day.high), [14.6, 13.2], 'ends before a hole');
});

test('half an answer is no weather', () => {
  for (const wrong of [null, {}, { error: true }, { ...answer(), current: {} }, { ...answer(), daily: {} }, { ...answer(), hourly: { time: [1] } }]) assert.equal(weatherFrom(wrong, 'x'), null);
});

test('the service only learns roughly where', () => {
  assert.deepEqual([coarse(53.34981), coarse(-6.26031), coarse(0)], [53.35, -6.25, 0]);
  const address = new URL(addressFor(53.34981, -6.26031));
  assert.equal(address.searchParams.get('latitude'), '53.35');
  assert.ok(!address.href.includes('34981'));
  assert.deepEqual([0, 2, 45, 61, 63, 67, 75, 81, 82, 86, 99].map(skyWord), ['Clear', 'Partly cloudy', 'Fog', 'Light rain', 'Rain', 'Freezing rain', 'Snow', 'Showers', 'Heavy rain', 'Snow', 'Thunderstorm']);
});

test('after the rain the clouds are left, and fog stays where it is', () => {
  const hourly = { weather_code: [61, 1, 45, 61, 61], cloud_cover: [40, 10, 100, 90, 95] };
  assert.deepEqual([0, 1, 2, 3].map((index) => skyDuring(hourly, index)), [2, 1, 61, 61]);
  assert.equal(skyDuring({ weather_code: [61, 3], cloud_cover: [90, 100] }, 0), 3);
  assert.equal(skyDuring({}, 0), null);
});

test('the top of the pages: how warm it is now, and never an old number', () => {
  const weather = weatherFrom(answer(), 'Dublin')!;
  assert.deepEqual(nowOf(weather, 1798200000 + 600), { degrees: '14°', sign: 'cloud', word: 'Overcast' });
  // An hour later the forecast of that hour
  assert.deepEqual(nowOf(weather, 1798203600 + 600), { degrees: '14°', sign: 'rain', word: 'Light rain' });
  assert.equal(nowOf(weather, 1798203600 + 3600), null);
  assert.deepEqual([-0.4, -3.2].map((temperature) => nowOf({ ...weather, temperature }, 1798200000)!.degrees), ['0°', '−3°']);
  // After the sun is down
  assert.equal(nowOf({ ...weather, code: 0, time: 1798220000 }, 1798220000)!.sign, 'moon');
  assert.deepEqual([[0, false], [2, true], [48, false], [81, true], [75, false], [96, false], [61, true]].map(([code, dark]) => signOf(code as number, dark as boolean)), ['sun', 'some night', 'fog', 'shower night', 'snow', 'storm', 'rain']);
});
