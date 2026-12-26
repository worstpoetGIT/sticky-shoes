// Who is asked for the weather, and how often Google may be. Sums only, so that it can be tested without a phone.

export type Provider = 'apple' | 'google' | 'meteo';
export type Source = Provider | 'met';

/** The first choice of a phone comes first. On Android there is no Apple. */
export const providersOn = (system: string): Provider[] => (system === 'ios' ? ['apple', 'google', 'meteo'] : ['google', 'meteo']);
export const NAMES: Record<Provider, string> = { apple: 'Apple Weather', google: 'Google', meteo: 'Open-Meteo' };

/** The chosen one, then Open-Meteo, and in Ireland Met Éireann when that does not answer either */
export function turnsOf(chosen: Provider, ireland: boolean): Source[] {
  const turns: Source[] = chosen === 'meteo' ? ['meteo'] : [chosen, 'meteo'];
  return ireland ? [...turns, 'met'] : turns;
}

// MARK: Google

export type Part = 'now' | 'hours' | 'days' | 'minutes';
const MINUTE = 60_000;
/** How old each part may be, when someone looks and when not */
const LASTS: Record<Part, [open: number, closed: number]> = {
  now: [4.5 * MINUTE, 55 * MINUTE],
  minutes: [9.5 * MINUTE, Infinity],
  hours: [30 * MINUTE, 55 * MINUTE],
  days: [360 * MINUTE, 360 * MINUTE],
};
/** `closed`: the next hours say enough about now, and nobody sees the minutes */
export const partsNeeded = (open: boolean): Part[] => (open ? ['hours', 'days', 'now', 'minutes'] : ['hours', 'days']);
export const isStale = (part: Part, age: number, open: boolean) => age >= LASTS[part][open ? 0 : 1] || age < 0;
/** What is so old that it says nothing any more */
export const isOver = (part: Part, age: number) => age > (part === 'days' ? 720 * MINUTE : part === 'hours' ? 60 * MINUTE : 20 * MINUTE);

/** Google gives 10,000 free questions a month to all phones with the same key. This is one phone's share, for five of them. */
export const [MOST_A_MONTH, MOST_A_DAY] = [1900, 90];
export type Calls = { month: string; day: string; inMonth: number; inDay: number };
/** With one more question, or null when there are none left. Google's day begins at midnight in California. */
export function oneMore(calls: Calls | null, now: number): Calls | null {
  const day = new Date(now - 8 * 3_600_000).toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const inMonth = calls?.month === month ? calls.inMonth : 0;
  const inDay = calls?.day === day ? calls.inDay : 0;
  return inMonth >= MOST_A_MONTH || inDay >= MOST_A_DAY ? null : { month, day, inMonth: inMonth + 1, inDay: inDay + 1 };
}
