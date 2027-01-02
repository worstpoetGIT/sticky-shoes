// What a body burns in a day, and where that comes from: at rest, digesting, at work and by moving, corrected bit by bit by what
// the scales say. Everything our app says about eating starts here. Sums only, so that it can be tested without a phone.
import { between, COVERED, eatenBy, KCAL_PER_KG, KEPT, mean, slopeOf, steadyWeight, wholeDays, windowOf } from './burn.ts';
import { dayStart, isGymDay, lastDays, moveDay, restingCalories } from './calc.ts';
import type { Data } from './data';

/** What somebody does all day. `more`: kcal for a kilo in an hour above sitting, without the steps, which the watch counts. */
export const JOBS = [
  { id: 'none', name: 'No job', more: 0 },
  { id: 'sitting', name: 'Sitting', more: 0 },
  { id: 'feet', name: 'On my feet', more: 0.15 },
  { id: 'heavy', name: 'Heavy work', more: 0.5 },
] as const;
export type Job = (typeof JOBS)[number]['id'];
/** In one's own words, besides `job`, `hours` and `days`, 0 is Sunday. Empty when somebody was asked and did not want to say. */
export type Life = { job?: Job; hours?: number; days?: number[]; work?: string; day?: string; breakfast?: string; lunch?: string; dinner?: string };
export const HOURS = 8;

/** Of all that is burned, the part that goes into digesting food */
const DIGESTING = 0.1;
/** Someone whose moving is not measured yet, as a part of what the body burns at rest: a quiet day. For digesting, and for the first food goal. */
const SOME_MOVING = 0.2;

/** So many whole days of a kind have to be measured before our app says what is usual on them */
export const ENOUGH_DAYS = 3;
/**
 * Watches count moving too high: the best of seven was off by 27 percent (Shcherbina and others, 2017), and most when somebody trains.
 * So of what a day has above a usual one only half counts, and never more than this.
 */
const PART_BACK = 0.5;
export const MOST_BACK = 350;
/** By the watch, above a usual day: whatever is more changes nothing */
export const STILL_COUNTS = MOST_BACK / PART_BACK;

export type Kind = 'normal' | 'gym';
export const kindOf = (data: Data, day = data.today): Kind => (isGymDay(day, data.settings) ? 'gym' : 'normal');

/** The whole days of a kind in the last four weeks, as measured */
function movesOf({ days, today, settings }: Data, kind: Kind): number[] {
  const known = lastDays(today, 29).slice(0, -1).filter((id) => days[id]?.full && days[id].calories && isGymDay(id, settings) === (kind === 'gym'));
  return known.length >= ENOUGH_DAYS ? known.map((id) => days[id].calories!) : [];
}
/** What moving usually burns on a normal day and on a gym day. Null: not enough whole days yet, and never a goal in its place. */
export function usualMoving(data: Data) {
  const of = (kind: Kind) => {
    const own = movesOf(data, kind);
    return own.length ? mean(own) : null;
  };
  return { normal: of('normal'), gym: data.settings.gymDays.length ? of('gym') : null };
}
/** Kcal of moving on a quiet day, for the first days: with it there can be a food goal at once, and it is said that it is an estimate. Null until About you is filled in. */
export function guessedMoving(data: Data): number | null {
  const rest = restingCalories({ ...data.settings.profile, weight: steadyWeight(data) }, dayStart(data.today).getFullYear());
  return rest ? SOME_MOVING * rest : null;
}
/** Of what the watch says, what counts for eating */
export const counted = (move: number, usual: number | null) => (usual === null || move <= usual ? move : usual + Math.min(MOST_BACK, PART_BACK * (move - usual)));

/** Kcal for being at work, on an average day of this kind */
function workOn(data: Data, kind: Kind | 'any', kilos: number) {
  const { coach, gymDays } = data.settings;
  const { job, hours = HOURS, days = [1, 2, 3, 4, 5] } = coach?.life ?? {};
  const more = JOBS.find(({ id }) => id === job)?.more ?? 0;
  const own = [0, 1, 2, 3, 4, 5, 6].filter((day) => kind === 'any' || gymDays.includes(day) === (kind === 'gym'));
  return own.length ? (more * kilos * hours * own.filter((day) => days.includes(day)).length) / own.length : 0;
}

/** By the book, for so many kilos */
function byTheBook(data: Data, kilos: number) {
  const rest = restingCalories({ ...data.settings.profile, weight: kilos }, dayStart(data.today).getFullYear());
  if (!rest) return null;
  const work = workOn(data, 'any', kilos);
  const moving = usualMoving(data).normal ?? SOME_MOVING * rest;
  return { rest, digesting: ((rest + moving + work) * DIGESTING) / (1 - DIGESTING), work };
}

/** Less than this says nothing yet */
const FIRST = { span: 10, weighed: 6 };
/** Kcal a day the book may be off for one person */
const BOOK = 300;
/** Labels, portions and photos are never exact, however long somebody logs */
const LOGGING = 100;
/** Kilos a weight jumps from day to day at least, also when the few there are happen to lie on a line */
const JUMPS = 0.4;
/** An older measurement is a little less sure with every day */
const OLDER = 5;

export type Scales = {
  /** Kcal a day more or less than by the book, as far as the scales are sure of it */
  more: number;
  /** From 0, only the book, to nearly 1, only the scales */
  part: number;
  /** Kcal a day it may still be off */
  give: number;
};

/** What was eaten against how the weight went. It counts more with every week, and never all at once. */
function find(data: Data): Scales {
  const none = { more: 0, part: 0, give: BOOK };
  const { today, days, settings: { weights = {} } } = data;
  const now = byTheBook(data, steadyWeight(data));
  if (!now) return none;
  const eaten = eatenBy(data.food);
  const whole = wholeDays(data, now.rest);
  const weighed = Object.keys(weights).filter((day) => weights[day] > 0 && day <= today).sort();
  const usual = usualMoving(data).normal;
  for (let back = 0; back <= KEPT && weighed.length >= FIRST.weighed; back++) {
    const { own, first, last, days: used } = windowOf(weighed, whole, moveDay(today, -back));
    const span = own.length ? between(first, last) : 0;
    if (span < FIRST.span || own.length < FIRST.weighed || used.length < COVERED * span) continue;
    const { slope, error, wide } = slopeOf(own.map((day) => [between(first, day), weights[day]]));
    const off = Math.hypot(Math.max(error, JUMPS / Math.sqrt(wide)) * KCAL_PER_KG, LOGGING) + OLDER * between(last, today);
    const book = byTheBook(data, mean(own.map((day) => weights[day])))!;
    const by = book.rest + book.digesting + book.work;
    const found = mean(used.map((day) => eaten[day] - counted(days[day].calories!, usual))) - slope * KCAL_PER_KG;
    // No healthy body is this far from the book: the food or the weights are wrong
    if (found / by < 0.7 || found / by > 1.4) return none;
    const part = BOOK ** 2 / (BOOK ** 2 + off ** 2);
    return { more: part * (found - by), part, give: Math.sqrt(1 / (1 / BOOK ** 2 + 1 / off ** 2)) };
  }
  return none;
}

const known = new WeakMap<Data['settings'], { of: Data; found: Scales }>();
/** Looked for again after every change: the settings alone say nothing about food and days */
export function scalesOf(data: Data): Scales {
  const old = known.get(data.settings);
  if (old && old.of.food === data.food && old.of.days === data.days && old.of.today === data.today) return old.found;
  const found = find(data);
  known.set(data.settings, { of: data, found });
  return found;
}

const tens = (value: number) => Math.round(value / 10) * 10;

/** Kcal of one day, each in tens, so that what is shown adds up. `move` is what the watch says, `counted` what of it counts. */
export type Burned = { rest: number; digesting: number; work: number; scales: number; move: number; counted: number; all: number };

/** Null until About you is filled in. `move`: of a day, or null for a usual one. */
export function burnedOn(data: Data, kind: Kind, move: number | null = null): Burned | null {
  const book = byTheBook(data, steadyWeight(data));
  if (!book) return null;
  const usual = usualMoving(data);
  const watch = move ?? usual[kind] ?? usual.normal ?? 0;
  const parts = {
    rest: tens(book.rest),
    digesting: tens(book.digesting),
    work: tens(workOn(data, kind, steadyWeight(data))),
    scales: tens(scalesOf(data).more),
    counted: tens(counted(watch, usual.normal)),
  };
  return { ...parts, move: Math.round(watch), all: parts.rest + parts.digesting + parts.work + parts.scales + parts.counted };
}

/** What keeps the weight as it is, on a normal day and on a gym day. Null while the moving is not known. */
export function keeps(data: Data): { normal: Burned; gym: Burned | null; give: number; part: number } | null {
  const usual = usualMoving(data);
  const normal = usual.normal === null ? null : burnedOn(data, 'normal');
  if (!normal) return null;
  const { give, part } = scalesOf(data);
  return { normal, gym: usual.gym === null ? null : burnedOn(data, 'gym'), give: tens(give), part };
}
