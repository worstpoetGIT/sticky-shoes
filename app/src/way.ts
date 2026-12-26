// Where the phone goes while a session runs. On Android way.android.ts takes the place of this file.
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { Fix } from './core';
import { log } from './log';

const TASK = 'session';
let tell: (fixes: Fix[]) => boolean = () => false;
/** `told` answers whether a session runs. If not, there is nothing to measure. */
export const onWay = (told: typeof tell) => void (tell = told);

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error) return log(`✗ GPS: ${error.message}`);
  const fixes = (data?.locations ?? []).map(({ coords, timestamp }) => ({
    lat: coords.latitude,
    lon: coords.longitude,
    altitude: (coords.altitudeAccuracy ?? -1) > 0 ? coords.altitude : null,
    accuracy: coords.accuracy ?? -1,
    time: timestamp / 1000,
  }));
  if (!tell(fixes)) await stopWay().catch(() => {});
});

export const startWay = () =>
  Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.ActivityType.Fitness,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
  });
export const stopWay = () => Location.stopLocationUpdatesAsync(TASK);
/** iOS keeps nothing for later: it starts the app for every place */
export const missedWay = (): Fix[] => [];
