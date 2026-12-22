// The Rust core, see core/src/ffi.rs
import { requireNativeModule } from 'expo';

export type GoalName = 'steps' | 'move' | 'exercise' | 'stand';

export type CoreEvent =
  | { is: 'confirm' | 'ready' | 'synced' | 'goals_done' }
  | { is: 'key'; key: string }
  | { is: 'totals'; steps: number; calories: number; distance: number; raw: string }
  | { is: 'samples'; samples: Sample[] }
  | { is: 'rings'; supported: boolean; capabilities: string }
  | { is: 'goal_answer'; goal: GoalName; code: number | null }
  | { is: 'watch_goal'; goal: GoalName; value: number }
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
  | { do: 'sync'; from: number; to: number }
  | { do: 'goals'; goals: Partial<Record<GoalName, number>>; now: number };

const native = requireNativeModule<{ call(request: string): string }>('StickyCore');

function ask<T>(request: object): T {
  const answer = JSON.parse(native.call(JSON.stringify(request)));
  if (answer.error) throw new Error(`Core: ${answer.error}`);
  return answer;
}

export const core = (request: Request) => ask<Output>(request);
export const newDeviceId = () => ask<{ id: string }>({ do: 'device_id' }).id;
