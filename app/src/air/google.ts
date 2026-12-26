// The weather from Google (Weather API of the Google Maps Platform). Only what makes sense of its answers: who asks, and how
// often, is in ../weatherFrom.ts.
import type { DaySpell, Piece, Sky, Spell, Told } from './spells.ts';

type Any = { [name: string]: Any | undefined } & { length?: number };
const at = (from: unknown, path: string): unknown => path.split('.').reduce<unknown>((inner, name) => (inner as Any | undefined)?.[name], from);
const num = (from: unknown, path: string): number | null => {
  const value = at(from, path);
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
};
const seconds = (from: unknown, path: string): number | null => {
  const time = Date.parse(String(at(from, path)));
  return Number.isNaN(time) ? null : time / 1000;
};
const list = (from: unknown, name: string): unknown[] => {
  const all = at(from, name);
  return Array.isArray(all) ? all : [];
};

const WORDS: Record<string, number> = {
  CLEAR: 0, MOSTLY_CLEAR: 1, PARTLY_CLOUDY: 2, MOSTLY_CLOUDY: 3, CLOUDY: 3,
  LIGHT_RAIN: 61, RAIN: 63, LIGHT_TO_MODERATE_RAIN: 63, WIND_AND_RAIN: 63, HEAVY_RAIN: 65, MODERATE_TO_HEAVY_RAIN: 65, RAIN_PERIODICALLY_HEAVY: 65,
  LIGHT_RAIN_SHOWERS: 80, CHANCE_OF_SHOWERS: 80, SCATTERED_SHOWERS: 80, RAIN_SHOWERS: 81, HAIL: 81, HAIL_SHOWERS: 81, HEAVY_RAIN_SHOWERS: 82,
  LIGHT_SNOW: 71, RAIN_AND_SNOW: 71, SNOW: 73, LIGHT_TO_MODERATE_SNOW: 73, BLOWING_SNOW: 73, HEAVY_SNOW: 75, MODERATE_TO_HEAVY_SNOW: 75, SNOWSTORM: 75, HEAVY_SNOW_STORM: 75, SNOW_PERIODICALLY_HEAVY: 75,
  LIGHT_SNOW_SHOWERS: 85, CHANCE_OF_SNOW_SHOWERS: 85, SCATTERED_SNOW_SHOWERS: 85, SNOW_SHOWERS: 85, HEAVY_SNOW_SHOWERS: 86,
  THUNDERSTORM: 95, THUNDERSHOWER: 95, LIGHT_THUNDERSTORM_RAIN: 95, SCATTERED_THUNDERSTORMS: 95, HEAVY_THUNDERSTORM: 95,
};
function skyOf(from: unknown): Sky {
  const word = String(at(from, 'weatherCondition.type') ?? '');
  return { code: WORDS[word] ?? null, ...(/^(CHANCE_|SCATTERED_)/.test(word) && { maybe: true as const }) };
}

function spellOf(from: unknown, time: number | null): Spell | null {
  const temperature = num(from, 'temperature.degrees');
  if (time === null || temperature === null) return null;
  const far = num(from, 'visibility.distance');
  return {
    time, temperature,
    sky: skyOf(from),
    day: at(from, 'isDaytime') !== false,
    feels: num(from, 'feelsLikeTemperature.degrees'),
    humidity: num(from, 'relativeHumidity'),
    dew: num(from, 'dewPoint.degrees'),
    cover: num(from, 'cloudCover'),
    uv: num(from, 'uvIndex'),
    wind: num(from, 'wind.speed.value'),
    gust: num(from, 'wind.gust.value'),
    from: num(from, 'wind.direction.degrees'),
    pressure: num(from, 'airPressure.meanSeaLevelMillibars'),
    visibility: far === null ? null : far * 1000,
    mm: num(from, 'precipitation.qpf.quantity') ?? 0,
    chance: num(from, 'precipitation.probability.percent'),
  };
}

const known = (values: (number | null)[]) => values.filter((value): value is number => value !== null);
const most = (values: (number | null)[]) => (known(values).length ? Math.max(...known(values)) : null);
const mean = (values: (number | null)[]) => (known(values).length ? known(values).reduce((sum, value) => sum + value, 0) / known(values).length : null);

function dayOf(from: unknown, offset: number): DaySpell | null {
  const [year, month, day, high, low] = ['displayDate.year', 'displayDate.month', 'displayDate.day', 'maxTemperature.degrees', 'minTemperature.degrees'].map((path) => num(from, path));
  if (year === null || month === null || day === null || high === null || low === null) return null;
  const halves = [at(from, 'daytimeForecast'), at(from, 'nighttimeForecast')];
  const both = (path: string) => halves.map((half) => num(half, path));
  // The daytime decides how a day looks, unless it only rains at night
  const wet = halves.find((half) => (skyOf(half).code ?? 0) > 48 && ((num(half, 'precipitation.probability.percent') ?? 0) >= 35 || (num(half, 'precipitation.qpf.quantity') ?? 0) >= 0.1));
  return {
    time: Date.UTC(year, month - 1, day) / 1000 - offset,
    sky: skyOf(wet ?? halves[0]),
    high, low,
    feels: mean([num(from, 'feelsLikeMaxTemperature.degrees'), num(from, 'feelsLikeMinTemperature.degrees')]),
    sunrise: seconds(from, 'sunEvents.sunriseTime'),
    sunset: seconds(from, 'sunEvents.sunsetTime'),
    humidity: mean(both('relativeHumidity')),
    mm: known(both('precipitation.qpf.quantity')).reduce((sum, value) => sum + value, 0),
    chance: most(both('precipitation.probability.percent')),
    cover: mean(both('cloudCover')),
    wind: most(both('wind.speed.value')),
    gust: most(both('wind.gust.value')),
    from: both('wind.direction.degrees').find((value) => value !== null) ?? null,
    uv: most(both('uvIndex')),
  };
}

/** `now` and `minutes` may be missing. `time` in seconds. */
export function fromGoogle({ now, hours, days, minutes }: { now?: unknown; hours: unknown; days: unknown; minutes?: unknown }, time: number): Told {
  const all = list(hours, 'forecastHours');
  const offset = Number.parseFloat(String(at(all[0], 'displayDateTime.utcOffset') ?? '0')) || 0;
  const own = <T>(values: (T | null)[]) => values.filter((value): value is T => value !== null);
  return {
    source: 'Google',
    at: time,
    offset,
    now: now ? spellOf(now, time) : null,
    hours: own(all.map((hour) => spellOf(hour, seconds(hour, 'interval.startTime')))),
    days: own(list(days, 'forecastDays').map((day) => dayOf(day, offset))),
    pieces: own(list(minutes, 'segments').map((piece): Piece | null => {
      const [from, to] = [seconds(piece, 'timeFrame.startTime'), seconds(piece, 'timeFrame.endTime')];
      return from === null || to === null || to <= from ? null : { from, to, mm: num(piece, 'qpf.quantity') ?? 0, chance: num(piece, 'probability') ?? 0 };
    })),
  };
}
