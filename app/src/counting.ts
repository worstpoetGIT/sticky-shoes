// Whether the phone may count, for someone without a watch: what the phone allows, and the switch in Settings
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { feel } from './haptics';
import { log } from './log';
import { openPhoneSettings, PERMISSIONS, type Allowed } from './permissions';
import { countsOn, letCount, readPhone } from './phone';

type Counting = { allowed?: Allowed; wanted: boolean };
let state: Counting = { wanted: countsOn() };
const listeners = new Set<() => void>();
const set = (change: Partial<Counting>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

const steps = PERMISSIONS.find(({ id }) => id === 'steps')!;
const look = () => void steps.look().then((allowed) => set({ allowed, wanted: countsOn() }), (error) => log(`✗ Steps: ${error}`));

/** On: asks the phone, or opens its settings after an earlier no, because a phone only lets us ask once */
export async function turnCounting(on: boolean) {
  feel.tick();
  letCount(on);
  set({ wanted: on });
  if (on) {
    const before = await steps.look();
    const allowed = before === 'ask' ? await steps.ask() : before;
    set({ allowed });
    if (before === 'no') return openPhoneSettings();
  }
  await readPhone('now');
}

export function useCounting() {
  const { allowed, wanted } = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    look();
    // Back from the settings of the phone
    const watching = AppState.addEventListener('change', (now) => now === 'active' && look());
    return () => watching.remove();
  }, []);
  return { allowed, wanted, on: wanted && allowed === 'yes' };
}
