// The numbers of a day without a watch: the phone counted the steps, and the workouts were recorded in our app.
// Sums only, so that it can be tested without a phone.
import { BRISK, dayStart, hoursStood, sum, type Minute, type Span } from './calc.ts';

/** One minute in which the phone counted steps. `time` in seconds since 1970. */
export type Walked = [time: number, steps: number, metres: number];
export type Workout = { time: number; end?: number; minutes: number; calories: number; spans?: Span[] };

/** A step, as a part of how tall somebody is: walking, and about so much when running. From so many steps in a minute nobody walks. */
const STEP = { walking: 0.414, running: 0.55 };
const RUNNING = 140;
/** Some Android phones count the steps, but say 0 metres to all of them, and then nobody would burn anything. So the height says how far it was. */
export function withMetres<T extends { steps: number; metres: number; minutes: Walked[] }>(counted: T, height: number): T {
  if (counted.metres > 0 || !counted.steps || !height) return counted;
  const minutes = counted.minutes.map(([time, steps]): Walked => [time, steps, (steps * (steps >= RUNNING ? STEP.running : STEP.walking) * height) / 100]);
  return { ...counted, minutes, metres: minutes.reduce((total, [, , metres]) => total + metres, 0) };
}

/** Walking and running, from how fast it was. Without a weight nobody knows. */
const burned = (metres: number, kg: number) => (kg ? guessKcal(metres, kg) : null);
// The same as for a workout, only not rounded: a minute burns little
const guessKcal = (metres: number, kg: number) => (metres / 1000) * kg * (metres * 0.06 > 7 ? 0.95 : 0.55);

/**
 * In the minutes of a workout its own calories count and not those of the steps, or they would be in there twice.
 * `until`: the last minute there can be, now or the end of the day.
 */
export function phoneDay(day: string, walked: Walked[], workouts: Workout[], kg: number, until: number) {
  const [from, end] = [dayStart(day).getTime() / 1000, Math.min(dayStart(day, 1).getTime() / 1000, until)];
  const minuteOf = (time: number) => {
    const date = new Date(time * 1000);
    return date.getHours() * 60 + date.getMinutes();
  };
  const all = new Map<number, Minute>();
  for (const [time, steps, metres] of walked) {
    if (time < from || time >= end || !steps) continue;
    const at = minuteOf(time);
    all.set(at, [at, steps, burned(metres, kg), Math.round(metres), null, null, null]);
  }
  const training = new Set<number>();
  for (const { time, end: over, minutes, calories, spans } of workouts) {
    const parts: Span[] = spans ?? [[time / 1000, over ? over / 1000 : time / 1000 + minutes * 60]];
    const own = new Set<number>();
    // One that began yesterday only counts with its part of today
    let whole = 0;
    for (const [begin, stop] of parts)
      for (let at = Math.floor(begin / 60) * 60; at < stop; at += 60) {
        whole++;
        if (at >= from && at < end) own.add(minuteOf(at));
      }
    for (const at of own) {
      const [, steps, , metres] = all.get(at) ?? [at, null, null, 0];
      all.set(at, [at, steps, whole ? calories / whole : null, metres, null, null, null]);
      training.add(at);
    }
  }
  const minutes = [...all.values()].sort((a, b) => a[0] - b[0]);
  const calories = sum(minutes.map((minute) => minute[2]));
  return {
    minutes,
    calories: calories === null ? null : Math.round(calories),
    exercise: minutes.length ? minutes.filter((minute) => training.has(minute[0]) || (minute[1] ?? 0) >= BRISK).length : null,
    stand: minutes.length ? sum(hoursStood(minutes, true)) : null,
  };
}
