import type { Shape } from './icons';
import type { Tempo } from './route';
import { color } from './theme';

type Kind = { name: string; shape: Shape; tint: string; km?: true; outdoor?: true; tempo?: Tempo };

/** The ids are stored: never rename one */
export const ACTIVITIES: Record<string, Kind> = {
  outdoor_run: { name: 'Outdoor run', shape: 'run', tint: color.orange, km: true, outdoor: true },
  indoor_run: { name: 'Indoor run', shape: 'run', tint: color.orange, km: true },
  outdoor_walk: { name: 'Outdoor walk', shape: 'walk', tint: color.green, km: true, outdoor: true },
  indoor_walk: { name: 'Indoor walk', shape: 'walk', tint: color.green, km: true },
  outdoor_cycle: { name: 'Outdoor cycle', shape: 'bike', tint: color.cyan, km: true, outdoor: true, tempo: 'speed' },
  indoor_cycle: { name: 'Indoor cycle', shape: 'bike', tint: color.cyan, km: true, tempo: 'speed' },
  strength: { name: 'Strength', shape: 'lift', tint: color.violet },
  workout: { name: 'Workouts', shape: 'flame', tint: color.red },
  track_run: { name: 'Track run', shape: 'run', tint: color.orange, km: true, outdoor: true },
  trail_run: { name: 'Trail run', shape: 'run', tint: color.orange, km: true, outdoor: true },
  trail: { name: 'Trail', shape: 'mountain', tint: color.green, km: true, outdoor: true },
  mountain_hike: { name: 'Mountain hike', shape: 'mountain', tint: color.green, km: true, outdoor: true },
  stairs: { name: 'Stair climbing', shape: 'stairs', tint: color.yellow },
  pool_swim: { name: 'Pool swim', shape: 'swim', tint: color.blue, km: true, tempo: 'swim' },
  open_swim: { name: 'Open water swim', shape: 'swim', tint: color.blue, km: true, outdoor: true, tempo: 'swim' },
  skipping: { name: 'Skipping', shape: 'flame', tint: color.orange },
  yoga: { name: 'Yoga', shape: 'stretch', tint: color.purple },
  pilates: { name: 'Pilates', shape: 'stretch', tint: color.purple },
  tennis: { name: 'Tennis', shape: 'racket', tint: color.yellow },
  table_tennis: { name: 'Table tennis', shape: 'racket', tint: color.yellow },
  badminton: { name: 'Badminton', shape: 'racket', tint: color.yellow },
  ice_skating: { name: 'Ice skating', shape: 'skate', tint: color.cyan, km: true, tempo: 'speed' },
  skating: { name: 'Skating', shape: 'skate', tint: color.cyan, km: true, outdoor: true, tempo: 'speed' },
  skateboarding: { name: 'Skateboarding', shape: 'skate', tint: color.cyan, km: true, outdoor: true, tempo: 'speed' },
};
export const FIRST_EIGHT = Object.keys(ACTIVITIES).slice(0, 8);

/** The watch's own numbers. What is not here counts as a workout. */
const FROM_WATCH: Record<number, string> = {
  1: 'outdoor_run', 2: 'outdoor_walk', 3: 'outdoor_cycle', 4: 'mountain_hike', 5: 'indoor_run', 6: 'pool_swim',
  7: 'indoor_cycle', 8: 'open_swim', 11: 'trail_run', 13: 'indoor_walk', 14: 'trail', 21: 'skipping',
  128: 'table_tennis', 129: 'badminton', 130: 'tennis', 137: 'yoga', 138: 'pilates', 140: 'strength',
  141: 'indoor_cycle', 163: 'skating', 177: 'stairs', 203: 'ice_skating', 209: 'skateboarding',
};
export const activityFromWatch = (kind: number | null) => FROM_WATCH[kind ?? 0] ?? 'workout';

export const span = (minutes: number) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
