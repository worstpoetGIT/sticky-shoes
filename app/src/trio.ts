// The three rings of somebody. With a watch they are the ones of the watch. Without one they are what a phone really knows:
// its steps, the minutes of exercise, and the water that was logged. Every page and the widgets ask here.
import type { Data, Day, Settings } from './data';

/** Of the account and not of the phone, so that the rings are the same wherever somebody signs in */
export const byPhone = ({ watch }: Pick<Settings, 'watch'>) => watch === 'none';

export const NAMES = { watch: ['Move', 'Exercise', 'Stand'], phone: ['Steps', 'Exercise', 'Water'] } as const;
export type RingName = (typeof NAMES)['watch' | 'phone'][number];
export type OneRing = { name: RingName; value: number | null; goal: number; unit: string };

/** From the outside to the inside. `goals`: of that day. */
export function trioOf({ days, water, settings }: Pick<Data, 'days' | 'water' | 'settings'>, day: string, goals: Day['goals']): OneRing[] {
  const own = days[day];
  const exercise = { name: 'Exercise' as const, value: own?.exercise ?? null, goal: goals.exercise, unit: 'min' };
  if (!byPhone(settings)) return [
    { name: 'Move', value: own?.calories ?? null, goal: goals.move, unit: 'kcal' },
    exercise,
    { name: 'Stand', value: own?.stand ?? null, goal: goals.stand, unit: 'h' },
  ];
  const drinks = water.filter((glass) => glass.day === day);
  return [
    { name: 'Steps', value: own?.steps ?? null, goal: goals.steps, unit: '' },
    exercise,
    { name: 'Water', value: drinks.length ? Math.round(drinks.reduce((total, { ml }) => total + ml, 0)) : null, goal: Math.round(settings.water), unit: 'ml' },
  ];
}
/** 1 is a reached goal */
export const partsOf = (trio: OneRing[]) => trio.map(({ value, goal }) => (value && goal ? value / goal : 0));
