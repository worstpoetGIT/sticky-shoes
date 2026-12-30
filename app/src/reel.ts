// The video of a workout: what is on it at which moment. Sums only, so that it can be tested without a phone.
import { look, TURN as USUAL, turnOf, type Seen, type Shape } from './route.ts';

/** In seconds: the whole of it, when the path is complete, and when the numbers begin to come */
export const REEL = 12;
const DRAWN = 7.5;
const NUMBERS = { with: 1.2, without: 0.6 };
/** From where it is seen, in radians: it turns slowly all the time */
const TURN = { from: 0.05, to: 0.95 };

const within = (value: number) => Math.min(1, Math.max(0, value));
const soft = (value: number) => within(value) ** 2 * (3 - 2 * within(value));

/** The path as far as it is drawn at a moment. The last point lies between two of its points, so that it does not jump. */
export function pathAt(shape: Shape, size: number, seconds: number): Seen[] {
  const all = look(shape, size, turnOf(shape) - USUAL + TURN.from + (TURN.to - TURN.from) * soft(seconds / REEL), 1);
  const far = soft(seconds / DRAWN) * (all.length - 1);
  const whole = Math.floor(far);
  const [last, next] = [all[whole], all[Math.min(all.length - 1, whole + 1)]];
  const mix = (a: number, b: number) => a + (b - a) * (far - whole);
  return [...all.slice(0, whole + 1), { x: mix(last.x, next.x), top: mix(last.top, next.top), foot: mix(last.foot, next.foot) }];
}

/** The wall below the path, `deep` from 0 to 1 towards the ground. Every piece runs the same way round, or two behind each other would make a hole. */
export function wallAt(seen: Seen[], deep: number): string {
  const place = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const low = ({ top, foot }: Seen) => top + (foot - top) * deep;
  return seen.slice(1).map((one, index) => {
    const [left, right] = one.x < seen[index].x ? [one, seen[index]] : [seen[index], one];
    return `M${place(left.x, left.top)}L${place(right.x, right.top)}L${place(right.x, low(right))}L${place(left.x, low(left))}Z`;
  }).join('');
}

/** How much of a number is there, from 0 to 1. One comes after the other, and all are there when the path is complete. */
export function numberAt(index: number, count: number, seconds: number, path: boolean) {
  const first = path ? NUMBERS.with : NUMBERS.without;
  const apart = Math.min(1.1, ((path ? DRAWN : 5) - first) / Math.max(1, count));
  return soft((seconds - first - index * apart) / 0.6);
}
