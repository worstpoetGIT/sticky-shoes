// What is the night, and what only a nap. Sums only, so that it can be tested without a phone.

type Slept = { day: string; start: number; end: number; asleep: number };

/** Up for less than this and asleep again: still the same night. In seconds. */
const SAME_NIGHT = 2 * 3600;
/** One alone, begun in the day and shorter than this in minutes: the night itself is not known */
const SHORT = 180;
const inTheDay = (start: number) => {
  const hour = new Date(start * 1000).getHours();
  return hour >= 9 && hour < 20;
};

/** The longest sleep of every day is its night, with what lies close to it. All other sleep of that day is a nap. */
export function apart<T extends Slept>(sleep: T[]): { nights: T[]; naps: T[] } {
  const days = new Map<string, T[]>();
  for (const one of sleep) days.set(one.day, [...(days.get(one.day) ?? []), one]);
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
