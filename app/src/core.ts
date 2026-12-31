// The Rust core, see core/src/ffi.rs
import type { HealthEntry, HealthKind } from './health';
import type { Walked } from './phoneDay';
import type { Lead } from './lead';
import type { NativeModule } from 'expo';
import { native } from './native';
import type { Heart, RoutePoint } from './route';
import type { Weather } from './sky';

export type GoalName = 'steps' | 'move' | 'exercise' | 'stand';

export type CoreEvent =
  | { is: 'confirm' | 'ready' | 'synced' | 'goals_done' }
  | { is: 'key'; key: string }
  | { is: 'totals'; steps: number; calories: number; distance: number; raw: string }
  | { is: 'samples'; samples: Sample[] }
  | { is: 'rings'; supported: boolean; capabilities: string }
  | { is: 'goal_answer'; goal: GoalName; code: number | null }
  | { is: 'person_answer'; code: number | null }
  | { is: 'watch_goal'; goal: GoalName; value: number }
  | { is: 'nights'; nights: WatchNight[] }
  /** Unix time in seconds, and 1 to 99 */
  | { is: 'stress'; scores: [number, number][] }
  | { is: 'battery'; level: number }
  | { is: 'workout'; workout: WatchWorkout }
  | { is: 'workouts_done' }
  | { is: 'skipped'; what: string; why: string }
  | { is: 'app_answer'; code: number | null }
  | { is: 'app_said'; text: string }
  /** On its way to the watch, then being installed by it. In percent. */
  | { is: 'app_progress'; sending: boolean; percent: number }
  | { is: 'apps'; apps: WatchApp[] }
  | { is: 'apps_done'; problem: string | null }
  /** The watch wants to know the weather */
  | { is: 'weather_asked' }
  | { is: 'weather_done'; problem: string | null }
  /** Its answer to ringing, or being quiet again. Null: silence. */
  | { is: 'find_answer'; ring: boolean; code: number | null }
  /** Someone stopped the ringing on the watch */
  | { is: 'watch_found' }
  | { is: 'phone_wanted'; looking: boolean }
  /** The watch's answer to turning its message about reached goals on or off. Null: silence. */
  | { is: 'alert_answer'; on: boolean; code: number | null }
  /** The same was changed on the watch */
  | { is: 'watch_alert'; on: boolean }
  /** The watch's answers to turning "Raise to wake" off and on again. Null: silence. */
  | { is: 'raise_set'; off: number | null; on: number | null }
  | { is: 'maps'; maps: { id: string; version: number }[] }
  | { is: 'maps_done'; problem: string | null }
  | { is: 'faces'; faces: WatchFace[] }
  | { is: 'faces_done'; problem: string | null }
  /** While the heart is listened to: beats so far, and beats a minute lately */
  | { is: 'beats'; count: number; rate: number | null }
  /** The watch was told to measure stress by itself, or not to. `sure`: it said yes. */
  | { is: 'stress_set'; on: boolean; sure: boolean; problem: string | null }
  /** Time in seconds, state, how pleasant and how stirred up */
  | { is: 'moods'; list: [number, number, number | null, number | null][]; done: boolean }
  /** Interruptions in the breathing while asleep: Unix time in seconds, and the watch's level from 1 to 4 */
  | { is: 'breathing'; list: [number, number][]; done: boolean }
  | { is: 'stress_score'; score: number | null; problem: string | null }
  | { is: 'stress_answer'; part: 'emotions' | 'stress'; code: number | null }
  | { is: 'stress_kept'; code: number | null }
  /** The music page of the watch: it wants to know what plays, or a button was pressed */
  | { is: 'music_asked' }
  | { is: 'music_pressed'; button: string | null; volume: number | null }
  | { is: 'other'; service: number; command: number; body: string }
  | { is: 'failed'; why: string };

// A field the watch did not record is null: missing is not zero
export type Sample = {
  time: number;
  steps: number | null;
  calories: number | null;
  distance: number | null;
  heart: number | null;
  spo2: number | null;
  resting: number | null;
};

/** Times in seconds. Stages are [kind, minutes]: 1 light, 2 REM, 3 deep, 4 awake, 5 nap */
export type WatchNight = {
  start: number;
  end: number;
  stages: [number, number][];
  score: number | null;
  heart: number | null;
  oxygen: number | null;
  breaths: number | null;
  hrv: number | null;
  /** From where to where it usually is for you, as the watch learned it. Not there: read before build 21. */
  ranges?: { [what in 'heart' | 'oxygen' | 'breaths' | 'hrv']: [low: number, high: number] | null };
};
export type WatchWorkout = {
  start: number;
  end: number;
  kind: number | null;
  seconds: number | null;
  calories: number | null;
  distance: number | null;
  heart: Heart | null;
  /** Beats a minute, evenly over the whole of it */
  beats: number[];
  load: number | null;
  /** Minutes */
  recovery: number | null;
  steps: number | null;
  route: RoutePoint[];
  /** The watch has a route, but it could not be read this time */
  route_missing: boolean;
};

/** In centimetres, kilos and years. The watch needs them for metres and calories. */
export type Wearer = { height: number; weight: number; age: number; born: number; female: boolean };

export type WatchFace = { id: string; version: string; name: string; current: boolean; factory: boolean };
/** Volume from 0 to `loudest`. `source` is who told it. */
export type Playing = { title: string; artist: string; playing: boolean; volume: number; loudest: number; source: string };

export type WatchApp = { package: string; name: string; version: string };

export type Output = { frames: string[]; events: CoreEvent[]; timeout: number | null };

type Request =
  | {
      do: 'start';
      device_id: string;
      account_id: string;
      watch_name: string;
      key: string | null;
      now: number;
      utc_offset: number;
      max_write: number;
    }
  | { do: 'receive'; bytes: string }
  | { do: 'timeout' }
  | { do: 'sync' | 'sleep' | 'stress' | 'moods' | 'breathing'; from: number; to: number }
  /** `known`: when the workouts began that need not be read again */
  | { do: 'workouts'; from: number; to: number; known: number[] }
  | { do: 'apps' }
  /** `file` is a signed .bin in base64 */
  | { do: 'install'; file: string }
  | { do: 'remove_app'; package: string }
  | { do: 'faces' | 'listen' | 'stress_score' | 'listen_stop' | 'stress_off' | 'stress_keep' }
  | { do: 'listen'; country?: string; site?: number }
  | { do: 'stress_on'; now: number }
  | { do: 'show_face'; id: string; version: string }
  /** See `line` and `heights` of a plan */
  /** `id`: a number, as text because it is too large for JavaScript. `country`: two letters. */
  | { do: 'raise_to_wake' | 'phone_found' }
  | { do: 'weather'; weather: Weather }
  /** Where the phone is: the watch finds the satellites sooner */
  | { do: 'position'; lat: number; lon: number; now: number }
  | { do: 'find_watch'; ring: boolean }
  | { do: 'alert'; on: boolean; now: number }
  | { do: 'maps'; country?: string }
  | { do: 'remove_map'; id: string; country?: string }
  | ({ do: 'music' } & Omit<Playing, 'source'>)
  | { do: 'tell_app'; message: string }
  | ({ do: 'person' } & Wearer)
  | { do: 'goals'; goals: Partial<Record<GoalName, number>>; now: number };

/** How a session stands. Times are in seconds since 1970, see core/src/trip.rs. */
export type TripStatus = {
  seconds: number;
  metres: number;
  paused: boolean;
  clock_from: number;
  along: number | null;
  to_go: number | null;
  off_trail: boolean;
};
export type Fix = { lat: number; lon: number; altitude: number | null; accuracy: number; time: number };
type TripRequest =
  | { do: 'trip_start'; plan: [number, number][]; fastest: number; now: number }
  | { do: 'trip_load'; saved: unknown; now: number }
  | { do: 'trip_fixes'; fixes: Fix[]; now: number }
  | { do: 'trip_pause' | 'trip_resume' | 'trip_status' | 'trip_end'; now?: number };
type TripPath = { spans: [number, number | null][]; parts: RoutePoint[][] };

/** The card on the lock screen, see Live.swift */
type Card = { paused: boolean; clockFrom: number; seconds: number; metres: number | null; toGo: number | null; guide: string | null; sign: string | null };
export type Tap = { do: 'pause' | 'resume' | 'stop'; at: number };
type Address = { name: string; area: string; lat: number; lon: number };

/** `page`: what it is about. `time` in seconds since 1970. */
type PlannedNotice = { id: string; page: string; title: string; body: string; time: number };

/** What the phone itself has planned, and whether it would show them only silently */
export type Waiting = { list: { title: string; time: number }[]; quiet: boolean };

export declare class StickyCore extends NativeModule<{ wake: (event: { why: string }) => void; live: () => void; drink: () => void; music: () => void; notice: () => void; opening: () => void }> {
  call(request: string): string;
  stayAwake(): Promise<void>;
  maySleep(): Promise<void>;
  keepScreenOn(on: boolean): Promise<void>;
  wakeIn(watch: string, seconds: number): Promise<void>;
  cancelWake(): Promise<void>;
  refreshIn(seconds: number): Promise<void>;
  /** The figures of the wrap, see Clips.swift. Only on the iPhone so far. */
  bundled?(name: string): string | null;
  clipOpen(name: string, loops: boolean): number;
  /** Addresses of pictures for Skia.Image.MakeImageFromNativeBuffer. Whoever takes one gives it back with Skia.NativeBuffer.Release. */
  clipTake(id: number, most: number): number[];
  clipClose(id: number): void;
  stepsCounted(from: number, to: number): Promise<{ steps: number; metres: number; minutes: Walked[] }>;
  liveStart(name: string, symbol: string, card: Card): Promise<void>;
  liveUpdate(card: Card): Promise<void>;
  liveEnd(): Promise<void>;
  liveAllowed(): boolean;
  liveCommands(): Tap[];
  widgetShow(shown: string | null, took: string[], kinds: string[]): boolean;
  widgetDrawn(): number | null;
  widgetTaps(): { key: string; id: string; ml: number; time: number; gone: boolean }[];
  findPlaces(typed: string, near: [number, number] | null): Promise<Address[]>;
  musicNow(): Promise<Playing>;
  musicPress(button: string): Promise<string>;
  musicVolume(level: number): Promise<string>;
  musicAllowed(): boolean;
  musicAllow(): Promise<boolean>;
  ring(): Promise<string>;
  quiet(): Promise<void>;
  smaller(address: string, longest: number): Promise<string>;
  openingOn(): Promise<boolean>;
  openingReady(): Promise<void>;
  openingSkip(): Promise<void>;
  noticesAllowed(): Promise<'yes' | 'ask' | 'no'>;
  noticesAllow(): Promise<boolean>;
  noticesPlan(list: PlannedNotice[]): Promise<void>;
  noticesWaiting(): Promise<Waiting>;
  noticeTest(title: string, body: string, seconds: number): Promise<void>;
  noticeTapped(): string | null;
  noticesSkipped(): string[];
  noticesSaved(days: string[]): void;
  /** Apple Health, or Health Connect on Android. See health.ts. */
  healthAvailable(): boolean;
  /** Asks for it. False: nothing of it was allowed. */
  healthAllow(): Promise<boolean>;
  /** `version` grows with every time: what is new takes the place of what is old */
  healthWrite(entries: HealthEntry[], version: number): Promise<void>;
  healthRemove(gone: { id: string; kind: HealthKind }[]): Promise<void>;
}

/** After the app is closed iOS gives it about 30 more seconds, but only when asked */
export const stayAwake = () => native.stayAwake();
export const maySleep = () => native.maySleep();

export const keepScreenOn = (on: boolean) => native.keepScreenOn(on);

/** iOS wakes the app when it reaches the watch, but not before this many seconds. See Alarm.swift. */
export const wakeIn = (watch: string, seconds: number) => native.wakeIn(watch, seconds);
export const cancelWake = () => native.cancelWake();
/** Without a watch: some time after this many seconds, when the phone thinks it is a good moment */
export const refreshIn = (seconds: number) => native.refreshIn(seconds);
/** What the phone itself counted, in seconds since 1970. See Steps.swift. */
export const stepsCounted = (from: number, to: number) => native.stepsCounted(from, to);
export const onWake = (tell: (why: string) => void) => native.addListener('wake', ({ why }) => tell(why));

function ask<T>(request: object): T {
  const answer = JSON.parse(native.call(JSON.stringify(request)));
  if (answer.error) throw new Error(`Core: ${answer.error}`);
  return answer;
}

export const core = (request: Request) => ask<Output>(request);
/** Throws when the file is not a signed watch app */
export const readPackage = (file: string) => ask<{ package: string; version: string }>({ do: 'package', file });
export const newDeviceId = () => ask<{ id: string }>({ do: 'device_id' }).id;

export const trip = (request: TripRequest) => ask<TripStatus>(request);
export const tripSaved = () => ask<{ saved: unknown }>({ do: 'trip_save' }).saved;
export const tripPath = () => ask<TripPath>({ do: 'trip_path' });

/** Which way to go along the plan, see core/src/lead.rs */
export const tripLead = () => ask<Lead>({ do: 'trip_lead' });

export const live = {
  start: (name: string, symbol: string, card: Card) => native.liveStart(name, symbol, card),
  update: (card: Card) => native.liveUpdate(card),
  end: () => native.liveEnd(),
  commands: () => native.liveCommands(),
  allowed: () => native.liveAllowed(),
};
export const onLiveTap = (tell: () => void) => native.addListener('live', tell);
/** See WidgetStore.swift */
export const widgets = {
  /** `kinds`: the widgets to draw again */
  show: (shown: object | null, took: string[], kinds: string[]) => native.widgetShow(shown && JSON.stringify(shown), took, kinds),
  /** Null: none. See air/widget.ts */
  /** ml on the water widget, null before it was ever drawn */
  drawn: () => native.widgetDrawn(),
  taps: () => native.widgetTaps(),
};
export const onWidgetDrink = (tell: () => void) => native.addListener('drink', tell);

export const findAddresses = (typed: string, near: [number, number] | null) => native.findPlaces(typed, near);

/** What plays on the iPhone, see Music.swift */
export const music = {
  now: () => native.musicNow(),
  /** Both answer with who was asked, for the log */
  press: (button: string) => native.musicPress(button),
  volume: (level: number) => native.musicVolume(level),
  /** Only Apple Music needs it */
  allowed: () => native.musicAllowed(),
  allow: () => native.musicAllow(),
};
/** For when the watch looks for this phone, see Ringer.swift */
export const ringer = {
  /** Answers with what happened, for the log */
  ring: () => native.ring(),
  quiet: () => native.quiet(),
};
/** A photo as a small JPEG in base64, upright and without where and when it was taken, see Smaller.swift and Smaller.kt */
export const smaller = (address: string, longest: number) => native.smaller(address, longest);
/** The film while the app starts, see Opening.swift and Opening.kt. It goes once it has ended and the app behind it is ready. */
export const opening = {
  on: () => native.openingOn(),
  ready: () => native.openingReady(),
  skip: () => native.openingSkip(),
  onOver: (tell: () => void) => native.addListener('opening', tell),
};
export const onMusic = (tell: () => void) => native.addListener('music', tell);

/** Notifications of the phone, see Notices.swift */
export const notices = {
  allowed: () => native.noticesAllowed(),
  allow: () => native.noticesAllow(),
  /** Takes the place of all that were planned before */
  plan: (list: PlannedNotice[]) => native.noticesPlan(list),
  waiting: () => native.noticesWaiting(),
  test: (title: string, body: string, seconds: number) => native.noticeTest(title, body, seconds),
  /** Gym days with a tap on "Not today". Off the list only once they are saved. */
  skipped: () => native.noticesSkipped(),
  saved: (days: string[]) => native.noticesSaved(days),
  /** What the notification that was tapped is about, once */
  tapped: () => native.noticeTapped(),
};
export const onNotice = (tell: () => void) => native.addListener('notice', tell);
