import { useSyncExternalStore } from 'react';
import { BleManager, State, type Characteristic, type Device, type Subscription } from 'react-native-ble-plx';
import { dayId, dayStart, daysToRead, wearerOf } from './calc';
import { countryOf } from './country';
import { stressWord } from './training';
import { core, keepScreenOn, maySleep, ringer, stayAwake, music, onMusic, type CoreEvent, type GoalName, type Output, type Sample, type WatchApp, type WatchFace } from './core';
import { completeSessions, getData, knownWorkouts, minutesOf, reload, saveDay, saveDrinks, saveMoods, saveNights, saveStress, saveWorkout, todaysGoals } from './data';
import { note, noted } from './db';
import { feel } from './haptics';
import { log } from './log';
import { accountId, deviceId, isAccountId, saveWatchKey, watchKey } from './store';
import { take } from './widgets';
import type { Weather } from './sky';
import { lastSpot, weatherNow } from './weather';
import { isSame, read as readDrinks, talk } from './wrist';

const SERVICE = 'FE86';
const WRITE = 'FE01';
const NOTIFY = 'FE02';
const SEARCH_SECONDS = 15;

type Phase = 'off' | 'connecting' | 'busy';
/** As last seen, and how what was asked last has ended. While `going`, see `message` of the state. */
type Asked<T> = { list: T[] | null; going: boolean; message: string; failed: boolean };
type WatchState = {
  phase: Phase;
  /** Only connecting again or passing on water, by itself: nothing to show as a sync */
  silent: boolean;
  message: string;
  battery: number | null;
  syncedAt: Date | null;
  /** Why the water on the watch and here may differ, or empty */
  water: string;
  apps: Asked<WatchApp>;
  faces: Asked<WatchFace>;
  /** The numbers of the maps on the watch, see mapId */
  maps: Asked<string>;
  /** Bringing the weather to the watch */
  sky: { going: boolean; message: string; failed: boolean };
  /** Finding the watch. `ringing`: it does now, as far as we know. */
  find: { ringing: boolean; going: boolean; message: string; failed: boolean };
  /** The watch looks for this phone */
  wanted: boolean;
  /** Whether the watch tells when a goal is reached, as last set. Null: never set here. */
  alert: { on: boolean | null; going: boolean; message: string; failed: boolean };
  /** Turning "Raise to wake" off and on */
  raise: { going: boolean; message: string; failed: boolean };
  /** Bringing a planned route to the watch. `name`: which one. */
  route: { going: boolean; message: string; failed: boolean; name: string };
  /** Whether the watch measures stress by itself, as far as we know. `left`: seconds of listening to the heart. */
  rest: { on: boolean; going: boolean; message: string; failed: boolean; left: number | null; rate: number | null };
};

let state: WatchState = {
  silent: false,
  phase: 'off',
  message: 'Not connected',
  battery: noted('battery') ? Number(noted('battery')) : null,
  syncedAt: noted('synced_at') ? new Date(Number(noted('synced_at'))) : null,
  water: '',
  apps: { list: JSON.parse(noted('watch_apps') ?? 'null'), going: false, message: '', failed: false },
  faces: { list: JSON.parse(noted('watch_faces') ?? 'null'), going: false, message: '', failed: false },
  maps: { list: JSON.parse(noted('watch_maps') ?? 'null'), going: false, message: '', failed: false },
  sky: { going: false, message: '', failed: false },
  find: { ringing: false, going: false, message: '', failed: false },
  wanted: false,
  alert: { on: noted('watch_alert') === null ? null : noted('watch_alert') === '1', going: false, message: '', failed: false },
  raise: { going: false, message: '', failed: false },
  route: { going: false, message: '', failed: false, name: '' },
  rest: { on: noted('stress_on') === '1', going: false, message: '', failed: false, left: null, rate: null },
};
const listeners = new Set<() => void>();
const set = (change: Partial<WatchState>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useWatch = () => useSyncExternalStore(subscribe, () => state);

let made: BleManager | undefined;
/** Not before it is needed: this asks for Bluetooth, and not everybody has a watch */
// With the name iOS starts the app again when the watch says something, also after it has cleared the app from memory
const manager = () =>
  (made ??= new BleManager({
    restoreStateIdentifier: 'watch',
    restoreStateFunction: (kept) => kept?.connectedPeripherals.length && log('iOS kept the connection to the watch'),
  }));
// Raised on every connect and release, so that late callbacks of an old connection are ignored
let attempt = 0;
let device: Device | null = null;
let subscriptions: Subscription[] = [];
let writes: Promise<unknown> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
let writeLimit = 182;
let withResponse = false;

const seconds = (time = Date.now()) => Math.floor(time / 1000);
const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

const DAY = 86_400;
/** How far the first sync looks for days the watch kept from before */
const FIRST_LOOK = 45;
/** Less than the time between two syncs, see auto.ts */
const FRESH = 19 * 60_000;
const DUE = 20 * 60_000;
/** Not at every word of the watch when reading fails */
const NUDGE = 10 * 60_000;

/** Once nothing is going on with the watch anymore */
const free = () =>
  new Promise<void>((done) => {
    if (state.phase === 'off') return done();
    const leave = subscribe(() => {
      if (state.phase !== 'off') return;
      leave();
      done();
    });
  });

/** Without a tap, so without buzzing. Only with a watch that was paired before. False when it did not work. */
export async function syncQuietly(what: 'all' | 'water' = 'all') {
  // With the connection lost it has to come back, map or not
  if (showsMap() && linked) return true;
  if (!isAccountId(await accountId()) || !(await watchKey())) return true;
  // One that is going may be past the water already
  if (what === 'water') await free();
  const before = state.syncedAt;
  if (state.phase === 'off') onlyWater = what === 'water';
  const mine = onlyWater;
  if (mine) set({ water: '' });
  const [reused, tried] = [linked, attempt];
  await connectAndSync(true);
  await free();
  // A connection that was kept may have died without a word
  if (reused && !linked && attempt !== tried) {
    await connectAndSync(true);
    await free();
  }
  return mine ? linked && state.water === '' : state.syncedAt !== before;
}

let quiet = false;
/** After a drink in the app: nothing else is exchanged, so that it takes only seconds */
let onlyWater = false;

type Errand = {
  about: 'apps' | 'faces' | 'rest' | 'route' | 'maps' | 'raise' | 'alert' | 'sky' | 'find';
  request:
    | { do: 'apps' | 'faces' | 'listen' | 'stress_off' | 'raise_to_wake' }
    | { do: 'install'; file: string }
    | { do: 'remove_app'; package: string }
    | { do: 'show_face'; id: string; version: string }
    | { do: 'weather'; weather: Weather }
    | { do: 'find_watch'; ring: boolean }
    | { do: 'alert'; on: boolean; now: number }
    | { do: 'course'; name: string; line: [number, number][]; heights: [number, number][] }
    | { do: 'maps' | 'remove_map' | 'send_map'; id: string; path: string; country?: string };
  start: string;
  done: string;
  /** Only the score of this minute is wanted */
  measure?: true;
  stopped?: true;
};
/** Something to do with the apps or faces on the watch, instead of syncing */
let errand: Errand | null = null;
export const isErrand = () => errand !== null;

function go(next: Errand) {
  if (state.phase !== 'off') return;
  errand = next;
  set({ [next.about]: { ...state[next.about], going: true, message: '', failed: false } });
  void keepScreenOn(true).catch(() => {});
  onlyWater = false;
  void connectAndSync(false);
}
export const listApps = () => go({ about: 'apps', request: { do: 'apps' }, start: 'Looking which apps are on your watch…', done: '' });
export const installApp = (file: string, name: string) =>
  go({ about: 'apps', request: { do: 'install', file }, start: `Getting ready to send ${name}…`, done: `${name} is on your watch.` });
export const removeApp = (app: WatchApp) =>
  go({ about: 'apps', request: { do: 'remove_app', package: app.package }, start: `Removing ${app.name || app.package}…`, done: `${app.name || app.package} is gone from your watch.` });

export const listFaces = () => go({ about: 'faces', request: { do: 'faces' }, start: 'Looking which faces are on your watch…', done: '' });
export const showFace = ({ id, version }: WatchFace, name: string) =>
  go({ about: 'faces', request: { do: 'show_face', id, version }, start: `Changing to ${name}…`, done: `Your watch shows ${name}.` });

export const sendWeather = (weather: Weather) =>
  go({ about: 'sky', request: { do: 'weather', weather }, start: 'Sending the weather…', done: `The weather of ${weather.place} is on your watch.` });

export const ringWatch = (ring: boolean) =>
  go({ about: 'find', request: { do: 'find_watch', ring }, start: ring ? 'Reaching your watch…' : 'Telling the watch…', done: ring ? 'Your watch rings now.' : 'Your watch is quiet again.' });

/** The phone was found: it is quiet, and the watch stops looking */
export function phoneFound() {
  set({ wanted: false });
  void ringer.quiet().catch(() => {});
  if (linked || state.phase !== 'off') run(() => core({ do: 'phone_found' }));
}

async function phoneWanted(looking: boolean) {
  set({ wanted: looking });
  if (!looking) return void ringer.quiet().catch(() => {});
  // iOS gives a sleeping app a few seconds, which is enough to begin
  void stayAwake().catch(() => {});
  try {
    log(`⌚ Looks for this phone: ${await ringer.ring()}`);
  } catch (error) {
    log(`✗ Ringing: ${reason(error)}`);
  } finally {
    void maySleep().catch(() => {});
  }
}

/** Where the phone is, so that the watch finds the satellites sooner. Not the place chosen for the weather: that may be far away. */
async function tellPosition() {
  const mine = attempt;
  const spot = await lastSpot();
  if (!spot || mine !== attempt) return;
  run(() => core({ do: 'position', lat: spot.lat, lon: spot.lon, now: seconds() }));
  log('Told the watch where it is, for a faster GPS start');
}

/** After everything was read, or in between because the watch asked for it */
let onlyWeather = false;
let weatherAt = 0;
async function bringWeather() {
  const mine = attempt;
  set({ phase: 'busy', message: 'Sending the weather…' });
  let weather: Weather | null = null;
  try {
    await tellPosition();
    weather = await weatherNow();
  } catch (error) {
    log(`✗ Weather: ${reason(error)}`);
  }
  if (mine !== attempt) return;
  if (!weather) return weatherOver();
  weatherAt = Date.now();
  const send = weather;
  run(() => core({ do: 'weather', weather: send }));
}
function weatherOver() {
  if (!onlyWeather) return sendGoals();
  onlyWeather = false;
  finish();
}
/** The watch asks again and again: every ten minutes is enough */
function weatherWanted() {
  if (!linked || showsMap() || state.phase !== 'off' || Date.now() - weatherAt < 10 * 60_000) return;
  weatherAt = Date.now();
  linked = false;
  quiet = true;
  onlyWeather = true;
  set({ silent: true });
  void bringWeather();
}

function keepAlert(on: boolean) {
  note('watch_alert', on ? '1' : '0');
  set({ alert: { ...state.alert, on } });
}
/** Whether the watch tells when a goal is reached */
export const setAlert = (on: boolean) =>
  go({ about: 'alert', request: { do: 'alert', on, now: seconds() }, start: 'Telling the watch…', done: `Turned ${on ? 'on' : 'off'} on your watch.` });

/** For a watch that stays on its always-on display although "Raise to show watch face" is chosen */
export const repairRaise = () =>
  go({ about: 'raise', request: { do: 'raise_to_wake' }, start: 'Turning Raise to wake off and on…', done: 'Your watch took it. Lower your arm, wait for the always-on display, and raise it.' });

const country = () => countryOf(Intl.DateTimeFormat().resolvedOptions().locale)?.country;
export const listMaps = () =>
  go({ about: 'maps', request: { do: 'maps', id: '', path: '', country: country() }, start: 'Looking which maps are on your watch…', done: '' });
/** `path`: a file made by `streets` in core.ts */
export const sendMap = (id: string, path: string, name: string) =>
  go({ about: 'maps', request: { do: 'send_map', id, path, country: country() }, start: `Getting ready to send ${name}…`, done: `${name} is on your watch.` });
export const removeWatchMap = (id: string, name: string) =>
  go({ about: 'maps', request: { do: 'remove_map', id, path: '', country: country() }, start: `Removing ${name}…`, done: `${name} is gone from your watch.` });

/** The watch keeps it under Routes, and shows the way during a workout */
export function sendRoute(name: string, { line, heights = [] }: { line: [number, number][]; heights?: [number, number][] }) {
  if (state.phase !== 'off') return;
  set({ route: { ...state.route, name } });
  go({ about: 'route', request: { do: 'course', name, line, heights }, start: 'Offering the route to your watch…', done: 'The route is on your watch.' });
}

/** Seconds of heartbeats that the watch wants to know before it measures stress by itself */
export const LISTEN = 60;
let listening: ReturnType<typeof setInterval> | undefined;

export const startStress = () => {
  const where = countryOf(Intl.DateTimeFormat().resolvedOptions().locale);
  log(`Country for the watch: ${where ? `${where.country}, part ${where.site}` : 'not known'}`);
  return go({ about: 'rest', request: { do: 'listen', ...where }, start: 'Waiting for your heartbeat…', done: 'Your watch measures your stress from now on.' });
};
/** A minute of heartbeats, and the score that our app makes of them */
export const measureStress = () =>
  go({ about: 'rest', request: { do: 'listen' }, measure: true, start: 'Waiting for your heartbeat…', done: '' });
export const stopStress = () =>
  go({ about: 'rest', request: { do: 'stress_off' }, start: 'Telling the watch…', done: 'Your watch does not measure your stress any more.' });
/** The watch stops measuring, and nothing is turned on */
export const giveUpListening = () => {
  if (errand?.request.do !== 'listen') return;
  errand.stopped = true;
  run(() => core({ do: 'listen_stop' }));
};

function quietListening() {
  clearInterval(listening);
  listening = undefined;
  set({ rest: { ...state.rest, left: null, rate: null } });
}

/** Counts from the first beat on: the sensor needs a moment */
function heard(rate: number | null) {
  if (errand?.about !== 'rest') return;
  if (listening !== undefined) return set({ rest: { ...state.rest, rate } });
  const end = Date.now() + LISTEN * 1000;
  set({ message: 'Listening to your heart…', rest: { ...state.rest, left: LISTEN, rate } });
  listening = setInterval(() => {
    const left = Math.ceil((end - Date.now()) / 1000);
    if (left > 0) return set({ rest: { ...state.rest, left } });
    quietListening();
    if (errand?.measure) return run(() => core({ do: 'stress_score' }));
    set({ message: 'Telling the watch…' });
    run(() => core({ do: 'stress_on', now: seconds() }));
  }, 500);
}

/** The end of an errand, good or bad */
function errandOver(message: string, failed: boolean) {
  if (!errand) return;
  const { about } = errand;
  errand = null;
  if (listening !== undefined) quietListening();
  set({ [about]: { ...state[about], going: false, message, failed } });
  void keepScreenOn(false).catch(() => {});
}

/** Connects, reads what is new, sends changed goals, and stays connected, so that the water app can reach the phone. */
export async function syncWatch() {
  if (state.silent) await free();
  if (state.phase !== 'off') return;
  onlyWater = false;
  void connectAndSync(false);
}

async function connectAndSync(byItself: boolean) {
  if (state.phase !== 'off') return;
  quiet = byItself;
  set({ silent: byItself && onlyWater && !errand });
  if (linked) {
    linked = false;
    const same = attempt;
    set({ phase: 'connecting', message: 'Looking for the watch…' });
    const there = await device?.isConnected().catch(() => false);
    if (same !== attempt) return;
    if (there) return begin();
    letGo();
  }
  const mine = ++attempt;
  const current = () => mine === attempt;
  set({ phase: 'connecting', message: 'Looking for the watch…' });
  try {
    const account = await accountId();
    if (!current()) return;
    if (!isAccountId(account)) return stop('Add your Huawei account ID in Settings first.', true);
    await bluetoothOn();
    const last = await lastWatch();
    if (!current()) return void last?.cancelConnection().catch(() => {});
    // Out of reach: iOS says when it is back, see comeBack in auto.ts. Searching would only be in the way.
    if (!last && byItself && noted('watch')) return stop('The watch is not in reach', true);
    const connected = last ?? (await searchAndConnect(current));
    if (!connected) return;
    if (!current()) {
      connected.cancelConnection().catch(() => {}); // released in the meantime
      return;
    }
    device = connected;
    note('watch', connected.id);
    subscriptions.push(
      device.onDisconnected((error) => {
        if (current()) lost(`The watch disconnected${error ? `: ${error.message}` : ''}`);
      }),
    );
    await device.discoverAllServicesAndCharacteristics();
    const writer = (await device.characteristicsForService(SERVICE)).find((item) => is(item, WRITE));
    if (!writer) throw new Error('This device has no Huawei channel.');
    withResponse = writer.isWritableWithResponse;
    writeLimit = Math.max(20, (device.mtu || 185) - 3);
    log(`Channel open, ${writeLimit} bytes per write, ${withResponse ? 'with' : 'without'} response`);

    subscriptions.push(
      device.monitorCharacteristicForService(SERVICE, NOTIFY, (error, item) => {
        if (!current()) return;
        if (error) return log(`Listening stopped: ${error.message}`);
        if (!item?.value) return;
        run(() => core({ do: 'receive', bytes: item.value! }));
        const now = Date.now();
        if (!linked || now - Number(noted('synced_at') ?? 0) < DUE || now - nudgedAt < NUDGE) return;
        nudgedAt = now;
        tellAuto('awake');
      }),
    );
    await new Promise((done) => setTimeout(done, 800)); // the library does not say when listening has begun
    const [id, key] = [await deviceId(), await watchKey()];
    if (!current()) return;
    log(key ? 'Using the saved pairing' : 'Pairing for the first time');
    set({ message: key ? 'Unlocking the watch…' : 'Pairing. Look at your watch.' });
    const start = {
      do: 'start' as const,
      device_id: id,
      account_id: account,
      watch_name: connected.name ?? 'HUAWEI WATCH',
      key,
      now: seconds(),
      utc_offset: -new Date().getTimezoneOffset() * 60,
      max_write: writeLimit,
    };
    run(() => core(start));
  } catch (error) {
    if (current()) stop(reason(error), true);
  }
}

/** The watch is unlocked and has nothing to do */
function begin() {
  if (errand) {
    const { request, start } = errand;
    set({ phase: 'busy', message: start });
    return run(() => core(request));
  }
  if (onlyWater) return bringWaterTogether();
  // First: what the watch counts from now on depends on it
  const wearer = wearerOf(getData().settings.profile, new Date().getFullYear());
  const telling = JSON.stringify(wearer);
  if (wearer && telling !== toldWearer && noted('silent_wearer') !== `${dayId(new Date())} ${telling}`) {
    toldWearer = telling;
    return run(() => core({ do: 'person', ...wearer }));
  }
  plan();
  return readNext();
}

/** Told on every connection: another app may have said something else in between */
let toldWearer = '';

type Piece = { day: string; from: number; to: number; full: boolean };
let pieces: Piece[] = [];
let totals: { steps: number; calories: number; distance: number } | null = null;
let watered = false;

/** See daysToRead */
function plan() {
  reload(); // it may be a new day since the last look
  watered = false;
  const { today, days } = getData();
  const last = minutesOf(today).at(-1)?.[0] ?? 0;
  const read = noted('synced_at');
  pieces = daysToRead(today, days, read && dayId(new Date(Number(read))), FIRST_LOOK)
    .map((day) =>
      day === today
        ? { day, from: seconds(dayStart(day).getTime()) + Math.max(0, last - 10) * 60, to: seconds(), full: false }
        : { day, from: seconds(dayStart(day).getTime()), to: seconds(dayStart(day, 1).getTime()) - 1, full: true },
    );
}

function readNext() {
  const piece = pieces[0];
  // Right after today: iOS gives a closed app too little time for everything
  if (!watered && !(piece && !piece.full)) {
    watered = true;
    return bringWaterTogether();
  }
  if (!piece) return readSleep();
  const name = dayStart(piece.day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  set({ phase: 'busy', message: piece.full ? `Reading ${name}…` : 'Reading today…' });
  run(() => core({ do: 'sync', from: piece.from, to: piece.to }));
}

/** From the start of yesterday, or from the last time when that is longer ago. Everything before is saved. */
const since = (key: string) =>
  noted(key) ? Math.min(Number(noted(key)), seconds(dayStart(getData().today, -1).getTime())) : seconds() - FIRST_LOOK * DAY;

function readSleep() {
  set({ message: 'Reading your sleep…' });
  run(() => core({ do: 'sleep', from: since('sleep_read'), to: seconds() }));
}

/** A watch that has none stays silent for seconds, so it is asked only once an hour */
const hour = () => `${dayId(new Date())} ${new Date().getHours()}`;
function readStress() {
  if (noted('no_stress') === hour()) return readMoods();
  set({ message: 'Reading your stress…' });
  run(() => core({ do: 'stress', from: since('stress_read'), to: seconds() }));
}

function readMoods() {
  if (noted('no_moods') === hour()) return readWorkouts();
  set({ message: 'Reading your mood…' });
  run(() => core({ do: 'moods', from: since('moods_read'), to: seconds() }));
}

function readWorkouts() {
  set({ message: 'Reading your workouts…' });
  // Those read before build 5 lack the training load
  const from = noted('loads_read') ? since('workouts_read') : seconds() - FIRST_LOOK * DAY;
  run(() => core({ do: 'workouts', from, to: seconds(), known: knownWorkouts() }));
}

/** What a running session answers when our app on the watch asks for its map. Null: none is running. See session.ts. */
export type MapAsk = { do?: 'pause' | 'resume' | 'stop' | 'list' | 'go'; /** Which route of the list, none for a run without one */ r?: string; k?: 'run' | 'walk' };
let mapOf: (ask: MapAsk) => string | null = () => null;
export const onMap = (answer: typeof mapOf) => void (mapOf = answer);
/** When the watch last showed it. Meanwhile there is no sync by itself: the map would stand still. */
let mapAt = 0;
const showsMap = () => Date.now() - mapAt < 15_000;
const WORDS = ['pause', 'resume', 'stop', 'list', 'go'];
/** Null when it is about something else */
function mapAsk(text: string): MapAsk | null {
  if (!text.startsWith('{"t":"map"')) return null;
  try {
    const { do: what, r, k } = JSON.parse(text);
    return { ...(WORDS.includes(what) && { do: what }), ...(typeof r === 'string' && { r }), k: k === 'walk' ? 'walk' : 'run' };
  } catch {
    return {};
  }
}
function tellMap(ask: MapAsk = {}, asked = false) {
  const text = mapOf(ask);
  if (!text && !asked) return;
  if (text && ask.do !== 'list') mapAt = Date.now();
  if (linked && state.phase === 'off') run(() => core({ do: 'tell_app', message: text ?? '{"t":"end"}' }));
}

let talking: ReturnType<typeof talk> | null = null;
/** Connected with nothing to do: whatever the watch says now is heard, also while iOS has the app asleep */
let linked = false;
export const isLinked = () => linked;
/** When the app on the watch last spoke. It says nothing when it closes. */
let spokeAt = 0;
/** It spoke while something else was going on */
let unanswered = false;
export const isAppOpen = () => Date.now() - spokeAt < 2 * 60_000;

let linkedAt = 0;
let nudgedAt = 0;
/** A connection that ends sooner is one the watch does not want to keep: then no connecting again and again */
const WANTED = 5 * 60_000;

type Said = 'water' | 'gone' | 'dropped' | 'awake';
let tellAuto = (_: Said) => {};
/**
 * `water`: the watch brought its drinks by itself.  `gone`: the connection that was kept is lost.
 * `dropped`: the same, soon after connecting.
 * `awake`: it said something, which wakes a sleeping app, and it was not read for a while.
 */
export const onWatch = (tell: (what: Said) => void) => void (tellAuto = tell);


function waterNow() {
  const { today, water, settings } = getData();
  return { day: today, goal: settings.water, bottle: settings.bottle, drinks: water.filter((drink) => drink.day === today) };
}

/** Everything was read a moment ago, so opening the app again needs no new sync */
export function isFresh() {
  const ago = Date.now() - Number(noted('synced_at') ?? 0);
  // Not with a build that has to look at everything once more
  return ago >= 0 && ago < FRESH && dayId(new Date(Date.now() - ago)) === dayId(new Date()) && !!noted('loads_read');
}

function waterDone(problem: string) {
  talking = null;
  set({ water: problem });
  if (onlyWater) finish();
  else readNext();
}

/** `heard`: what the app on the watch just said, when it began */
function bringWaterTogether(heard?: string) {
  const brought = !!heard && !!readDrinks(heard)?.e.length;
  // Nothing is ever sent to an app that is closed
  if (!isAppOpen()) return waterDone('');
  unanswered = false;
  set({ phase: 'busy', message: 'Syncing water…' });
  talking = talk({
    tell: (message) => run(() => core({ do: 'tell_app', message })),
    save: saveDrinks,
    today: waterNow,
    done: (problem, closed) => {
      log(problem ? `✗ Water: ${problem}` : closed ? 'Water: the app on the watch is closed' : '✓ Water is the same on both');
      if (closed) spokeAt = 0;
      waterDone(problem);
      if (brought && !problem) tellAuto('water');
    },
  });
  if (heard) talking.heard(heard);
  else talking.start();
}

/** At once after a drink here, when the app on the watch is open. Not connected: that is for a sync. */
export function pushWater() {
  if (!isAppOpen()) return;
  if (state.phase !== 'off') return void (unanswered = true);
  if (!linked) return;
  linked = false;
  quiet = true;
  onlyWater = true;
  set({ silent: true });
  bringWaterTogether();
}

function finish() {
  if (unanswered && isAppOpen()) {
    onlyWater = true;
    return bringWaterTogether();
  }
  settled();
  pieces = [];
  totals = null;
  linked = true;
  linkedAt = Date.now();
  log('Done, staying connected');
  set({ phase: 'off', message: 'Synced' });
  if (!quiet) feel.done();
}

/** The connection broke. When nothing was going on that is no problem to show, only one to repair. */
function lost(why: string) {
  if (!linked) return stop(why, true);
  log(why);
  letGo();
  tellAuto(Date.now() - linkedAt > WANTED ? 'gone' : 'dropped');
}

const sentGoals = (): Partial<Record<GoalName, number>> => JSON.parse(noted('sent_goals') ?? '{}');

/** Goals the watch stayed silent about, as this one does: tried again tomorrow, not at every sync */
const silentGoals = (): { day?: string; goals?: Partial<Record<GoalName, number>> } => JSON.parse(noted('silent_goals') ?? '{}');

/** Last, because every silent goal costs seconds, and a closed app has few of them. All that was read is safe by now. */
function sendGoals() {
  const now = new Date();
  note('synced_at', String(now.getTime()));
  set({ syncedAt: now });
  const silent = silentGoals();
  const sent = { ...sentGoals(), ...(silent.day === dayId(now) && silent.goals) };
  const goals = Object.fromEntries(
    Object.entries(todaysGoals()).filter(([name, value]) => value > 0 && sent[name as GoalName] !== value),
  );
  if (!Object.keys(goals).length) return finish();
  log(`Sending goals ${JSON.stringify(goals)}`);
  asked = goals;
  set({ phase: 'busy', message: 'Sending your goals…' });
  run(() => core({ do: 'goals', goals, now: seconds() }));
}
let asked: Partial<Record<GoalName, number>> = {};

let told = -1;
function tellProgress(sending: boolean, percent: number) {
  const message = sending ? `Sending, ${percent}%` : errand?.about === 'maps' ? 'The watch is reading the map…' : `The watch is installing it, ${percent}%`;
  set({ message });
  const step = Math.floor(percent / 10) + (sending ? 0 : 100);
  if (step !== told) log(message);
  told = step;
}

/** When the music page of the watch last asked or was used. It does not say when it closes. */
let musicAt = 0;
let toldMusic = '';
const MUSIC_PAGE = 10 * 60_000;

/** `answer`: the watch waits for it, so also when nothing has changed */
async function tellMusic(answer: boolean) {
  const mine = attempt;
  if (answer) musicAt = Date.now();
  try {
    const { source, ...now } = await music.now();
    if (mine !== attempt || !device) return;
    const told = JSON.stringify(now);
    if (!answer && told === toldMusic) return;
    toldMusic = told;
    // Not the title: the log may be sent to someone
    log(`♪ ${now.playing ? 'Playing' : 'Paused'}, volume ${now.volume}, from: ${source}`);
    run(() => core({ do: 'music', ...now }));
  } catch (error) {
    log(`✗ Music: ${reason(error)}`);
  }
}

async function pressMusic(button: string | null, volume: number | null) {
  musicAt = Date.now();
  try {
    if (button) log(`♪ ${button}: ${await music.press(button)}`);
    if (volume !== null) log(`♪ volume ${volume}: ${await music.volume(volume)}`);
  } catch (error) {
    log(`✗ Music: ${reason(error)}`);
  }
  // The player needs a moment, and the next song sometimes a longer one
  setTimeout(() => void tellMusic(true), 300);
  setTimeout(() => void tellMusic(false), 1500);
}
onMusic(() => Date.now() - musicAt < MUSIC_PAGE && void tellMusic(false));

/** Let go of the watch. */
export const release = () => stop('Not connected', false);

function letGo() {
  attempt++;
  onlyWeather = false;
  if (state.wanted) void phoneWanted(false);
  if (state.find.ringing) set({ find: { ...state.find, ringing: false } });
  toldWearer = '';
  linked = false;
  spokeAt = 0;
  unanswered = false;
  settled();
  talking?.stop();
  talking = null;
  pieces = [];
  totals = null;
  made?.stopDeviceScan().catch(() => {});
  subscriptions.forEach((subscription) => subscription.remove());
  subscriptions = [];
  device?.cancelConnection().catch(() => {});
  device = null;
  writes = Promise.resolve();
}

function stop(message: string, failed: boolean) {
  letGo();
  errandOver(message, failed);
  log(failed ? `✗ ${message}` : 'Released the watch');
  // Not back in reach yet is no failed sync
  set({ phase: 'off', message: state.silent ? 'Not connected' : message });
  if (failed && !quiet) feel.failed();
}

async function bluetoothOn() {
  const now = await manager().state();
  if (now === State.PoweredOn) return;
  await new Promise<void>((done, fail) => {
    const give = setTimeout(() => finish(new Error('Bluetooth is off or not allowed for this app.')), 5000);
    const watching = manager().onStateChange((next) => next === State.PoweredOn && finish(), true);
    function finish(error?: Error) {
      clearTimeout(give);
      watching.remove();
      if (error) fail(error);
      else done();
    }
  });
}

/** The watch of the last time, without searching: faster, and iOS does not let a closed app search */
async function lastWatch() {
  const id = noted('watch');
  const [known] = id ? await manager().devices([id]) : [];
  if (!known) return null;
  // Left over from before iOS cleared the app from memory. What was agreed with the watch is gone, so from the start.
  if (await known.isConnected().catch(() => false)) await known.cancelConnection().catch(() => {});
  log(`Connecting to ${known.name}, known from before`);
  return known.connect({ timeout: 8000 }).catch((error) => {
    log(`Not there: ${reason(error)}`);
    return null;
  });
}

async function searchAndConnect(current: () => boolean) {
  if (!current()) return null;
  const found = await findWatch(current);
  if (!current()) return null;
  set({ message: `Connecting to ${found.name}…` });
  log(`Connecting to ${found.name}`);
  return found.connect({ timeout: 15_000 });
}

const isHuawei = (item: Device) => /huawei/i.test(item.name ?? item.localName ?? '');

async function findWatch(current: () => boolean): Promise<Device> {
  // A paired watch may already be connected to the iPhone, and then it does not show up in a scan
  const connected = await manager().connectedDevices([SERVICE]);
  log(`${connected.length} Huawei device(s) already connected to the iPhone`);
  if (connected[0]) return connected[0];
  return new Promise((done, fail) => {
    const give = setTimeout(
      () => finish(undefined, new Error('No watch found. Is Huawei Health still holding it? Turn off its Bluetooth access, then try again.')),
      SEARCH_SECONDS * 1000,
    );
    manager()
      .startDeviceScan(null, null, (error, item) => {
        if (!current()) return clearTimeout(give);
        if (error) finish(undefined, error);
        else if (item && isHuawei(item)) finish(item);
      })
      .catch((error) => finish(undefined, error));
    function finish(found?: Device, error?: Error) {
      clearTimeout(give);
      manager().stopDeviceScan().catch(() => {});
      if (found) done(found);
      else fail(error);
    }
  });
}

const is = (item: Characteristic, short: string) => item.uuid.toUpperCase().includes(short);

/** Raised with every wait, so that one that was not begun yet can be called off */
let waiting = 0;

/** Give the core something, then do what it says. */
function run(step: () => Output) {
  try {
    const out = step();
    if (out.timeout !== null) {
      clearTimeout(timer);
      const turn = ++waiting;
      const { timeout } = out;
      const wait = () => {
        if (turn === waiting) timer = setTimeout(() => run(() => core({ do: 'timeout' })), timeout * 1000);
      };
      out.frames.forEach(write);
      // A piece of an app may take long to send: the watch can only answer after that
      if (errand) void writes.then(wait);
      else wait();
    } else out.frames.forEach(write);
    for (const event of out.events) {
      handle(event);
      if (event.is === 'failed') return;
    }
  } catch (error) {
    stop(reason(error), true);
  }
}

function write(frame: string) {
  const bytes = Uint8Array.from(atob(frame), (letter) => letter.charCodeAt(0));
  // Not the thousands of parts of an app: they would push everything else out of the log
  // Nor the confirmations to the open water app, several a second
  if (!(bytes[4] === 0x28 && bytes[5] === 0x06) && !(bytes[4] === 0x34 && linked) && (!errand || bytes[3] === 0)) log(`→ ${bytes.length} bytes${bytes[3] === 0 ? `, ${hex(bytes[4])}/${hex(bytes[5])}` : ', part'}`);
  const mine = attempt;
  for (let at = 0; at < bytes.length; at += writeLimit) {
    const part = btoa(String.fromCharCode(...bytes.subarray(at, at + writeLimit)));
    writes = writes
      .then(() => {
        if (mine !== attempt || !device) return;
        return withResponse
          ? device.writeCharacteristicWithResponseForService(SERVICE, WRITE, part)
          : device.writeCharacteristicWithoutResponseForService(SERVICE, WRITE, part);
      })
      .catch((error) => {
        if (mine === attempt) lost(`Writing failed: ${reason(error)}`);
      });
  }
}

/** Kept, so that it is still there when the app opens again */
function setBattery(battery: number) {
  note('battery', String(battery));
  set({ battery });
}

const hex = (byte: number) => byte.toString(16).padStart(2, '0').toUpperCase();

const UNITS: Record<GoalName, string> = { steps: 'steps', move: 'kcal', exercise: 'min', stand: 'h' };

/** The answer is there: no need to wait for it any more */
function settled() {
  waiting++;
  clearTimeout(timer);
}

function handle(event: CoreEvent) {
  switch (event.is) {
    case 'confirm':
      log('The watch may ask you to accept the pairing');
      return set({ message: 'Accept on your watch if it asks.' });
    case 'key':
      log('✓ Paired');
      saveWatchKey(event.key).catch((error) => log(`✗ Could not save the pairing: ${reason(error)}`));
      return;
    case 'rings':
      return log(`Ring goals ${event.supported ? 'supported' : 'NOT supported'}, capabilities ${event.capabilities}`);
    case 'ready':
      settled();
      log('✓ Ready');
      return begin();
    case 'totals':
      log(`Totals: ${event.steps} steps, ${event.calories} kcal, ${event.distance} m`);
      log(`Totals raw: ${event.raw}`);
      totals = { steps: event.steps, calories: event.calories, distance: event.distance };
      return;
    case 'samples': {
      const count = (has: (minute: Sample) => number | null) =>
        event.samples.filter((minute) => has(minute) !== null).length;
      log(
        `${event.samples.length} minutes: ${count((m) => m.steps)} with steps, ${count((m) => m.heart)} with heart rate, ${count((m) => m.calories)} with calories${event.samples.length ? `, from ${new Date(event.samples[0].time * 1000).toLocaleString('en-GB')}` : ''}`,
      );
      const piece = pieces[0];
      // A day that ended while reading: its totals are already those of the new day
      const own = piece && !piece.full && piece.day === dayId(new Date()) ? totals : null;
      if (piece) saveDay(piece.day, event.samples, own, piece.full);
      return;
    }
    case 'synced':
      settled();
      log(`✓ Read ${pieces[0]?.day}`);
      pieces.shift();
      return readNext();
    case 'goal_answer':
      if (event.code === null) {
        const [today, { day, goals }] = [dayId(new Date()), silentGoals()];
        note('silent_goals', JSON.stringify({ day: today, goals: { ...(day === today && goals), [event.goal]: asked[event.goal] } }));
      }
      if (event.code === 100_000) note('sent_goals', JSON.stringify({ ...sentGoals(), [event.goal]: asked[event.goal] }));
      return log(
        event.code === null
          ? `✗ ${event.goal}: no answer from the watch`
          : `${event.code === 100_000 ? '✓' : '✗'} ${event.goal}: the watch answered ${event.code}`,
      );
    case 'person_answer':
      settled();
      // Silence costs seconds, and a closed app has few of them: tried again tomorrow
      if (event.code === null) note('silent_wearer', `${dayId(new Date())} ${toldWearer}`);
      log(event.code === 100_000 ? '✓ The watch knows your height, weight, age and sex' : `✗ Height and weight: ${event.code === null ? 'no answer from the watch' : `the watch answered ${event.code}`}`);
      return begin();
    case 'goals_done':
      settled();
      return finish();
    case 'watch_goal':
      // The app decides: when it wants something else, it says so at the next sync
      note('sent_goals', JSON.stringify({ ...sentGoals(), [event.goal]: event.value }));
      return log(`⌚ Goal on the watch: ${event.goal} ${event.value} ${UNITS[event.goal]}`);
    case 'nights':
      settled();
      log(`✓ Sleep: ${event.nights.length} night(s)`);
      for (const { start, end, score, stages } of event.nights)
        log(`  ${new Date(start * 1000).toLocaleString('en-GB')} to ${new Date(end * 1000).toLocaleTimeString('en-GB')}, score ${score}, ${stages.length} stages`);
      saveNights(event.nights);
      if (event.nights.length) note('sleep_read', String(seconds()));
      return readStress();
    case 'stress':
      settled();
      log(`✓ Stress: ${event.scores.length} score(s)${event.scores.length ? `, the last ${event.scores.at(-1)![1]} at ${new Date(event.scores.at(-1)![0] * 1000).toLocaleString('en-GB')}` : ''}`);
      saveStress(event.scores);
      if (event.scores.length) {
        note('stress_read', String(seconds()));
        // It does, whoever turned it on
        if (seconds() - event.scores.at(-1)![0] < 3 * 3600 && !state.rest.on) {
          note('stress_on', '1');
          set({ rest: { ...state.rest, on: true, message: '', failed: false } });
        }
      }
      return readMoods();
    case 'moods':
      settled();
      log(`${event.done ? '✓' : '✗'} Moods: ${event.list.length}${event.done ? '' : ', then no answer from the watch'}`);
      for (const [time, ...numbers] of event.list.slice(-20)) log(`  ${new Date(time * 1000).toLocaleString('en-GB')}: ${numbers.join(', ')}`);
      saveMoods(event.list);
      if (event.list.length) note('moods_read', String(seconds()));
      if (!event.done) note('no_moods', hour());
      return readWorkouts();
    case 'workout': {
      const { route, beats, ...rest } = event.workout;
      // Not the places themselves: the log may be sent to someone
      log(`✓ Workout: ${JSON.stringify(rest)}, ${beats.length} heart rates, ${route.length} points, heights ${route.slice(0, 200).filter((_, at) => at % 40 === 0).map((point) => point[2])}`);
      return saveWorkout(event.workout);
    }
    case 'workouts_done':
      settled();
      log('✓ Workouts read');
      completeSessions();
      note('workouts_read', String(seconds()));
      note('loads_read', '1');
      return void bringWeather();
    case 'skipped':
      settled();
      log(`✗ No ${event.what}: ${event.why}`);
      if (event.what === 'sleep') return readStress();
      if (event.what !== 'stress') return void bringWeather();
      note('no_stress', hour());
      return readMoods();
    case 'app_answer':
      settled();
      if (!showsMap()) log(`⌚ Water app answered ${event.code}`);
      return talking?.answered(event.code);
    case 'app_said': {
      const first = !isAppOpen();
      spokeAt = Date.now();
      const map = mapAsk(event.text);
      if (map) {
        if (map.do) log(`⌚ Map: ${map.do}`);
        return tellMap(map, true);
      }
      take(); // tapped on the widget while iOS had this app asleep
      const told = readDrinks(event.text);
      const same = told && isSame(told, waterNow());
      if (first || !same) log(`⌚ Water app: ${event.text}`);
      if (same) return tellMap();
      if (talking) talking.heard(event.text);
      else if (linked) {
        linked = false;
        quiet = true;
        onlyWater = true;
        set({ silent: true });
        bringWaterTogether(event.text);
      } else {
        // Before its turn: kept here now, and confirmed when the water is brought together
        saveDrinks(told?.e ?? []);
        unanswered = true;
      }
      return;
    }
    case 'app_progress':
      return tellProgress(event.sending, event.percent);
    case 'apps':
      log(`⌚ Apps: ${event.apps.map((app) => `${app.name} ${app.version} (${app.package})`).join(', ') || 'none'}`);
      note('watch_apps', JSON.stringify(event.apps));
      return set({ apps: { ...state.apps, list: event.apps } });
    case 'apps_done': {
      const done = errand?.done ?? '';
      stop(event.problem ?? done, event.problem !== null);
      if (event.problem === null) {
        set({ message: 'Not connected' });
        feel.done();
      }
      return;
    }
    case 'faces':
      log(`⌚ Faces: ${event.faces.map((face) => `${face.name || face.id}${face.current ? ' (showing)' : ''}`).join(', ') || 'none'}`);
      note('watch_faces', JSON.stringify(event.faces));
      return set({ faces: { ...state.faces, list: event.faces } });
    case 'faces_done':
      errandOver(event.problem ?? errand?.done ?? '', event.problem !== null);
      if (event.problem !== null) {
        quiet = true;
        feel.failed();
      }
      return finish(); // and stays connected
    case 'weather_asked':
      return weatherWanted();
    case 'weather_done':
      settled();
      log(event.problem ? `✗ Weather: ${event.problem}` : '✓ The watch has the weather');
      if (errand?.about !== 'sky') return weatherOver();
      weatherAt = Date.now();
      errandOver(event.problem ?? errand.done, event.problem !== null);
      if (event.problem !== null) feel.failed();
      quiet = quiet || event.problem !== null;
      return finish(); // and stays connected
    case 'find_answer': {
      const { ring, code } = event;
      const refused = code !== null && code !== 100_000;
      log(`${code === 100_000 ? '✓' : '✗'} Ringing ${ring ? 'on' : 'off'}: ${code === null ? 'no answer from the watch' : `the watch answered ${code}`}`);
      set({ find: { ...state.find, ringing: ring && !refused } });
      errandOver(refused ? `Your watch did not take it (code ${code}).` : code === null ? 'Sent, but your watch did not confirm it. Listen for it.' : (errand?.done ?? ''), refused);
      if (refused) feel.failed();
      quiet = quiet || refused;
      return finish(); // and stays connected
    }
    case 'watch_found':
      log('⌚ Something about the ringing on the watch');
      return set({ find: { ...state.find, ringing: false, message: state.find.ringing ? 'Stopped on the watch.' : state.find.message } });
    case 'phone_wanted':
      return void phoneWanted(event.looking);
    case 'alert_answer': {
      const { on, code } = event;
      const refused = code !== null && code !== 100_000;
      log(`${code === 100_000 ? '✓' : '✗'} Message about reached goals ${on ? 'on' : 'off'}: ${code === null ? 'no answer from the watch' : `the watch answered ${code}`}`);
      if (!refused) keepAlert(on);
      errandOver(
        refused ? `Your watch did not take it (code ${code}).` : code === null ? 'Sent, but your watch did not confirm it. Look on the watch whether it changed.' : (errand?.done ?? ''),
        refused,
      );
      if (refused) feel.failed();
      quiet = quiet || refused;
      return finish(); // and stays connected
    }
    case 'watch_alert':
      keepAlert(event.on);
      return log(`⌚ Message about reached goals, set on the watch: ${event.on ? 'on' : 'off'}`);
    case 'raise_set': {
      const said = (code: number | null) => (code === null ? 'no answer' : `code ${code}`);
      const good = event.on === 100_000;
      log(`${good ? '✓' : '✗'} Raise to wake: off ${said(event.off)}, on ${said(event.on)}`);
      errandOver(good ? (errand?.done ?? '') : event.on === null ? 'Your watch did not answer to that.' : `Your watch did not take it (code ${event.on}).`, !good);
      if (!good) feel.failed();
      quiet = quiet || !good;
      return finish(); // and stays connected
    }
    case 'maps':
      log(`⌚ Maps: ${event.maps.length}`);
      note('watch_maps', JSON.stringify(event.maps.map((map) => map.id)));
      return set({ maps: { ...state.maps, list: event.maps.map((map) => map.id) } });
    case 'maps_done':
      log(`${event.problem ? '✗' : '✓'} Maps of the watch: ${event.problem ?? 'done'}`);
      errandOver(event.problem ?? errand?.done ?? '', event.problem !== null);
      if (event.problem !== null) {
        quiet = true;
        feel.failed();
      }
      return finish(); // and stays connected
    case 'course_done': {
      const { sure, problem } = event;
      log(`${problem ? '✗' : '✓'} Route for the watch: ${problem ?? (sure ? 'the watch has it' : 'sent, but not confirmed')}`);
      errandOver(problem ?? (sure ? errand?.done : null) ?? 'Sent, but your watch did not confirm it. Look whether it is there.', problem !== null);
      if (problem !== null) feel.failed();
      quiet = quiet || problem !== null;
      return finish(); // and stays connected
    }
    case 'beats':
      return heard(event.rate);
    case 'stress_answer':
      return log(`${event.code === 100_000 ? '✓' : '✗'} Switch for ${event.part}: ${event.code === null ? 'no answer' : `code ${event.code}`}`);
    case 'stress_score':
      log(`${event.score === null ? '✗' : '✓'} Stress measured now: ${event.score ?? event.problem}`);
      if (event.score === null) feel.failed();
      else {
        saveStress([[seconds(), event.score, 1]]);
        feel.done();
      }
      errandOver(event.score === null ? (event.problem ?? '') : `Your stress is ${event.score}: ${stressWord(event.score).toLowerCase()}.`, event.score === null);
      quiet = quiet || event.score === null;
      return finish(); // and stays connected
    case 'stress_set': {
      const { on, sure } = event;
      const stopped = errand?.stopped ? 'Stopped. Nothing was changed.' : null;
      // Newer watches refuse the old switch and still begin to measure: seen on a Watch Fit 4
      const refused = on && event.problem?.includes('(code ');
      if (refused) log(`✗ ${event.problem}`);
      const problem = stopped || refused ? null : event.problem;
      log(`${problem ? '✗' : '✓'} Measuring stress ${on ? 'on' : 'off'}: ${problem ?? (sure ? 'the watch agreed' : 'not certain')}`);
      if (problem === null && !stopped && !refused) {
        note('stress_on', on ? '1' : '0');
        if (on) note('no_stress', '');
        set({ rest: { ...state.rest, on } });
      }
      const unsure = refused
        ? state.rest.on
          ? 'Your watch already measures by itself. There is nothing to set up.'
          : 'Set up. Your watch does not confirm it: when a score shows up within an hour, it works.'
        : on && !sure ? 'It is on, but your watch did not confirm all of it. If a score shows up within an hour, it worked.' : null;
      errandOver(problem ?? stopped ?? unsure ?? errand?.done ?? '', problem !== null);
      if (problem !== null) feel.failed();
      quiet = quiet || problem !== null;
      return finish(); // and stays connected
    }
    case 'music_asked':
      return void tellMusic(true);
    case 'music_pressed':
      return void pressMusic(event.button, event.volume);
    case 'battery':
      log(`⌚ Battery ${event.level}%`);
      return setBattery(event.level);
    case 'other': {
      const battery = /22706F77657256616C7565223A((?:3\d)+)/.exec(event.body); // "powerValue":87
      if (battery) setBattery(Number(battery[1].replace(/3(\d)/g, '$1')));
      return log(`⌚ ${hex(event.service)}/${hex(event.command)} ${event.body}`);
    }
    case 'failed':
      return lost(event.why);
  }
}
