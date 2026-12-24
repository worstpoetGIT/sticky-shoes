// What is the night, and what only a nap. Sums only, so that it can be tested without a phone.

type Slept = { day: string; start: number; end: number; asleep: number; stages?: [number, number][]; corrected?: true };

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
export type Nap = { start: number; end: number; gaps: [number, number][]; corrected?: true };

/** The watch gives a nap in which you woke up as two */
export function joined(naps: Slept[]): Nap[] {
  const all: Nap[] = [];
  for (const { start, end, stages = [], corrected } of [...naps].sort((a, b) => a.start - b.start)) {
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
      if (corrected) last.corrected = true;
    } else all.push({ start, end, gaps, ...(corrected && { corrected }) });
  }
  return all;
}

/** Minutes awake in between, and asleep */
export const upIn = ({ gaps }: Nap) => Math.round(gaps.reduce((sum, [from, to]) => sum + to - from, 0) / 60);
export const asleepIn = (nap: Nap) => Math.round((nap.end - nap.start) / 60) - upIn(nap);

/** As the watch would write it: asleep and awake by turns */
export function stagesOf({ start, end, gaps }: Nap): [number, number][] {
  const stages: [number, number][] = [];
  const add = (kind: number, from: number, to: number) => {
    const minutes = Math.round((to - from) / 60);
    if (minutes > 0) stages.push([kind, minutes]);
  };
  let at = start;
  for (const [from, to] of gaps.filter(([from, to]) => from > start && to < end)) {
    add(NAP, at, from);
    add(AWAKE, from, to);
    at = to;
  }
  add(NAP, at, end);
  return stages;
}
