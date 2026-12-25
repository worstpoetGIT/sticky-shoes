// The weight over weeks and months. Sums only, so that it can be tested without a phone.
import { dayStart, moveDay } from './calc.ts';

export const SPANS = { Week: 7, Month: 30, '6 months': 182, Year: 365 } as const;
export type Span = keyof typeof SPANS;

/** Water moves the weight from day to day. After this many days an old weight counts for about a third. */
const CALM = 7;
export type Weighed = { day: string; kilos: number; /** Without the ups and downs of single days */ calm: number };

const days = (a: string, b: string) => Math.round((dayStart(b).getTime() - dayStart(a).getTime()) / 86_400_000);

export function calmed(weights: Record<string, number>, today: string): Weighed[] {
  let before: Weighed | undefined;
  return Object.keys(weights).filter((day) => weights[day] > 0 && day <= today).sort().map((day) => {
    const kilos = weights[day];
    const calm: number = before ? before.calm + (1 - Math.exp(-days(before.day, day) / CALM)) * (kilos - before.calm) : kilos;
    return (before = { day, kilos, calm });
  });
}

/** From where to where the weight should go, by the plan */
export type Path = { since: string; from: number; to: number; days: number };
const onPath = ({ since, from, to, days: long }: Path, day: string) => from + (to - from) * Math.min(1, Math.max(0, days(since, day) / long));

/**
 * What to draw: `x` from 0 to 1 over the time, `y` from 0 at the top to 1.
 * The line begins with the last weight before the time shown, so that a week with one weighing has one too.
 */
export function drawn(weights: Record<string, number>, today: string, span: Span, path?: Path | null) {
  const long = SPANS[span] - 1;
  const first = moveDay(today, -long);
  const all = calmed(weights, today);
  const own = all.filter(({ day }) => day >= first);
  if (!own.length) return null;
  const earlier = all.filter(({ day }) => day < first).at(-1);
  const line = [...(earlier ? [{ day: first, calm: earlier.calm }] : []), ...own.map(({ day, calm }) => ({ day, calm }))];
  const way = path && path.days > 0 && path.since <= today ? [path.since > first ? path.since : first, today].map((day) => ({ day, kilos: onPath(path, day) })) : [];
  const values = [...own.map(({ kilos }) => kilos), ...line.map(({ calm }) => calm), ...way.map(({ kilos }) => kilos)];
  const middle = (Math.max(...values) + Math.min(...values)) / 2;
  // Two kilos at least, or half a kilo of water would look like a mountain
  const half = Math.max(1, (Math.max(...values) - Math.min(...values)) / 2) * 1.1;
  const place = (day: string, kilos: number) => ({ x: long ? days(first, day) / long : 0, y: (middle + half - kilos) / (2 * half) });
  return {
    first,
    points: own.map((one) => ({ ...one, ...place(one.day, one.kilos) })),
    line: line.map(({ day, calm }) => place(day, calm)),
    path: way.map(({ day, kilos }) => place(day, kilos)),
    top: middle + half,
    bottom: middle - half,
    now: own.at(-1)!.calm,
    /** Null with one weight only */
    change: line.length > 1 ? own.at(-1)!.calm - line[0].calm : null,
  };
}
