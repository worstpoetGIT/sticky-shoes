// The weather of every provider is kept, so that another one is there at once. Sums only, so that it can be tested without a phone.
import { isOld } from './forecast.ts';
import type { Provider } from './turns.ts';

/** `provider`: who was chosen when it was asked for. `light`: loaded ahead, without what is only good for minutes. */
export type Kept = { at: number; provider?: Provider; light?: true };

const MINUTE = 60_000;
/** While the page is open, those that are not shown are asked no more often than this */
const AHEAD = 30 * MINUTE;
/** Until the new one is there, one this old is better than none */
const SHOWN = 120 * MINUTE;

const young = (one: Kept | undefined, most: number, now: number) => !!one && now >= one.at && now - one.at < most;

/** What to show the moment another provider is chosen: its own, else what is there, until its own comes */
export const shownWith = <T extends Kept>(held: Record<string, T>, shelf: Record<string, T>, now: number): Record<string, T> =>
  Object.fromEntries(Object.entries({ ...shelf, ...held }).map(([key, old]) => [key, young(shelf[key], SHOWN, now) ? shelf[key] : old]));

/** Whether it has to be asked for before it counts as the weather of now */
export const needsNew = (one: Kept | undefined, provider: Provider, now: number) => !one || one.provider !== provider || !!one.light || isOld(one.at, now);

/** The others that are asked for ahead */
export const aheadOf = (all: Provider[], chosen: Provider, shelfOf: (provider: Provider) => Kept | undefined, now: number) =>
  all.filter((one) => one !== chosen && !young(shelfOf(one), AHEAD, now));
