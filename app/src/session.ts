// A session that the phone records: the clock, the way you go, pause and stop, in the app and on the lock screen.
// The counting itself is in core/src/trip.rs.
import * as Location from 'expo-location';
import { Pedometer } from 'expo-sensors';
import * as TaskManager from 'expo-task-manager';
import { useSyncExternalStore } from 'react';
import { ACTIVITIES } from './activities';
import { live, onLiveTap, trip, tripPath, tripSaved, type TripStatus } from './core';
import { myRoutes, saveSession } from './data';
import { note, noted } from './db';
import { feel } from './haptics';
import { log } from './log';
import type { RoutePoint } from './route';
import { edges, around } from './area';
import { tripStreets, tripView } from './core';
import { freshStyle } from './mapStyle';
import { duration, tempo } from './route';
import { AppState } from 'react-native';
import { onMap } from './watch';
import { Directory, File, Paths } from 'expo-file-system';
import type { Plan } from './places';

const TASK = 'session';
const KEPT = 'session';
/** Seconds between writing it down, in case the app is closed, and between changes of the card */
const KEEP = 15;
const TELL = 5;

export type Session = {
  type: string;
  started: number;
  plan?: Plan;
  status: TripStatus;
  /** Where the phone is now, [longitude, latitude] */
  here?: [number, number];
  /** The way so far, a new part after every pause */
  path: [number, number][][];
  /** Why the way is not being measured */
  problem?: string;
};

let session: Session | null = null;
let kept = 0;
let told = 0;
const listeners = new Set<() => void>();
const set = (next: Session | null) => {
  session = next;
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useSession = () => useSyncExternalStore(subscribe, () => session);

const seconds = () => Date.now() / 1000;
const quietly = (work: Promise<unknown>, what: string) => void work.catch((error) => log(`✗ ${what}: ${error}`));

/** SF Symbols for the lock screen, by the shape of our own icons */
const SYMBOLS: Record<string, string> = {
  run: 'figure.run', walk: 'figure.walk', bike: 'figure.outdoor.cycle', lift: 'figure.strengthtraining.traditional', flame: 'flame.fill',
  mountain: 'figure.hiking', stairs: 'figure.stairs', swim: 'figure.pool.swim', stretch: 'figure.yoga', racket: 'figure.tennis', skate: 'figure.skating',
};

/** Metres a second nobody reaches in this sport */
const fastest = (type: string) => (ACTIVITIES[type].tempo === 'speed' ? 25 : 9);

const card = ({ status, type }: Session) => ({
  paused: status.paused,
  clockFrom: status.clock_from,
  seconds: status.seconds,
  metres: ACTIVITIES[type].outdoor ? status.metres : null,
  toGo: status.to_go,
});

function keep(always = false) {
  if (!session || (!always && seconds() - kept < KEEP)) return;
  kept = seconds();
  const { type, started, plan } = session;
  note(KEPT, JSON.stringify({ type, started, plan, trip: tripSaved() }));
}

function tellCard(always = false) {
  if (!session || (!always && seconds() - told < TELL)) return;
  told = seconds();
  quietly(live.update(card(session)), 'Lock screen');
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  if (error) return log(`✗ GPS: ${error.message}`);
  if (!session) return void Location.stopLocationUpdatesAsync(TASK).catch(() => {});
  if (!data?.locations.length) return;
  answerTaps();
  if (!session) return;
  const fixes = data.locations.map(({ coords, timestamp }) => ({
    lat: coords.latitude,
    lon: coords.longitude,
    altitude: (coords.altitudeAccuracy ?? -1) > 0 ? coords.altitude : null,
    accuracy: coords.accuracy ?? -1,
    time: timestamp / 1000,
  }));
  const status = trip({ do: 'trip_fixes', fixes, now: seconds() });
  const last = data.locations[data.locations.length - 1].coords;
  set({ ...session, status, here: [last.longitude, last.latitude], path: pathNow(), problem: undefined });
  void loadStreets(last.latitude, last.longitude);
  keep();
  tellCard();
});

/** The streets around, for the map on the watch. Each piece of the map is asked for once in a session. */
const asked = new Set<string>();
async function loadStreets(lat: number, lon: number) {
  const { west, north, east, south } = edges(around(lat, lon, 0.45));
  for (let x = west; x <= east; x++) {
    for (let y = north; y <= south; y++) {
      const name = `${x}-${y}`;
      if (asked.has(name)) continue;
      asked.add(name);
      try {
        const { tiles } = await freshStyle();
        const folder = new Directory(Paths.cache, 'session-map');
        if (!folder.exists) folder.create();
        const url = tiles.replace('{z}', '14').replace('{x}', String(x)).replace('{y}', String(y));
        const file = await File.downloadFileAsync(url, new File(folder, name), { idempotent: true });
        if (session) tripStreets(x, y, decodeURI(file.uri.replace('file://', '')));
        file.delete();
      } catch (error) {
        log(`✗ Streets for the watch: ${error}`);
        // Without internet for a moment: once more later
        setTimeout(() => asked.delete(name), 60_000);
      }
    }
  }
}

const MOST_ROUTES = 4;
/** The newest of My routes, to start one from the watch */
const routeList = () =>
  JSON.stringify({ t: 'routes', e: myRoutes().slice(0, MOST_ROUTES).map(({ id, plan: { to, way, km, own } }) => [id, `${to}${own ? '' : { one: '', back: ' and back', loop: ' loop' }[way]}`.slice(0, 26), km.toFixed(1)]) });

/** Whether GPS may be turned on while the app sleeps: then a run can begin on the watch alone */
export async function startsAlone(ask = false): Promise<boolean> {
  if (ask) await Location.requestForegroundPermissionsAsync();
  const { granted } = await (ask ? Location.requestBackgroundPermissionsAsync() : Location.getBackgroundPermissionsAsync());
  note('always', granted ? '1' : '0');
  return granted;
}

/** For our app on the watch. Short names, because the message has to stay small: its other side is map.js there. */
onMap(({ do: tapped, r, k }) => {
  if (tapped === 'pause') pause();
  else if (tapped === 'resume') resume();
  else if (tapped === 'stop') stop();
  else if (tapped === 'list' && !session) return routeList();
  else if (tapped === 'go' && !session) {
    // A sleeping app may only turn GPS on with this permission. It is known from the last time the app was open.
    if (AppState.currentState !== 'active' && noted('always') !== '1') return JSON.stringify({ t: 'no', m: 'Set Location to Always on the iPhone' });
    const plan = myRoutes().find(({ id }) => id === r)?.plan;
    if (r && !plan) return routeList();
    begin(k === 'walk' ? 'outdoor_walk' : 'outdoor_run', plan && { ...plan, heights: undefined });
    log('Started from the watch');
  }
  if (!session || !ACTIVITIES[session.type].outdoor) return null;
  const { type } = session;
  const status = trip({ do: 'trip_status', now: seconds() });
  const { waiting, way, streets, turn, planned } = tripView();
  const km = status.metres / 1000;
  const fast = km > 0.05 ? tempo(ACTIVITIES[type].tempo ?? 'pace', km, status.seconds) : null;
  return JSON.stringify({
    t: 'nav',
    p: way,
    r: streets,
    ...(turn && { k: turn }),
    ...(waiting && { w: 1 }),
    ...(planned === false && { b: 1 }),
    ...(status.off_trail && { o: 1 }),
    ...(status.paused && { z: 1 }),
    d: `${km.toFixed(2)} km`,
    a: fast ? `${fast.value}${fast.unit === 'km/h' ? ' km/h' : ' /km'}` : '',
    c: duration(status.seconds),
    g: status.to_go === null ? '' : `${(status.to_go / 1000).toFixed(1)} km left`,
  });
});

const pathNow = () => tripPath().parts.map((part) => part.map(([lat, lon]) => [lon, lat] as [number, number]));

async function follow() {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error('Location is off for Sticky Shoes. Turn it on in the settings of your iPhone.');
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.BestForNavigation,
    activityType: Location.ActivityType.Fitness,
    distanceInterval: 0,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: { notificationTitle: 'Sticky Shoes', notificationBody: 'Your session is running', killServiceOnDestroy: false },
  });
}

const fail = (error: unknown) => {
  log(`✗ GPS: ${error}`);
  if (session) set({ ...session, problem: error instanceof Error ? error.message : 'GPS does not work right now.' });
};

export function begin(type: string, plan?: Plan) {
  if (session) return;
  const started = seconds();
  asked.clear();
  const status = trip({ do: 'trip_start', plan: plan?.line ?? [], fastest: fastest(type), now: started });
  set({ type, started, plan, status, path: [] });
  keep(true);
  log(`Session started: ${type}${plan ? `, planned ${plan.km.toFixed(1)} km` : ''}`);
  const { name, shape, outdoor } = ACTIVITIES[type];
  live.commands(); // taps from before
  quietly(live.start(name, SYMBOLS[shape] ?? 'figure.walk', card(session!)), 'Lock screen');
  if (outdoor) follow().catch(fail);
  else quietly(Pedometer.requestPermissionsAsync(), 'Steps');
}

export function pause(at = seconds()) {
  if (!session || session.status.paused) return;
  set({ ...session, status: trip({ do: 'trip_pause', now: at }), path: pathNow() });
  keep(true);
  tellCard(true);
}

export function resume(at = seconds()) {
  if (!session?.status.paused) return;
  set({ ...session, status: trip({ do: 'trip_resume', now: at }) });
  keep(true);
  tellCard(true);
}

/** Saves it, and gives back its id. Null when it was too short to be one. */
export function stop(at = seconds()): string | null {
  if (!session) return null;
  const { type, started, plan } = session;
  if (!session.status.paused) trip({ do: 'trip_pause', now: at });
  const status = trip({ do: 'trip_status', now: at });
  const { spans, parts } = tripPath();
  const points: RoutePoint[] = parts.flat().map(([lat, lon, high, time]) => [lat, lon, high, time]);
  trip({ do: 'trip_end' });
  note(KEPT, '');
  set(null);
  quietly(live.end(), 'Lock screen');
  if (ACTIVITIES[type].outdoor) quietly(Location.stopLocationUpdatesAsync(TASK), 'GPS');
  feel.done();
  log(`Session stopped: ${Math.round(status.seconds)} s, ${Math.round(status.metres)} m, ${points.length} points`);
  if (status.seconds < 10) return null;
  const whole = spans.map(([from, end]) => [from, end ?? at] as [number, number]);
  const id = saveSession({ type, started, ended: at, seconds: status.seconds, metres: status.metres, spans: whole, points, planned: plan?.km });
  quietly(countSteps(id, whole), 'Steps');
  return id;
}

/** The phone remembers the steps of the last days, so the pauses can be left out exactly */
async function countSteps(id: string, spans: [number, number][]) {
  if (!(await Pedometer.isAvailableAsync())) return;
  const counts = await Promise.all(spans.map(([from, end]) => Pedometer.getStepCountAsync(new Date(from * 1000), new Date(end * 1000))));
  const steps = counts.reduce((total, { steps }) => total + steps, 0);
  if (steps) saveSession({ id, steps });
}

/** What was tapped on the lock screen, at the time it was tapped */
export function answerTaps() {
  for (const { do: what, at } of live.commands()) {
    log(`Lock screen: ${what}`);
    if (what === 'pause') pause(at);
    else if (what === 'resume') resume(at);
    else if (what === 'stop') stop(at);
  }
}

/** Goes on with a session that was running when the app was closed */
function goOn() {
  const text = noted(KEPT);
  if (text && !session) {
    try {
      const { type, started, plan, trip: saved } = JSON.parse(text);
      const status = trip({ do: 'trip_load', saved, now: seconds() });
      set({ type, started, plan, status, path: pathNow() });
      log('Going on with the session that was running');
      if (ACTIVITIES[type].outdoor) follow().catch(fail);
    } catch (error) {
      note(KEPT, '');
      log(`✗ The running session could not be read: ${error}`);
    }
  }
  answerTaps();
}

onLiveTap(answerTaps);
goOn();
void startsAlone().catch(() => {});
AppState.addEventListener('change', (now) => now === 'active' && void startsAlone().catch(() => {}));
