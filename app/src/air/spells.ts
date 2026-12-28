// Google and Met Éireann describe the weather in their own way. Here both become the one table that the page, the widgets and the
// watch have always been made of (see ../sky.ts), so that nobody else has to know where it comes from.
import { LIKELY } from './sky.ts';

/** One hour, or now. In degrees, km/h, percent, hPa and metres; `mm` of rain in the hour. Null: not known. */
export type Spell = {
  /** Seconds since 1970, when it begins */
  time: number;
  sky: Sky;
  day: boolean;
  temperature: number;
  feels: number | null;
  humidity: number | null;
  dew: number | null;
  cover: number | null;
  uv: number | null;
  wind: number | null;
  gust: number | null;
  from: number | null;
  pressure: number | null;
  visibility: number | null;
  mm: number;
  chance: number | null;
};
export type DaySpell = {
  /** Midnight at the place */
  time: number;
  sky: Sky;
  high: number;
  low: number;
  feels: number | null;
  sunrise: number | null;
  sunset: number | null;
  humidity: number | null;
  mm: number;
  chance: number | null;
  cover: number | null;
  wind: number | null;
  gust: number | null;
  from: number | null;
  uv: number | null;
};
/** How much falls in a piece of the next hour, and how likely that is */
export type Piece = { from: number; to: number; mm: number; chance: number };
/** `code` of the World Meteorological Organization. `maybe`: the word itself says that it may not happen. Null: a new word. */
export type Sky = { code: number | null; maybe?: true };
export type Told = { source: string; at: number; offset: number; now: Spell | null; hours: Spell[]; days: DaySpell[]; pieces: Piece[] };

const QUARTER = 900;
const HOUR = 3600;

/** From the clouds alone, and fog when one cannot see far */
function dry({ sky: { code }, cover, visibility }: Pick<Spell, 'sky' | 'cover'> & { visibility?: number | null }): number {
  if (visibility != null && visibility < 1000) return 45;
  if (code !== null && code <= 48) return code;
  const clouds = cover ?? 80;
  return clouds >= 80 ? 3 : clouds >= 35 ? 2 : clouds >= 15 ? 1 : 0;
}
const isWet = (code: number | null) => code !== null && code > 48;
const likely = ({ chance, mm }: Pick<Spell, 'chance' | 'mm'>) => (chance ?? 0) >= LIKELY || mm >= 0.1;
/** What an hour or a day looks like: rain only when one should count on it */
const codeOf = (spell: Pick<Spell, 'sky' | 'cover' | 'chance' | 'mm'> & { visibility?: number | null }) => (isWet(spell.sky.code) && likely(spell) ? spell.sky.code! : dry(spell));

/**
 * What it is like now. `rains`: what the radar sees, which has the last word on whether it rains. What it is that falls, and
 * thunder, the service knows better.
 */
export function codeNow(spell: Spell, rains: boolean | null): number {
  const said = isWet(spell.sky.code) && (!spell.sky.maybe || likely(spell)) ? spell.sky.code! : dry(spell);
  if (rains === true && !isWet(said)) return isWet(spell.sky.code) ? spell.sky.code! : spell.temperature < 0.5 ? 85 : 80;
  if (rains === false && isWet(said) && said < 95) return dry(spell);
  return said;
}

/** The next hour in quarters, each standing at its end */
function quartersOf(at: number, pieces: Piece[]) {
  const first = Math.floor(at / QUARTER) * QUARTER;
  const time = Array.from({ length: 6 }, (_, index) => first + index * QUARTER);
  const precipitation = time.map((end, index) => {
    if (!index) return null;
    let [known, mm] = [0, 0];
    for (const { from, to, mm: falls, chance } of pieces) {
      const both = Math.min(to, end) - Math.max(from, end - QUARTER);
      if (both <= 0) continue;
      known += both;
      // What is not likely does not count as rain
      if (chance >= LIKELY) mm += (falls * both) / (to - from);
    }
    // Of the quarter that has begun only the rest is known
    return known ? (mm * QUARTER) / known : null;
  });
  return precipitation[1] === null ? null : { time, precipitation };
}

/** Null when something important is missing */
export function tableOf({ source, at, offset, now, hours: all, days: every, pieces }: Told, rains: boolean | null = null): unknown {
  const hours = all.filter(({ time }) => time + HOUR > at).slice(0, 24);
  const days = every.filter(({ time }) => time + 24 * HOUR > at);
  if (!hours.length || !days.length) return null;
  const real = now ?? { ...hours[0], time: at };
  const codes = hours.map(codeOf);
  // Rain, and the code for it, stand at the end of their hour in this table: one row more than there are hours
  const before = <T>(values: T[]) => [null, ...values];
  const row = (of: (hour: Spell) => number | null) => [...hours.map(of), null];
  const quarters = quartersOf(at, pieces);
  // The quarter that has begun has to fit to what the radar sees
  if (quarters && rains !== null) quarters.precipitation[1] = rains ? Math.max(quarters.precipitation[1]!, 0.05) : 0;
  return {
    source,
    utc_offset_seconds: offset,
    current: {
      time: at,
      weather_code: codeNow(real, rains),
      is_day: Number(real.day),
      temperature_2m: real.temperature,
      apparent_temperature: real.feels,
      relative_humidity_2m: real.humidity,
      wind_speed_10m: real.wind,
      wind_direction_10m: real.from,
      uv_index: real.uv,
    },
    hourly: {
      time: [...hours.map(({ time }) => time), hours[hours.length - 1].time + HOUR],
      weather_code: [...codes, 3].map((code, index) => (index && isWet(codes[index - 1]) ? codes[index - 1] : isWet(code) ? 3 : code)),
      is_day: row(({ day }) => Number(day)),
      temperature_2m: row(({ temperature }) => temperature),
      apparent_temperature: row(({ feels }) => feels),
      relative_humidity_2m: row(({ humidity }) => humidity),
      dew_point_2m: row(({ dew }) => dew),
      cloud_cover: row(({ cover }) => cover),
      uv_index: row(({ uv }) => uv),
      wind_speed_10m: row(({ wind }) => wind),
      wind_gusts_10m: row(({ gust }) => gust),
      wind_direction_10m: row(({ from }) => from),
      pressure_msl: row(({ pressure }) => pressure),
      visibility: row(({ visibility }) => visibility),
      precipitation: before(hours.map(({ mm }) => mm)),
      precipitation_probability: before(hours.map(({ chance }) => chance)),
    },
    daily: {
      time: days.map(({ time }) => time),
      weather_code: days.map(codeOf),
      temperature_2m_max: days.map(({ high }) => high),
      temperature_2m_min: days.map(({ low }) => low),
      temperature_2m_mean: days.map(({ high, low }) => (high + low) / 2),
      apparent_temperature_mean: days.map(({ feels }) => feels),
      sunrise: days.map(({ sunrise }) => sunrise),
      sunset: days.map(({ sunset }) => sunset),
      relative_humidity_2m_mean: days.map(({ humidity }) => humidity),
      precipitation_sum: days.map(({ mm }) => mm),
      precipitation_probability_max: days.map(({ chance }) => chance),
      cloud_cover_mean: days.map(({ cover }) => cover),
      wind_speed_10m_max: days.map(({ wind }) => wind),
      wind_gusts_10m_max: days.map(({ gust }) => gust),
      wind_direction_10m_dominant: days.map(({ from }) => from),
      uv_index_max: days.map(({ uv }) => uv),
    },
    ...(quarters && { minutely_15: quarters }),
  };
}

/** The radar also has the last word when the weather is from the five services together. Their table is there already. */
export function withRadar(table: unknown, rains: boolean | null): unknown {
  const answer = table as { current?: Record<string, unknown>; hourly?: Record<string, unknown[]>; minutely_15?: { precipitation?: (number | null)[] } } | null;
  const said = answer?.current?.weather_code;
  if (rains === null || !answer?.current || typeof said !== 'number') return table;
  const cover = answer.hourly?.cloud_cover?.[0];
  const clouds = dry({ sky: { code: null }, cover: typeof cover === 'number' ? cover : null });
  const cold = Number(answer.current.temperature_2m) < 0.5;
  const code = rains && !isWet(said) ? (cold ? 85 : 80) : !rains && isWet(said) && said < 95 ? clouds : said;
  const falls = answer.minutely_15?.precipitation;
  return {
    ...answer,
    current: { ...answer.current, weather_code: code },
    ...(falls && { minutely_15: { ...answer.minutely_15, precipitation: falls.map((mm, index) => (index === 1 ? (rains ? Math.max(mm ?? 0, 0.05) : 0) : mm)) } }),
  };
}
