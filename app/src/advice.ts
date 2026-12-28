// Asks our server for new goals as soon as the weight, the target or the wish changes. See coach.ts for what goes there.
import { useEffect, useSyncExternalStore } from 'react';
import { adviceFrom, hasWish, questionOf, reasonFor, type Answer } from './coach';
import { lookAtCredits } from './credits';
import { getData, saveSettings, useData } from './data';
import { log } from './log';
import { askServer } from './server';
import { useMayAsk } from './workOut';

/** Somebody may still be changing things */
const WAIT = 8000;
/** `editing`: the page with the question is open, so that not every tap is a question of its own */
type State = { busy: boolean; editing?: boolean; failed: string; tried?: string };
let state: State = { busy: false, failed: '' };
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useAdvising = () => useSyncExternalStore(subscribe, () => state);

/** For as long as a page is open */
export const useEditing = () =>
  useEffect(() => {
    set({ editing: true });
    return () => set({ editing: false });
  }, []);

export async function advise() {
  const reason = reasonFor(getData());
  const question = questionOf(getData());
  if (state.busy || !reason || !question) return;
  set({ busy: true, failed: '', tried: reason });
  try {
    const answer = await askServer<Answer>('/goals', question);
    const now = getData();
    const advice = adviceFrom(now, answer, reason);
    if (advice && hasWish(now.settings.coach)) saveSettings({ coach: { ...now.settings.coach, advice } });
  } catch (error) {
    log(`Goals: ${error}`);
    set({ failed: error instanceof Error ? error.message : String(error) });
  }
  set({ busy: false });
  void lookAtCredits();
}

/** Once for every change: what failed is only asked again by hand, or when the app starts anew */
export function useAdvice(signedIn: boolean) {
  const data = useData();
  const may = useMayAsk(signedIn);
  const { busy, editing, tried } = useAdvising();
  const reason = signedIn && may && data.setUp === 'yes' ? reasonFor(data) : null;
  const known = data.settings.coach?.advice?.of;
  useEffect(() => {
    if (busy || editing || !reason || reason === known || reason === tried) return;
    const timer = setTimeout(() => void advise(), WAIT);
    return () => clearTimeout(timer);
  }, [busy, editing, reason, known, tried]);
}
