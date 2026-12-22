// The Rust core, see core/src/ffi.rs
import { NativeModule, requireNativeModule } from 'expo';
import type { Heart, RoutePoint } from './route';

export type GoalName = 'steps' | 'move' | 'exercise' | 'stand';

export type CoreEvent =
  | { is: 'confirm' | 'ready' | 'synced' | 'goals_done' }
  | { is: 'key'; key: string }
  | { is: 'totals'; steps: number; calories: number; distance: number; raw: string }
  | { is: 'samples'; samples: Sample[] }
  | { is: 'rings'; supported: boolean; capabilities: string }
  | { is: 'goal_answer'; goal: GoalName; code: number | null }
  | { is: 'watch_goal'; goal: GoalName; value: number }
  | { is: 'nights'; nights: WatchNight[] }
  | { is: 'battery'; level: number }
  | { is: 'workout'; workout: WatchWorkout }
  | { is: 'workouts_done' }
  | { is: 'skipped'; what: string; why: string }
  | { is: 'app_answer'; code: number | null }
  | { is: 'app_said'; text: string }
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
};
export type WatchWorkout = {
  start: number;
  end: number;
  kind: number | null;
  seconds: number | null;
  calories: number | null;
  distance: number | null;
  heart: Heart | null;
  route: RoutePoint[];
  /** The watch has a route, but it could not be read this time */
  route_missing: boolean;
};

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
  | { do: 'sync' | 'sleep'; from: number; to: number }
  /** `known`: when the workouts began that need not be read again */
  | { do: 'workouts'; from: number; to: number; known: number[] }
  | { do: 'ping_app' }
  | { do: 'tell_app'; message: string }
  | { do: 'goals'; goals: Partial<Record<GoalName, number>>; now: number };

declare class StickyCore extends NativeModule<{ wake: (event: { why: string }) => void }> {
  call(request: string): string;
  stayAwake(): Promise<void>;
  maySleep(): Promise<void>;
  wakeIn(watch: string, seconds: number): Promise<void>;
  cancelWake(): Promise<void>;
}
const native = requireNativeModule<StickyCore>('StickyCore');

/** After the app is closed iOS gives it about 30 more seconds, but only when asked */
export const stayAwake = () => native.stayAwake();
export const maySleep = () => native.maySleep();

/** iOS wakes the app when it reaches the watch, but not before this many seconds. See Alarm.swift. */
export const wakeIn = (watch: string, seconds: number) => native.wakeIn(watch, seconds);
export const cancelWake = () => native.cancelWake();
export const onWake = (tell: (why: string) => void) => native.addListener('wake', ({ why }) => tell(why));

function ask<T>(request: object): T {
  const answer = JSON.parse(native.call(JSON.stringify(request)));
  if (answer.error) throw new Error(`Core: ${answer.error}`);
  return answer;
}

export const core = (request: Request) => ask<Output>(request);
export const newDeviceId = () => ask<{ id: string }>({ do: 'device_id' }).id;
