// How long a workout was easy, hard, or at the limit

/** Named and divided as on the watch: tenths of the highest heart rate, which is 220 minus the age */
export const ZONES = [
  { name: 'Warm-up', from: 0.5 },
  { name: 'Fat burning', from: 0.6 },
  { name: 'Aerobic', from: 0.7 },
  { name: 'Anaerobic', from: 0.8 },
  { name: 'Extreme', from: 0.9 },
] as const;

export type Zones = {
  /** For every zone, the easiest first */
  seconds: number[];
  /** The heart rate at which each one begins */
  starts: number[];
};

/** `beats`: heart rates spread evenly over these seconds. Null when there is too little to say anything. */
export function zonesOf(beats: number[], seconds: number, age: number | null): Zones | null {
  const known = beats.filter((beat) => beat >= 30 && beat <= 240);
  if (!age || age < 5 || age > 110 || known.length < 3 || !(seconds > 0)) return null;
  const highest = 220 - age;
  const starts = ZONES.map(({ from }) => Math.ceil(from * highest));
  const each = seconds / known.length;
  const all = starts.map(() => 0);
  for (const beat of known) {
    const zone = starts.findLastIndex((start) => beat >= start);
    if (zone >= 0) all[zone] += each;
  }
  return { seconds: all.map(Math.round), starts };
}

const MOST = 1500;
/** Fewer of them for a very long workout: the average of every few */
export function thinned(beats: number[]): number[] {
  const step = Math.ceil(beats.length / MOST);
  if (step <= 1) return beats;
  return Array.from({ length: Math.ceil(beats.length / step) }, (_, at) => {
    const part = beats.slice(at * step, (at + 1) * step);
    return Math.round(part.reduce((sum, beat) => sum + beat, 0) / part.length);
  });
}
