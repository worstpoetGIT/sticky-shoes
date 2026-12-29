// Routes that end where they began. Sums only, so that it can be tested without a phone.

type Line = [lat: number, lon: number][];
type Round = { line: Line; km: number; heights?: [number, number][] };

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
