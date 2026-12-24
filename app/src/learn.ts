// Goals out of one's own days. Sums only, so that it can be tested without a phone.
import { dayStart, lastDays, moveDay, type RingGoals } from './calc.ts';
import type { Data } from './data';
import { apart } from './naps.ts';

/** Days with the watch on before the first goals */
export const DAYS = 14;
const LOOK_BACK = 28;
/** Days of one kind, normal or gym, before that kind gets its own */
const OF_A_KIND = 4;
/** A bit more than a usual day, so that it is reached on about half of them */
const HIGHER = 1.05;
/** A week changes a goal by no more than this */
const PART = 0.1;

const LIMITS: Record<keyof RingGoals, { of: 'calories' | 'exercise' | 'stand' | 'steps'; step: number; least: number; most: number }> = {
  move: { of: 'calories', step: 10, least: 150, most: 1500 },
  exercise: { of: 'exercise', step: 5, least: 20, most: 120 },
  stand: { of: 'stand', step: 1, least: 8, most: 14 },
  steps: { of: 'steps', step: 500, least: 4000, most: 20_000 },
};

export type Learned =
  | { is: 'learning'; days: number; ready: string }
  | { is: 'ready'; goals: { normal: RingGoals; gym: RingGoals }; sleep: number };

export const mondayOf = (day: string) => moveDay(day, -((dayStart(day).getDay() + 6) % 7));

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
};

export function learned({ today, days, sleep, settings }: Data): Learned {
  // Not worn, or not all of it here yet: such a day says nothing
  const known = lastDays(today, LOOK_BACK + 1).slice(0, -1).filter((id) => days[id]?.full && days[id].heart && (days[id].steps ?? 0) > 500);
  if (known.length < DAYS) return { is: 'learning', days: known.length, ready: moveDay(today, DAYS - known.length) };
  const again = !!settings.learn?.week;

  const goalsOf = (kind: 'normal' | 'gym'): RingGoals => {
    const old = settings.goals[kind];
    const own = known.filter((id) => settings.gymDays.includes(dayStart(id).getDay()) === (kind === 'gym'));
    if (own.length < OF_A_KIND) return old;
    const one = (name: keyof RingGoals) => {
      const { of, step, least, most } = LIMITS[name];
      const values = own.map((id) => days[id][of]).filter((value) => value !== null);
      if (values.length < OF_A_KIND) return old[name];
      const wanted = Math.min(most, Math.max(least, Math.round((median(values) * HIGHER) / step) * step));
      if (!again || !old[name]) return wanted;
      const room = Math.max(step, Math.round((old[name] * PART) / step) * step);
      return Math.min(old[name] + room, Math.max(old[name] - room, wanted));
    };
    return { move: one('move'), exercise: one('exercise'), stand: one('stand'), steps: one('steps') };
  };

  const from = moveDay(today, -LOOK_BACK);
  const nights: Record<string, number> = {};
  for (const { day, asleep } of apart(sleep).nights) if (day >= from) nights[day] = (nights[day] ?? 0) + asleep;
  const slept = Object.values(nights);
  // What a grown body needs is 7 to 9 hours: someone who sleeps too little does not get that as a goal
  const hours = slept.length >= DAYS / 2 ? Math.min(9, Math.max(7, Math.round(median(slept) / 60 + 0.25))) : settings.sleep;
  return { is: 'ready', goals: { normal: goalsOf('normal'), gym: goalsOf('gym') }, sleep: hours };
}
