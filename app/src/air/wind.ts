// Which way round a route should go, so that the wind is behind on the last part of the way home. Sums only.

type Line = [lat: number, lon: number][];
type Round = { line: Line; km: number; heights?: [number, number][] };

/** Weaker than this it does not matter, in km/h */
export const FELT = 12;

/** From -1, always from behind, to 1, always against: over this part of the line, by its length */
export function against(line: Line, from: number): number {
  let [sum, all] = [0, 0];
  const narrow = Math.cos(((line[0]?.[0] ?? 0) * Math.PI) / 180);
  for (let at = 1; at < line.length; at++) {
    const [north, east] = [line[at][0] - line[at - 1][0], (line[at][1] - line[at - 1][1]) * narrow];
    const long = Math.hypot(north, east);
    if (!long) continue;
    // Walking to where it comes from is walking against it
    sum += north * Math.cos((from * Math.PI) / 180) + east * Math.sin((from * Math.PI) / 180);
    all += long;
  }
  return all ? sum / all : 0;
}

/** The last third by length, not by the number of points: what one feels on the way home. The turning point is the same both ways round. */
export function wayHome(line: Line): Line {
  const narrow = Math.cos(((line[0]?.[0] ?? 0) * Math.PI) / 180);
  let left = 0;
  const steps = line.slice(1).map((point, at) => Math.hypot(point[0] - line[at][0], (point[1] - line[at][1]) * narrow));
  const third = steps.reduce((sum, step) => sum + step, 0) / 3;
  let at = steps.length;
  while (at > 0 && left + steps[at - 1] <= third) left += steps[--at];
  if (!at) return line;
  // Cut in the middle of a long straight
  const part = (third - left) / steps[at - 1];
  const [before, after] = [line[at - 1], line[at]];
  return [[after[0] + (before[0] - after[0]) * part, after[1] + (before[1] - after[1]) * part], ...line.slice(at)];
}

/** The other way round. The hills with it. */
export const turned = <T extends Round>(route: T): T => {
  const end = route.heights?.at(-1)?.[0] ?? 0;
  return { ...route, line: [...route.line].reverse(), ...(route.heights && { heights: [...route.heights].reverse().map(([along, high]) => [end - along, high] as [number, number]) }) };
};

/** It ends where it began */
export const isRound = (line: Line) => {
  const [a, b] = [line[0], line[line.length - 1]];
  return line.length > 3 && Math.hypot(a[0] - b[0], (a[1] - b[1]) * Math.cos((a[0] * Math.PI) / 180)) * 111.3 < 0.25;
};

type Wind = { from: number; speed: number };
/** `behind` or `against` on the last part of the way. Null: from the side, or hardly any. */
export function windHome(line: Line, { from, speed }: Wind): 'behind' | 'against' | null {
  if (speed < FELT || line.length < 3) return null;
  const by = against(wayHome(line), from);
  return by < -0.3 ? 'behind' : by > 0.3 ? 'against' : null;
}
/** Whether the other way round is clearly nicer at the end */
export const betterTurned = (line: Line, { from, speed }: Wind) => speed >= FELT && isRound(line) && against(wayHome([...line].reverse()), from) < against(wayHome(line), from) - 0.3;
