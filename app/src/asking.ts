// The questions of the phone: may our app know where you are, count, and notify? A phone lets us ask each of them only once.
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { hasWatch } from './data';
import { note, noted } from './db';
import { feel } from './haptics';
import { log } from './log';
import { openPhoneSettings, PERMISSIONS, type Allowed } from './permissions';
import { readPhone } from './phone';

const ASKED = 'asked_all';

/** One after the other, and only what was never asked. A no is an answer too: the app works without, only with less. */
export async function askAll(watchless: boolean) {
  note(ASKED, 'yes');
  // The battery of Android opens a page of the phone, so that one stays a button
  for (const { id, look, ask } of PERMISSIONS) {
    if (id === 'battery' || id === 'live' || (id === 'steps' && !watchless)) continue;
    try {
      if ((await look()) === 'ask') log(`Asked for ${id}: ${await ask()}`);
    } catch (error) {
      log(`✗ Asking for ${id}: ${error}`);
    }
  }
  await readPhone('now');
}

/** For whoever signs in with an account that is set up already: they never see the page with the permissions */
export const askOnce = () => (noted(ASKED) ? Promise.resolve() : askAll(!hasWatch()));

const gps = PERMISSIONS.find(({ id }) => id === 'gps')!;

/** Whether our app may know where the phone is. Only the phone itself can take that back. */
export function useGps() {
  const [allowed, setAllowed] = useState<Allowed>();
  const look = useCallback(() => void gps.look().then(setAllowed, () => {}), []);
  useEffect(() => {
    look();
    const watching = AppState.addEventListener('change', (now) => now === 'active' && look());
    return () => watching.remove();
  }, []);
  const turn = async (on: boolean) => {
    feel.tick();
    if (on && allowed === 'ask') return setAllowed(await gps.ask());
    openPhoneSettings();
  };
  return { allowed, turn };
}
