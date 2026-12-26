// Who is asked for the weather, and how old an answer may be. Sums only, so that it can be tested without a phone.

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
