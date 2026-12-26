// Makes what the weather page shows out of the answers of the service. The watch gets its part of the same answer, see ../sky.ts.
import { list, real, skyDuring } from '../sky.ts';
import { lightAt, nextPhase, riseAndSet } from './moon.ts';
import type { Forecast, Moment } from './sky.ts';

type Row = Record<string, unknown>;
const HOUR = 3_600_000;
const POLLEN = ['alder_pollen', 'birch_pollen', 'grass_pollen', 'mugwort_pollen', 'olive_pollen', 'ragweed_pollen'];
const most = (values: (number | null | undefined)[]) => {
  const known = values.filter(real);
  return known.length ? Math.max(...known) : null;
};

/** `air`: the second answer, or null when it did not come. `spot`: only for the moon, the rough place is enough. */
export function forecastFrom(answer: unknown, air: unknown, place: string, spot: { lat: number; lon: number }): Forecast | null {
  const { current, hourly, daily, minutely_15: quarters, utc_offset_seconds: offset } = (answer ?? {}) as Record<string, Row | undefined> & { utc_offset_seconds?: number };
  if (!real(current?.time) || !real(current.weather_code) || !real(current.temperature_2m)) return null;
  // The clock on the page is that of the place, also when the phone is somewhere else
  const local = (seconds: number) => seconds * 1000 + ((real(offset) ? offset : 0) + new Date(seconds * 1000).getTimezoneOffset() * 60) * 1000;
  const maybe = (from: unknown, name: string, index: number) => {
    const value = list(from, name)[index];
    return real(value) ? value : null;
  };

  const airHours = ((air ?? {}) as { hourly?: Row }).hourly;
  const airTimes = list(airHours, 'time');
  const pollenAt = (index: number) => most(POLLEN.map((name) => list(airHours, name)[index]));
  const airBetween = (from: number, to: number) => {
    const own = airTimes.flatMap((time, index) => (real(time) && time >= from && time < to ? [index] : []));
    return { aqi: most(own.map((index) => list(airHours, 'european_aqi')[index])), pollen: most(own.map(pollenAt)) };
  };

  const nights = list(daily, 'time').flatMap((time, index) => {
    if (!real(time)) return [];
    const { rise, set } = riseAndSet(time * 1000, spot.lat, spot.lon);
    return [{ index, from: time, to: list(daily, 'time')[index + 1] ?? time + 86_400, rise: rise && local(rise / 1000), set: set && local(set / 1000) }];
  });
  const start = current.time * 1000;
  const [full, fresh] = [nextPhase(start, 180), nextPhase(start, 0)].map((time) => local(time / 1000));
  const about = (seconds: number) => {
    const day = nights.find(({ from, to }) => seconds >= from && seconds < to) ?? nights[0];
    return {
      day: day?.index ?? 0,
      moon: { ...lightAt(seconds * 1000), rise: day?.rise ?? null, set: day?.set ?? null, full, fresh },
      sunrise: local(maybe(daily, 'sunrise', day?.index ?? 0) ?? 0),
      sunset: local(maybe(daily, 'sunset', day?.index ?? 0) ?? 0),
      high: maybe(daily, 'temperature_2m_max', day?.index ?? 0),
      low: maybe(daily, 'temperature_2m_min', day?.index ?? 0),
    };
  };
  const kilometres = (metres: number | null) => (metres === null ? null : metres / 1000);

  const hours: Moment[] = [];
  for (const [index, time] of list(hourly, 'time').slice(0, 24).entries()) {
    const [code, temperature] = [skyDuring(hourly, index), maybe(hourly, 'temperature_2m', index)];
    if (!real(time) || code === null || temperature === null) break;
    const { day: _, high, low, ...rest } = about(time);
    hours.push({
      ...rest,
      time: local(time),
      code,
      dark: maybe(hourly, 'is_day', index) === 0,
      temperature,
      high: high ?? temperature,
      low: low ?? temperature,
      feels: maybe(hourly, 'apparent_temperature', index),
      humidity: maybe(hourly, 'relative_humidity_2m', index),
      dew: maybe(hourly, 'dew_point_2m', index),
      rain: maybe(hourly, 'precipitation', index + 1) ?? 0,
      chance: maybe(hourly, 'precipitation_probability', index + 1),
      cover: maybe(hourly, 'cloud_cover', index) ?? 0,
      uv: Math.max(0, maybe(hourly, 'uv_index', index) ?? 0),
      wind: maybe(hourly, 'wind_speed_10m', index) ?? 0,
      gust: maybe(hourly, 'wind_gusts_10m', index),
      from: maybe(hourly, 'wind_direction_10m', index) ?? 0,
      visibility: kilometres(maybe(hourly, 'visibility', index)),
      pressure: maybe(hourly, 'pressure_msl', index),
      ...airBetween(time, time + 3600),
    });
  }

  /** A day is at least as wet as its wettest hour */
  const wettest = (chances: (number | null)[]) => chances.reduce((most, one) => (one === null || (most !== null && most >= one) ? most : one), null);

  const days: Moment[] = [];
  for (const { index, from, to } of nights) {
    const code = maybe(daily, 'weather_code', index);
    const { high, low, day: _, ...rest } = about(from + 43_200);
    if (code === null || high === null || low === null) break;
    const value = (name: string) => maybe(daily, name, index);
    // Of today only what is still to come: that it rained in the morning is no chance any more
    const left = hours.filter((hour) => hour.time >= local(from) && hour.time < local(to)).map((hour) => hour.chance);
    days.push({
      ...rest,
      time: local(from + 43_200),
      code,
      dark: false,
      temperature: value('temperature_2m_mean') ?? (high + low) / 2,
      high,
      low,
      feels: value('apparent_temperature_mean'),
      humidity: value('relative_humidity_2m_mean'),
      dew: value('dew_point_2m_mean'),
      rain: value('precipitation_sum') ?? 0,
      chance: wettest(days.length || !left.length ? [value('precipitation_probability_max'), ...left] : left),
      cover: value('cloud_cover_mean') ?? 0,
      uv: Math.max(0, value('uv_index_max') ?? 0),
      wind: value('wind_speed_10m_max') ?? 0,
      gust: value('wind_gusts_10m_max'),
      from: value('wind_direction_10m_dominant') ?? 0,
      visibility: kilometres(value('visibility_mean')),
      pressure: value('pressure_msl_mean'),
      ...airBetween(from, to),
    });
  }
  if (!hours.length || !days.length) return null;

  // A quarter of an hour stands at its end too, and what falls in it is four times as much in an hour
  const soon = Array.from({ length: 5 }, (_, index) => 4 * (maybe(quarters, 'precipitation', index + 1) ?? 0));
  const known = list(quarters, 'precipitation').some(real);
  const now = (name: string, other: number | null) => (real(current[name]) ? (current[name] as number) : other);
  hours[0] = {
    ...hours[0],
    code: current.weather_code,
    dark: current.is_day === 0,
    temperature: current.temperature_2m,
    feels: now('apparent_temperature', hours[0].feels),
    humidity: now('relative_humidity_2m', hours[0].humidity),
    wind: now('wind_speed_10m', hours[0].wind)!,
    from: now('wind_direction_10m', hours[0].from)!,
    uv: Math.max(0, now('uv_index', hours[0].uv)!),
    ...(known && { rain: soon[0] }),
  };
  return { shift: local(current.time) - start, place, hours, days, soon: known ? soon : Array(5).fill(hours[0].rain) };
}

/** The page looks every five minutes, and then there has to be something new. A little less, or it would be every ten. */
export const isOld = (at: number, now: number) => now - at > 4.5 * 60_000 || Math.floor(at / HOUR) !== Math.floor(now / HOUR);
