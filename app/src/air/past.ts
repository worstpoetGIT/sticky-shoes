// The weather that a workout had, and in which weather someone is fastest. Sums only, so that it can be tested without a phone.
import { list, real, skyDuring } from '../sky.ts';

/** Kept with the workout. Degrees, km/h, and millimetres that fell during it. */
export type Had = { code: number; temperature: number; feels: number | null; wind: number; gust: number | null; rain: number; dark: boolean };

type Row = Record<string, unknown>;
const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);

/** `answer`: the hours of that day, of all services together. Times in milliseconds. */
export function weatherDuring(answer: unknown, start: number, end: number): Had | null {
  const { hourly } = (answer ?? {}) as { hourly?: Row };
  const own: { index: number; part: number }[] = [];
  for (const [index, time] of list(hourly, 'time').entries()) {
    if (!real(time)) continue;
    const part = (Math.min(end, (time + 3600) * 1000) - Math.max(start, time * 1000)) / 3_600_000;
    if (part > 0) own.push({ index, part });
  }
  if (!own.length) return null;
  const at = (name: string, index: number) => {
    const value = list(hourly, name)[index];
    return real(value) ? value : null;
  };
  // What is measured at a moment, in the middle of the workout
  const first = own[0].index;
  const from = (list(hourly, 'time')[first] as number) * 1000;
  const along = ((start + end) / 2 - from) / 3_600_000;
  const middle = (name: string) => {
    const [a, b] = [at(name, first + Math.floor(along)), at(name, first + Math.floor(along) + 1)];
    return a === null ? null : b === null ? a : a + (b - a) * (along % 1);
  };
  const temperature = middle('temperature_2m');
  // The worst of it: rain for a part of the way was still rain
  const codes = own.map(({ index }) => skyDuring(hourly, index)).filter(real);
  if (temperature === null || !codes.length) return null;
  const tenth = (value: number) => Math.round(value * 10) / 10;
  const maybe = (value: number | null) => (value === null ? null : tenth(value));
  const gusts = own.map(({ index }) => at('wind_gusts_10m', index)).filter(real);
  return {
    code: Math.max(...codes),
    temperature: tenth(temperature),
    feels: maybe(middle('apparent_temperature')),
    wind: Math.round(mean(own.map(({ index }) => at('wind_speed_10m', index)).filter(real)) ?? 0),
    gust: gusts.length ? Math.round(Math.max(...gusts)) : null,
    rain: tenth(own.reduce((sum, { index, part }) => sum + part * (at('precipitation', index + 1) ?? 0), 0)),
    dark: at('is_day', first + Math.floor(along)) === 0,
  };
}

type Done = { km: number; seconds?: number; minutes: number; weather?: Had };
const middleOf = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};

/** Degrees that belong together */
const WIDE = 4;
const [ENOUGH, EACH, SHORTEST] = [8, 3, 2];
/**
 * The degrees at which these workouts were fastest, in seconds a kilometre. Null until there are enough of them, and when it makes
 * no real difference: a story out of two lucky days would be made up.
 */
export function fastestAt(all: Done[]): { from: number; to: number; pace: number; usual: number; count: number } | null {
  const known = all.flatMap(({ km, seconds, minutes, weather }) => (km >= SHORTEST && weather ? [{ pace: (seconds ?? minutes * 60) / km, at: Math.floor(weather.temperature / WIDE) * WIDE }] : []));
  if (known.length < ENOUGH) return null;
  const usual = middleOf(known.map(({ pace }) => pace));
  const groups = [...new Set(known.map(({ at }) => at))].map((at) => {
    const own = known.filter((one) => one.at === at).map(({ pace }) => pace);
    return { from: at, to: at + WIDE, pace: middleOf(own), usual, count: own.length };
  }).filter(({ count }) => count >= EACH);
  if (groups.length < 2) return null;
  const best = groups.reduce((a, b) => (b.pace < a.pace ? b : a));
  return best.pace <= usual * 0.97 ? best : null;
}
