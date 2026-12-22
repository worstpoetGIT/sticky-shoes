import { useSyncExternalStore } from 'react';
import {
  average, calorieScale, dayId, dayStart, goalsFor, mergeMinutes, restingCalories, summary, vitals,
  type Minute, type Profile, type RingGoals,
} from './calc';
import { activityFromWatch } from './activities';
import type { Sample, WatchNight, WatchWorkout } from './core';
import { dropHere, has, note, noted, readAll, readOne, watchActivities, wipe, write, writeHere, type Kind } from './db';
import { log } from './log';
import { tidy, type Heart, type RoutePoint } from './route';
import type { Drink } from './wrist';

export type Day = {
  steps: number | null;
  calories: number | null;
  distance: number | null;
  exercise: number | null;
  stand: number | null;
  heart?: number | null;
  resting?: number | null;
  oxygen?: number | null;
  /** The goals of that day, so that later changes do not rewrite the past */
  goals: RingGoals;
  /** Read after the day had ended, so there is nothing more to get */
  full: boolean;
};
/** Belongs to the day it ended on. `asleep` leaves out the minutes awake. */
export type Night = WatchNight & { day: string; asleep: number };
export type Water = { day: string; time: number; ml: number };
export type Food = { day: string; time: number; name: string; calories: number };
export type Activity = {
  day: string;
  time: number;
  type: string;
  minutes: number;
  km: number;
  calories: number;
  /** The rest only comes with a workout from the watch */
  seconds?: number;
  end?: number;
  heart?: Heart | null;
  /** The watch has a route that is not here yet */
  partial?: true;
};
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
  sleep: With<Night>[];
  water: With<Water>[];
  food: With<Food>[];
  activity: With<Activity>[];
  settings: Settings;
};

function load(): Data {
  const all: Data = { today: dayId(new Date()), days: {}, sleep: [], water: [], food: [], activity: [], settings: START };
  for (const { kind, id, data } of readAll()) {
    const value = JSON.parse(data!);
    if (kind === 'day') all.days[id] = value;
    else if (kind === 'settings') all.settings = { ...START, ...value };
    else if (kind === 'sleep' || kind === 'water' || kind === 'food' || kind === 'activity') all[kind].push({ ...value, id });
  }
  for (const list of [all.water, all.food, all.activity]) list.sort((a, b) => a.time - b.time);
  all.sleep.sort((a, b) => a.start - b.start);
  return all;
}

/** Days saved by version 0.2 have no heart rate or oxygen, but their minutes do */
function upgrade() {
  if (noted('vitals')) return;
  for (const { kind, id, data } of readAll())
    if (kind === 'day') write('day', id, JSON.stringify({ ...JSON.parse(data!), ...vitals(minutesOf(id)) }));
  note('vitals', '1');
}

upgrade();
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
export function remove(kind: 'water' | 'food' | 'activity', id: string) {
  if (kind === 'activity') dropHere('route', id);
  save(kind, id, null);
}
export const routeOf = (id: string): RoutePoint[] => JSON.parse(readOne('route', id) ?? '[]');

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

export function minutesOf(day: string): Minute[] {
  return JSON.parse(readOne('minutes', day) ?? '[]');
}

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
  write('day', day, JSON.stringify({ ...counted, ...vitals(minutes), calories, ...totals, goals, full } satisfies Day));
  reload();
  changed();
}

export function saveNights(nights: WatchNight[]) {
  for (const night of nights) {
    const id = `night-${night.start}`;
    const awake = night.stages.filter(([kind]) => kind === 4).reduce((total, [, minutes]) => total + minutes, 0);
    const text = JSON.stringify({
      ...night,
      day: dayId(new Date(night.end * 1000)),
      asleep: Math.round((night.end - night.start) / 60) - awake,
    } satisfies Night);
    // The watch may correct a night it had already given
    for (const old of data.sleep)
      if (old.id !== id && old.start < night.end && old.end > night.start) write('sleep', old.id, null);
    if (readOne('sleep', id) !== text) write('sleep', id, text);
  }
  reload();
  changed();
}

/** When the workouts began that are here in full */
export function knownWorkouts() {
  const partial = new Set(data.activity.filter((item) => item.partial).map((item) => item.id));
  return watchActivities().filter((id) => !partial.has(id)).map((id) => Number(id.slice('watch-'.length)));
}

export function saveWorkout(workout: WatchWorkout) {
  const { start, end, kind, seconds, calories, distance, heart, route, route_missing } = workout;
  const id = `watch-${start}`;
  const day = dayId(new Date(start * 1000));
  const path = tidy(route);
  if (path.length > 1) writeHere('route', id, JSON.stringify(path));
  write('activity', id, JSON.stringify({
    day,
    time: start * 1000,
    end: end * 1000,
    type: activityFromWatch(kind),
    minutes: Math.max(1, Math.round((seconds ?? end - start) / 60)),
    seconds: seconds ?? end - start,
    km: Math.round((distance ?? 0) / 10) / 100,
    calories: calories ?? 0,
    heart: heart ?? heartBetween(day, start, end),
    ...(route_missing && { partial: true }),
  } satisfies Activity));
  reload();
  changed();
}

/** From the readings of every minute, for when the workout itself has none */
function heartBetween(day: string, start: number, end: number): Heart | null {
  const from = dayStart(day).getTime() / 1000;
  const beats = minutesOf(day).filter(([minute]) => from + minute * 60 >= start && from + minute * 60 <= end).flatMap((minute) => minute[4] || []);
  return beats.length ? { low: Math.min(...beats), high: Math.max(...beats), average: average(beats) } : null;
}

/** Drinks logged on the watch, or taken back there */
export function saveDrinks(drinks: Drink[]) {
  for (const [id, ml, time, gone] of drinks) {
    if (gone) {
      if (readOne('water', id)) write('water', id, null);
    } else if (!has('water', id))
      write('water', id, JSON.stringify({ day: dayId(new Date(time * 1000)), time: time * 1000, ml } satisfies Water));
  }
  reload();
  changed();
}

export const sleepOf = ({ sleep }: Data, day: string) => sleep.filter((night) => night.day === day);

export const todaysGoals = () => goalsFor(data.today, data.settings.goals, data.settings.gymDays);

/** Food against what was burned so far today. Burned is null until the profile is filled in. */
export function balance({ food, days, today, settings }: Data) {
  const eaten = food.filter((item) => item.day === today).reduce((total, item) => total + item.calories, 0);
  const now = new Date();
  const whole = restingCalories(settings.profile, now.getFullYear());
  const resting = whole && Math.round((whole * (now.getHours() * 60 + now.getMinutes())) / 1440);
  const moving = days[today]?.calories ?? 0;
  return { eaten, resting, aDay: whole, moving, burned: resting === null ? null : resting + moving };
}

export function forgetEverything() {
  wipe();
  reload();
}

export const exportText = () =>
  JSON.stringify({ app: 'Sticky Shoes', exported: new Date().toISOString(), ...data }, null, 1);
