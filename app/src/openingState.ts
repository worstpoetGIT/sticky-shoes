// Whether the opening is on the screen. While it is, everything that can wait does, so that nothing disturbs the picture.
import { hide, preventAutoHideAsync, setOptions } from 'expo-splash-screen';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

/** `asleep`: iOS or Android started the app without anybody looking. The opening comes when somebody does. */
type State = { stage: 'asleep' | 'on' | 'over'; /** They walk */ moving: boolean; skip: boolean };
let state: State = { stage: AppState.currentState === 'background' ? 'asleep' : 'on', moving: false, skip: false };
/** Whether syncing, asking and the like may begin. Once they have, they go on. */
let working = false;
/** Android says "background" for a moment too when somebody opens the app */
const MOMENT = 700;
/** Whatever goes wrong: the app opens */
const LONGEST = 12_000;

const listeners = new Set<() => void>();
const set = (change: Partial<State>, work = working) => {
  state = { ...state, ...change };
  working = work;
  [...listeners].forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

// The picture of the start stays until the opening is on the screen in its place, and goes without fading: they look the same
setOptions({ duration: 0, fade: false });
void preventAutoHideAsync().catch(() => {});

export const openingOver = () => {
  hide();
  if (state.stage !== 'over') set({ stage: 'over' }, true);
};
const begin = () => {
  if (state.stage === 'asleep') set({ stage: 'on' });
  setTimeout(openingOver, LONGEST);
};
if (state.stage === 'on') begin();
else {
  const waking = AppState.addEventListener('change', (now) => {
    if (now !== 'active') return;
    waking.remove();
    begin();
  });
  setTimeout(() => state.stage === 'asleep' && set({}, true), MOMENT);
}

export const useOpening = () => useSyncExternalStore(subscribe, () => state);
export const useMayWork = () => useSyncExternalStore(subscribe, () => working);
/** At once, or when the opening is over */
export function whenOpen(work: () => void) {
  if (working) return work();
  const stop = subscribe(() => {
    if (!working) return;
    stop();
    work();
  });
}

/** Now the rest of the app may be read and drawn, behind it */
export const openingMoves = () => !state.moving && set({ moving: true });
/** Woken without anybody looking, there is nothing to wait for */
export const useMayLoad = () => useSyncExternalStore(subscribe, () => working || state.moving);
/** Whoever tapped a notification or the weather widget wants to see that */
export const skipOpening = () => state.stage !== 'over' && !state.skip && set({ skip: true });
