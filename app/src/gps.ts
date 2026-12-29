// Whether our app uses where the phone is. The phone has to allow it, and then our own switch turns it off and on at once, without a way
// through the settings of the phone.
import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { note, noted } from './db';
import { feel } from './haptics';
import { openPhoneSettings, PERMISSIONS, type Allowed } from './permissions';

const OFF = 'gps_off';
const isOff = () => noted(OFF) === 'yes';

/** `ask`: the phone may show its question */
export async function mayLocate(ask: boolean): Promise<boolean> {
  if (isOff()) return false;
  return (await (ask ? Location.requestForegroundPermissionsAsync() : Location.getForegroundPermissionsAsync())).granted;
}
/** What to do about it. `or`: another way, like ", or add a place by its name" */
export const whyNoGps = (or = '') =>
  isOff() ? `GPS is off. Turn it on in History, under Activities${or}.` : `Location is off for Sticky Shoes. Turn it on in the settings of your ${Platform.OS === 'ios' ? 'iPhone' : 'phone'}${or}.`;

const gps = PERMISSIONS.find(({ id }) => id === 'gps')!;
/** `busy`: a session is running and needs it */
export function useGps(busy: boolean) {
  const [allowed, setAllowed] = useState<Allowed>();
  const [off, setOff] = useState(isOff);
  const look = useCallback(() => {
    setOff(isOff());
    void gps.look().then(setAllowed, () => {});
  }, []);
  useEffect(() => {
    look();
    const watching = AppState.addEventListener('change', (now) => now === 'active' && look());
    return () => watching.remove();
  }, []);
  const on = allowed === 'yes' && !off;
  const keep = (next: boolean) => {
    note(OFF, next ? 'yes' : '');
    setOff(next);
  };
  const turn = async () => {
    if (on && busy) return Alert.alert('A session is running', 'It needs GPS. Stop the session first.');
    feel.done();
    if (on) return keep(true);
    keep(false);
    if (allowed === 'yes') return;
    const answer = allowed === 'ask' ? await gps.ask() : 'no';
    setAllowed(answer);
    // Only the phone itself can take back its own no
    if (allowed === 'no') openPhoneSettings();
  };
  return { on, known: allowed !== undefined, turn };
}
