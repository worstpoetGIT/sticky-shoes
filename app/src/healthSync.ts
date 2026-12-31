// Keeps Apple Health and Health Connect up to date, once somebody has turned it on. See health.ts for what goes in.
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { ACTIVITIES } from './activities';
import { lastDays } from './calc';
import { getData, minutesOf, onData, watchless } from './data';
import { note, noted } from './db';
import { changesOf, entriesOf, WINDOW, type Told } from './health';
import { log } from './log';
import { native } from './native';

export const HEALTH = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';
/** Not on every phone. Older copies of the native part do not know the question. */
export const canHealth = (() => {
  try {
    return native.healthAvailable();
  } catch {
    return false;
  }
})();

const ON = 'health_on';
const TOLD = 'health_told';
/** After the last change, so that a sync of the watch is told in one go */
const QUIET = 8_000;
/** So many entries at once */
const PART = 200;

type State = { on: boolean; last: number; why: string };
let state: State = { on: noted(ON) === 'yes', last: 0, why: '' };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((tell) => tell());
};
export const useHealth = () => useSyncExternalStore((tell) => (listeners.add(tell), () => void listeners.delete(tell)), () => state);

let busy = false;
let again = false;
async function tell() {
  if (!state.on || !canHealth) return;
  // Signed out: with the notes of this phone the permission of whoever it was is gone too
  if (noted(ON) !== 'yes') return set({ on: false, last: 0, why: '' });
  // Whoever has a watch by now: the iPhone counts for Apple Health, and the watch for our app
  if (!watchless(getData().settings)) return;
  if (busy) return void (again = true);
  busy = true;
  try {
    const data = getData();
    const told: Told = JSON.parse(noted(TOLD) || '{}');
    // All of the window for the first time, and after that only the days that can still change
    const looked = lastDays(data.today, noted(TOLD) ? 3 : WINDOW);
    const entries = entriesOf(data, { walks: Platform.OS !== 'ios', title: (type) => ACTIVITIES[type]?.name ?? 'Workout', minutesOf, days: looked }, Math.floor(Date.now() / 1000));
    const { write, remove, after } = changesOf(entries, told, looked, data.today);
    const version = Date.now();
    for (let from = 0; from < write.length; from += PART) await native.healthWrite(write.slice(from, from + PART), version);
    if (remove.length) await native.healthRemove(remove);
    note(TOLD, JSON.stringify(after));
    if (write.length || remove.length) log(`${HEALTH}: ${write.length} new or changed, ${remove.length} deleted`);
    set({ last: Date.now(), why: '' });
  } catch (error) {
    log(`✗ ${HEALTH}: ${error}`);
    set({ why: error instanceof Error ? error.message : String(error) });
  } finally {
    busy = false;
    if (again) {
      again = false;
      void tell();
    }
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
const soon = () => {
  if (!state.on) return;
  clearTimeout(timer);
  timer = setTimeout(() => void tell(), QUIET);
};
/** Once for the whole life of the app */
let kept = false;
export function keepHealth() {
  if (!canHealth || kept) return;
  kept = true;
  onData(soon);
  AppState.addEventListener('change', (now) => now === 'active' && soon());
  soon();
}

/** False: nothing of it was allowed */
export async function turnHealth(on: boolean): Promise<boolean> {
  if (on) {
    const allowed = await native.healthAllow().catch((error) => {
      log(`✗ ${HEALTH}: ${error}`);
      throw /entitlement/i.test(String(error)) ? new Error('This copy of our app was signed without Apple Health. The certificate has to allow it.') : error;
    });
    if (!allowed) return false;
  }
  note(ON, on ? 'yes' : '');
  // What is in there stays. Turned on again, all of it is told once more, and the versions see to it that nothing is there twice.
  note(TOLD, '');
  set({ on, why: '' });
  if (on) void tell();
  return true;
}
