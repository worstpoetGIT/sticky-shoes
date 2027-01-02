import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import {
  average, calorieScale, climbOf, dayId, dayStart, during, goalsFor, guessCalories, hasGoals, mergeMinutes, newest, summary, vitals,
  type Minute, type Profile, type RingGoals, type Span,
} from './calc';
import { ACTIVITIES, activityFromWatch } from './activities';
import type { Coach } from './coach';
import type { List } from './cards';
import type { Sample, WatchNight, WatchWorkout } from './core';
import type { phoneDay } from './phoneDay';
import type { Plan } from './places';
import { thinned, zonesOf, type Zones } from './zones';
import { has, idsOf, note, noted, readAll, readOne, sendRoutes, watchActivities, wipe, write, type Kind } from './db';
import { nutrientsOf, type Eaten, type Meal, type MealName } from './foods';
import { mixLess, mixMore, MOST_SCOOPS, scoopOf, scoopsTyped, shakeId, shakeWith, type Mixed, type Scoop } from './shake';
import { learned, mondayOf } from './learn';
import type { GymAims, GymPlan } from './gym';
import type { Lifts, LiftSet } from './lifts';
import type { FoodPlan } from './menu';
import { log } from './log';
import { apart, joined } from './naps';
import type { Reminders } from './reminders';
import { heights, tidy, type Heart, type RoutePoint } from './route';
import type { Target } from './weight';
import type { Drink } from './wrist';

/** Minute of the day, and score. `own`: worked out by our app when it was asked for, not by the watch. */
export type Stress = [minute: number, score: number, own?: 1];
export type Mood = [minute: number, state: number, pleasant: number | null, stirred: number | null];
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
  stress?: Stress[];
  /** Minute of the day, 1 unpleasant to 3 pleasant, and how pleasant and how stirred up from 0 to 100, as the watch thinks */
  moods?: Mood[];
  /** The goals of that day, so that later changes do not rewrite the past */
  goals: RingGoals;
  /** Read after the day had ended, so there is nothing more to get */
  full: boolean;
  /** Entered by hand, so the watch does not replace it */
  corrected?: true;
};
/** Belongs to the day it ended on. `asleep` leaves out the minutes awake. */
export type Night = WatchNight & { day: string; asleep: number; breathing?: number };
export type Water = { day: string; time: number; ml: number };
/** `scoops`: only of the protein shake, see shake.ts. `meal`: as somebody said it. Not there: by the time, see foods.ts. */
export type Food = Eaten & { day: string; time: number; scoops?: number; mixed?: Mixed[]; meal?: MealName };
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
  /** Heart rates, evenly over the whole of it */
  beats?: number[];
  /** How hard it was for the body, and the minutes to recover from it, both by the watch. Null: it gave none. */
  load?: number | null;
  recovery?: number | null;
  /** The watch has a route that is not here yet */
  partial?: true;
  /** The watch's own count, or that of the phone. Null: there is none. */
  steps?: number | null;
  /** The rest only comes with a session that this phone recorded */
  spans?: Span[];
  /** Kilometres of the way that was planned */
  planned?: number;
  /** The watch was worn: calories and heart rate are its own, not a guess */
  watched?: true;
};
export type Settings = {
  /** Without one the phone counts, see phone.ts. Not there: a Huawei watch. */
  watch?: 'none';
  goals: { normal: RingGoals; gym: RingGoals };
  gymDays: number[];
  /** Gym days on which it was "not today": they count as normal days */
  gymOff?: string[];
  /** What to do on each of them, by the day of the week, 0 is Sunday */
  gymPlan?: GymPlan;
  gymAims?: GymAims;
  /** Breakfast, lunch and dinner */
  foodPlan?: FoodPlan;
  /** The notifications that are turned on */
  reminders?: Reminders;
  /** Words about the body too, when a meal was too much. Not there: only for whoever builds the app. */
  brutal?: boolean;
  water: number;
  sleep: number;
  food: number;
  /** On gym days, when it is another one than `food` */
  foodGym?: number;
  /** Grams a day. Not there: by the weight. */
  protein?: number;
  /** How the body should be, and what Google worked out for it. Not there: nobody was asked yet. */
  coach?: Coach;
  /** The goals for moving were chosen, so our app does not learn them */
  keepMove?: true;
  bottle: number;
  /** One scoop of protein powder. Not there: see shake.ts. */
  scoop?: Scoop;
  profile: Profile;
  target: Target;
  /** Kilos by day, as weighed */
  weights?: Record<string, number>;
  meals?: Meal[];
  /** Days of which all food is logged, said with a tap */
  logged?: string[];
  /** The goals come from one's own days. `week`: the Monday of the week they were last worked out. */
  learn?: { week?: string };
  /** The order of the cards on Today and History, and of the activities. Not there: the normal one. */
  order?: Partial<Record<List, string[]>>;
  /** Cards taken off a page. What they show is still kept, and they can be put back. */
  hidden?: Partial<Record<List, string[]>>;
  /** Activities that are shown although they were never done, next to the first eight */
  added?: string[];
};
export type With<T> = T & { id: string };

const NONE: RingGoals = { move: 0, exercise: 0, stand: 0, steps: 0 };
const START: Settings = {
  goals: { normal: NONE, gym: NONE },
  gymDays: [],
  water: 0,
  sleep: 0,
  food: 0,
  bottle: 750,
  profile: { born: 0, height: 0, weight: 0, sex: '' },
  target: { weight: 0, months: 6 },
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
  if (!noted('routes_sent')) {
    sendRoutes();
    note('routes_sent', '1');
  }
  if (!noted('exercise_59')) {
    const all = readAll();
    const { watch, profile }: Partial<Settings> = JSON.parse(all.find(({ kind }) => kind === 'settings')?.data ?? '{}');
    // Counted from 100 steps a minute up to build 26, which was far fewer minutes than the watch shows
    for (const { kind, id, data } of watch === 'none' ? [] : all) {
      if (kind !== 'day') continue;
      const day: Day = JSON.parse(data!);
      const { exercise } = summary(minutesOf(id), profile?.born ? Number(id.slice(0, 4)) - profile.born : null);
      if (!day.corrected && exercise !== null && exercise !== day.exercise) write('day', id, JSON.stringify({ ...day, exercise }));
    }
    note('exercise_59', '1');
  }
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
export const saveFood = (item: Eaten, old?: With<Food>, meal = old?.meal, time = old?.time ?? Date.now()) =>
  save('food', old?.id ?? newId(), { day: old?.day ?? stamp().day, time, name: item.name, calories: item.calories, ...nutrientsOf(item), ...(old?.scoops && { scoops: old.scoops }), ...(old?.mixed && { mixed: old.mixed }), ...(meal && { meal }) });
/** Today's scoops of protein. One id for the day: on two phones it is still one shake. */
function setScoops(scoops: number, mixed?: Mixed[]) {
  const old = data.food.find(({ id }) => id === shakeId(data.today));
  if (scoops < 1) return old && remove('food', old.id);
  if (scoops > MOST_SCOOPS) return;
  save('food', shakeId(data.today), { ...(old ? { day: old.day, time: old.time } : stamp()), ...shakeWith(scoopOf(data), scoops), ...((mixed ?? old?.mixed) && { mixed: mixed ?? old?.mixed }), ...(old?.meal && { meal: old.meal }) });
}
const shakeToday = () => data.food.find(({ id }) => id === shakeId(data.today));
/** The powder goes to the food, and the water to the drinks */
export function logShake(scoops: number, ml: number): boolean {
  const water = ml > 0 ? newId() : undefined;
  const next = mixMore(shakeToday(), { scoops, time: Date.now(), ...(water && { ml, water }) });
  if (!next) return false;
  if (water) save('water', water, { ...stamp(), ml });
  setScoops(next.scoops, next.mixed);
  const { scoop } = data.settings;
  if (scoop) saveSettings({ scoop: { ...scoop, usual: { scoops, ml } } });
  if (water) poured();
  return true;
}
/** Takes the last one back, with its water */
export function undoShake() {
  const old = shakeToday();
  if (!old) return;
  const { scoops, mixed, water } = mixLess(old);
  setScoops(scoops, mixed);
  if (water) remove('water', water);
}
/** Of the powder that somebody has. The shake of today follows, the days before stay as they were. */
export function setScoop(scoop: Scoop) {
  saveSettings({ scoop });
  for (const { id, ...item } of data.food.filter(({ day }) => day === data.today)) {
    const scoops = id === shakeId(data.today) ? null : scoopsTyped(item.name);
    if (id === shakeId(data.today)) setScoops(item.scoops ?? 1);
    else if (scoops) save('food', id, { ...item, calories: Math.round(scoop.calories * scoops), protein: Math.round(scoop.protein * scoops) });
  }
}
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
  if (kind === 'activity' && routeOf(id).length) write('route', id, null);
  // The water of a shake goes with it
  const mixed = kind === 'food' ? (data.food.find((item) => item.id === id)?.mixed ?? []) : [];
  for (const { water } of mixed) if (water) save('water', water, null);
  save(kind, id, null);
  if (kind === 'water' || mixed.length) poured();
}
export const routeOf = (id: string): RoutePoint[] => JSON.parse(readOne('route', id) ?? '[]');

/** Routes to use again: planned, or from a file. The newest first. */
const OWN = 'own-';
export type MyRoute = { id: string; plan: Plan };
export const myRoutes = (): MyRoute[] => idsOf('route', OWN).reverse().map((id) => ({ id, plan: JSON.parse(readOne('route', id)!) }));
export function keepRoute(plan: Plan) {
  // The name may differ: one that is used again is called "… and back"
  const same = ({ plan: { way, km, line } }: MyRoute) =>
    way === plan.way && Math.abs(km - plan.km) < 0.05 && String(line[0]) === String(plan.line[0]) && String(line.at(-1)) === String(plan.line.at(-1));
  if (!myRoutes().some(same)) {
    write('route', `${OWN}${Date.now()}`, JSON.stringify(plan));
    changed();
  }
}
export function dropRoute(id: string) {
  write('route', id, null);
  changed();
}

/** Time in every heart rate zone. Null for workouts of which the watch's own heart rates are not here: one a minute would only be a guess. */
export function zonesIn({ beats, time, seconds, minutes }: Activity): Zones | null {
  const { born } = data.settings.profile;
  return beats ? zonesOf(beats, seconds ?? minutes * 60, born ? new Date(time).getFullYear() - born : null) : null;
}

/** On foot, from the readings of every minute, for when the workout itself has none. The pauses are in it. */
export function stepsAround({ type, day, time, end, steps }: Activity): number | null {
  if (steps || !end || !['run', 'walk', 'mountain'].includes(ACTIVITIES[type].shape)) return null;
  return Math.round(during(minutesOf(day), dayStart(day).getTime() / 1000, [[time / 1000, end / 1000]]).steps) || null;
}

/** On Android our app knows no watch yet */
export const watchless = (settings: Settings) => Platform.OS !== 'ios' || settings.watch === 'none';
export const hasWatch = () => !watchless(data.settings);

export function saveSettings(change: Partial<Settings>) {
  const settings = { ...data.settings, ...change };
  write('settings', 'all', JSON.stringify(settings));
  // Today is judged by the new goals; the days before keep theirs
  const today = data.days[data.today];
  if (today) {
    const goals = goalsFor(data.today, settings);
    write('day', data.today, JSON.stringify({ ...today, goals }));
  }
  reload();
  changed();
}

/** What the scales say, once a day. 0 takes it off again. */
export function saveWeight(kilos: number, day = data.today) {
  const { weights: old, profile, target } = data.settings;
  const weights = { ...old };
  if (kilos > 0) weights[day] = kilos;
  else delete weights[day];
  const newest = Object.keys(weights).sort().at(-1);
  saveSettings({
    weights,
    ...(newest && { profile: { ...profile, weight: weights[newest] } }),
    // A target from before build 21 begins with the first weighing after it
    ...(target.weight && !target.since && profile.weight && { target: { ...target, since: data.today, from: profile.weight } }),
  });
}

/** New goals out of the last weeks: the first as soon as there are enough days, and then every Monday */
function learnGoals() {
  const { today, settings, setUp } = data;
  const week = mondayOf(today);
  if (setUp !== 'yes' || settings.learn?.week === week) return;
  const found = learned(data);
  if (found.is !== 'ready') return;
  log(`New goals: ${JSON.stringify(found.goals)}, sleep ${found.sleep} h`);
  const kept = (kind: 'normal' | 'gym') => ({ ...found.goals[kind], ...(settings.keepMove && { move: settings.goals[kind].move }) });
  saveSettings({ goals: { normal: kept('normal'), gym: kept('gym') }, sleep: found.sleep, learn: { week } });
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
  const goals = own && hasGoals(own) ? own : goalsFor(day, settings);
  const { stress, moods } = data.days[day] ?? {};
  const kept = data.days[day]?.corrected && byHand(data.days[day]);
  write('minutes', day, JSON.stringify(minutes));
  write('day', day, JSON.stringify({ ...counted, ...vitals(minutes), calories, ...(totals && newest(totals, counted)), goals, full, ...(stress && { stress }), ...(moods && { moods }), ...kept } satisfies Day));
  reload();
  changed();
}

/** A day of someone without a watch, see phoneDay.ts. `counted`: the steps and metres of the whole day. */
export function savePhoneDay(day: string, { minutes, calories, exercise, stand }: ReturnType<typeof phoneDay>, counted: { steps: number; metres: number } | null, full: boolean) {
  const old = data.days[day];
  const goals = old?.goals && hasGoals(old.goals) ? old.goals : goalsFor(day, data.settings);
  const next = { steps: counted?.steps ?? null, distance: counted ? Math.round(counted.metres) : null, calories, exercise, stand, goals, full, ...(old?.corrected && byHand(old)) } satisfies Day;
  const told = JSON.stringify(next);
  // Every few minutes, and mostly nothing is new
  if (readOne('day', day) === told) return;
  write('minutes', day, JSON.stringify(minutes));
  write('day', day, told);
  reload();
  changed();
}

export function saveNights(nights: WatchNight[]) {
  for (const night of nights) {
    const id = `night-${night.start}`;
    const awake = night.stages.filter(([kind]) => kind === 4).reduce((total, [, minutes]) => total + minutes, 0);
    const { breathing } = data.sleep.find((old) => old.start < night.end && old.end > night.start) ?? {};
    const text = JSON.stringify({
      ...night,
      day: dayId(new Date(night.end * 1000)),
      asleep: Math.round((night.end - night.start) / 60) - awake,
      // Came on its own
      ...(breathing !== undefined && { breathing }),
    } satisfies Night);
    // The watch may correct a night it had already given
    for (const old of data.sleep)
      if (old.id !== id && old.start < night.end && old.end > night.start) write('sleep', old.id, null);
    if (readOne('sleep', id) !== text) write('sleep', id, text);
  }
  reload();
  changed();
}

/** The watch gives it on its own, with a time in the night or soon after it */
export function saveBreathing(list: [time: number, level: number][]) {
  for (const [time, breathing] of list) {
    const night = data.sleep.filter(({ start, end }) => time >= start - 3600 && time <= end + 6 * 3600).sort((a, b) => b.asleep - a.asleep)[0];
    if (!night || night.breathing === breathing) continue;
    const { id, ...rest } = night;
    write('sleep', id, JSON.stringify({ ...rest, breathing } satisfies Night));
  }
  reload();
  changed();
}

type Numbers = Pick<Day, 'steps' | 'calories' | 'distance' | 'exercise' | 'stand'>;
const byHand = ({ steps, calories, distance, exercise, stand }: Day) => ({ steps, calories, distance, exercise, stand, full: true, corrected: true as const });

/** A day before today that the watch did not hand over, or not all of it */
export function correctDay(day: string, numbers: Partial<Numbers>, goals: Partial<RingGoals> = {}) {
  const { settings, today } = data;
  if (day >= today) return;
  const old: Day = data.days[day] ?? {
    steps: null, calories: null, distance: null, exercise: null, stand: null,
    goals: goalsFor(day, settings), full: true,
  };
  const next = { ...old, ...numbers, goals: { ...old.goals, ...goals } };
  save('day', day, { ...next, ...byHand(next) } satisfies Day);
}

/** What was measured at a moment, kept with the day it was measured on */
function saveMoments<T extends [number, ...unknown[]]>(what: 'stress' | 'moods', list: T[]) {
  const found: Record<string, T[]> = {};
  for (const [seconds, ...rest] of list) {
    const time = new Date(seconds * 1000);
    (found[dayId(time)] ??= []).push([time.getHours() * 60 + time.getMinutes(), ...rest] as T);
  }
  const { settings } = data;
  for (const [day, fresh] of Object.entries(found)) {
    const old: Day = data.days[day] ?? {
      steps: null, calories: null, distance: null, exercise: null, stand: null,
      goals: goalsFor(day, settings), full: false,
    };
    const all = [...new Map([...((old[what] ?? []) as unknown as T[]), ...fresh].map((one) => [one[0], one])).values()].sort((a, b) => a[0] - b[0]);
    if (JSON.stringify(all) !== JSON.stringify(old[what])) write('day', day, JSON.stringify({ ...old, [what]: all }));
  }
  reload();
  changed();
}

const LOOKS_BACK = 30 * 86_400_000;
const LOOKS = 5;
/** Recorded outside with GPS, and the path is neither here nor on the account: on another phone, or in another copy of our app */
export const withoutPath = () =>
  data.activity.filter(({ id, type, km, time }) => id.startsWith('watch-') && ACTIVITIES[type].outdoor && km > 0 && time > Date.now() - LOOKS_BACK && routeOf(id).length < 2 && Number(noted(`looked ${id}`) ?? 0) < LOOKS);
/** Looked for on the watch. The connection may have been lost, but after so many times it is not there any more. */
export const lookedFor = (ids: string[]) => ids.forEach((id) => note(`looked ${id}`, String(Number(noted(`looked ${id}`) ?? 0) + 1)));

/** When the workouts began that are here in full. Those from before build 21 lack the steps. */
export function knownWorkouts() {
  const lost = new Set(withoutPath().map(({ id }) => id));
  const partial = new Set(data.activity.filter((item) => item.partial || ((item.load === undefined || item.steps === undefined) && !item.spans)).map((item) => item.id));
  return watchActivities().filter((id) => !partial.has(id) && !lost.has(id)).map((id) => Number(id.slice('watch-'.length)));
}

export const saveStress = (scores: Stress[]) => saveMoments('stress', scores);
export const saveMoods = (moods: Mood[]) => saveMoments('moods', moods);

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
    if (old?.spans && !old.watched) save('activity', old.id, { ...old, id: undefined, steps: entry.steps });
    return entry.id;
  }
  const { type, started, ended, seconds, metres, spans, points, planned } = entry;
  const path = tidy(points);
  // The watch has brought the same one already: its numbers count, and one session must not become two
  const same = ACTIVITIES[type].outdoor && data.activity.find((item) => item.id.startsWith('watch-') && item.km > 0 && together(item, started, ended));
  if (same) {
    if (path.length > 1 && routeOf(same.id).length < 2) write('route', same.id, JSON.stringify(path));
    changed();
    return same.id;
  }
  const id = `phone-${Math.round(started)}`;
  if (path.length > 1) write('route', id, JSON.stringify(path));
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

/** Whether both are the same session: for more than half of the shorter one they ran together. In seconds. */
const together = ({ time, end }: Activity, start: number, stop: number) =>
  !!end && Math.min(end / 1000, stop) - Math.max(time / 1000, start) > 0.5 * Math.min(stop - start, (end - time) / 1000);

export function saveWorkout(workout: WatchWorkout) {
  const { start, end, kind, seconds, calories, distance, heart, load, recovery, steps, route, route_missing } = workout;
  const beats = workout.beats.length ? { beats: thinned(workout.beats) } : {};
  const id = `watch-${start}`;
  const day = dayId(new Date(start * 1000));
  const path = tidy(route);
  // Here already, and perhaps changed by hand: only what was missing is added
  const old = data.activity.find((item) => item.id === id);
  if (old && !old.partial) {
    if (path.length > 1 && routeOf(id).length < 2) write('route', id, JSON.stringify(path));
    save('activity', id, { ...old, id: undefined, load, recovery, steps, ...beats });
    return changed();
  }
  const numbers = {
    day,
    time: start * 1000,
    end: end * 1000,
    minutes: Math.max(1, Math.round((seconds ?? end - start) / 60)),
    seconds: seconds ?? end - start,
    km: Math.round((distance ?? 0) / 10) / 100,
    calories: calories ?? 0,
    heart: heart ?? heartBetween(day, start, end),
  };
  // Started on the watch and on the phone: one session, not two
  const both = data.activity.find((item) => item.spans && together(item, start, end));
  if (both) {
    // Outside, the watch measured it with its own GPS and the phone only showed the way
    const measured = !!ACTIVITIES[both.type].outdoor && !!distance;
    if (path.length > 1 && (measured || routeOf(both.id).length < 2)) write('route', both.id, JSON.stringify(path));
    write('activity', id, null);
    save('activity', both.id, {
      ...both, id: undefined, ...(measured && { ...numbers, watched: true as const }), load, recovery, steps: steps ?? both.steps, ...beats,
    });
    return changed();
  }
  if (path.length > 1) write('route', id, JSON.stringify(path));
  write('activity', id, JSON.stringify({
    ...numbers,
    type: activityFromWatch(kind),
    load,
    recovery,
    steps,
    ...beats,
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

/** "Not today", or after all. The goals of that day change with it. */
export function skipGym(day: string, off = true) {
  const { gymOff = [] } = data.settings;
  if (gymOff.includes(day) === off) return;
  saveSettings({ gymOff: off ? [...gymOff, day].sort() : gymOff.filter((other) => other !== day) });
  // Tapped after midnight, it is still about the day before
  const old = data.days[day];
  if (!old || day === data.today) return;
  write('day', day, JSON.stringify({ ...old, goals: goalsFor(day, data.settings) }));
  reload();
  changed();
}

/** Without naps, which are no part of the night */
export const sleepOf = ({ sleep }: Data, day: string) => apart(sleep.filter((night) => night.day === day)).nights;
export const napsOf = ({ sleep }: Data, day: string) => joined(apart(sleep.filter((night) => night.day === day)).naps);
/** The average in these seconds, from the readings of every minute */
export const heartIn = (day: string, start: number, end: number) => heartBetween(day, start, end)?.average ?? null;

export const todaysGoals = () => goalsFor(data.today, data.settings);

/** Days that somebody said were complete. Older ones no longer matter for measuring. */
const LOGGED = 120;
/** "That was all for today", or taken back */
export function sayLogged(day: string, all: boolean) {
  const others = (data.settings.logged ?? []).filter((other) => other !== day);
  saveSettings({ logged: (all ? [...others, day] : others).sort().slice(-LOGGED) });
}

export function forgetEverything() {
  wipe();
  reload();
}

export const exportText = () =>
  JSON.stringify({ app: 'Sticky Shoes', exported: new Date().toISOString(), ...data }, null, 1);
