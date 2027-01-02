// Sums and dates only, so that it can be tested without a phone

/** [minute of the day, steps, calories, metres, heart rate, oxygen, resting heart rate] */
export type Minute = [number, ...(number | null)[]];

export type RingGoals = { move: number; exercise: number; stand: number; steps: number };
export type Profile = { born: number; height: number; weight: number; sex: '' | 'female' | 'male' };

const two = (n: number) => String(n).padStart(2, '0');
export const dayId = (date: Date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
/** Midnight at the start of that day. Goes through the calendar, so days of 23 or 25 hours are fine. */
export function dayStart(id: string, move = 0) {
  const [year, month, day] = id.split('-').map(Number);
  return new Date(year, month - 1, day + move);
}
export const moveDay = (id: string, days: number) => dayId(dayStart(id, days));
export const lastDays = (today: string, count: number) =>
  Array.from({ length: count }, (_, index) => moveDay(today, index - count + 1));

/**
 * The days to ask the watch for, today first. A day read to its end is saved and never asked for again.
 * Yesterday ends after its last sync, so it comes once more. Older days only when the watch was not read since then.
 */
export function daysToRead(today: string, days: Record<string, { full?: boolean } | undefined>, lastRead: string | null, first: number): string[] {
  const from = lastRead === null ? moveDay(today, 1 - first) : lastRead < today ? lastRead : today;
  return lastDays(today, first).filter((day) => day === today || (day >= from && !days[day]?.full)).reverse();
}

/** New readings replace old ones of the same minute */
export function mergeMinutes(old: Minute[], fresh: Minute[]): Minute[] {
  const all = new Map([...old, ...fresh].map((minute) => [minute[0], minute]));
  return [...all.values()].sort((a, b) => a[0] - b[0]);
}

/** Null when nothing was recorded: missing is not zero */
export function sum(values: (number | null | undefined)[]): number | null {
  const known = values.filter((value) => value != null);
  return known.length ? known.reduce((total, value) => total + value, 0) : null;
}

/**
 * For every hour: 1 with at least one minute of steps, 0 without, null when nothing was recorded. `byPhone`: without a watch a workout
 * counts too. The phone may have lain on the bench, and phoneDay.ts writes such a minute down without steps and with 0 metres.
 */
export const hoursStood = (minutes: Minute[], byPhone = false): (number | null)[] => {
  const trained = ([, steps, , metres, heart]: Minute) => byPhone && steps === null && metres === 0 && heart === null;
  return Array.from({ length: 24 }, (_, hour) => {
    const own = minutes.filter((minute) => Math.floor(minute[0] / 60) === hour && (minute[1] !== null || minute[4] !== null || trained(minute)));
    return own.length ? Number(own.some((minute) => minute[1] || trained(minute))) : null;
  });
};

/**
 * Steps in a minute from which the watch counts it as exercise. Not from Huawei: found by comparing what a Watch Fit 4 showed on two days,
 * 19 and 23 minutes, with the steps of every minute.
 */
export const BRISK = 59;
const MODERATE = 0.64; // of the highest heart rate, 220 minus age
/** A raised heart rate counts when it lasts so many minutes, as in the gym, and not after one flight of stairs */
const LASTS = 5;
/** Those of the minutes in which the heart was that fast for long enough */
function strained(minutes: Minute[], raised: number) {
  const found = new Set<number>();
  let run: number[] = [];
  for (const { 0: at, 4: heart } of minutes) {
    if ((heart ?? 0) < raised) run = [];
    else run = run.at(-1) === at - 1 ? [...run, at] : [at];
    if (run.length >= LASTS) run.forEach((one) => found.add(one));
  }
  return found;
}

export const average = (values: (number | null | undefined)[]) => {
  const known = values.filter((value) => value != null);
  return known.length ? Math.round(known.reduce((total, value) => total + value, 0) / known.length) : null;
};

/** Heart rate and oxygen of a day. The watch writes 0 for a resting heart rate it does not know yet. */
export const vitals = (minutes: Minute[]) => ({
  heart: average(minutes.map((minute) => minute[4] || null)),
  oxygen: average(minutes.map((minute) => minute[5] || null)),
  resting: minutes.findLast((minute) => minute[6])?.[6] ?? null,
});

/**
 * The watch does not hand over its own exercise minutes and standing hours, so these are worked out:
 * minutes of walking or a heart rate that stays raised, and hours with at least one minute of steps.
 */
export function summary(minutes: Minute[], age: number | null) {
  const raised = age ? MODERATE * (220 - age) : Infinity;
  const hard = strained(minutes, raised);
  const measured = minutes.some((minute) => minute[1] !== null || minute[4] !== null);
  return {
    steps: sum(minutes.map((minute) => minute[1])),
    calories: sum(minutes.map((minute) => minute[2])),
    distance: sum(minutes.map((minute) => minute[3])),
    exercise: measured ? minutes.filter((minute) => (minute[1] ?? 0) >= BRISK || hard.has(minute[0])).length : null,
    stand: measured ? sum(hoursStood(minutes)) : null,
  };
}

/** What the per-minute calories must be multiplied by to match the watch's own total. Null: they do not fit. */
export function calorieScale(minuteSum: number | null, total: number): number | null {
  if (!minuteSum || total < 20) return null;
  return [1, 0.001].find((scale) => Math.abs((minuteSum * scale) / total - 1) < 0.25) ?? null;
}

/** What the watch must know to turn steps into metres and calories. Null until the profile is filled in. */
export function wearerOf({ born, height, weight, sex }: Profile, year: number) {
  const wearer = { height: Math.round(height), weight: Math.round(weight), age: year - born, born, female: sex === 'female' };
  const known = born && sex && [wearer.height, wearer.weight, wearer.age].every((value) => value > 0 && value < 256);
  return known ? wearer : null;
}

/** The minutes are read a moment after the totals, so someone who is walking has already done more in them */
export const newest = <T extends { steps: number; distance: number }>(totals: T, counted: { steps: number | null; distance: number | null }): T => ({
  ...totals,
  steps: Math.max(totals.steps, counted.steps ?? 0),
  distance: Math.max(totals.distance, counted.distance ?? 0),
});

/** Calories burned at rest in a whole day (Mifflin-St Jeor). Null until the profile is filled in. */
export function restingCalories({ born, height, weight, sex }: Profile, year: number): number | null {
  if (!born || !height || !weight || !sex) return null;
  return Math.round(10 * weight + 6.25 * height - 5 * (year - born) + (sex === 'male' ? 5 : -161));
}

/** A goal reached more than once: every time round is a ring of its own on the one before. Of 2.4 that is 1, 1 and 0.4. */
export function laps(part: number) {
  const known = Math.min(Math.max(part, 0), 9);
  const whole = Math.max(1, Math.floor(known + 0.005));
  const rest = known - whole;
  return [...Array.from({ length: whole }, () => Math.min(known, 1)), ...(rest > 0.005 ? [rest] : [])];
}

/** A day from before any goal was set has none of its own */
export const hasGoals = (goals?: RingGoals) => !!goals && Object.values(goals).some((goal) => goal > 0);

/** `gymOff`: the days on which it was "not today" */
export type GymWeek = { gymDays: number[]; gymOff?: string[] };
export const isGymDay = (day: string, { gymDays, gymOff }: GymWeek) => gymDays.includes(dayStart(day).getDay()) && !gymOff?.includes(day);

export const goalsFor = (day: string, settings: GymWeek & { goals: { normal: RingGoals; gym: RingGoals } }) =>
  isGymDay(day, settings) ? settings.goals.gym : settings.goals.normal;

/** Seconds since 1970, without the pauses */
export type Span = [number, number];

/** What the watch measured in these times. Of a minute that was only partly in it, that part counts. */
export function during(minutes: Minute[], midnight: number, spans: Span[]) {
  const totals = { steps: 0, calories: 0, distance: 0, covered: 0 };
  const beats: number[] = [];
  for (const [minute, steps, calories, distance, heart] of minutes) {
    const start = midnight + minute * 60;
    const part = spans.reduce((sum, [from, end]) => sum + Math.max(0, Math.min(end, start + 60) - Math.max(from, start)), 0) / 60;
    if (!part) continue;
    totals.steps += part * (steps ?? 0);
    totals.calories += part * (calories ?? 0);
    totals.distance += part * (distance ?? 0);
    if (steps !== null || heart !== null) totals.covered += part * 60;
    if (heart && part >= 0.5) beats.push(heart);
  }
  return { ...totals, beats };
}

/**
 * Calories burned by moving, for someone without a watch: from weight, distance and climb where there is one,
 * else from the time and how hard the sport usually is.
 */
export function guessCalories(kind: { tempo?: string; effort: number }, kg: number, seconds: number, km: number, climb: number) {
  const hours = seconds / 3600;
  if (km > 0.2 && !kind.tempo) {
    const running = km / hours > 7;
    // A step up costs far more than one ahead: 9.8 joules for a kilo and a metre, at an efficiency of a quarter
    return Math.round(kg * (km * (running ? 0.95 : 0.55) + climb * 0.0094));
  }
  return Math.round(kg * hours * (kind.effort - 1));
}

/** Metres up. Below 4 metres it is only noise. */
export function climbOf(heights: number[]) {
  let [low, total] = [heights[0] ?? 0, 0];
  for (const high of heights) {
    if (high >= low + 4) {
      total += high - low;
      low = high;
    } else if (high < low) low = high;
  }
  return total;
}

/** Times and minutes awake as the watch counts them: falling asleep in the beginning is no waking up */
export function wokeUp(stages: [number, number][]) {
  const asleep = stages.findIndex(([kind]) => kind !== 4);
  const awake = asleep < 0 ? [] : stages.slice(asleep).filter(([kind]) => kind === 4);
  return { count: awake.length, minutes: awake.reduce((total, [, minutes]) => total + minutes, 0) };
}

/** The part of a night that this minute of it falls in. The very end belongs to the last one. */
export function partAt(parts: { x: number; minutes: number }[], minute: number) {
  const index = parts.findIndex(({ x, minutes }) => minute < x + minutes);
  return index < 0 ? parts.length - 1 : index;
}
