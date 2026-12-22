import { useSyncExternalStore } from 'react';
import {
  calorieScale, dayId, goalsFor, mergeMinutes, restingCalories, summary,
  type Minute, type Profile, type RingGoals,
} from './calc';
import type { Sample } from './core';
import { note, noted, readAll, readOne, wipe, write, type Kind } from './db';
import { log } from './log';

export type Day = {
  steps: number | null;
  calories: number | null;
  distance: number | null;
  exercise: number | null;
  stand: number | null;
  /** The goals of that day, so that later changes do not rewrite the past */
  goals: RingGoals;
  /** Read after the day had ended, so there is nothing more to get */
  full: boolean;
};
export type Water = { day: string; time: number; ml: number };
export type Food = { day: string; time: number; name: string; calories: number };
export type Activity = { day: string; time: number; type: string; minutes: number; km: number; calories: number };
export type Settings = {
  goals: { normal: RingGoals; gym: RingGoals };
  gymDays: number[];
  water: number;
  sleep: number;
  food: number;
  bottle: number;
  profile: Profile;
};
type With<T> = T & { id: string };

const NONE: RingGoals = { move: 0, exercise: 0, stand: 0, steps: 0 };
const START: Settings = {
  goals: { normal: NONE, gym: NONE },
  gymDays: [],
  water: 0,
  sleep: 0,
  food: 0,
  bottle: 750,
  profile: { born: 0, height: 0, weight: 0, sex: '' },
};

export type Data = {
  today: string;
  days: Record<string, Day>;
  water: With<Water>[];
  food: With<Food>[];
  activity: With<Activity>[];
  settings: Settings;
};

function load(): Data {
  const all: Data = { today: dayId(new Date()), days: {}, water: [], food: [], activity: [], settings: START };
  for (const { kind, id, data } of readAll()) {
    const value = JSON.parse(data!);
    if (kind === 'day') all.days[id] = value;
    else if (kind === 'settings') all.settings = { ...START, ...value };
    else if (kind !== 'minutes') all[kind].push({ ...value, id });
  }
  for (const list of [all.water, all.food, all.activity]) list.sort((a, b) => a.time - b.time);
  return all;
}

let data = load();
const listeners = new Set<() => void>();
let changed = () => {};
/** Called after every change made on this phone */
export const onChange = (tell: () => void) => void (changed = tell);

export function reload() {
  data = load();
  listeners.forEach((tell) => tell());
}
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useData = () => useSyncExternalStore(subscribe, () => data);
export const getData = () => data;

function save(kind: Kind, id: string, value: object | null) {
  write(kind, id, value && JSON.stringify(value));
  reload();
  changed();
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const stamp = () => ({ day: dayId(new Date()), time: Date.now() });

export const addWater = (ml: number) => save('water', newId(), { ...stamp(), ml });
export const addActivity = (entry: Omit<Activity, 'day' | 'time'>) => save('activity', newId(), { ...stamp(), ...entry });
export const saveFood = (name: string, calories: number, old?: With<Food>) =>
  save('food', old?.id ?? newId(), { ...(old ? { day: old.day, time: old.time } : stamp()), name, calories });
export const remove = (kind: 'water' | 'food' | 'activity', id: string) => save(kind, id, null);

export function saveSettings(change: Partial<Settings>) {
  const settings = { ...data.settings, ...change };
  write('settings', 'all', JSON.stringify(settings));
  // Today is judged by the new goals; the days before keep theirs
  const today = data.days[data.today];
  if (today) {
    const goals = goalsFor(data.today, settings.goals, settings.gymDays);
    write('day', data.today, JSON.stringify({ ...today, goals }));
  }
  reload();
  changed();
}

export const minutesOf = (day: string): Minute[] => JSON.parse(readOne('minutes', day) ?? '[]');

/** Minutes read from the watch. `totals` is what the watch itself says, which it only does for today. */
export function saveDay(
  day: string,
  samples: Sample[],
  totals: { steps: number; calories: number; distance: number } | null,
  full: boolean,
) {
  const fresh = samples.flatMap((sample): Minute[] => {
    const time = new Date(sample.time * 1000);
    if (dayId(time) !== day) return [];
    const { steps, calories, distance, heart, spo2, resting } = sample;
    return [[time.getHours() * 60 + time.getMinutes(), steps, calories, distance, heart, spo2, resting]];
  });
  const minutes = mergeMinutes(minutesOf(day), fresh);
  const { settings } = data;
  const { born } = settings.profile;
  const counted = summary(minutes, born ? new Date().getFullYear() - born : null);
  if (totals) {
    const scale = calorieScale(counted.calories, totals.calories);
    log(`Minutes add up to ${counted.steps} steps, ${counted.calories} kcal, ${counted.distance} m; calorie scale ${scale}`);
    if (scale) note('calorie_scale', String(scale));
  }
  const scale = Number(noted('calorie_scale')) || null;
  const calories = scale && counted.calories !== null ? Math.round(counted.calories * scale) : null;
  const goals = data.days[day]?.goals ?? goalsFor(day, settings.goals, settings.gymDays);
  write('minutes', day, JSON.stringify(minutes));
  write('day', day, JSON.stringify({ ...counted, calories, ...totals, goals, full } satisfies Day));
  reload();
  changed();
}

export const todaysGoals = () => goalsFor(data.today, data.settings.goals, data.settings.gymDays);

/** Food against what was burned so far today. Burned is null until the profile is filled in. */
export function balance({ food, days, today, settings }: Data) {
  const eaten = food.filter((item) => item.day === today).reduce((total, item) => total + item.calories, 0);
  const now = new Date();
  const whole = restingCalories(settings.profile, now.getFullYear());
  const resting = whole && Math.round((whole * (now.getHours() * 60 + now.getMinutes())) / 1440);
  const moving = days[today]?.calories ?? 0;
  return { eaten, resting, moving, burned: resting === null ? null : resting + moving };
}

export function forgetEverything() {
  wipe();
  reload();
}

export const exportText = () =>
  JSON.stringify({ app: 'Sticky Shoes', exported: new Date().toISOString(), ...data }, null, 1);
