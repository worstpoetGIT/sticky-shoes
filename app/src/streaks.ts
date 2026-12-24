// Days in a row, for everything that can be kept up
import { ACTIVITIES } from './activities.ts';
import { lastDays, moveDay } from './calc.ts';
import type { Data } from './data';
import type { Shape } from './icons';
import { color } from './theme.ts';

/** Null: not known yet, or nothing was asked of that day. It does not count, and does not break a streak. */
type Kept = (day: string) => boolean | null;
export type Streak = {
  id: string;
  name: string;
  shape: Shape;
  tint: string;
  now: number;
  best: number;
  today: boolean;
  /** The last seven days, today last */
  week: (boolean | null)[];
};

type Look = Pick<Streak, 'name' | 'shape' | 'tint'>;
/** The ids are stored: never rename one */
export const GOAL_STREAKS: Record<string, Look> = {
  steps: { name: 'Steps', shape: 'steps', tint: color.green },
  water: { name: 'Water', shape: 'water', tint: color.blue },
  move: { name: 'Move', shape: 'flame', tint: color.red },
  exercise: { name: 'Exercise', shape: 'run', tint: color.leaf },
  stand: { name: 'Stand', shape: 'stand', tint: color.blue },
  sleep: { name: 'Sleep', shape: 'sleep', tint: color.purple },
};
export const WORKOUT_STREAKS: Record<string, Look> = {
  workouts: { name: 'Any workout', shape: 'flame', tint: color.red },
  outdoor: { name: 'Outdoor', shape: 'mountain', tint: color.green },
  indoor: { name: 'Indoor', shape: 'lift', tint: color.violet },
  ...Object.fromEntries(Object.entries(ACTIVITIES).map(([type, { name, shape, tint }]) => [type, { name, shape, tint }])),
};

/** Shorter ones are mostly started by accident */
const LEAST_MINUTES = 5;
/** The watch hands over at most this many days it still owes */
const WAIT_DAYS = 7;

export function countStreak(kept: Kept, first: string, today: string) {
  let [now, best] = [0, 0];
  for (let day = first; day <= today; day = moveDay(day, 1)) {
    const done = kept(day);
    if (done) best = Math.max(best, ++now);
    // Today is not over yet
    else if (done === false && day !== today) now = 0;
  }
  return { now, best, today: kept(today) === true };
}

const add = (all: Map<string, number>, day: string, value: number) => void all.set(day, (all.get(day) ?? 0) + value);

/** Goals first, then workouts: all together, and every sport by itself */
export function streaksOf({ days, sleep, water, activity, settings, today }: Data): Streak[] {
  const [drunk, slept] = [new Map<string, number>(), new Map<string, number>()];
  for (const { day, ml } of water) add(drunk, day, ml);
  for (const { day, asleep } of sleep) add(slept, day, asleep);
  const workouts = activity.filter((item) => item.minutes >= LEAST_MINUTES);
  const first = [...Object.keys(days), ...drunk.keys(), ...slept.keys(), ...workouts.map((item) => item.day)]
    .reduce((a, b) => (b < a ? b : a), today);
  const waiting = moveDay(today, -WAIT_DAYS);

  const make = (id: string, kept: Kept): Streak =>
    ({ id, ...(GOAL_STREAKS[id] ?? WORKOUT_STREAKS[id]), ...countStreak(kept, first, today), week: lastDays(today, 7).map(kept) });
  /** A day the watch has not handed over completely can still turn out well */
  const reached = (day: string, value: number | null | undefined, goal: number) => {
    if (goal && (value ?? 0) >= goal) return true;
    return day >= waiting && !days[day]?.full ? null : false;
  };
  const ring = (goal: 'steps' | 'move' | 'exercise' | 'stand', value: 'steps' | 'calories' | 'exercise' | 'stand'): Kept => (day) => {
    const own = days[day];
    return own && !own.goals[goal] ? null : reached(day, own?.[value], own?.goals[goal] ?? 0);
  };
  const did = (types?: (type: string) => boolean): Kept => {
    const active = new Set(workouts.filter((item) => !types || types(item.type)).map((item) => item.day));
    return (day) => active.has(day);
  };
  const asked = (goal: 'steps' | 'move' | 'exercise' | 'stand') => settings.goals.normal[goal] || settings.goals.gym[goal];

  const sports = Object.keys(ACTIVITIES).map((type) => make(type, did((own) => own === type)));
  return [
    make('workouts', did()),
    ...(asked('steps') ? [make('steps', ring('steps', 'steps'))] : []),
    // Without a goal, any glass will do
    make('water', (day) => (drunk.get(day) ?? 0) >= Math.max(1, settings.water)),
    ...(asked('move') ? [make('move', ring('move', 'calories'))] : []),
    ...(asked('exercise') ? [make('exercise', ring('exercise', 'exercise'))] : []),
    ...(asked('stand') ? [make('stand', ring('stand', 'stand'))] : []),
    ...(settings.sleep ? [make('sleep', (day) => reached(day, slept.get(day), settings.sleep * 60))] : []),
    make('outdoor', did((type) => !!ACTIVITIES[type]?.outdoor)),
    make('indoor', did((type) => !ACTIVITIES[type]?.outdoor)),
    // The longest first, then those that were done before, then the rest
    ...sports.sort((a, b) => b.now - a.now || b.best - a.best),
  ];
}
