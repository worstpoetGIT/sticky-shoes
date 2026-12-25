// What to do on gym days. Sums only, so that it can be tested without a phone.
import { dayStart } from './calc.ts';
import { setsOf, type LiftSet } from './lifts.ts';

/** `pictures`: the files of one's own pictures and GIFs, only on this phone */
export type Planned = { id: string; name: string; sets: number; reps: number; kg?: number; note?: string; pictures?: string[] };
export type GymPlan = Record<string, Planned[]>;
/** What is to be reached on each of them, in one's own words */
export type GymAims = Record<string, string>;

/** Nothing on a day that is not a gym day */
export const planOn = (day: string, { gymDays, gymPlan }: { gymDays: number[]; gymPlan?: GymPlan }): Planned[] => {
  const week = dayStart(day).getDay();
  return gymDays.includes(week) ? (gymPlan?.[week] ?? []) : [];
};

export const aimOn = (day: string, { gymDays, gymAims }: { gymDays: number[]; gymAims?: GymAims }): string => {
  const week = dayStart(day).getDay();
  return gymDays.includes(week) ? (gymAims?.[week] ?? '') : '';
};

export const planText = ({ sets, reps, kg }: Pick<Planned, 'sets' | 'reps' | 'kg'>) => `${sets} × ${reps}${kg ? ` · ${kg} kg` : ''}`;

/** How many sets of each are logged, and how many exercises are done */
export function progress(plan: Planned[], sets: LiftSet[]) {
  const each = plan.map((one) => {
    const count = setsOf(sets, one.name).length;
    return { ...one, count, done: count >= one.sets };
  });
  return { each, done: each.filter((one) => one.done).length };
}

export function change(plan: Planned[], id: string, part: Partial<Planned>): Planned[] {
  return plan.map((one) => (one.id === id ? { ...one, ...part } : one));
}
/** One place nearer to the start */
export function earlier(plan: Planned[], id: string): Planned[] {
  const at = plan.findIndex((one) => one.id === id);
  return at < 1 ? plan : [...plan.slice(0, at - 1), plan[at], plan[at - 1], ...plan.slice(at + 1)];
}
export const picturesIn = (plan: GymPlan) => new Set(Object.values(plan).flat().flatMap(({ pictures }) => pictures ?? []));
