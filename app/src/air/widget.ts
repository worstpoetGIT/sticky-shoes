// The weather on the home screen: a sentence for every hour, so that the widget goes on by itself while our app is closed.
// Sums only, so that it can be tested without a phone. The other side is WidgetStore.swift.
import { clothes, degrees } from './advice.ts';
import { inWords, outside } from './outside.ts';
import { signOf, type Sign } from './sign.ts';
import { falls, isSnow, isStorm, UNLIKELY, type Forecast, type Moment } from './sky.ts';

/** How far ahead it speaks, and for how many hours there is something to say about the ones after them */
const AHEAD = 12;
const MOST = 18;

const kindOf = ({ code }: Moment) => (isStorm(code) ? 'storm' : isSnow(code) ? 'snow' : code >= 80 && code <= 82 ? 'showers' : 'rain');
const count = (hours: number) => `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;

/** What happens next: how long it rains, when it begins to, and how likely. Dry it is only when nothing speaks for rain. */
export function comes(hours: Moment[]): { sign: Sign; what: string; when: string } {
  const [now] = hours;
  const next = hours.slice(0, AHEAD);
  const change = next.findIndex((hour) => falls(hour) !== falls(now));
  if (falls(now)) return { sign: signOf(now), what: kindOf(now), when: change < 0 ? 'all day' : change === 1 ? 'this hour' : `next ${count(change)}` };
  const top = next.reduce((most, hour) => ((hour.chance ?? 0) > (most.chance ?? 0) ? hour : most));
  if (change < 0 && (top.chance ?? 0) < UNLIKELY) return { sign: signOf(now), what: 'dry', when: `next ${count(next.length)}` };
  const hour = change < 0 ? top : next[change];
  const at = next.indexOf(hour);
  const likely = hour.chance === null ? '' : ` ${hour.chance}%`;
  return { sign: change < 0 ? signOf(now) : signOf(hour), what: kindOf(hour) + likely, when: at ? `in ${count(at)}` : 'now' };
}

export function widgetOf(forecast: Forecast) {
  const { place, hours, shift = 0 } = forecast;
  return {
    place,
    hours: hours.slice(0, MOST).map((hour, index) => {
      const left = hours.slice(index);
      const from = { ...forecast, hours: left };
      return {
        time: (hour.time - shift) / 1000,
        now: degrees(hour.temperature),
        degrees: Math.round(hour.temperature),
        low: Math.round(Math.min(hour.low, hour.temperature)),
        high: Math.round(Math.max(hour.high, hour.temperature)),
        feels: hour.feels === null ? null : degrees(hour.feels),
        ...comes(left),
        wear: clothes(left).things.join(', '),
        run: inWords(outside(from, 'run')),
        walk: inWords(outside(from, 'walk')),
      };
    }),
  };
}
