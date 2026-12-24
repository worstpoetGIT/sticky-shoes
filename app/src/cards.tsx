import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES, FIRST_EIGHT } from './activities';
import type { Data } from './data';
import type { Shape } from './icons';
import { wrapNow, yearsOf } from './insights';
import { arranged } from './order';
import { GOAL_STREAKS, streaksOf, WORKOUT_STREAKS } from './streaks';
import { color } from './theme';
import { Grid } from './ui';
import { planOf } from './weight';

/** `wide`: a row of its own */
export type CardOf = { name: string; shape: Shape; tint: string; wide?: true };
/** The ids are stored: never rename one */
export const TODAY: Record<string, CardOf> = {
  wrap: { name: 'Your wrap', shape: 'star', tint: color.orange },
  rings: { name: 'Rings', shape: 'flame', tint: color.red, wide: true },
  readiness: { name: 'Readiness', shape: 'bolt', tint: color.green },
  stress: { name: 'Stress', shape: 'pulse', tint: color.cyan },
  training: { name: 'Training load', shape: 'lift', tint: color.violet },
  lifts: { name: 'Strength log', shape: 'lift', tint: color.violet },
  streaks: { name: 'Streaks', shape: 'flame', tint: color.orange },
  calories: { name: 'Calories', shape: 'food', tint: color.orange },
  weight: { name: 'Weight', shape: 'scale', tint: color.cyan },
  target: { name: 'Target weight', shape: 'flame', tint: color.green },
  steps: { name: 'Steps', shape: 'steps', tint: color.green },
  distance: { name: 'Distance', shape: 'distance', tint: color.orange },
  water: { name: 'Water', shape: 'water', tint: color.blue },
  sleep: { name: 'Sleep', shape: 'sleep', tint: color.purple },
  stand: { name: 'Stand', shape: 'stand', tint: color.blue },
  heart: { name: 'Heart rate', shape: 'heart', tint: color.red },
  oxygen: { name: 'Blood oxygen', shape: 'oxygen', tint: color.cyan },
};
export const HISTORY: Record<string, CardOf> = {
  week: { name: 'Last 7 days', shape: 'flame', tint: color.red, wide: true },
  insights: { name: 'Insights', shape: 'bulb', tint: color.orange },
  steps: { name: 'Steps', shape: 'steps', tint: color.green },
  calories: { name: 'Calories', shape: 'flame', tint: color.red },
  distance: { name: 'Distance', shape: 'distance', tint: color.orange },
  water: { name: 'Water', shape: 'water', tint: color.blue },
  sleep: { name: 'Sleep', shape: 'sleep', tint: color.purple },
  heart: { name: 'Heart rate', shape: 'heart', tint: color.red },
  streaks: { name: 'Streaks', shape: 'flame', tint: color.orange },
  activities: { name: 'Activities', shape: 'run', tint: color.orange, wide: true },
};
export const KINDS: Record<string, CardOf> = Object.fromEntries(
  Object.entries(ACTIVITIES).map(([id, { name, shape, tint }]) => [id, { name, shape, tint }]),
);

export type List = 'today' | 'history' | 'kinds' | 'goalStreaks' | 'workoutStreaks';
export const LISTS: Record<List, Record<string, CardOf>> =
  { today: TODAY, history: HISTORY, kinds: KINDS, goalStreaks: GOAL_STREAKS, workoutStreaks: WORKOUT_STREAKS };

/** The cards of a list that there could be now, also those taken off, in their order. `used`: activities to show next to the first eight, or the streaks there are. */
function possible(data: Data, list: List, used?: string[]): string[] {
  const { settings, activity } = data;
  if (list === 'goalStreaks' || list === 'workoutStreaks') {
    // Until they are moved, the longest streaks come first; one without a goal is not there
    const ids = used ?? streaksOf(data).map(({ id }) => id);
    return arranged(settings.order?.[list], ids.filter((id) => id in LISTS[list]));
  }
  const all = arranged(settings.order?.[list], Object.keys(LISTS[list]));
  if (list === 'today') {
    const plan = planOf(data);
    const year = wrapNow(data.today);
    // The wrap is only there around the new year
    const not = [...(plan && typeof plan !== 'string' ? [] : ['target']), ...(year && yearsOf(data).includes(year) ? [] : ['wrap'])];
    return all.filter((id) => !not.includes(id));
  }
  if (list === 'history') return all;
  const types = new Set([...FIRST_EIGHT, ...(used ?? activity.map((item) => item.type))]);
  return all.filter((id) => types.has(id));
}

/** The ones on the page */
export const cardsOf = (data: Data, list: List, used?: string[]) =>
  possible(data, list, used).filter((id) => !data.settings.hidden?.[list]?.includes(id));
/** The ones that were taken off it */
export const removedOf = (data: Data, list: List) => possible(data, list).filter((id) => data.settings.hidden?.[list]?.includes(id));

/** Two cards in a row. What is `wide` has a row of its own: the rings, the row of days, and the cards of all activities. */
export const Cards = ({ order, of, children }: { order: string[]; of: Record<string, CardOf>; children: Record<string, ReactNode> }) => (
  <Grid>
    {order.map((id) => (of[id].wide ? <View key={id} style={styles.wide}>{children[id]}</View> : <Fragment key={id}>{children[id]}</Fragment>))}
  </Grid>
);

const styles = StyleSheet.create({
  wide: { width: '100%', gap: 12 },
});
