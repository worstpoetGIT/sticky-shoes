// The weather on the home screen: a sentence for every hour, so that the widget goes on by itself while our app is closed.
// Sums only, so that it can be tested without a phone. The other side is WidgetStore.swift.
import { clothes, degrees } from './advice.ts';
import { inWords, outside } from './outside.ts';
import { signOf, type Sign } from './sign.ts';
import { isSnow, isStorm, type Forecast, type Moment } from './sky.ts';

/** How far ahead it speaks, and for how many hours there is something to say about the ones after them */
const AHEAD = 12;
const MOST = 18;

const wet = ({ rain }: Moment) => rain >= 0.1;
const kindOf = ({ code }: Moment) => (isStorm(code) ? 'storm' : isSnow(code) ? 'snow' : code >= 80 && code <= 82 ? 'showers' : 'rain');
const count = (hours: number) => `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;

/** What happens next: how long it rains, when it begins to, or how long it stays dry */
export function comes(hours: Moment[]): { sign: Sign; what: string; when: string } {
  const [now] = hours;
  const next = hours.slice(0, AHEAD);
  const change = next.findIndex((hour) => wet(hour) !== wet(now));
  if (wet(now)) return { sign: signOf(now), what: kindOf(now), when: change < 0 ? 'all day' : change === 1 ? 'this hour' : `next ${count(change)}` };
  if (change < 0) return { sign: signOf(now), what: 'dry', when: `next ${count(next.length)}` };
  return { sign: signOf(next[change]), what: kindOf(next[change]), when: `in ${count(change)}` };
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
        feels: hour.feels === null ? null : degrees(hour.feels),
        ...comes(left),
        wear: clothes(left).things.join(', '),
        run: inWords(outside(from, 'run')),
        walk: inWords(outside(from, 'walk')),
      };
    }),
  };
}
