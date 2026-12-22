import type { Shape } from './icons';
import { color } from './theme';

type Kind = { name: string; shape: Shape; tint: string; km?: true };

/** The ids are stored: never rename one */
export const ACTIVITIES: Record<string, Kind> = {
  outdoor_run: { name: 'Outdoor run', shape: 'run', tint: color.orange, km: true },
  indoor_run: { name: 'Indoor run', shape: 'run', tint: color.orange, km: true },
  outdoor_walk: { name: 'Outdoor walk', shape: 'walk', tint: color.green, km: true },
  indoor_walk: { name: 'Indoor walk', shape: 'walk', tint: color.green, km: true },
  outdoor_cycle: { name: 'Outdoor cycle', shape: 'bike', tint: color.cyan, km: true },
  indoor_cycle: { name: 'Indoor cycle', shape: 'bike', tint: color.cyan, km: true },
  strength: { name: 'Strength', shape: 'lift', tint: color.violet },
  workout: { name: 'Workouts', shape: 'flame', tint: color.red },
  track_run: { name: 'Track run', shape: 'run', tint: color.orange, km: true },
  trail_run: { name: 'Trail run', shape: 'run', tint: color.orange, km: true },
  trail: { name: 'Trail', shape: 'mountain', tint: color.green, km: true },
  mountain_hike: { name: 'Mountain hike', shape: 'mountain', tint: color.green, km: true },
  stairs: { name: 'Stair climbing', shape: 'stairs', tint: color.yellow },
  pool_swim: { name: 'Pool swim', shape: 'swim', tint: color.blue, km: true },
  open_swim: { name: 'Open water swim', shape: 'swim', tint: color.blue, km: true },
  skipping: { name: 'Skipping', shape: 'flame', tint: color.orange },
  yoga: { name: 'Yoga', shape: 'stretch', tint: color.purple },
  pilates: { name: 'Pilates', shape: 'stretch', tint: color.purple },
  tennis: { name: 'Tennis', shape: 'racket', tint: color.yellow },
  table_tennis: { name: 'Table tennis', shape: 'racket', tint: color.yellow },
  badminton: { name: 'Badminton', shape: 'racket', tint: color.yellow },
  ice_skating: { name: 'Ice skating', shape: 'skate', tint: color.cyan, km: true },
  skating: { name: 'Skating', shape: 'skate', tint: color.cyan, km: true },
  skateboarding: { name: 'Skateboarding', shape: 'skate', tint: color.cyan, km: true },
};
export const FIRST_EIGHT = Object.keys(ACTIVITIES).slice(0, 8);

export const span = (minutes: number) =>
  minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
