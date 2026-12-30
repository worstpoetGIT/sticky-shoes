// Sums for the path of an outdoor workout, so that they can be tested without a phone

/** Latitude, longitude, metres high or null, time in seconds */
export type RoutePoint = [number, number, number | null, number];

const METRES = 111_320; // a degree of latitude
const STANDING_STILL = 3;
const MOST = 600;

const every = <T>(all: T[], most: number) => {
  const step = Math.max(1, (all.length - 1) / (most - 1));
  return all.length <= most ? all : Array.from({ length: most }, (_, index) => all[Math.round(index * step)]);
};

function metresBetween(a: RoutePoint, b: RoutePoint) {
  const north = (b[0] - a[0]) * METRES;
  const east = (b[1] - a[1]) * METRES * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(north, east);
}

/** What is worth keeping: GPS wanders while you wait at a crossing, and a point a second is far too many */
export function tidy(points: RoutePoint[]): RoutePoint[] {
  const moved: RoutePoint[] = [];
  for (const point of points) {
    const last = moved.at(-1);
    if (!last || metresBetween(last, point) >= STANDING_STILL) moved.push(point);
  }
  return every(moved, MOST).map(([latitude, longitude, high, time]) => [
    Number(latitude.toFixed(6)),
    Number(longitude.toFixed(6)),
    high,
    time,
  ]);
}

/** Heights in metres, or null when the watch did not measure them properly */
export function heights(points: RoutePoint[]): number[] | null {
  const known = points.map((point) => point[2]).filter((high) => high !== null);
  if (known.length < points.length || known.length < 2) return null;
  const smooth = known.map((_, index) => {
    const near = known.slice(Math.max(0, index - 2), index + 3);
    return near.reduce((total, high) => total + high, 0) / near.length;
  });
  const [low, high] = [Math.min(...smooth), Math.max(...smooth)];
  return low < -450 || high > 9000 || high - low < 2 ? null : smooth;
}

/** `z` is 0 for the lowest point and 1 for the highest. The middle is 0,0 and the furthest point is at 1. */
export type Shape = { x: number; y: number; z: number }[];

export function shapeOf(points: RoutePoint[], most: number): Shape {
  const some = every(points, most);
  if (some.length < 2) return [];
  const narrow = Math.cos((some[0][0] * Math.PI) / 180);
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
  const [north, east] = [middle(some.map((point) => point[0])), middle(some.map((point) => point[1]))];
  const flat = some.map((point) => ({ x: (point[1] - east) * narrow, y: point[0] - north }));
  const far = Math.max(...flat.map(({ x, y }) => Math.hypot(x, y))) || 1;
  const high = heights(some);
  const [low, top] = high ? [Math.min(...high), Math.max(...high)] : [0, 1];
  return flat.map(({ x, y }, index) => ({ x: x / far, y: y / far, z: high ? (high[index] - low) / (top - low) : 0 }));
}

/** How far a path is turned at first, in radians */
export const TURN = 0.45;

/**
 * From where a path is seen at first: its long side lies across, so that every path fills the page. A long one, like up a mountain and
 * down again, was only half as wide from the usual side. One that is as good as widest from there stays.
 */
export function turnOf(shape: Shape): number {
  const wide = (turn: number) => {
    const across = shape.map(({ x, y }) => x * Math.cos(turn) - y * Math.sin(turn));
    return Math.max(...across) - Math.min(...across);
  };
  if (shape.length < 2) return TURN;
  // Half a round is all there is, the nearest first
  const turns = Array.from({ length: 61 }, (_, index) => TURN + (index % 2 ? 1 : -1) * Math.ceil(index / 2) * (Math.PI / 60));
  const best = turns.reduce((found, turn) => (wide(turn) > wide(found) + 1e-6 ? turn : found), TURN);
  return wide(TURN) >= 0.95 * wide(best) ? TURN : best;
}

/** On the screen: `top` is the path, `foot` the ground under it */
export type Seen = { x: number; top: number; foot: number };

/** `turn` in radians. `upright` 1 is seen from the side, 0 straight from above like a map, and all between. */
export function look(shape: Shape, size: number, turn: number, upright: number): Seen[] {
  'worklet';
  const scale = size * 0.42;
  const wall = upright * size * 0.13;
  const hill = upright * size * 0.2;
  const [sin, cos] = [Math.sin(turn * upright), Math.cos(turn * upright)];
  return shape.map(({ x, y, z }) => {
    const foot = size / 2 - (x * sin + y * cos) * scale * (1 - 0.38 * upright) + (wall + hill) / 2;
    return { x: size / 2 + (x * cos - y * sin) * scale, foot, top: foot - wall - z * hill };
  });
}

const two = (value: number) => String(value).padStart(2, '0');

/** 1:06:19, or 24:46 */
export function duration(seconds: number) {
  const whole = Math.round(seconds);
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60];
  return hours ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`;
}

export type Tempo = 'pace' | 'speed' | 'swim';

/** Null without a distance */
export function tempo(kind: Tempo, km: number, seconds: number): { name: string; value: string; unit: string } | null {
  if (!km || !seconds) return null;
  if (kind === 'speed') return { name: 'Speed', value: ((km * 3600) / seconds).toFixed(1), unit: 'km/h' };
  if (kind === 'swim') return { name: 'Pace', value: duration(seconds / km / 10), unit: '/100 m' };
  return { name: 'Pace', value: duration(seconds / km), unit: '/km' };
}

/** Of several together: long ones count for more, and those without a distance not at all. In words, like 5:45 /km. */
export function tempoOf(kind: Tempo | undefined, all: { km: number; minutes: number; seconds?: number }[]): string {
  const far = all.filter(({ km }) => km > 0);
  const total = (of: (one: (typeof far)[number]) => number) => far.reduce((sum, one) => sum + of(one), 0);
  const found = tempo(kind ?? 'pace', total(({ km }) => km), total(({ seconds, minutes }) => seconds ?? minutes * 60));
  return found ? `${found.value} ${found.unit}` : '';
}

export type Heart = { low: number; high: number; average: number | null };

/** The lowest and highest of several */
export function together(all: (Heart | null | undefined)[]): { low: number; high: number } | null {
  const known = all.filter((heart) => heart != null);
  return known.length ? { low: Math.min(...known.map(({ low }) => low)), high: Math.max(...known.map(({ high }) => high)) } : null;
}
