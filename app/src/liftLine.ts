// How the kilos of one exercise went over the months. Sums only, so that it can be tested without a phone.
import { dayStart } from './calc.ts';
import { bestOf, setsOf, type Lifts, type LiftSet } from './lifts.ts';

export type LiftPoint = { day: string; best: LiftSet; value: number; x: number; y: number };

/** The best set of every day, `x` from 0 to 1 over the time and `y` from 0 at the top. Null with less than two days. */
export function lineOf(lifts: Lifts[], exercise: string): { points: LiftPoint[]; top: number; bottom: number; unit: 'kg' | 'times'; change: number } | null {
  const days = [...lifts].sort((a, b) => (a.day < b.day ? -1 : 1)).flatMap(({ day, sets }) => {
    const best = bestOf(setsOf(sets, exercise));
    return best ? [{ day, best }] : [];
  });
  if (days.length < 2) return null;
  // With one's own body alone, how often is what grows
  const unit = days.some(({ best }) => best.kg > 0) ? 'kg' : 'times';
  const values = days.map(({ best }) => (unit === 'kg' ? best.kg : best.reps));
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const edge = Math.max(unit === 'kg' ? 2.5 : 2, (high - low) * 0.15);
  const [bottom, top] = [Math.max(0, low - edge), high + edge];
  const [first, last] = [dayStart(days[0].day).getTime(), dayStart(days[days.length - 1].day).getTime()];
  return {
    unit, top, bottom,
    change: values[values.length - 1] - values[0],
    points: days.map((one, index) => ({ ...one, value: values[index], x: (dayStart(one.day).getTime() - first) / (last - first || 1), y: (top - values[index]) / (top - bottom) })),
  };
}
