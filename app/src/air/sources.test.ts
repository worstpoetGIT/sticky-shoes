import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { weatherFrom } from '../sky.ts';
import { fromApple, type AppleHour, type AppleTold } from './apple.ts';
import { forecastFrom } from './forecast.ts';
import { fromGoogle } from './google.ts';
import { countyOf, dublinAhead, fromMet, inIreland, reportFrom, warningsFrom } from './met.ts';
import { sunAt } from './moon.ts';
import { ACROSS, AROUND, isRain, newest, spotOn } from './radar.ts';
import { codeNow, tableOf, withRadar, type Spell } from './spells.ts';
import { isOver, isStale, partsNeeded, providersOn, turnsOf } from './turns.ts';

const HOUR = 3600;
/** 14:20 in Greenwich */
const NOW = Date.UTC(2026, 4, 4, 14, 20) / 1000;
const START = NOW - 1200;
const iso = (seconds: number) => new Date(seconds * 1000).toISOString();
const DUBLIN = { lat: 53.35, lon: -6.25 };

// As in the examples on Google's own pages
const ghour = (index: number, more = {}) => ({
  interval: { startTime: iso(START + index * HOUR), endTime: iso(START + (index + 1) * HOUR) }, displayDateTime: { hours: 15 + index, utcOffset: '3600s' }, isDaytime: true,
  weatherCondition: { type: 'PARTLY_CLOUDY' }, temperature: { degrees: 10 + index }, feelsLikeTemperature: { degrees: 8 + index }, dewPoint: { degrees: 5 }, relativeHumidity: 70, uvIndex: 3,
  precipitation: { probability: { percent: 10, type: 'RAIN' }, qpf: { quantity: 0 } }, airPressure: { meanSeaLevelMillibars: 1010 }, wind: { direction: { degrees: 250 }, speed: { value: 20 }, gust: { value: 35 } }, visibility: { distance: 16 }, cloudCover: 50, ...more,
});
const half = (type: string, percent: number, quantity: number) => ({ weatherCondition: { type }, precipitation: { probability: { percent }, qpf: { quantity } }, wind: { direction: { degrees: 200 }, speed: { value: 15 }, gust: { value: 30 } }, cloudCover: 60, relativeHumidity: 80, uvIndex: 2 });
const gday = (day: number) => ({ displayDate: { year: 2026, month: 5, day }, daytimeForecast: half('CLOUDY', 10, 0), nighttimeForecast: half('LIGHT_RAIN', 60, 1.2), maxTemperature: { degrees: 15 }, minTemperature: { degrees: 7 }, feelsLikeMaxTemperature: { degrees: 13 }, feelsLikeMinTemperature: { degrees: 5 }, sunEvents: { sunriseTime: '2026-05-04T04:40:35.703929582Z', sunsetTime: '2026-05-04T19:58:00Z' } });
const google = (more: Record<number, object> = {}, now?: object, minutes?: object) => fromGoogle({ now, minutes, hours: { forecastHours: Array.from({ length: 24 }, (_, index) => ghour(index, more[index])) }, days: { forecastDays: [4, 5, 6].map(gday) } }, NOW);

test('from Google: page and watch say the same, and rain is in its hour', () => {
  const table = tableOf(google({ 2: { weatherCondition: { type: 'RAIN' }, precipitation: { probability: { percent: 80 }, qpf: { quantity: 1.4 } } } }, ghour(0, { temperature: { degrees: 9.4 }, weatherCondition: { type: 'LIGHT_RAIN' } })));
  const page = forecastFrom(table, null, 'Dublin', DUBLIN)!;
  const watch = weatherFrom(table, 'Dublin')!;
  assert.deepEqual([page.hours.length, page.days.length, watch.source], [24, 3, 'Google']);
  assert.deepEqual([page.hours[0].temperature, page.hours[0].code, page.hours[1].rain, page.hours[2].rain, page.hours[2].code, page.hours[2].chance, page.hours[3].code], [9.4, 61, 0, 1.4, 63, 80, 2]);
  assert.deepEqual([watch.temperature, watch.code, watch.hours[2].rain], [9.4, 61, 80]);
  assert.deepEqual([page.days[1].high, page.days[1].chance, page.days[1].code, page.days[1].rain], [15, 60, 61, 1.2]);
  assert.equal(page.hours[0].visibility, 16);
});

/** What core/src/weather.rs refuses, and the whole sync with it */
function fits(watch: ReturnType<typeof weatherFrom>) {
  assert.ok(watch);
  const whole = [watch.time, watch.code, ...watch.hours.flatMap(({ time, code }) => [time, code]), ...watch.days.flatMap(({ code, sunrise, sunset }) => [code, sunrise, sunset])];
  assert.ok(whole.every(Number.isInteger), `${whole.filter((one) => !Number.isInteger(one))}`);
  const all = [watch.temperature, watch.feels, watch.humidity, watch.wind_from, watch.wind, watch.uv, ...watch.hours.flatMap(({ temperature, rain, uv }) => [temperature, rain, uv]), ...watch.days.flatMap(({ high, low }) => [high, low])];
  assert.ok(all.every(Number.isFinite));
}
test('the watch gets whole seconds from everyone', () => {
  fits(weatherFrom(tableOf(google({}, ghour(0))), 'Dublin'));
  const fine = tableOf({ ...google(), at: NOW + 0.7 }) as { hourly: { time: number[] }; daily: { sunrise: number[]; sunset: number[] } };
  fits(weatherFrom({ ...fine, hourly: { ...fine.hourly, time: fine.hourly.time.map((time) => time + 0.25) }, daily: { ...fine.daily, sunset: fine.daily.sunset.map((time) => time + 0.602) } }, 'Dublin'));
});

test('a chance of showers is not rain yet, a new word is what the clouds say, and fog is where one cannot see far', () => {
  const code = (hour: object) => forecastFrom(tableOf(google({ 1: hour })), null, 'x', DUBLIN)!.hours[1].code;
  assert.equal(code({ weatherCondition: { type: 'CHANCE_OF_SHOWERS' }, precipitation: { probability: { percent: 20 }, qpf: { quantity: 0 } } }), 2);
  assert.equal(code({ weatherCondition: { type: 'CHANCE_OF_SHOWERS' }, precipitation: { probability: { percent: 45 }, qpf: { quantity: 0 } } }), 80);
  assert.equal(code({ weatherCondition: { type: 'SOMETHING_NEW' }, cloudCover: 95 }), 3);
  assert.equal(code({ weatherCondition: { type: 'CLOUDY' }, visibility: { distance: 0.4 } }), 45);
});

test('hours that are over are gone, and half an answer is none', () => {
  const told = google();
  assert.equal(forecastFrom(tableOf({ ...told, at: NOW + 3 * HOUR }), null, 'x', DUBLIN)!.hours.length, 21);
  assert.equal(tableOf({ ...told, hours: [] }), null);
  assert.equal(tableOf(fromGoogle({ hours: {}, days: null }, NOW)), null);
});

const spell = (more: Partial<Spell>): Spell => ({ time: NOW, sky: { code: 3 }, day: true, temperature: 9, feels: 7, humidity: 80, dew: 5, cover: 40, uv: 1, wind: 10, gust: 20, from: 200, pressure: 1010, visibility: 10_000, mm: 0, chance: 0, ...more });
test('the radar has the last word on whether it rains now', () => {
  assert.equal(codeNow(spell({}), true), 80);
  assert.equal(codeNow(spell({ temperature: -1 }), true), 85);
  assert.equal(codeNow(spell({ sky: { code: 63 }, chance: 90 }), false), 2);
  assert.equal(codeNow(spell({ sky: { code: 63 } }), null), 63);
  assert.equal(codeNow(spell({ sky: { code: 95 }, chance: 90 }), false), 95, 'thunder may be near without rain here');
  const five = { current: { weather_code: 3, temperature_2m: 8 }, hourly: { cloud_cover: [90] }, minutely_15: { precipitation: [0, 0, 0] } };
  const wet = withRadar(five, true) as typeof five;
  assert.deepEqual([wet.current.weather_code, wet.minutely_15.precipitation], [80, [0, 0.05, 0]]);
  assert.equal(withRadar(five, null), five);
});

test('the next hour in quarters, from pieces of two minutes', () => {
  const segments = Array.from({ length: 60 }, (_, index) => ({ timeFrame: { startTime: iso(NOW + index * 120), endTime: iso(NOW + (index + 1) * 120) }, probability: index < 20 ? 80 : 20, qpf: { quantity: 0.1 } }));
  const { soon } = forecastFrom(tableOf(google({}, undefined, { segments })), null, 'x', DUBLIN)!;
  // 0.1 in two minutes are 3 in an hour
  assert.deepEqual(soon.map((value) => Math.round(value * 10) / 10), [3, 3, 3, 0, 0]);
});

const ahour = (index: number, more: Partial<AppleHour> = {}): AppleHour => {
  const { sky: _, ...rest } = spell({ time: START + index * HOUR, temperature: 11 + index });
  return { ...rest, word: 'mostlyCloudy', ...more };
};
test('from Apple, with the names it uses', () => {
  const told: AppleTold = {
    offset: 3600, now: ahour(0, { word: 'drizzle', mm: 0.4, chance: 100 }), hours: Array.from({ length: 25 }, (_, index) => ahour(index, index === 3 ? { word: 'heavyRain', chance: 90, mm: 5 } : {})), pieces: [], legal: '',
    days: [4, 5].map((day) => ({ time: Date.UTC(2026, 4, day) / 1000 - 3600, word: 'thunderstorms', high: 17, low: 8, feels: null, sunrise: NOW, sunset: NOW, humidity: null, mm: 6, chance: 80, cover: null, wind: 20, gust: null, from: 200, uv: 4 })),
  };
  const page = forecastFrom(tableOf(fromApple(told, NOW)), null, 'x', DUBLIN)!;
  assert.deepEqual([page.hours[0].code, page.hours[1].code, page.hours[3].code, page.days[0].code, page.days[1].high], [51, 3, 65, 95, 17]);
  // Every field that Swift writes is one that is read here
  const swift = readFileSync(new URL('../../modules/sticky-core/ios/AppleWeather.swift', import.meta.url), 'utf8');
  for (const name of [...Object.keys(ahour(0)), ...Object.keys(told.days[0]), 'offset', 'now', 'hours', 'days', 'pieces', 'legal']) assert.ok(swift.includes(`"${name}"`), name);
});

const met = (from: number) => {
  const point = (at: number, degrees: number) => `<time datatype="forecast" from="${iso(at)}" to="${iso(at)}"><location altitude="30"><temperature id="TTT" unit="celsius" value="${degrees}"/><windDirection id="dd" deg="255.0" name="W"/><windSpeed id="ff" mps="5.0" beaufort="3" name="x"/><windGust id="ff_gust" mps="10.0"/><humidity value="80.0" unit="percent"/><pressure id="pr" unit="hPa" value="1013.5"/><cloudiness id="NN" percent="20.0"/><dewpointTemperature id="TD" unit="celsius" value="2.3"/></location></time>`;
  const fall = (at: number, long: number, mm: number, chance: number, symbol: string) => `<time datatype="forecast" from="${iso(at)}" to="${iso(at + long * HOUR)}"><location altitude="30"><precipitation unit="mm" value="${mm}" minvalue="0.0" maxvalue="0.3" probability="${chance}"/><symbol id="${symbol}" number="2"/></location></time>`;
  return `<weatherdata><product>${Array.from({ length: 30 }, (_, index) => point(from + index * HOUR, 10 + (index % 5)) + fall(from + index * HOUR, 1, index === 2 ? 1.5 : 0, index === 2 ? 74.7 : 3, index === 2 ? 'LightRain' : 'LightCloud')).join('')}${point(from + 30 * HOUR, 9)}${fall(from + 30 * HOUR, 6, 6, 60, 'Rain')}</product></weatherdata>`;
};
test('from Met Éireann, which begins with the next full hour', () => {
  const told = fromMet(met(START + HOUR), NOW, 3600, 53.35, -6.25)!;
  const page = forecastFrom(tableOf(told), null, 'x', DUBLIN)!;
  assert.deepEqual([page.hours[0].temperature, page.hours[1].temperature, page.hours[3].code, page.hours[3].chance, page.hours[3].rain, Math.round(page.hours[0].wind)], [10, 10, 61, 75, 1.5, 18]);
  assert.equal(told.hours[told.hours.length - 1].mm, 1, 'six millimetres in six hours');
  assert.ok(told.hours[0].feels! < 8 && told.days.length >= 2);
  assert.equal(fromMet('<weatherdata><meta/><product class="pointData"/></weatherdata>', NOW, 0, 17, 78), null);
  assert.deepEqual([inIreland(53.35, -6.25), inIreland(51.5, -0.1), inIreland(17.4, 78.5)], [true, false, false]);
});

test('the clock in Dublin, and the sun', () => {
  assert.deepEqual([[2026, 0, 1], [2026, 2, 28], [2026, 2, 30], [2026, 9, 24], [2026, 9, 26]].map(([y, m, d]) => dublinAhead(Date.UTC(y, m, d, 12) / 1000)), [0, 0, 3600, 3600, 0]);
  assert.ok(sunAt(Date.UTC(2026, 5, 21, 12, 25), 53.35, -6.25) > 59.5 && sunAt(Date.UTC(2026, 5, 21, 0, 25), 53.35, -6.25) < 0);
});

test('warnings: the ones for here first, the worst before the others, word for word', () => {
  // As in the description of Met Éireann
  const one = { id: 1, capId: 'a', type: 'Rain', severity: 'Moderate', certainty: 'Likely', level: 'Yellow', onset: '2026-05-04T10:00:00+01:00', expiry: '2026-05-05T14:00:00+01:00', headline: 'Rain warning for Ireland', description: '<p>Heavy showers.</p>', regions: ['EI07', 'EI30'] };
  const all = [one, { ...one, capId: 'b', level: 'Orange', type: 'Wind', regions: ['EI06'] }, { ...one, capId: 'c', level: 'Red' }, { ...one, capId: 'over', expiry: '2026-05-04T12:00:00+01:00' }, { ...one, capId: 'sea', regions: ['EI805', 'EI823'] }];
  const found = warningsFrom(all, 'EI07', NOW * 1000);
  assert.deepEqual(found.map(({ id, level, here }) => [id, level, here]), [['c', 'red', true], ['a', 'yellow', true], ['b', 'orange', false]]);
  assert.equal(found[1].text, 'Heavy showers.');
  assert.deepEqual([warningsFrom([], null, 0), warningsFrom({ error: 1 }, null, 0)], [[], []]);
  assert.deepEqual([countyOf(['County Dublin']), countyOf([null, 'Co. Wicklow']), countyOf(['Leinster', 'Telangana'])], ['EI07', 'EI31', null]);
});

test('the report', () => {
  const report = reportFrom({ forecasts: [{ regions: [{ region: 'National' }, { issued: '2026-05-04T14:00:00Z' }, { today: '' }, { tonight: 'Dry &amp; clear.' }, { tomorrow: 'Windy.' }] }] })!;
  assert.deepEqual(report.parts, [{ name: 'tonight', text: 'Dry & clear.' }, { name: 'tomorrow', text: 'Windy.' }]);
  assert.equal(reportFrom({}), null);
});

test('the radar looks at the right place', () => {
  // Checked against the picture of 26 December 2026, when it hailed at the airport of Dublin and nowhere around
  const { column, row, left, top } = spotOn(53.42, -6.27);
  assert.deepEqual([column, row], [61, 41]);
  assert.ok(left > 0 && top > 0 && left < ACROSS - 2 * AROUND && top < ACROSS - 2 * AROUND);
  const list = { host: 'https://x', radar: { past: [{ time: NOW - 1200, path: '/a' }, { time: NOW - 600, path: '/b' }] } };
  assert.equal(newest(list, NOW)!.address(53.42, -6.27), 'https://x/b/512/7/61/41/2/0_0.png');
  assert.equal(newest(list, NOW + 2 * HOUR), null, 'too old');
  const dots = (wet: number) => Array.from({ length: 81 * 4 }, (_, index) => (index % 4 === 3 && index / 4 < wet ? 255 : 0));
  assert.deepEqual([isRain(dots(0)), isRain(dots(10)), isRain(dots(30)), isRain([])], [false, false, true, false]);
});

test('who is asked, one after the other', () => {
  assert.deepEqual([providersOn('ios'), providersOn('android')], [['apple', 'google', 'meteo'], ['google', 'meteo']]);
  assert.deepEqual([turnsOf('apple', true), turnsOf('google', false), turnsOf('meteo', true)], [['apple', 'meteo', 'met'], ['google', 'meteo'], ['meteo', 'met']]);
});

test('nothing is asked again before it is old', () => {
  assert.deepEqual([partsNeeded(true).length, partsNeeded(false)], [4, ['hours', 'days']]);
  assert.deepEqual([isStale('now', 4 * 60_000, true), isStale('now', 5 * 60_000, true), isStale('hours', 40 * 60_000, false), isOver('now', 30 * 60_000), isOver('days', 7 * 3_600_000)], [false, true, false, true, false]);
});
