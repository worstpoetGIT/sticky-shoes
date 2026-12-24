import { useSyncExternalStore } from 'react';
import {
  average, calorieScale, climbOf, dayId, dayStart, during, goalsFor, guessCalories, hasGoals, mergeMinutes, newest, summary, vitals,
  type Minute, type Profile, type RingGoals, type Span,
} from './calc';
import { ACTIVITIES, activityFromWatch } from './activities';
import { restOf } from './burn';
import type { List } from './cards';
import type { Sample, WatchNight, WatchWorkout } from './core';
import { dropHere, has, note, noted, readAll, readOne, watchActivities, wipe, write, writeHere, type Kind } from './db';
import type { Eaten, Meal } from './foods';
import { learned, mondayOf } from './learn';
import type { Lifts, LiftSet } from './lifts';
import { log } from './log';
import { apart, asleepIn, joined, stagesOf, type Nap } from './naps';
import { heights, tidy, type Heart, type RoutePoint } from './route';
import type { Target } from './weight';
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
  /** Minute of the day and score, 1 to 99, as the watch measured it */
  stress?: [number, number][];
  /** The goals of that day, so that later changes do not rewrite the past */
  goals: RingGoals;
  /** Read after the day had ended, so there is nothing more to get */
  full: boolean;
  /** Entered by hand, so the watch does not replace it */
  corrected?: true;
};
/** Belongs to the day it ended on. `asleep` leaves out the minutes awake. */
export type Night = WatchNight & { day: string; asleep: number; corrected?: true };
export type Water = { day: string; time: number; ml: number };
export type Food = Eaten & { day: string; time: number };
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
  /** How hard it was for the body, and the minutes to recover from it, both by the watch. Null: it gave none. */
  load?: number | null;
  recovery?: number | null;
  /** The watch has a route that is not here yet */
  partial?: true;
  /** The rest only comes with a session that this phone recorded */
  steps?: number;
  spans?: Span[];
  /** Kilometres of the way that was planned */
  planned?: number;
  /** The watch was worn: calories and heart rate are its own, not a guess */
  watched?: true;
};
export type Settings = {
  goals: { normal: RingGoals; gym: RingGoals };
  gymDays: number[];
  water: number;
  sleep: number;
  food: number;
  bottle: number;
  profile: Profile;
  target: Target;
  /** Kilos by day, as weighed */
  weights?: Record<string, number>;
  meals?: Meal[];
  /** The goals come from one's own days. `week`: the Monday of the week they were last worked out. */
  learn?: { week?: string };
  /** The order of the cards on Today and History, and of the activities. Not there: the normal one. */
  order?: Partial<Record<List, string[]>>;
  /** Cards taken off a page. What they show is still kept, and they can be put back. */
  hidden?: Partial<Record<List, string[]>>;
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
  target: { weight: 0, pace: 0.5 },
};

/** The sets of a day are kept among the activities, which the server knows, under an id of their own */
const LIFTS = 'lifts-';

export type Data = {
  today: string;
  days: Record<string, Day>;
  sleep: With<Night>[];
  water: With<Water>[];
  food: With<Food>[];
  activity: With<Activity>[];
  lifts: Lifts[];
  settings: Settings;
  /** Someone new has none yet. Unknown until the server has sent everything. */
  setUp: 'yes' | 'no' | 'unknown';
};

function load(): Data {
  const all: Data = { today: dayId(new Date()), days: {}, sleep: [], water: [], food: [], activity: [], lifts: [], settings: START, setUp: noted('all_here') ? 'no' : 'unknown' };
  for (const { kind, id, data } of readAll()) {
    const value = JSON.parse(data!);
    if (kind === 'day') all.days[id] = value;
    else if (kind === 'settings') {
      all.settings = { ...START, ...value };
      all.setUp = 'yes';
    }
    else if (kind === 'activity' && id.startsWith(LIFTS)) all.lifts.push(value);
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
/** Also after a change that came from the server */
export const onData = subscribe;
export const useData = () => useSyncExternalStore(subscribe, () => data);
export const getData = () => data;

function save(kind: Kind, id: string, value: object | null) {
  write(kind, id, value && JSON.stringify(value));
  reload();
  changed();
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const stamp = () => ({ day: dayId(new Date()), time: Date.now() });

let poured = () => {};
/** Called after every drink logged or taken back in the app itself */
export const onWater = (tell: () => void) => void (poured = tell);

export function addWater(ml: number) {
  save('water', newId(), { ...stamp(), ml });
  poured();
}
export const addActivity = (entry: Omit<Activity, 'day' | 'time'>) => save('activity', newId(), { ...stamp(), ...entry });
export const saveFood = ({ name, calories, protein }: Eaten, old?: With<Food>) =>
  save('food', old?.id ?? newId(), { ...(old ? { day: old.day, time: old.time } : stamp()), name, calories, protein });
export const saveLifts = (day: string, sets: LiftSet[]) =>
  save('activity', LIFTS + day, sets.length ? ({ day, sets } satisfies Lifts) : null);
/** Without items it is taken off */
export function saveMeal(meal: Omit<Meal, 'id'> & { id?: string }) {
  const { meals = [] } = data.settings;
  const next = { ...meal, id: meal.id ?? newId() };
  const known = meals.some(({ id }) => id === next.id);
  saveSettings({ meals: !meal.items.length ? meals.filter(({ id }) => id !== next.id) : known ? meals.map((old) => (old.id === next.id ? next : old)) : [...meals, next] });
}
export function remove(kind: 'water' | 'food' | 'activity', id: string) {
  if (kind === 'activity') dropHere('route', id);
  save(kind, id, null);
  if (kind === 'water') poured();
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

/** What the scales say, once a day. 0 takes it off again. */
export function saveWeight(kilos: number, day = data.today) {
  const { weights: old, profile } = data.settings;
  const weights = { ...old };
  if (kilos > 0) weights[day] = kilos;
  else delete weights[day];
  const newest = Object.keys(weights).sort().at(-1);
  saveSettings({ weights, ...(newest && { profile: { ...profile, weight: weights[newest] } }) });
}

/** New goals out of the last weeks: the first as soon as there are enough days, and then every Monday */
function learnGoals() {
  const { today, settings, setUp } = data;
  const week = mondayOf(today);
  if (setUp !== 'yes' || settings.learn?.week === week) return;
  const found = learned(data);
  if (found.is !== 'ready') return;
  log(`New goals: ${JSON.stringify(found.goals)}, sleep ${found.sleep} h`);
  saveSettings({ goals: found.goals, sleep: found.sleep, learn: { week } });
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
  const own = data.days[day]?.goals;
  const goals = own && hasGoals(own) ? own : goalsFor(day, settings.goals, settings.gymDays);
  const stress = data.days[day]?.stress;
  const kept = data.days[day]?.corrected && byHand(data.days[day]);
  write('minutes', day, JSON.stringify(minutes));
  write('day', day, JSON.stringify({ ...counted, ...vitals(minutes), calories, ...(totals && newest(totals, counted)), goals, full, ...(stress && { stress }), ...kept } satisfies Day));
  reload();
  changed();
}

export function saveNights(nights: WatchNight[]) {
  for (const night of nights) {
    // Corrected by hand: the watch does not know better
    const half = (night.end - night.start) / 2;
    if (data.sleep.some((old) => old.corrected && Math.min(old.end, night.end) - Math.max(old.start, night.start) > half)) continue;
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

/** A nap by one's own times, in the place of what the watch said about it. Without `old` the watch missed it. */
export function saveNap(start: number, end: number, old?: Nap) {
  if (end <= start) return;
  const nap: Nap = { start, end, gaps: old?.gaps ?? [] };
  const day = dayId(new Date(end * 1000));
  const inIt = (one: Night) => one.start < Math.max(end, old?.end ?? 0) && one.end > Math.min(start, old?.start ?? Infinity);
  for (const one of apart(data.sleep.filter((other) => other.day === day)).naps) if (inIt(one)) write('sleep', one.id, null);
  save('sleep', `nap-${start}`, {
    start, end, stages: stagesOf(nap), score: null, heart: null, oxygen: null, breaths: null, hrv: null, day, asleep: asleepIn(nap), corrected: true,
  } satisfies Night);
}

type Numbers = Pick<Day, 'steps' | 'calories' | 'distance' | 'exercise' | 'stand'>;
const byHand = ({ steps, calories, distance, exercise, stand }: Day) => ({ steps, calories, distance, exercise, stand, full: true, corrected: true as const });

/** A day before today that the watch did not hand over, or not all of it */
export function correctDay(day: string, numbers: Partial<Numbers>, goals: Partial<RingGoals> = {}) {
  const { settings, today } = data;
  if (day >= today) return;
  const old: Day = data.days[day] ?? {
    steps: null, calories: null, distance: null, exercise: null, stand: null,
    goals: goalsFor(day, settings.goals, settings.gymDays), full: true,
  };
  const next = { ...old, ...numbers, goals: { ...old.goals, ...goals } };
  save('day', day, { ...next, ...byHand(next) } satisfies Day);
}

/** Kept with the day it was measured on */
export function saveStress(scores: [number, number][]) {
  const found: Record<string, [number, number][]> = {};
  for (const [seconds, score] of scores) {
    const time = new Date(seconds * 1000);
    (found[dayId(time)] ??= []).push([time.getHours() * 60 + time.getMinutes(), score]);
  }
  const { settings } = data;
  for (const [day, fresh] of Object.entries(found)) {
    const old: Day = data.days[day] ?? {
      steps: null, calories: null, distance: null, exercise: null, stand: null,
      goals: goalsFor(day, settings.goals, settings.gymDays), full: false,
    };
    const stress = [...new Map([...(old.stress ?? []), ...fresh])].sort((a, b) => a[0] - b[0]);
    if (JSON.stringify(stress) !== JSON.stringify(old.stress)) write('day', day, JSON.stringify({ ...old, stress } satisfies Day));
  }
  reload();
  changed();
}

/** When the workouts began that are here in full. Those from before build 5 lack the training load. */
export function knownWorkouts() {
  const partial = new Set(data.activity.filter((item) => item.partial || (item.load === undefined && !item.spans)).map((item) => item.id));
  return watchActivities().filter((id) => !partial.has(id)).map((id) => Number(id.slice('watch-'.length)));
}

type Recorded = {
  type: string;
  started: number;
  ended: number;
  seconds: number;
  metres: number;
  spans: Span[];
  points: RoutePoint[];
  planned?: number;
};

/** A session that this phone recorded, or the steps of one that is already here */
export function saveSession(entry: Recorded | { id: string; steps: number }): string {
  if ('id' in entry) {
    const old = data.activity.find((item) => item.id === entry.id);
    if (old && !old.watched) save('activity', old.id, { ...old, id: undefined, steps: entry.steps });
    return entry.id;
  }
  const { type, started, ended, seconds, metres, spans, points, planned } = entry;
  const id = `phone-${Math.round(started)}`;
  const path = tidy(points);
  if (path.length > 1) writeHere('route', id, JSON.stringify(path));
  const km = Math.round(metres / 10) / 100;
  const { weight } = data.settings.profile;
  const climb = climbOf(heights(path) ?? []);
  write('activity', id, JSON.stringify({
    day: dayId(new Date(started * 1000)),
    time: started * 1000,
    end: ended * 1000,
    type,
    minutes: Math.max(1, Math.round(seconds / 60)),
    seconds: Math.round(seconds),
    km,
    calories: weight ? guessCalories(ACTIVITIES[type], weight, seconds, km, climb) : 0,
    spans,
    planned,
  } satisfies Activity));
  askWatch(id);
  reload();
  changed();
  return id;
}

/** With the watch on, what it measured in those minutes replaces the guess. */
function askWatch(id: string) {
  const item: Activity | null = JSON.parse(readOne('activity', id) ?? 'null');
  if (!item?.spans || item.watched) return;
  const spans = item.spans;
  const days = [...new Set(spans.flat().map((time) => dayId(new Date(time * 1000))))];
  const found = days.map((day) => during(minutesOf(day), dayStart(day).getTime() / 1000, spans));
  const total = (key: 'steps' | 'calories' | 'distance' | 'covered') => found.reduce((sum, day) => sum + day[key], 0);
  const beats = found.flatMap((day) => day.beats);
  const scale = Number(noted('calorie_scale')) || null;
  // Not before the watch has handed over nearly all of it
  if (!scale || total('covered') < 0.8 * (item.seconds ?? 0)) return;
  write('activity', id, JSON.stringify({
    ...item,
    calories: Math.round(total('calories') * scale),
    steps: Math.round(total('steps')),
    // Outside, GPS along the real way is better than counting steps
    km: item.km || Math.round(total('distance') / 10) / 100,
    heart: beats.length ? { low: Math.min(...beats), high: Math.max(...beats), average: average(beats) } : null,
    watched: true,
  } satisfies Activity));
}

/** After every sync */
export function completeSessions() {
  const recent = Date.now() - 4 * 86_400_000;
  data.activity.filter((item) => item.spans && !item.watched && item.time > recent).forEach((item) => askWatch(item.id));
  reload();
  learnGoals();
  changed();
}

export function saveWorkout(workout: WatchWorkout) {
  const { start, end, kind, seconds, calories, distance, heart, load, recovery, route, route_missing } = workout;
  const id = `watch-${start}`;
  const day = dayId(new Date(start * 1000));
  const path = tidy(route);
  // Here already, and perhaps changed by hand: only what was missing is added
  const old = data.activity.find((item) => item.id === id);
  if (old && !old.partial) {
    save('activity', id, { ...old, id: undefined, load, recovery });
    return changed();
  }
  // Started on the watch and on the phone: one session, not two. That of the phone knows the pauses.
  const both = data.activity.find(
    (item) => item.spans && item.end && Math.min(item.end / 1000, end) - Math.max(item.time / 1000, start) > 0.5 * Math.min(end - start, item.end / 1000 - item.time / 1000),
  );
  if (both) {
    if (path.length > 1 && routeOf(both.id).length < 2) writeHere('route', both.id, JSON.stringify(path));
    write('activity', id, null);
    save('activity', both.id, { ...both, id: undefined, load, recovery });
    return changed();
  }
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
    load,
    recovery,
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

/** Without naps, which are no part of the night */
export const sleepOf = ({ sleep }: Data, day: string) => apart(sleep.filter((night) => night.day === day)).nights;
export const napsOf = ({ sleep }: Data, day: string) => joined(apart(sleep.filter((night) => night.day === day)).naps);
/** The average in these seconds, from the readings of every minute */
export const heartIn = (day: string, start: number, end: number) => heartBetween(day, start, end)?.average ?? null;

export const todaysGoals = () => goalsFor(data.today, data.settings.goals, data.settings.gymDays);

/** Food against what was burned so far today. Burned is null until the profile is filled in. `measured`: from the scales, not a formula. */
export function balance(all: Data) {
  const { food, days, today } = all;
  const eaten = food.filter((item) => item.day === today).reduce((total, item) => total + item.calories, 0);
  const now = new Date();
  const rest = restOf(all);
  const resting = rest && Math.round((rest.kcal * (now.getHours() * 60 + now.getMinutes())) / 1440);
  const moving = days[today]?.calories ?? 0;
  return { eaten, resting, aDay: rest?.kcal ?? null, measured: rest?.measured ?? false, moving, burned: resting === null ? null : resting + moving };
}

export function forgetEverything() {
  wipe();
  reload();
}

export const exportText = () =>
  JSON.stringify({ app: 'Sticky Shoes', exported: new Date().toISOString(), ...data }, null, 1);
