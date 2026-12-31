// What is left of the credits at Google, exactly as its own page says it. Only for whoever pays: the server knows who that is, see
// server/src/food.rs, and nobody else gets to see any of this.
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { note, noted } from './db';
import { log } from './log';
import { askServer, Refused } from './server';

/** `left`: as Google wrote it, with its own money sign */
type Credits = { left?: string };
const KEPT = 'credits_google';
let state: { mine: Credits | null; open: boolean } = { mine: JSON.parse(noted(KEPT) || 'null'), open: false };
const listeners = new Set<() => void>();
const set = (next: Partial<typeof state>) => {
  state = { ...state, ...next };
  if ('mine' in next) note(KEPT, state.mine ? JSON.stringify(state.mine) : '');
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useCredits = () => useSyncExternalStore(subscribe, () => state);

/** Words about the body too, for whoever turned them on. Whoever builds the app has them on from the beginning. */
export const useBrutal = (brutal?: boolean) => {
  const { mine } = useCredits();
  return brutal ?? !!mine;
};

export const openCredits = () => set({ open: true });
export const closeCredits = () => set({ open: false });
export const keepCredits = (left: string) => state.mine && set({ mine: { left } });

/** When Google's page is worth another look, in milliseconds */
let due = 0;
export const isDue = () => Date.now() >= due;
/** Whether it worked or not, not again right away */
export const looked = () => void (due = Date.now() + 15 * 60_000);
/** A question was asked. Google needs a few minutes to take it off. */
export const asked = () => void (due = Math.min(due, Date.now() + 4 * 60_000));

async function amIThePayer() {
  try {
    await askServer('/credits');
    if (!state.mine) set({ mine: {} });
  } catch (error) {
    if (error instanceof Refused && error.status < 500) return state.mine && set({ mine: null, open: false });
    log(`Credits: ${error}`);
  }
}
export function useWhoPays(signedIn: boolean) {
  useEffect(() => {
    if (!signedIn) return set({ mine: null, open: false });
    void amIThePayer();
    const awake = AppState.addEventListener('change', (now) => now === 'active' && state.mine && void amIThePayer());
    return () => awake.remove();
  }, [signedIn]);
}
