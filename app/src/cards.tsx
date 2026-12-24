import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES, FIRST_EIGHT } from './activities';
import type { Data } from './data';
import type { Shape } from './icons';
import { arranged } from './order';
import { GOAL_STREAKS, streaksOf, WORKOUT_STREAKS } from './streaks';
import { color } from './theme';
import { planOf } from './weight';

export type CardOf = { name: string; shape: Shape; tint: string; small?: true };
/** The ids are stored: never rename one */
export const TODAY: Record<string, CardOf> = {
  rings: { name: 'Rings', shape: 'flame', tint: color.red },
  stress: { name: 'Stress', shape: 'pulse', tint: color.cyan, small: true },
  training: { name: 'Training load', shape: 'lift', tint: color.violet, small: true },
  streaks: { name: 'Streaks', shape: 'flame', tint: color.orange },
  calories: { name: 'Calories', shape: 'food', tint: color.orange },
  target: { name: 'Target weight', shape: 'flame', tint: color.green },
  steps: { name: 'Steps', shape: 'steps', tint: color.green, small: true },
  distance: { name: 'Distance', shape: 'distance', tint: color.orange, small: true },
  water: { name: 'Water', shape: 'water', tint: color.blue, small: true },
  sleep: { name: 'Sleep', shape: 'sleep', tint: color.purple, small: true },
  stand: { name: 'Stand', shape: 'stand', tint: color.blue, small: true },
  heart: { name: 'Heart rate', shape: 'heart', tint: color.red, small: true },
  oxygen: { name: 'Blood oxygen', shape: 'oxygen', tint: color.cyan, small: true },
};
export const HISTORY: Record<string, CardOf> = {
  week: { name: 'Last 7 days', shape: 'flame', tint: color.red },
  chart: { name: 'Chart', shape: 'steps', tint: color.green },
  streaks: { name: 'Streaks', shape: 'flame', tint: color.orange },
  activities: { name: 'Activities', shape: 'run', tint: color.orange },
};
export const KINDS: Record<string, CardOf> = Object.fromEntries(
  Object.entries(ACTIVITIES).map(([id, { name, shape, tint }]) => [id, { name, shape, tint, small: true as const }]),
);
const allSmall = (cards: Record<string, Omit<CardOf, 'small'>>): Record<string, CardOf> =>
  Object.fromEntries(Object.entries(cards).map(([id, card]) => [id, { ...card, small: true as const }]));

export type List = 'today' | 'history' | 'kinds' | 'goalStreaks' | 'workoutStreaks';
export const LISTS: Record<List, Record<string, CardOf>> =
  { today: TODAY, history: HISTORY, kinds: KINDS, goalStreaks: allSmall(GOAL_STREAKS), workoutStreaks: allSmall(WORKOUT_STREAKS) };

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
    return plan && typeof plan !== 'string' ? all : all.filter((id) => id !== 'target');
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

/** Cards under each other, small ones two in a row */
export const Cards = ({ order, of, children }: { order: string[]; of: Record<string, CardOf>; children: Record<string, ReactNode> }) => (
  <View style={styles.cards}>
    {order.map((id) => <View key={id} style={of[id].small ? styles.small : styles.whole}>{children[id]}</View>)}
  </View>
);

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  whole: { width: '100%', gap: 12 },
  small: { flexGrow: 1, flexBasis: '45%' },
});
