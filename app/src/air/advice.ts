// What the weather means for someone who wants to go out: one sentence. Only from the forecast, nothing made up.
import { isSnow, isStorm, type Forecast, type Moment } from './sky.ts';

const degrees = (value: number) => `${Math.round(value)}°`.replace('-', '−');

/** `strong` is read first, `soft` says why */
export type Advice = { over: string; strong: string; soft: string };

const wet = ({ rain, chance }: Moment) => rain >= 0.1 || (chance ?? 0) >= 60;
const hourOf = ({ time }: Moment) => new Date(time).getHours();
const at = (moment: Moment) => `${hourOf(moment)}:00`;
const cold = ({ feels, temperature }: Moment) => feels ?? temperature;
const windy = ({ wind }: Moment) => (wind < 12 ? 'hardly any wind' : wind < 25 ? 'a light wind' : wind < 40 ? 'windy' : 'very windy');
const fallen = ({ code }: Moment) => (isStorm(code) ? 'thunderstorm' : isSnow(code) ? 'snow' : 'rain');

/** Between seven in the morning and nine in the evening */
const awake = (moment: Moment) => hourOf(moment) >= 7 && hourOf(moment) < 21;
/** The lower, the nicer to be outside */
const burden = (moment: Moment) =>
  (wet(moment) ? 100 : 0) + (isStorm(moment.code) ? 200 : 0) + Math.max(0, moment.wind - 15) + Math.max(0, 8 - cold(moment)) * 1.5 + Math.max(0, cold(moment) - 22) * 2 + Math.max(0, moment.uv - 5) * 6 + (moment.dark ? 12 : 0);

export function whenToGo({ hours }: Forecast): Advice {
  const over = 'better';
  const now = hours[0];
  const today = hours.slice(0, 24).filter((moment, index) => awake(moment) && hours.slice(0, index + 1).every((one, before) => !before || hourOf(one) !== 0));
  // Too late for today: the best hour of tomorrow
  if (!today.length) {
    const next = hours.slice(0, 24).filter(awake).sort((a, b) => burden(a) - burden(b))[0];
    if (!next || wet(next)) return { over, strong: 'to sleep now,', soft: 'tomorrow starts wet' };
    return { over, strong: `to go out tomorrow at ${at(next)},`, soft: `dry, ${degrees(next.temperature)} and ${windy(next)}` };
  }
  const best = [...today].sort((a, b) => burden(a) - burden(b) || a.time - b.time)[0];
  if (wet(best)) return { over, strong: 'to train inside today,', soft: `${fallen(now)} until the evening` };
  const turns = today.find((moment) => moment.time > now.time && wet(moment));
  if (wet(now)) return { over, strong: `to go out at ${at(best)},`, soft: `dry, ${degrees(best.temperature)} and ${windy(best)}` };
  // As good as it gets, or nearly
  if (burden(now) <= burden(best) + 8) return { over, strong: 'to go out now,', soft: turns ? `${fallen(turns)} comes at ${at(turns)}` : 'it stays dry today' };
  const why = now.uv > 5 ? 'the sun is too strong now' : cold(now) > 22 ? 'it is cooler then' : cold(now) < 8 ? 'it is warmer then' : 'there is less wind then';
  return { over, strong: `to go out at ${at(best)},`, soft: why };
}

export function whatToWear({ hours }: Forecast): Advice {
  const next = hours.slice(0, 8);
  const coldest = Math.min(...next.map(cold));
  const things = coldest < 0 ? ['warm coat', 'hat', 'gloves'] : coldest < 7 ? ['jacket', 'jumper', 'hat'] : coldest < 14 ? ['light jacket', 'long sleeves'] : coldest < 21 ? ['t-shirt', 'a layer to take off'] : ['t-shirt', 'shorts'];
  const wetNext = next.some(wet);
  if (wetNext) things[0] = coldest < 0 ? 'warm coat' : 'rain jacket';
  if (next.some(({ uv }) => uv >= 3)) things.push('sun cream');
  return { over: 'to wear', strong: `${things.join(', ')},`, soft: wetNext ? 'and shoes with grip' : `it feels like ${degrees(coldest)} at its coldest` };
}
