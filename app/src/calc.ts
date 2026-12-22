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

/** For every hour: 1 with at least one minute of steps, 0 without, null when nothing was recorded */
export const hoursStood = (minutes: Minute[]): (number | null)[] =>
  Array.from({ length: 24 }, (_, hour) => {
    const own = minutes.filter((minute) => Math.floor(minute[0] / 60) === hour && (minute[1] !== null || minute[4] !== null));
    return own.length ? Number(own.some((minute) => minute[1])) : null;
  });

const BRISK = 100; // steps a minute
const MODERATE = 0.64; // of the highest heart rate, 220 minus age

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
 * minutes of brisk walking or a raised heart rate, and hours with at least one minute of steps.
 */
export function summary(minutes: Minute[], age: number | null) {
  const raised = age ? MODERATE * (220 - age) : Infinity;
  const measured = minutes.some((minute) => minute[1] !== null || minute[4] !== null);
  return {
    steps: sum(minutes.map((minute) => minute[1])),
    calories: sum(minutes.map((minute) => minute[2])),
    distance: sum(minutes.map((minute) => minute[3])),
    exercise: measured ? minutes.filter((minute) => (minute[1] ?? 0) >= BRISK || (minute[4] ?? 0) >= raised).length : null,
    stand: measured ? sum(hoursStood(minutes)) : null,
  };
}

/** What the per-minute calories must be multiplied by to match the watch's own total. Null: they do not fit. */
export function calorieScale(minuteSum: number | null, total: number): number | null {
  if (!minuteSum || total < 20) return null;
  return [1, 0.001].find((scale) => Math.abs((minuteSum * scale) / total - 1) < 0.25) ?? null;
}

/** Calories burned at rest in a whole day (Mifflin-St Jeor). Null until the profile is filled in. */
export function restingCalories({ born, height, weight, sex }: Profile, year: number): number | null {
  if (!born || !height || !weight || !sex) return null;
  return Math.round(10 * weight + 6.25 * height - 5 * (year - born) + (sex === 'male' ? 5 : -161));
}

export const goalsFor = (day: string, goals: { normal: RingGoals; gym: RingGoals }, gymDays: number[]) =>
  gymDays.includes(dayStart(day).getDay()) ? goals.gym : goals.normal;
