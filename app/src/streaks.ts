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

/** Indoors and outdoors together. What is not here has a streak of its own. */
const FAMILIES: { name: string; shape: Shape; tint: string; types: string[] }[] = [
  { name: 'Walking', shape: 'walk', tint: color.green, types: ['outdoor_walk', 'indoor_walk'] },
  { name: 'Running', shape: 'run', tint: color.orange, types: ['outdoor_run', 'indoor_run', 'track_run', 'trail_run'] },
  { name: 'Cycling', shape: 'bike', tint: color.cyan, types: ['outdoor_cycle', 'indoor_cycle'] },
  { name: 'Hiking', shape: 'mountain', tint: color.green, types: ['trail', 'mountain_hike'] },
  { name: 'Swimming', shape: 'swim', tint: color.blue, types: ['pool_swim', 'open_swim'] },
];

const add = (all: Map<string, number>, day: string, value: number) => void all.set(day, (all.get(day) ?? 0) + value);

/** Goals first, then workouts. A sport appears once it was done. */
export function streaksOf({ days, sleep, water, activity, settings, today }: Data): Streak[] {
  const [drunk, slept] = [new Map<string, number>(), new Map<string, number>()];
  for (const { day, ml } of water) add(drunk, day, ml);
  for (const { day, asleep } of sleep) add(slept, day, asleep);
  const workouts = activity.filter((item) => item.minutes >= LEAST_MINUTES);
  const first = [...Object.keys(days), ...drunk.keys(), ...slept.keys(), ...workouts.map((item) => item.day)]
    .reduce((a, b) => (b < a ? b : a), today);
  const waiting = moveDay(today, -WAIT_DAYS);

  const make = (id: string, name: string, shape: Shape, tint: string, kept: Kept): Streak =>
    ({ id, name, shape, tint, ...countStreak(kept, first, today), week: lastDays(today, 7).map(kept) });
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

  const done = new Set(workouts.map((item) => item.type));
  const alone = [...done].filter((type) => ACTIVITIES[type] && !FAMILIES.some((family) => family.types.includes(type)));
  return [
    make('workouts', 'Any workout', 'flame', color.red, did()),
    ...(asked('steps') ? [make('steps', 'Steps', 'steps', color.green, ring('steps', 'steps'))] : []),
    // Without a goal, any glass will do
    make('water', 'Water', 'water', color.blue, (day) => (drunk.get(day) ?? 0) >= Math.max(1, settings.water)),
    ...(asked('move') ? [make('move', 'Move', 'flame', color.red, ring('move', 'calories'))] : []),
    ...(asked('exercise') ? [make('exercise', 'Exercise', 'run', color.yellow, ring('exercise', 'exercise'))] : []),
    ...(asked('stand') ? [make('stand', 'Stand', 'stand', color.blue, ring('stand', 'stand'))] : []),
    ...(settings.sleep ? [make('sleep', 'Sleep', 'sleep', color.purple, (day) => reached(day, slept.get(day), settings.sleep * 60))] : []),
    make('outdoor', 'Outdoor', 'mountain', color.green, did((type) => !!ACTIVITIES[type]?.outdoor)),
    make('indoor', 'Indoor', 'lift', color.violet, did((type) => !ACTIVITIES[type]?.outdoor)),
    ...FAMILIES.filter(({ types }) => types.some((type) => done.has(type)))
      .map(({ name, shape, tint, types }) => make(name.toLowerCase(), name, shape, tint, did((type) => types.includes(type)))),
    ...alone.map((type) => make(type, ACTIVITIES[type].name, ACTIVITIES[type].shape, ACTIVITIES[type].tint, did((own) => own === type))),
  ];
}
