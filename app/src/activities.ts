import type { Shape } from './icons';
import type { Tempo } from './route';
import { color } from './theme.ts';

type Kind = { name: string; shape: Shape; tint: string; km?: true; outdoor?: true; tempo?: Tempo;
  /** How many times as much as sitting still it costs, from the Compendium of Physical Activities */
  effort: number;
};

/** The ids are stored: never rename one */
export const ACTIVITIES: Record<string, Kind> = {
  outdoor_run: { name: 'Outdoor run', shape: 'run', tint: color.orange, km: true, outdoor: true, effort: 9.5 },
  indoor_run: { name: 'Indoor run', shape: 'run', tint: color.orange, km: true, effort: 9 },
  outdoor_walk: { name: 'Outdoor walk', shape: 'walk', tint: color.green, km: true, outdoor: true, effort: 3.5 },
  indoor_walk: { name: 'Indoor walk', shape: 'walk', tint: color.green, km: true, effort: 3.5 },
  outdoor_cycle: { name: 'Outdoor cycle', shape: 'bike', tint: color.cyan, km: true, outdoor: true, tempo: 'speed', effort: 7.5 },
  indoor_cycle: { name: 'Indoor cycle', shape: 'bike', tint: color.cyan, km: true, tempo: 'speed', effort: 7 },
  strength: { name: 'Strength', shape: 'lift', tint: color.violet, effort: 4 },
  workout: { name: 'Workouts', shape: 'flame', tint: color.red, effort: 5 },
  track_run: { name: 'Track run', shape: 'run', tint: color.orange, km: true, outdoor: true, effort: 9.5 },
  trail_run: { name: 'Trail run', shape: 'run', tint: color.orange, km: true, outdoor: true, effort: 10 },
  trail: { name: 'Trail', shape: 'mountain', tint: color.green, km: true, outdoor: true, effort: 5.5 },
  mountain_hike: { name: 'Mountain hike', shape: 'mountain', tint: color.green, km: true, outdoor: true, effort: 6.5 },
  stairs: { name: 'Stair climbing', shape: 'stairs', tint: color.yellow, effort: 8.5 },
  pool_swim: { name: 'Pool swim', shape: 'swim', tint: color.blue, km: true, tempo: 'swim', effort: 7 },
  open_swim: { name: 'Open water swim', shape: 'swim', tint: color.blue, km: true, outdoor: true, tempo: 'swim', effort: 7.5 },
  skipping: { name: 'Skipping', shape: 'flame', tint: color.orange, effort: 11 },
  yoga: { name: 'Yoga', shape: 'stretch', tint: color.purple, effort: 2.7 },
  pilates: { name: 'Pilates', shape: 'stretch', tint: color.purple, effort: 3 },
  tennis: { name: 'Tennis', shape: 'racket', tint: color.yellow, effort: 7 },
  table_tennis: { name: 'Table tennis', shape: 'racket', tint: color.yellow, effort: 4 },
  badminton: { name: 'Badminton', shape: 'racket', tint: color.yellow, effort: 5.5 },
  ice_skating: { name: 'Ice skating', shape: 'skate', tint: color.cyan, km: true, tempo: 'speed', effort: 7 },
  skating: { name: 'Skating', shape: 'skate', tint: color.cyan, km: true, outdoor: true, tempo: 'speed', effort: 7 },
  skateboarding: { name: 'Skateboarding', shape: 'skate', tint: color.cyan, km: true, outdoor: true, tempo: 'speed', effort: 5 },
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
