// What a week, a month and a year were like. Sums only, so that it can be tested without a phone.
import { ACTIVITIES } from './activities.ts';
import { average, dayId, dayStart, moveDay, sum } from './calc.ts';
import type { Activity, Data, With } from './data';
import { records, volumeOf, type LiftSet } from './lifts.ts';
import { apart } from './naps.ts';
import { color } from './theme.ts';

export type Part = 'Week' | 'Month';
/** Both days are in it */
export type Range = { from: string; to: string };

/** Shorter ones are mostly started by accident */
export const LEAST_MINUTES = 5;
/** Days that are needed to say something, and to compare */
const ENOUGH: Record<Part, number> = { Week: 3, Month: 7 };
/** A smaller change than this is as before */
const SAME = 0.03;

/** The week from Monday, or the calendar month, that this day is in. `by`: so many further. */
export function rangeOf(part: Part, day: string, by = 0): Range {
  const date = dayStart(day);
  if (part === 'Week') {
    const from = moveDay(day, -((date.getDay() + 6) % 7) + 7 * by);
    return { from, to: moveDay(from, 6) };
  }
  const [year, month] = [date.getFullYear(), date.getMonth() + by];
  return { from: dayId(new Date(year, month, 1)), to: dayId(new Date(year, month + 1, 0)) };
}

function daysOf({ from, to }: Range) {
  const days: string[] = [];
  for (let day = from; day <= to; day = moveDay(day, 1)) days.push(day);
  return days;
}

type Daily = Record<'water' | 'sleep' | 'heart' | 'hrv' | 'eaten' | 'protein', Map<string, number>>;
const known = new WeakMap<Data, Daily>();
/** Sums by day. The data is a new object after every change. */
function dailyOf(data: Data): Daily {
  const old = known.get(data);
  if (old) return old;
  const all: Daily = { water: new Map(), sleep: new Map(), heart: new Map(), hrv: new Map(), eaten: new Map(), protein: new Map() };
  const add = (map: Map<string, number>, day: string, value: number) => void map.set(day, (map.get(day) ?? 0) + value);
  for (const { day, ml } of data.water) add(all.water, day, ml);
  for (const { day, calories, protein } of data.food) {
    add(all.eaten, day, calories);
    if (protein !== undefined) add(all.protein, day, protein);
  }
  const longest = new Map<string, number>();
  for (const { day, asleep, heart, hrv } of apart(data.sleep).nights) {
    add(all.sleep, day, asleep);
    // Of a night in two parts the longer one
    if (asleep <= (longest.get(day) ?? 0)) continue;
    longest.set(day, asleep);
    if (heart) all.heart.set(day, heart);
    if (hrv) all.hrv.set(day, hrv);
  }
  known.set(data, all);
  return all;
}

type Metric = {
  id: string;
  name: string;
  unit: string;
  tint: string;
  better: 'more' | 'less' | null;
  /** With more and with less of it, for a sentence that starts with You */
  words?: [string, string];
  /** Of the night before, so today already has it */
  night?: true;
  of: (data: Data, day: string) => number | null | undefined;
};
const METRICS: Metric[] = [
  { id: 'steps', name: 'Steps', unit: '', tint: color.green, better: 'more', words: ['walked more', 'walked less'], of: ({ days }, day) => days[day]?.steps },
  { id: 'move', name: 'Moving', unit: 'kcal', tint: color.red, better: 'more', words: ['burned more', 'burned less'], of: ({ days }, day) => days[day]?.calories },
  { id: 'exercise', name: 'Exercise', unit: 'min', tint: color.leaf, better: 'more', of: ({ days }, day) => days[day]?.exercise },
  { id: 'sleep', name: 'Sleep', unit: 'time', tint: color.purple, better: 'more', words: ['slept more', 'slept less'], night: true, of: (data, day) => dailyOf(data).sleep.get(day) },
  { id: 'heart', name: 'Heart rate asleep', unit: 'bpm', tint: color.red, better: 'less', night: true, of: (data, day) => dailyOf(data).heart.get(day) },
  { id: 'hrv', name: 'HRV asleep', unit: 'ms', tint: color.cyan, better: 'more', night: true, of: (data, day) => dailyOf(data).hrv.get(day) },
  { id: 'stress', name: 'Stress', unit: '', tint: color.cyan, better: 'less', words: ['were more stressed', 'were calmer'], of: ({ days }, day) => average((days[day]?.stress ?? []).map(([, score]) => score)) },
  { id: 'water', name: 'Water', unit: 'ml', tint: color.blue, better: 'more', words: ['drank more', 'drank less'], of: (data, day) => dailyOf(data).water.get(day) },
  { id: 'eaten', name: 'Eaten', unit: 'kcal', tint: color.orange, better: null, of: (data, day) => dailyOf(data).eaten.get(day) },
  { id: 'protein', name: 'Protein', unit: 'g', tint: color.orange, better: 'more', of: (data, day) => dailyOf(data).protein.get(day) },
];

export type Shown = {
  id: string;
  name: string;
  unit: string;
  tint: string;
  value: number;
  /** An average of so many days. Null: all of it together. */
  days: number | null;
  /** Against the week or month before. Null: nothing to compare with. */
  change: number | null;
  tone: 'good' | 'bad' | 'same';
};
export type Insight = {
  /** Days with anything from the watch */
  known: number;
  /** It is over, so nothing in it changes anymore */
  over: boolean;
  headline: string;
  numbers: Shown[];
  best: { day: string; steps: number } | null;
  /** Days on which every ring was closed, of those with goals */
  rings: { closed: number; of: number } | null;
  nights: { longest: { day: string; asleep: number }; shortest: { day: string; asleep: number } } | null;
  /** Days of the week, 0 for Sunday, with the steps on them. Only for a month with at least three of each. */
  weekdays: { most: [number, number]; least: [number, number] } | null;
  records: LiftSet[];
  /** All steps and kilometres together, on the days that are over */
  total: { steps: number; km: number } | null;
  /** The newest first */
  workouts: With<Activity>[];
};

const workoutsIn = ({ activity }: Data, { from, to }: Range) => activity.filter(({ day, minutes }) => day >= from && day <= to && minutes >= LEAST_MINUTES);
const liftedIn = ({ lifts }: Data, { from, to }: Range) => volumeOf(lifts.filter(({ day }) => day >= from && day <= to).flatMap(({ sets }) => sets));
export const measured = ({ days }: Data, day: string) => days[day] !== undefined && days[day].steps !== null;
const closed = (data: Data, day: string) => {
  const { goals, calories, exercise, stand } = data.days[day];
  return (calories ?? 0) >= goals.move && (exercise ?? 0) >= goals.exercise && (stand ?? 0) >= goals.stand;
};
const asked = (data: Data, day: string) => measured(data, day) && [data.days[day].goals.move, data.days[day].goals.exercise, data.days[day].goals.stand].every((goal) => goal > 0);

export function insightOf(data: Data, part: Part, range: Range): Insight {
  const { today, settings } = data;
  const before = rangeOf(part, range.from, -1);
  const over = range.to < today;
  const least = ENOUGH[part];
  // A day that is still going on would pull every average down
  const [own, old] = [range, before].map((one) => daysOf(one).filter((day) => day < today));
  const nights = (days: string[]) => (range.from <= today && today <= range.to && days === own ? [...days, today] : days);

  const numbers: Shown[] = [];
  const put = (metric: Omit<Metric, 'of'>, value: number, days: number | null, then: number | null) => {
    const change = then === null ? null : Math.round((value - then) * 10) / 10;
    const same = !change || Math.abs(change) < (metric.id === 'weight' ? 0.2 : SAME * Math.max(1, then!));
    const tone = change === null || same || !metric.better ? 'same' : change > 0 === (metric.better === 'more') ? 'good' : 'bad';
    numbers.push({ id: metric.id, name: metric.name, unit: metric.unit, tint: metric.tint, value, days, change, tone });
  };
  for (const metric of METRICS) {
    const [now, then] = [own, old].map((days) => (metric.night ? nights(days) : days).map((day) => metric.of(data, day)).filter((value) => value != null));
    const value = average(now);
    if (value !== null) put(metric, value, now.length, now.length >= least && then.length >= least ? average(then) : null);
  }

  const count = (days: string[]) => days.filter((day) => measured(data, day)).length;
  // Half a week has fewer workouts than a whole one, which says nothing
  const fair = over && count(old) >= least;
  const [did, didBefore] = [workoutsIn(data, range), workoutsIn(data, before)];
  const minutes = (list: typeof did) => list.reduce((all, item) => all + item.minutes, 0);
  if (count(own) || did.length) {
    put({ id: 'workouts', name: 'Workouts', unit: did.length === 1 ? 'time' : 'times', tint: color.orange, better: 'more', words: ['trained more often', 'trained less often'] }, did.length, null, fair ? didBefore.length : null);
    if (did.length) put({ id: 'training', name: 'Training', unit: 'time', tint: color.orange, better: 'more' }, minutes(did), null, fair ? minutes(didBefore) : null);
  }
  const lifted = liftedIn(data, range);
  if (lifted) put({ id: 'lifted', name: 'Lifted', unit: 'kg', tint: color.violet, better: 'more' }, lifted, null, (fair && liftedIn(data, before)) || null);

  const { weights = {}, profile, target } = settings;
  const [weighed, weighedBefore] = [range, before].map((one) => daysOf(one).map((day) => weights[day]).filter((value) => value > 0));
  const mean = (values: number[]) => Math.round((values.reduce((all, value) => all + value, 0) / values.length) * 10) / 10;
  if (weighed.length) {
    const better = !target.weight || Math.abs(target.weight - profile.weight) < 0.5 ? null : target.weight < profile.weight ? 'less' : 'more';
    put({ id: 'weight', name: 'Weight', unit: 'kg', tint: color.cyan, better }, mean(weighed), weighed.length, weighedBefore.length ? mean(weighedBefore) : null);
  }

  const stepsOn = own.flatMap((day) => (data.days[day]?.steps ? [{ day, steps: data.days[day].steps }] : []));
  const slept = nights(own).flatMap((day) => (dailyOf(data).sleep.has(day) ? [{ day, asleep: dailyOf(data).sleep.get(day)! }] : [])).sort((a, b) => b.asleep - a.asleep);
  const goals = own.filter((day) => asked(data, day));
  const byWeekday = Array.from({ length: 7 }, (_, weekday) => stepsOn.filter(({ day }) => dayStart(day).getDay() === weekday).map(({ steps }) => steps));
  const week = byWeekday.map((steps, weekday): [number, number] => [weekday, average(steps) ?? 0]).sort((a, b) => b[1] - a[1]);

  return {
    known: count(own),
    over,
    headline: headlineOf(numbers, part),
    numbers,
    best: stepsOn.length > 1 ? stepsOn.reduce((best, one) => (one.steps > best.steps ? one : best)) : null,
    rings: goals.length ? { closed: goals.filter((day) => closed(data, day)).length, of: goals.length } : null,
    nights: slept.length > 1 && slept[0].asleep > slept[slept.length - 1].asleep ? { longest: slept[0], shortest: slept[slept.length - 1] } : null,
    weekdays: part === 'Month' && byWeekday.every((steps) => steps.length >= 3) ? { most: week[0], least: week[6] } : null,
    records: records(data.lifts, range.from, range.to),
    total: stepsOn.length > 1 ? { steps: stepsOn.reduce((all, { steps }) => all + steps, 0), km: own.reduce((all, day) => all + (data.days[day]?.distance ?? 0), 0) / 1000 } : null,
    workouts: [...did].sort((a, b) => b.time - a.time),
  };
}

const WORDS: Record<string, [string, string]> = {
  ...Object.fromEntries(METRICS.flatMap(({ id, words }) => (words ? [[id, words]] : []))),
  workouts: ['trained more often', 'trained less often'],
};

/** The two biggest changes in one sentence */
function headlineOf(numbers: Shown[], part: Part) {
  const compared = numbers.filter(({ change }) => change !== null);
  const name = `the ${part.toLowerCase()} before`;
  if (!compared.length) return '';
  const by = ({ value, change }: Shown) => Math.abs(change! / Math.max(1, value - change!));
  const [first, second] = compared
    // Steps and what they burn are the same news
    .filter(({ id, tone }) => WORDS[id] && tone !== 'same' && (id !== 'move' || !compared.some((other) => other.id === 'steps' && other.tone !== 'same')))
    .sort((a, b) => by(b) - by(a));
  if (!first) return `Much the same as ${name}.`;
  const words = ({ id, change }: Shown) => WORDS[id][change! > 0 ? 0 : 1];
  return `You ${words(first)}${second ? ` ${second.tone === first.tone ? 'and' : 'but'} ${words(second)}` : ''} than ${name}.`;
}

/** The last one that is over, or the running one when that has more to say */
export function newestOf(data: Data, part: Part): Range {
  const before = rangeOf(part, data.today, -1);
  return daysOf(before).filter((day) => measured(data, day)).length >= ENOUGH[part] ? before : rangeOf(part, data.today);
}

export type Year = {
  year: number;
  /** The first day with anything, and how many days the watch measured */
  from: string;
  days: number;
  steps: number;
  km: number;
  best: { day: string; steps: number } | null;
  /** Steps by month, or by day when there are too few months to compare. `day`: the first one of it. */
  bars: { day: string; steps: number }[];
  byMonth: boolean;
  calories: number;
  water: { ml: number; days: number } | null;
  workouts: { count: number; minutes: number; km: number; top: { type: string; count: number; minutes: number }[] } | null;
  lifted: { kg: number; sets: number; best: LiftSet[] } | null;
  sleep: { nights: number; average: number; minutes: number; longest: { day: string; asleep: number } } | null;
  /** Beats of the whole year are worked out from the average of every day, so about */
  heart: { average: number; beats: number } | null;
  /** Days on which all three were closed */
  rings: number;
  weight: { first: number; last: number } | null;
  /** What was done the most */
  kind: string;
};

const KINDS: Record<string, string> = {
  run: 'The Runner', walk: 'The Walker', bike: 'The Rider', lift: 'The Lifter', flame: 'The All-Rounder', mountain: 'The Climber',
  stairs: 'The Climber', swim: 'The Swimmer', stretch: 'The Calm One', racket: 'The Player', skate: 'The Glider',
};

/** The first day of a wrap, in December, and its last one, in January */
export const WRAP_FROM = 30;
export const WRAP_UNTIL = 14;

/** The year whose wrap can be seen: from the 30th of December up to and with the 14th of January. Null on all other days. */
export function wrapNow(today: string): number | null {
  const [year, month, day] = today.split('-').map(Number);
  return month === 12 && day >= WRAP_FROM ? year : month === 1 && day <= WRAP_UNTIL ? year - 1 : null;
}

/** With anything of it to show, the newest first */
export const yearsOf = ({ days, water, activity }: Data) =>
  [...new Set([...Object.keys(days), ...water.map(({ day }) => day), ...activity.map(({ day }) => day)].map((day) => Number(day.slice(0, 4))))].sort((a, b) => b - a);

export function yearOf(data: Data, year: number): Year {
  const last = `${year}-12-31`;
  const today = data.today < last ? data.today : last;
  const own = <T extends { day: string }>(list: T[]) => list.filter(({ day }) => day.startsWith(`${year}-`) && day <= today);
  const days = Object.fromEntries(Object.entries(data.days).filter(([day]) => day.startsWith(`${year}-`) && day <= today));
  const mine: Data = { ...data, today, days, sleep: own(data.sleep), water: own(data.water), food: own(data.food), activity: own(data.activity), lifts: own(data.lifts) };
  const { sleep: slept, water: drunk } = dailyOf(mine);

  const ids = Object.keys(days).filter((day) => measured(mine, day)).sort();
  const total = (key: 'steps' | 'calories' | 'distance') => sum(ids.map((day) => days[day][key])) ?? 0;
  const walked = ids.map((day) => ({ day, steps: days[day].steps ?? 0 }));
  const months = new Map<string, number>();
  for (const { day, steps } of walked) months.set(day.slice(0, 7), (months.get(day.slice(0, 7)) ?? 0) + steps);
  const byMonth = months.size >= 3;

  const did = mine.activity.filter(({ minutes }) => minutes >= LEAST_MINUTES);
  const types = [...new Set(did.map(({ type }) => type))].map((type) => {
    const list = did.filter((item) => item.type === type);
    return { type, count: list.length, minutes: list.reduce((all, { minutes }) => all + minutes, 0) };
  }).sort((a, b) => b.minutes - a.minutes);

  const sets = mine.lifts.flatMap((lifts) => lifts.sets);
  const heaviest = new Map<string, LiftSet>();
  for (const set of [...sets].sort((a, b) => a.kg - b.kg || a.reps - b.reps)) heaviest.set(set.exercise.toLowerCase(), set);

  const nights = [...slept].map(([day, asleep]) => ({ day, asleep }));
  const beats = ids.flatMap((day) => days[day].heart || []);
  const weights = Object.entries(data.settings.weights ?? {}).filter(([day, kilos]) => day.startsWith(`${year}-`) && day <= today && kilos > 0).sort(([a], [b]) => (a < b ? -1 : 1));

  return {
    year,
    from: [ids[0], ...mine.activity.map(({ day }) => day), ...slept.keys(), ...drunk.keys()].filter(Boolean).reduce((a, b) => (b < a ? b : a), today),
    days: ids.length,
    steps: total('steps'),
    km: total('distance') / 1000,
    best: walked.length > 1 ? walked.reduce((best, one) => (one.steps > best.steps ? one : best)) : null,
    bars: byMonth ? Array.from({ length: 12 }, (_, index) => `${year}-${String(index + 1).padStart(2, '0')}`).map((id) => ({ day: `${id}-01`, steps: months.get(id) ?? 0 })) : walked.slice(-31),
    byMonth,
    calories: total('calories'),
    water: drunk.size ? { ml: [...drunk.values()].reduce((all, ml) => all + ml, 0), days: drunk.size } : null,
    workouts: did.length
      ? { count: did.length, minutes: types.reduce((all, { minutes }) => all + minutes, 0), km: did.reduce((all, { km }) => all + km, 0), top: types.slice(0, 5) }
      : null,
    lifted: sets.length ? { kg: volumeOf(sets), sets: sets.length, best: [...heaviest.values()].reverse().slice(0, 3) } : null,
    sleep: nights.length
      ? {
          nights: nights.length,
          average: average(nights.map(({ asleep }) => asleep))!,
          minutes: nights.reduce((all, { asleep }) => all + asleep, 0),
          longest: nights.reduce((best, one) => (one.asleep > best.asleep ? one : best)),
        }
      : null,
    heart: beats.length ? { average: average(beats)!, beats: beats.reduce((all, rate) => all + rate * 1440, 0) } : null,
    rings: ids.filter((day) => asked(mine, day) && closed(mine, day)).length,
    weight: weights.length > 1 && weights[0][0] <= moveDay(weights[weights.length - 1][0], -14) ? { first: weights[0][1], last: weights[weights.length - 1][1] } : null,
    kind: types.length ? KINDS[ACTIVITIES[types[0].type].shape] ?? 'The All-Rounder' : 'The Mover',
  };
}
