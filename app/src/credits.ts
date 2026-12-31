// What the questions to Google still cost, for whoever pays. The server tells it to nobody else, see server/src/food.rs.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { note, noted } from './db';
import { log } from './log';
import { askServer, Refused } from './server';

/** Money in millionths of a dollar */
export type Credits = {
  paid: number;
  spent: number;
  /** The last 30 days */
  month: number;
  models: { name: string; asked: number; late: number; cost: number; today: number }[];
};
const KEPT = 'credits';
const SEEN = 'credits_seen';
let state: Credits | null = JSON.parse(noted(KEPT) || 'null');
let opener = () => {};
const listeners = new Set<() => void>();
const set = (next: Credits | null) => {
  state = next;
  note(KEPT, next ? JSON.stringify(next) : '');
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useCredits = () => useSyncExternalStore(subscribe, () => state);

export async function lookAtCredits() {
  try {
    set(await askServer<Credits>('/credits'));
  } catch (error) {
    if (error instanceof Refused && error.status < 500) return state && set(null);
    log(`Credits: ${error}`);
  }
}
export async function tellBalance(dollars: number) {
  await askServer('/credits', { dollars });
  note(SEEN, new Date().toISOString());
  await lookAtCredits();
}

/** When Google's own page was last read, in words. Null: never. */
export function seenAtGoogle() {
  const then = new Date(noted(SEEN) || NaN);
  if (Number.isNaN(then.getTime())) return null;
  const time = then.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${then.toDateString() === new Date().toDateString() ? 'today' : `on ${then.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`} at ${time}`;
}

export const dollars = (millionths: number) => `$${(Math.max(0, millionths) / 1e6).toFixed(2)}`;
export const askedToday = ({ models }: Credits) => models.reduce((sum, { today }) => sum + today, 0);
/** For the top of every page. No amount before Google itself has told one. */
export const inShort = ({ paid, spent }: Credits) => (seenAtGoogle() ? dollars(paid - spent) : 'Credits');

export const openCredits = () => opener();
/** Looks every minute while the app is open. Everyone but the one who pays is asked only once. */
export function useLiveCredits(signedIn: boolean, open: () => void) {
  opener = open;
  useEffect(() => {
    if (!signedIn) return set(null);
    void lookAtCredits();
    const timer = setInterval(() => state && AppState.currentState === 'active' && void lookAtCredits(), 60_000);
    const awake = AppState.addEventListener('change', (now) => now === 'active' && state && void lookAtCredits());
    return () => {
      clearInterval(timer);
      awake.remove();
    };
  }, [signedIn]);
}
