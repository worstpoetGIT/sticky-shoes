// Works out new goals when something changed, and once a week. Then asks our server for meals that fit them: without an answer the goals
// are there all the same. See coach.ts for what goes there.
import { useEffect, useSyncExternalStore } from 'react';
import { adviceFor, hasWish, questionOf, reasonFor, type Ideas } from './coach';
import { lookAtCredits } from './credits';
import { getData, saveSettings, useData } from './data';
import { log } from './log';
import { askServer } from './server';
import { useMayAsk } from './workOut';

/** Somebody may still be changing things */
const WAIT = 8000;
/** `editing`: the page with the questions is open, so that not every tap is a question of its own. `tried`: asked, with or without an answer. */
type State = { busy: boolean; editing?: boolean; failed: boolean; tried?: string };
let state: State = { busy: false, failed: false };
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

/** Meals for the goals there are */
export async function askIdeas() {
  const { coach } = getData().settings;
  const advice = coach?.advice;
  const question = advice && questionOf(getData(), advice);
  if (state.busy || !question) return;
  set({ busy: true, failed: false, tried: advice.of });
  try {
    const ideas = await askServer<Ideas>('/ideas', question);
    const now = getData().settings.coach;
    // Something else was wished for in the meantime
    if (hasWish(now) && now.advice?.of === advice.of) saveSettings({ coach: { ...now, advice: { ...now.advice, ideas } } });
  } catch (error) {
    log(`Ideas: ${error}`);
    set({ failed: true });
  }
  set({ busy: false });
  void lookAtCredits();
}

/** Once for every change: what failed is only asked again by hand, or when the app starts anew */
export function useAdvice(signedIn: boolean) {
  const data = useData();
  const may = useMayAsk(signedIn);
  const { busy, editing, tried } = useAdvising();
  const reason = data.setUp === 'yes' ? reasonFor(data) : null;
  const advice = data.settings.coach?.advice;
  const stale = !!reason && !editing && advice?.of !== reason;
  useEffect(() => {
    if (!stale) return;
    const { coach } = getData().settings;
    const found = adviceFor(getData());
    if (found && coach) saveSettings({ coach: { ...coach, advice: found } });
  }, [stale, reason]);
  const missing = signedIn && may && !!reason && advice?.of === reason && !advice.ideas;
  useEffect(() => {
    if (busy || editing || !missing || reason === tried) return;
    const timer = setTimeout(() => void askIdeas(), WAIT);
    return () => clearTimeout(timer);
  }, [busy, editing, missing, reason, tried]);
}
