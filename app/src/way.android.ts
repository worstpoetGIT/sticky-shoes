// Where the phone goes while a session runs, see Track.kt: Android writes it down, and our app reads it when it can
import { AppState } from 'react-native';
import { notices, type Fix } from './core';
import { native } from './native.android';

/** With the screen off nobody looks: reading less often saves battery */
const SELDOM = 5000;
let read = 0;
let tell: (fixes: Fix[]) => boolean = () => false;
export const onWay = (told: typeof tell) => void (tell = told);

export const missedWay = (): Fix[] => native.trackTake().map(([lat, lon, altitude, accuracy, time]) => ({ lat, lon, altitude, accuracy, time }));

export async function startWay() {
  // The session is a notification, with Pause and Stop. Without it the way is measured all the same.
  await notices.allow().catch(() => false);
  await native.trackStart();
}
export const stopWay = () => native.trackStop();

native.addListener('fixes', () => {
  if (AppState.currentState !== 'active' && Date.now() - read < SELDOM) return;
  read = Date.now();
  if (!tell(missedWay())) void stopWay().catch(() => {});
});
