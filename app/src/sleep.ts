// One night, or many of them, in numbers. Sums only, so that it can be tested without a phone.
import { average, wokeUp } from './calc.ts';
import type { Night } from './data';

/** Kinds of the watch: 1 light, 2 REM, 3 deep, 4 awake, 5 nap */
export const minutesIn = ({ stages }: Pick<Night, 'stages'>, kinds: readonly number[]) =>
  stages.filter(([kind]) => kinds.includes(kind)).reduce((total, [, minutes]) => total + minutes, 0);

const BODY = ['score', 'heart', 'hrv', 'oxygen', 'breaths'] as const;
export type Body = (typeof BODY)[number];

/** `days`: the sleep of every day, which can be in two parts. One alone is as it was, of more it is the average of a night. */
export function reviewOf(days: Night[][]) {
  const known = days.filter((parts) => parts.length);
  if (!known.length) return null;
  const mean = (of: (parts: Night[]) => number) => average(known.map(of)) ?? 0;
  const all = (parts: Night[], of: (part: Night) => number) => parts.reduce((total, part) => total + of(part), 0);
  // What the watch measured belongs to the longest part
  const longest = known.map((parts) => parts.reduce((best, part) => (part.asleep > best.asleep ? part : best)));
  const only = longest.length === 1 ? longest[0] : null;
  return {
    nights: known.length,
    asleep: mean((parts) => all(parts, (part) => part.asleep)),
    minutes: (kinds: readonly number[]) => mean((parts) => all(parts, (part) => minutesIn(part, kinds))),
    woke: {
      count: mean((parts) => all(parts, (part) => wokeUp(part.stages).count)),
      minutes: mean((parts) => all(parts, (part) => wokeUp(part.stages).minutes)),
    },
    body: Object.fromEntries(BODY.map((what) => [what, average(longest.map((night) => night[what] || null))])) as Record<Body, number | null>,
    ranges: (only?.ranges ?? {}) as Partial<NonNullable<Night['ranges']>>,
    breathing: only?.breathing ?? null,
  };
}

/** Where a value lies in what is usual, in words as on the watch */
export const placeIn = (value: number, range?: [low: number, high: number] | null) =>
  !range ? '' : `${value < range[0] ? 'below' : value > range[1] ? 'above' : 'within'} your range\n${range[0]}–${range[1]}`;
