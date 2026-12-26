// What the six pages say, and what their charts show. Sums only, so that it can be tested without a phone.
import { falls, isSnow, isStorm, type Moment, type Page } from './sky.ts';

const NONE = '--';
const whole = (value: number | null, unit = '') => (value === null ? NONE : `${Math.round(value)}${unit}`);
const two = (value: number) => String(value).padStart(2, '0');
const clock = (time: number | null) => (time === null ? NONE : `${new Date(time).getHours()}:${two(new Date(time).getMinutes())}`);
const date = (time: number) => `${two(new Date(time).getDate())}/${two(new Date(time).getMonth() + 1)}/${new Date(time).getFullYear()}`;

const WINDS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const windName = (degrees: number) => WINDS[Math.round((((degrees % 360) + 360) % 360) / 22.5) % 16];

export function phaseName({ lit, growing }: Moment['moon']) {
  if (lit > 0.985) return 'FULL MOON';
  if (lit < 0.015) return 'NEW MOON';
  if (lit > 0.47 && lit < 0.53) return growing ? 'FIRST QUARTER' : 'LAST QUARTER';
  return `${growing ? 'WAXING' : 'WANING'} ${lit > 0.5 ? 'GIBBOUS' : 'CRESCENT'}`;
}
const kindOf = (moment: Moment) => (!falls(moment) ? NONE : isSnow(moment.code) ? 'SNOW' : isStorm(moment.code) ? 'STORM' : 'RAIN');

/** `chart`: what can be drawn of it. `least`: the chart is at least this high, so that little does not look like much. */
export type Stat = { name: string; say: (moment: Moment, week: boolean) => string; chart?: (moment: Moment) => number | null; full?: true; least?: number; most?: number };

export const STATS: Record<Page, Stat[]> = {
  Temperature: [
    { name: 'TEMPERATURE', say: ({ temperature }) => whole(temperature, '°C'), chart: ({ temperature }) => temperature },
    { name: 'HIGH', say: ({ high }) => whole(high, '°C') },
    { name: 'LOW', say: ({ low }) => whole(low, '°C') },
    { name: 'FEELS LIKE', say: ({ feels }) => whole(feels, '°C'), chart: ({ feels }) => feels },
    { name: 'HUMIDITY', say: ({ humidity }) => whole(humidity, '%'), chart: ({ humidity }) => humidity, least: 0, most: 100 },
    { name: 'DEW POINT', say: ({ dew }) => whole(dew, '°C'), chart: ({ dew }) => dew },
  ],
  Precipitation: [
    // The first one is the big number
    { name: 'CHANCE OF RAIN', say: ({ chance }) => whole(chance, '%'), chart: ({ chance }) => chance, full: true, least: 0, most: 100 },
    { name: 'AMOUNT', say: ({ rain }, week) => `${rain.toFixed(1)} MM/${week ? 'DAY' : 'HOUR'}`, chart: ({ rain }) => rain, full: true, least: 0, most: 3 },
    { name: 'TYPE', say: kindOf },
  ],
  Sun: [
    { name: 'UV INDEX', say: ({ uv }) => whole(uv), chart: ({ uv }) => uv, least: 0, most: 10 },
    { name: 'SUNRISE', say: ({ sunrise }) => clock(sunrise) },
    { name: 'SUNSET', say: ({ sunset }) => clock(sunset) },
  ],
  Clouds: [{ name: 'CLOUD COVER', say: ({ cover }) => whole(cover, '%'), chart: ({ cover }) => cover, full: true, least: 0, most: 100 }],
  Air: [
    { name: 'WIND SPEED', say: ({ wind }) => whole(wind, ' KM/H'), chart: ({ wind }) => wind, least: 0, most: 30 },
    { name: 'WIND GUST', say: ({ gust }) => whole(gust, ' KM/H'), chart: ({ gust }) => gust, least: 0, most: 30 },
    { name: 'WIND DIRECTION', say: ({ from }) => windName(from) },
    { name: 'VISIBILITY', say: ({ visibility }) => (visibility === null ? NONE : `${visibility.toFixed(1)} KM`), chart: ({ visibility }) => visibility, least: 0, most: 20 },
    { name: 'PRESSURE', say: ({ pressure }) => whole(pressure, ' HPA'), chart: ({ pressure }) => pressure },
    { name: 'AIR QUALITY', say: ({ aqi }) => whole(aqi), chart: ({ aqi }) => aqi, full: true, least: 0, most: 60 },
    { name: 'POLLEN', say: ({ pollen }) => whole(pollen), chart: ({ pollen }) => pollen, full: true, least: 0, most: 20 },
  ],
  Moon: [
    { name: 'ILLUMINATION', say: ({ moon }) => whole(moon.lit * 100, '%'), chart: ({ moon }) => moon.lit * 100, full: true, least: 0, most: 100 },
    { name: 'PHASE', say: ({ moon }) => phaseName(moon) },
    { name: 'MOONRISE', say: ({ moon }) => clock(moon.rise) },
    { name: 'MOONSET', say: ({ moon }) => clock(moon.set) },
    { name: 'FULL MOON', say: ({ moon }) => date(moon.full) },
    { name: 'NEW MOON', say: ({ moon }) => date(moon.fresh) },
  ],
};
/** Drawn thin behind the first one */
export const BEHIND: Partial<Record<Page, number>> = { Temperature: 3, Air: 1 };

/** Round numbers from below the lowest to above the highest */
export function scaleOf(values: (number | null)[], least?: number, most?: number): number[] {
  const known = values.filter((value): value is number => value !== null);
  const low = Math.min(least ?? Infinity, ...known);
  const high = Math.max(most ?? -Infinity, ...known);
  if (!Number.isFinite(low) || !Number.isFinite(high)) return [0, 1];
  const rough = Math.max(high - low, 1) / 3;
  const ten = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((part) => part * ten).find((part) => part >= rough && Number.isInteger(part)) ?? Math.ceil(rough);
  const first = Math.floor(low / step) * step;
  const marks = [first];
  while (marks[marks.length - 1] < high) marks.push(marks[marks.length - 1] + step);
  return marks;
}
