// What Apple Health and Health Connect get from our app, for people without a watch. Every entry has a name of its own that never changes, so a newer one takes the
// place of the older one there, and nothing is ever counted twice. Sums only, see healthSync.ts for the rest.
import { dayStart, moveDay, type Minute } from './calc.ts';
import type { Data } from './data';

/** Times in seconds since 1970 */
type At = { id: string; from: number; to: number };
export type HealthEntry = At &
  (
    | { kind: 'steps' | 'distance' | 'energy' | 'water' | 'weight'; value: number }
    | { kind: 'food'; title: string; kcal: number; protein?: number; fat?: number; carbs?: number; fibre?: number }
    | { kind: 'workout'; type: string; title: string; kcal: number; metres: number }
  );
export type HealthKind = HealthEntry['kind'];

/** So far back our app looks for what is new or was changed */
export const WINDOW = 30;

/**
 * `walks`: what somebody walked is ours to tell. Not on an iPhone: it counted that itself, and has told Apple Health already.
 */
export type From = { walks: boolean; title: (type: string) => string; minutesOf: (day: string) => Minute[]; days: string[] };

const at = (day: string, minute: number) => {
  const start = dayStart(day);
  return Math.floor(new Date(start.getFullYear(), start.getMonth(), start.getDate(), 0, minute).getTime() / 1000);
};
const sum = (list: Minute[], column: number) => list.reduce((all, minute) => all + (minute[column] ?? 0), 0);

/** The minutes of a day by the hour: whatever changes later changes one hour and not a whole day */
export function hoursOf(day: string, minutes: Minute[], now: number): HealthEntry[] {
  return Array.from({ length: 24 }, (_, hour) => hour).flatMap((hour): HealthEntry[] => {
    const own = minutes.filter(([minute]) => Math.floor(minute / 60) === hour);
    // Nothing may lie in the future, and an hour that has just begun has no length yet
    const [from, to] = [at(day, hour * 60), Math.min(at(day, hour * 60 + 60), now)];
    if (!own.length || to <= from) return [];
    const id = `${day}-${hour}`;
    const [steps, metres, kcal] = [sum(own, 1), sum(own, 3), Math.round(sum(own, 2))];
    return [
      ...(steps ? [{ id: `steps-${id}`, kind: 'steps' as const, from, to, value: steps }] : []),
      ...(metres ? [{ id: `distance-${id}`, kind: 'distance' as const, from, to, value: metres }] : []),
      ...(kcal ? [{ id: `energy-${id}`, kind: 'energy' as const, from, to, value: kcal }] : []),
    ];
  });
}

/** Everything of the last WINDOW days. The minutes only of `days`: they are many, and an old day does not change. */
export function entriesOf(data: Data, source: From, now: number): HealthEntry[] {
  const { today, water, food, activity, settings: { weights = {} } } = data;
  const first = moveDay(today, -WINDOW);
  const fresh = ({ day }: { day: string }) => day > first && day <= today;
  const second = (time: number) => Math.floor(time / 1000);
  const all: HealthEntry[] = [
    ...(source.walks ? source.days : []).flatMap((day) => hoursOf(day, source.minutesOf(day), now)),
    ...water.filter(fresh).map(({ id, time, ml }): HealthEntry => ({ id: `water-${id}`, kind: 'water', from: second(time), to: second(time), value: ml })),
    ...food.filter(fresh).map(({ id, time, name, calories, protein, fat, carbs, fibre }): HealthEntry => ({ id: `food-${id}`, kind: 'food', from: second(time), to: second(time), title: name.slice(0, 200), kcal: calories, protein, fat, carbs, fibre })),
    ...activity.filter(fresh).map(({ id, time, end, minutes, type, calories, km }): HealthEntry => ({
      id: `workout-${id}`, kind: 'workout', from: second(time), to: end ? second(end) : second(time) + Math.round(minutes * 60), type, title: source.title(type), kcal: Math.round(calories), metres: Math.round(km * 1000),
    })),
    // Weighed in the morning, as our app asks for
    ...Object.entries(weights).flatMap(([day, kilos]): HealthEntry[] => (fresh({ day }) && kilos > 0 ? [{ id: `weight-${day}`, kind: 'weight', from: at(day, 7 * 60), to: at(day, 7 * 60), value: kilos }] : [])),
  ];
  // What lies in the future or has no length is refused there
  return all.filter((entry) => entry.to <= now && (entry.kind !== 'workout' || entry.to > entry.from));
}

const hash = (text: string) => {
  let sum = 5381;
  for (let index = 0; index < text.length; index++) sum = ((sum * 33) ^ text.charCodeAt(index)) >>> 0;
  return sum.toString(36);
};
/** What is there already: the name of an entry, its hash and its day */
export type Told = Record<string, [hash: string, day: string]>;

/** What is new or was changed since, what was deleted here, and what is known when both are done */
export function changesOf(entries: HealthEntry[], told: Told, looked: string[], today: string): { write: HealthEntry[]; remove: { id: string; kind: HealthKind }[]; after: Told } {
  const first = moveDay(today, -WINDOW);
  const dayOf = (seconds: number) => {
    const date = new Date(seconds * 1000);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const after: Told = Object.fromEntries(entries.map((entry) => [entry.id, [hash(JSON.stringify(entry)), dayOf(entry.from)]]));
  const write = entries.filter(({ id }) => told[id]?.[0] !== after[id][0]);
  const remove: { id: string; kind: HealthKind }[] = [];
  for (const [id, known] of Object.entries(told)) {
    if (after[id] || known[1] <= first) continue;
    const kind = id.slice(0, id.indexOf('-')) as HealthKind;
    // The minutes of this day were not looked at now, so they are still there
    if (['steps', 'distance', 'energy'].includes(kind) && !looked.includes(known[1])) after[id] = known;
    else remove.push({ id, kind });
  }
  return { write, remove, after };
}
