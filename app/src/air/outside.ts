// Is it good outside for a walk, or for a run? Every hour gets 100 points, and the weather takes some away. Our own rules, not
// medical advice: what counts is how cold it feels, with the wind in it. Below zero nobody is sent out, around zero it can be
// done, and who runs gets warm sooner. Wet and cold together are worse than both alone, and heat is worse for a run.
import { falls, isSnow, isStorm, LIKELY, UNLIKELY, type Forecast, type Moment } from './sky.ts';

export type Way = 'walk' | 'run';
export type Verdict = { points: number; why: string };

export function judge(moment: Moment, way: Way): Verdict {
  const { code, rain, chance, wind, gust, temperature, uv, aqi, visibility, humidity, dark } = moment;
  const run = way === 'run';
  const felt = moment.feels ?? temperature;
  const takes: [points: number, why: string][] = [
    [isStorm(code) ? 100 : 0, 'thunderstorm'],
    [isSnow(code) ? (run ? 50 : 20) : 0, 'snow'],
    isSnow(code) ? [0, ''] : rain >= 2 ? [80, 'heavy rain'] : rain >= 0.5 ? [run ? 45 : 55, 'rain'] : rain >= 0.1 ? [run ? 22 : 32, 'light rain'] : [(chance ?? 0) >= LIKELY ? 20 : (chance ?? 0) >= UNLIKELY ? 8 : 0, 'maybe rain'],
    // Wet and around zero
    [temperature <= 1 && (rain >= 0.1 || (humidity ?? 0) >= 88) ? (run ? 50 : 35) : 0, 'maybe icy'],
    [(gust ?? 0) >= 75 ? 100 : Math.max(0, wind - 24) * 1.6 + Math.max(0, (gust ?? 0) - 50) * 0.8, 'windy'],
    [run ? Math.max(0, 5 - felt) * 10 : Math.max(0, 7 - felt) * 8, felt < 0 ? 'too cold' : 'cold'],
    [falls(moment) ? Math.max(0, 10 - felt) * 4 : 0, 'cold and wet'],
    [run ? Math.max(0, felt - 18) * 5 : Math.max(0, felt - 25) * 6, felt >= 28 ? 'too hot' : 'warm'],
    [Math.max(0, uv - 5) * 9, 'strong sun'],
    [Math.max(0, (aqi ?? 0) - 60) * 1.2, 'bad air'],
    [visibility !== null && visibility < 0.5 ? 12 : 0, 'fog'],
    [dark ? 10 : 0, 'dark'],
  ];
  const worst = takes.reduce((most, one) => (one[0] > most[0] ? one : most));
  return { points: Math.max(0, Math.round(100 - takes.reduce((sum, [points]) => sum + points, 0))), why: worst[0] >= 5 ? worst[1] : '' };
}
/** From here on it is good, and from there on it can be done */
const [GOOD, OKAY] = [62, 42];

const hourOf = ({ time }: Moment) => new Date(time).getHours();
export const at = (moment: Moment) => `${hourOf(moment)}:00`;
/** Nobody is sent out in the middle of the night */
const awake = (moment: Moment) => hourOf(moment) >= 6 && hourOf(moment) < 22;

export type Outside = {
  way: Way;
  now: Verdict;
  /** `now`: go. `later`: better then. `okay`: it can be done, and does not get better. `no`: not today. */
  is: 'now' | 'later' | 'okay' | 'no';
  /** The hour that is meant */
  best: Moment;
  tomorrow: boolean;
  /** Until when it stays good */
  until: Moment | null;
};

export function outside({ hours }: Forecast, way: Way): Outside {
  const all = hours.slice(0, 24);
  const [first] = all;
  const midnight = all.findIndex((moment, index) => index > 0 && hourOf(moment) === 0);
  const today = all.filter((moment, index) => awake(moment) && (midnight < 0 || index < midnight));
  const points = (moment: Moment) => judge(moment, way).points;
  const now = judge(first, way);
  const late = !today.length;
  const from = late ? all.filter(awake) : today;
  // The soonest of those that are as good as the best, or nearly
  const top = Math.max(...from.map(points));
  const best = from.find((moment) => points(moment) >= top - 6) ?? first;
  const about = { way, now, best, tomorrow: late };
  if (late) return { ...about, is: top >= OKAY ? 'later' : 'no', until: null };
  // Worth a short wait
  const soon = today.slice(1, 5).find((moment) => points(moment) >= now.points + 20 && points(moment) >= GOOD);
  if (soon && soon.time - first.time <= 4 * 3_600_000) return { ...about, best: soon, is: 'later', until: null };
  if (now.points >= GOOD || (best === first && now.points >= OKAY)) {
    const until = today.find((moment) => moment !== first && moment.time > first.time && points(moment) < (now.points >= GOOD ? GOOD : OKAY)) ?? null;
    return { ...about, best: first, is: now.points >= GOOD ? 'now' : 'okay', until };
  }
  return { ...about, is: top >= OKAY ? 'later' : 'no', until: null };
}

/** In a few words, for its line on the page */
export function inWords({ is, now, best, tomorrow, until }: Outside): string {
  if (is === 'now') return until ? `good until ${at(until)}` : now.points >= 85 ? 'very good now' : 'good now';
  if (is === 'okay') return `okay, ${now.why}`;
  if (is === 'later') return tomorrow ? `tomorrow at ${at(best)}` : `better at ${at(best)}`;
  return `${tomorrow ? 'not tomorrow' : 'not today'}, ${now.why || 'rain'}`;
}
