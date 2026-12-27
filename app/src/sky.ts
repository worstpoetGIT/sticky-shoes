// Makes what the watch wants to know out of the answer of the weather service (open-meteo.com)

import { ASKED } from './air/mix.ts';

/** See core/src/weather.rs */
export type Weather = {
  place: string;
  source: string;
  time: number;
  code: number;
  temperature: number;
  feels: number;
  humidity: number;
  wind_from: number;
  wind: number;
  uv: number;
  hours: { time: number; code: number; temperature: number; rain: number; uv: number }[];
  days: { code: number; high: number; low: number; sunrise: number; sunset: number }[];
};

/** About five kilometres: enough for the weather, and it does not tell where someone lives */
export const coarse = (degrees: number) => Number((Math.round(degrees * 20) / 20).toFixed(2));

const NOW = 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,uv_index,is_day';
const HOURS = `${NOW},precipitation_probability,precipitation,dew_point_2m,cloud_cover,visibility,pressure_msl,wind_gusts_10m`;
const DAYS =
  'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,temperature_2m_mean,apparent_temperature_mean,relative_humidity_2m_mean,dew_point_2m_mean,precipitation_sum,'
  + 'precipitation_probability_max,cloud_cover_mean,visibility_mean,pressure_msl_mean,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,uv_index_max';

/** Everything for the page and for the watch in one answer, so that both always show the same */
export const addressFor = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: String(coarse(lat)),
    longitude: String(coarse(lon)),
    current: NOW,
    hourly: HOURS,
    daily: DAYS,
    models: ASKED,
    minutely_15: 'precipitation',
    timeformat: 'unixtime',
    timezone: 'auto',
    forecast_days: '8',
    // One more than is shown: the rain of an hour stands at its end
    forecast_hours: '25',
    forecast_minutely_15: '6',
  })}`;

/** Days that are over, for the workouts in them. Written as 2026-12-24, in the time of Greenwich. */
export const pastAddressFor = (lat: number, lon: number, from: string, to: string) =>
  `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: String(coarse(lat)),
    longitude: String(coarse(lon)),
    hourly: 'temperature_2m,apparent_temperature,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,is_day',
    models: ASKED,
    timeformat: 'unixtime',
    timezone: 'GMT',
    start_date: from,
    end_date: to,
  })}`;

/** Air quality and pollen come from another desk of the same service */
export const airAddressFor = (lat: number, lon: number) =>
  `https://air-quality-api.open-meteo.com/v1/air-quality?${new URLSearchParams({
    latitude: String(coarse(lat)),
    longitude: String(coarse(lon)),
    hourly: 'european_aqi,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,olive_pollen,ragweed_pollen',
    timeformat: 'unixtime',
    timezone: 'auto',
    forecast_days: '7',
  })}`;

type Row = Record<string, unknown>;
export const list = (from: unknown, name: string): (number | null)[] => {
  const all = (from as Row | undefined)?.[name];
  return Array.isArray(all) ? all : [];
};
export const real = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * The sky during the hour that begins at `index`. The service gives rain, and the code for it, for the hour before. Clouds and fog
 * are of the moment itself.
 */
export function skyDuring(hourly: unknown, index: number): number | null {
  const [now, next] = [list(hourly, 'weather_code')[index], list(hourly, 'weather_code')[index + 1]];
  const wet = (code: unknown) => real(code) && code > 48;
  if (real(next) && wet(next)) return next;
  if (!real(now)) return null;
  if (!wet(now) || next === undefined) return now;
  // It has rained until now: what is left are the clouds
  const cover = list(hourly, 'cloud_cover')[index] ?? 100;
  return cover >= 75 ? 3 : cover >= 25 ? 2 : 0;
}

/** The core takes only whole seconds, and Google and Apple count finer */
const whole = (seconds: number) => Math.round(seconds);

/** Null when anything important is missing: the watch shows no weather at all when something is wrong */
export function weatherFrom(answer: unknown, place: string): Weather | null {
  const { current, hourly, daily } = (answer ?? {}) as Record<string, Row | undefined>;
  const now = (name: string) => current?.[name];
  const [time, code, temperature] = ['time', 'weather_code', 'temperature_2m'].map(now);
  if (!real(time) || !real(code) || !real(temperature)) return null;
  const or = (value: unknown, other: number) => (real(value) ? value : other);
  const hours = list(hourly, 'time').slice(0, 24).flatMap((at, index) => {
    const [warm, sky] = [list(hourly, 'temperature_2m')[index], skyDuring(hourly, index)];
    if (!real(at) || !real(warm) || !real(sky)) return [];
    return { time: whole(at), code: sky, temperature: warm, rain: or(list(hourly, 'precipitation_probability')[index + 1], 0), uv: Math.max(0, or(list(hourly, 'uv_index')[index], 0)) };
  });
  const days = [];
  for (const [index, sky] of list(daily, 'weather_code').entries()) {
    const [high, low] = [list(daily, 'temperature_2m_max')[index], list(daily, 'temperature_2m_min')[index]];
    // Without one in between the days after it would move
    if (!real(sky) || !real(high) || !real(low)) break;
    days.push({ code: sky, high, low, sunrise: whole(or(list(daily, 'sunrise')[index], 0)), sunset: whole(or(list(daily, 'sunset')[index], 0)) });
  }
  if (!hours.length || !days.length) return null;
  return {
    place: place.slice(0, 40),
    source: typeof (answer as Row).source === 'string' ? String((answer as Row).source) : 'Open-Meteo',
    time: whole(time),
    code,
    temperature,
    feels: or(now('apparent_temperature'), temperature),
    humidity: or(now('relative_humidity_2m'), 0),
    wind_from: or(now('wind_direction_10m'), 0),
    wind: or(now('wind_speed_10m'), 0),
    uv: Math.max(0, or(now('uv_index'), 0)),
    hours,
    days,
  };
}

/** In words */
export function skyWord(code: number): string {
  if (code <= 1) return 'Clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Fog';
  if (code === 56 || code === 57 || code === 66 || code === 67) return 'Freezing rain';
  if (code <= 53 || code === 61) return 'Light rain';
  if (code === 65 || code === 82) return 'Heavy rain';
  if (code <= 63) return 'Rain';
  if (code <= 77 || code === 85 || code === 86) return 'Snow';
  if (code <= 81) return 'Showers';
  return code >= 95 ? 'Thunderstorm' : 'Changeable';
}
