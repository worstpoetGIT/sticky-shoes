// Five weather services see the same sky and make different mistakes: together they are right more often than any of them alone.
// Tested against what the airports of Dublin, Shannon and Hyderabad measured, see the README.

/** From here on one should count on rain. Tested on 5,230 hours at the airports of Dublin and Shannon: when we said 40 %, it rained in 39 of 100 hours. */
const LIKELY = 35;

/** United Kingdom, Germany, Europe, France, Canada */
export const MODELS = ['ukmo_seamless', 'icon_seamless', 'ecmwf_ifs', 'meteofrance_seamless', 'gem_seamless'];
/** Only for what most of the five do not give, as the strength of the sun */
const OTHER = 'best_match';
export const ASKED = [...MODELS, OTHER].join(',');

type Row = Record<string, unknown>;
const real = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
/** So many of them have to see fog, and rain where nobody says how likely it is */
const enough = (seen: number, of: number) => seen > 0 && seen >= 0.4 * of;
const isWet = (code: number) => code > 48;
const isFog = (code: number) => code === 45 || code === 48;

function around(degrees: number[]) {
  const [x, y] = [mean(degrees.map((one) => Math.cos((one * Math.PI) / 180))), mean(degrees.map((one) => Math.sin((one * Math.PI) / 180)))];
  return Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
/** The middle one of those that see rain, or what the clouds say. Likely, but none of them sees it now: a shower. */
function skyOf(codes: number[], cover: number, rainy: boolean) {
  const wet = codes.filter(isWet).sort((a, b) => a - b);
  if (rainy) return wet.length ? wet[Math.floor((wet.length - 1) / 2)] : 80;
  const fog = codes.filter(isFog);
  if (enough(fog.length, codes.length)) return fog[0];
  return cover >= 80 ? 3 : cover >= 35 ? 2 : cover >= 15 ? 1 : 0;
}

/** One table of all their tables. `drop`: from how many millimetres on it is rain. */
function together(table: Row | undefined, drop = 0.1): Row {
  if (!table) return {};
  const times = Array.isArray(table.time) ? table.time : [];
  const names = new Set(Object.keys(table).flatMap((key) => [...MODELS, OTHER].flatMap((model) => (key.endsWith(`_${model}`) ? [key.slice(0, -model.length - 1)] : []))));
  const at = (name: string, model: string, index: number) => (table[`${name}_${model}`] as unknown[] | undefined)?.[index];
  const all = (name: string, index: number) => MODELS.map((model) => at(name, model, index)).filter(real);
  const out: Row = { time: times };
  const sees = (index: number) => {
    const own = all('precipitation', index).concat(all('precipitation_sum', index));
    return own.length ? (100 * own.filter((value) => value >= drop).length) / own.length : 0;
  };
  const chances = [...names].find((name) => name.startsWith('precipitation_probability'));
  /** As likely as the services say, or as many of them as see it. When we said 40 %, it rained in 39 of 100 hours. */
  const chanceAt = (index: number) => Math.round(Math.max(chances && all(chances, index).length ? mean(all(chances, index)) : 0, sees(index)));
  // That two of five have to see it missed every fourth hour of rain
  const rainy = (index: number) => chanceAt(index) >= (chances === 'precipitation_probability' ? LIKELY : 40);
  for (const name of names)
    out[name] = times.map((_, index) => {
      const own = all(name, index);
      if (!own.length || name.startsWith('uv')) {
        const other = at(name, OTHER, index);
        return real(other) ? other : own.length ? mean(own) : null;
      }
      if (name.startsWith('sunrise') || name.startsWith('sunset') || name === 'is_day') return own[0];
      if (name.startsWith('wind_direction')) return around(own);
      if (name === chances) return chanceAt(index);
      if (name.startsWith('precipitation')) return rainy(index) ? mean(own) : 0;
      if (name === 'weather_code') return skyOf(own, mean(all('cloud_cover', index).concat(all('cloud_cover_mean', index), names.has('cloud_cover') || names.has('cloud_cover_mean') ? [] : [100])), rainy(index));
      return mean(own);
    });
  return out;
}

/** The answer for all of them, as if it came from one. Something else is given back as it is. */
export function mixed(answer: unknown): unknown {
  const { current, hourly, daily, minutely_15: quarters, ...rest } = (answer ?? {}) as Record<string, Row | undefined>;
  if (!hourly || !Object.keys(hourly).some((key) => key.endsWith(`_${MODELS[0]}`))) return answer;
  const hours = together(hourly);
  // Now is between this hour and the next. The service has a "now" too, but only of one of them.
  const times = hours.time as number[];
  const now = real(current?.time) ? current.time : times[0];
  const part = Math.min(1, Math.max(0, (now - times[0]) / 3600));
  const row = (name: string) => (hours[name] as (number | null)[] | undefined) ?? [];
  const between = (name: string) => {
    const [a, b] = row(name);
    return real(a) ? (real(b) ? a + (b - a) * part : a) : null;
  };
  const soon = together(quarters, 0.025);
  const raining = ((soon.precipitation as (number | null)[] | undefined)?.[1] ?? 0)! > 0;
  const [before, after] = row('weather_code');
  const cover = between('cloud_cover') ?? 100;
  const dry = real(before) && isFog(before) ? before : cover >= 80 ? 3 : cover >= 35 ? 2 : cover >= 15 ? 1 : 0;
  return {
    ...rest,
    hourly: hours,
    daily: together(daily),
    minutely_15: soon,
    current: {
      time: now,
      // Which kind of rain, the hours know
      weather_code: raining ? (real(after) && isWet(after) ? after : real(before) && isWet(before) ? before : 61) : dry,
      is_day: real(current?.is_day) ? current.is_day : row('is_day')[0],
      wind_direction_10m: row('wind_direction_10m')[part < 0.5 ? 0 : 1] ?? null,
      ...Object.fromEntries(['temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'wind_speed_10m', 'uv_index'].map((name) => [name, between(name)])),
    },
  };
}
