// What is the night, and what only a nap. Sums only, so that it can be tested without a phone.

type Slept = { day: string; start: number; end: number; asleep: number; stages?: [number, number][] };

/** What the watch itself calls a nap. It gives no light, deep or REM sleep for one. */
const NAP = 5;
const marked = ({ stages }: Slept) => !!stages?.some(([kind]) => kind === NAP) && stages.every(([kind]) => kind === NAP || kind === AWAKE);

/** Up for less than this and asleep again: still the same night. In seconds. */
const SAME_NIGHT = 2 * 3600;
/** One alone, begun in the day and shorter than this in minutes: the night itself is not known */
const SHORT = 180;
const inTheDay = (start: number) => {
  const hour = new Date(start * 1000).getHours();
  return hour >= 9 && hour < 20;
};

/** What the watch calls a nap is one. Of the rest, the longest sleep of every day is its night, with what lies close to it. */
export function apart<T extends Slept>(sleep: T[]): { nights: T[]; naps: T[] } {
  const days = new Map<string, T[]>();
  for (const one of sleep) if (!marked(one)) days.set(one.day, [...(days.get(one.day) ?? []), one]);
  const nights = new Set<T>();
  for (const all of days.values()) {
    const own = [...all].sort((a, b) => a.start - b.start);
    const longest = own.reduce((best, one) => (one.asleep > best.asleep ? one : best));
    if (inTheDay(longest.start) && longest.asleep < SHORT) continue;
    let [from, to] = [own.indexOf(longest), own.indexOf(longest)];
    while (from > 0 && own[from].start - own[from - 1].end < SAME_NIGHT) from--;
    while (to < own.length - 1 && own[to + 1].start - own[to].end < SAME_NIGHT) to++;
    own.slice(from, to + 1).forEach((one) => nights.add(one));
  }
  return { nights: sleep.filter((one) => nights.has(one)), naps: sleep.filter((one) => !nights.has(one)) };
}

/** Up for less than this in between: one nap in which you woke up. In seconds. */
const SAME_NAP = 3600;
const AWAKE = 4;

/** `gaps`: from when to when you were awake in it */
export type Nap = { start: number; end: number; gaps: [number, number][] };

/** The watch gives a nap in which you woke up as two */
export function joined(naps: Slept[]): Nap[] {
  const all: Nap[] = [];
  for (const { start, end, stages = [] } of [...naps].sort((a, b) => a.start - b.start)) {
    const gaps: Nap['gaps'] = [];
    let at = start;
    for (const [kind, minutes] of stages) {
      if (kind === AWAKE) gaps.push([at, at + minutes * 60]);
      at += minutes * 60;
    }
    const last = all[all.length - 1];
    if (last && start - last.end < SAME_NAP) {
      last.gaps.push([last.end, start], ...gaps);
      last.end = end;
    } else all.push({ start, end, gaps });
  }
  return all;
}

/** Minutes, without those awake in between */
export const asleepIn = ({ start, end, gaps }: Nap) => Math.round(gaps.reduce((left, [from, to]) => left - (to - from), end - start) / 60);

/** Asleep and awake by turns */
export function partsOf({ start, end, gaps }: Nap): { start: number; end: number; awake: boolean }[] {
  const parts = gaps.flatMap(([from, to], index) => [
    { start: index ? gaps[index - 1][1] : start, end: from, awake: false },
    { start: from, end: to, awake: true },
  ]);
  return [...parts, { start: gaps.length ? gaps[gaps.length - 1][1] : start, end, awake: false }];
}
