// The best that someone has done so far. Sums only, so that it can be tested without a phone.
import { bestOf, setText, type Lifts } from './lifts.ts';
import type { RoutePoint } from './route.ts';

type Done = { id: string; day: string; type: string; km: number; minutes: number; seconds?: number };
type Counted = { steps: number | null };

/** `value` to compare with. `less`: the smaller one is better. */
export type Best = { id: string; name: string; value: number; day: string; activity?: string; less?: true; text?: string };
export type Personal = Best & {
  /** What it was before. Null: this was the first. */
  before: number | null;
};

const SPORTS: Record<string, { name: string; types: string[]; quick: number[] }> = {
  run: { name: 'run', types: ['outdoor_run', 'track_run', 'trail_run', 'indoor_run'], quick: [1, 5, 10] },
  walk: { name: 'walk', types: ['outdoor_walk', 'indoor_walk', 'trail', 'mountain_hike'], quick: [1] },
  ride: { name: 'ride', types: ['outdoor_cycle', 'indoor_cycle'], quick: [5, 20] },
};

const apart = (a: RoutePoint, b: RoutePoint) => {
  const east = (b[1] - a[1]) * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(b[0] - a[0], east) * 111.32;
};

/** Seconds for the fastest stretch of this many kilometres anywhere on the way. `km`: how long all of it was, which the watch knows better than the thinned path. */
export function fastest(points: RoutePoint[], km: number, wanted: number): number | null {
  if (points.length < 3 || km < wanted) return null;
  const along = [0];
  for (let at = 1; at < points.length; at++) along.push(along[at - 1] + apart(points[at - 1], points[at]));
  const whole = along.at(-1)!;
  // A path with holes in it would make up a pace
  if (!whole || km / whole > 1.25 || km / whole < 0.8) return null;
  const far = along.map((metres) => (metres * km) / whole);
  /** When it was this far, also between two points */
  const when = (distance: number) => {
    let [low, high] = [0, far.length - 1];
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (far[middle] <= distance) low = middle;
      else high = middle;
    }
    const step = far[high] - far[low];
    return points[low][3] + (step > 0 ? (Math.min(1, (distance - far[low]) / step) * (points[high][3] - points[low][3])) : 0);
  };
  // The fastest stretch begins or ends at one of the points
  let best = Infinity;
  const look = (seconds: number) => seconds > 0 && (best = Math.min(best, seconds));
  far.forEach((distance, at) => {
    if (distance >= wanted) look(points[at][3] - when(distance - wanted));
    if (distance + wanted <= km) look(when(distance + wanted) - points[at][3]);
  });
  // Faster than any human or bike is a fault of GPS
  return Number.isFinite(best) && (wanted * 3600) / best < 90 ? Math.round(best) : null;
}

/** From the oldest to the newest, so that it is known what each one has beaten */
function best(all: Best[]): Personal[] {
  const found = new Map<string, Personal>();
  for (const one of [...all].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))) {
    const old = found.get(one.id);
    if (!old) found.set(one.id, { ...one, before: null });
    else if (one.less ? one.value < old.value : one.value > old.value) found.set(one.id, { ...one, before: old.value });
  }
  return [...found.values()];
}

/** `pathOf`: the path of an activity, empty without one */
export function personalOf(activity: Done[], days: Record<string, Counted>, lifts: Lifts[], pathOf: (id: string) => RoutePoint[]): Personal[] {
  const all: Best[] = [];
  for (const [sport, { name, types, quick }] of Object.entries(SPORTS)) {
    for (const item of activity.filter(({ type }) => types.includes(type))) {
      const { id, day, km } = item;
      if (km > 0) all.push({ id: `${sport}-far`, name: `Longest ${name}`, value: km, day, activity: id });
      if (km < quick[0]) continue;
      const path = pathOf(id);
      for (const length of quick) {
        const seconds = fastest(path, km, length);
        if (seconds) all.push({ id: `${sport}-${length}`, name: `Fastest ${length} km ${name}`, value: seconds, day, activity: id, less: true });
      }
    }
  }
  for (const item of activity) all.push({ id: 'long', name: 'Longest workout', value: item.seconds ?? item.minutes * 60, day: item.day, activity: item.id });
  for (const [day, { steps }] of Object.entries(days)) if (steps) all.push({ id: 'steps', name: 'Most steps in a day', value: steps, day });
  for (const { day, sets } of lifts) {
    for (const exercise of new Set(sets.map((set) => set.exercise.toLowerCase()))) {
      const top = bestOf(sets.filter((set) => set.exercise.toLowerCase() === exercise))!;
      // Kilos first, then how often
      all.push({ id: `lift-${exercise}`, name: top.exercise, value: top.kg * 1000 + Math.min(top.reps, 999), day, text: setText(top) });
    }
  }
  return best(all);
}

/** Those that were beaten with this activity. The very first one of its kind is no record yet. */
export const beatenBy = (all: Personal[], activity: string) => all.filter((one) => one.activity === activity && one.before !== null);
