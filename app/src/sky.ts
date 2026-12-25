// Makes what the watch wants to know out of the answer of the weather service (open-meteo.com)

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

export const addressFor = (lat: number, lon: number) =>
  `https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: String(coarse(lat)),
    longitude: String(coarse(lon)),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,uv_index',
    hourly: 'temperature_2m,weather_code,precipitation_probability,uv_index',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
    timeformat: 'unixtime',
    timezone: 'auto',
    forecast_days: '8',
    forecast_hours: '24',
  })}`;

type Row = Record<string, unknown>;
const list = (from: unknown, name: string): number[] => {
  const all = (from as Row | undefined)?.[name];
  return Array.isArray(all) ? all : [];
};
const real = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Null when anything important is missing: the watch shows no weather at all when something is wrong */
export function weatherFrom(answer: unknown, place: string): Weather | null {
  const { current, hourly, daily } = (answer ?? {}) as Record<string, Row | undefined>;
  const now = (name: string) => current?.[name];
  const [time, code, temperature] = ['time', 'weather_code', 'temperature_2m'].map(now);
  if (!real(time) || !real(code) || !real(temperature)) return null;
  const or = (value: unknown, other: number) => (real(value) ? value : other);
  const hours = list(hourly, 'time').flatMap((at, index) => {
    const [warm, sky] = [list(hourly, 'temperature_2m')[index], list(hourly, 'weather_code')[index]];
    if (!real(at) || !real(warm) || !real(sky)) return [];
    return { time: at, code: sky, temperature: warm, rain: or(list(hourly, 'precipitation_probability')[index], 0), uv: Math.max(0, or(list(hourly, 'uv_index')[index], 0)) };
  });
  const days = [];
  for (const [index, sky] of list(daily, 'weather_code').entries()) {
    const [high, low] = [list(daily, 'temperature_2m_max')[index], list(daily, 'temperature_2m_min')[index]];
    // Without one in between the days after it would move
    if (!real(sky) || !real(high) || !real(low)) break;
    days.push({ code: sky, high, low, sunrise: or(list(daily, 'sunrise')[index], 0), sunset: or(list(daily, 'sunset')[index], 0) });
  }
  if (!hours.length || !days.length) return null;
  return {
    place: place.slice(0, 40),
    source: 'Open-Meteo',
    time,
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
