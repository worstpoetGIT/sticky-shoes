// What the weather means for someone who wants to go out: one sentence. Only from the forecast, nothing made up.
import { at, outside, type Way } from './outside.ts';
import { falls, isSnow, isStorm, LIKELY, UNLIKELY, type Forecast, type Moment } from './sky.ts';

export const degrees = (value: number) => `${Math.round(value)}°`.replace('-', '−');

/** `strong` is read first, `soft` says why */
export type Advice = { over: string; strong: string; soft: string };

const felt = ({ feels, temperature }: Moment) => feels ?? temperature;
const windy = ({ wind }: Moment) => (wind < 12 ? 'hardly any wind' : wind < 25 ? 'a light wind' : wind < 40 ? 'windy' : 'very windy');
const falling = ({ code, rain, chance }: Moment) => (rain < 0.1 ? ((chance ?? 0) < UNLIKELY ? 'dry' : (chance ?? 0) < LIKELY ? `rain only ${chance} % likely` : `rain ${chance} % likely`) : isSnow(code) ? 'snow' : rain < 0.5 ? 'only light rain' : 'rain');

/** In half a sentence */
export const howItIs = (moment: Moment) => `${falling(moment)}, ${degrees(moment.temperature)} and ${windy(moment)}`;

/** The same as the line for it on the page, in a sentence */
export function whenToGo(forecast: Forecast, way: Way = 'walk'): Advice {
  const { is, best, now, tomorrow, until } = outside(forecast, way);
  const over = way === 'walk' ? 'for a walk' : 'for a run';
  const how = howItIs(best);
  if (is === 'later') return { over, strong: `${tomorrow ? 'tomorrow' : 'better'} at ${at(best)},`, soft: how };
  if (is === 'no') return { over, strong: tomorrow ? 'not tomorrow,' : 'not today,', soft: `${now.why || 'too much rain'}. inside is fine too` };
  if (until) return { over, strong: 'good now,', soft: `${isStorm(until.code) ? 'a storm' : isSnow(until.code) ? 'snow' : falls(until) ? 'rain' : 'worse weather'} comes at ${at(until)}` };
  return is === 'now' ? { over, strong: now.points >= 85 ? 'very good now,' : 'good now,', soft: how } : { over, strong: 'okay now,', soft: `${how}. it does not get better today` };
}

/** For the coldest of the next eight hours, the most important first */
export function clothes(hours: Moment[]) {
  const next = hours.slice(0, 8);
  const coldest = Math.min(...next.map(felt));
  const things = coldest < 0 ? ['warm coat', 'hat', 'gloves'] : coldest < 7 ? ['jacket', 'jumper', 'hat'] : coldest < 14 ? ['light jacket', 'long sleeves'] : coldest < 21 ? ['t-shirt', 'a layer to take off'] : ['t-shirt', 'shorts'];
  const wet = next.some(falls);
  if (wet) things[0] = coldest < 0 ? 'warm coat' : 'rain jacket';
  if (next.some(({ uv }) => uv >= 3)) things.push('sun cream');
  return { things, wet, coldest };
}

export function whatToWear({ hours }: Forecast): Advice {
  const { things, wet, coldest } = clothes(hours);
  return { over: 'to wear', strong: `${things.join(', ')},`, soft: wet ? 'and shoes with grip' : `it feels like ${degrees(coldest)} at its coldest` };
}
