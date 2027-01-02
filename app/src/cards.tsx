import { Fragment, useContext, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES, FIRST_EIGHT } from './activities';
import { watchless, type Data } from './data';
import type { Shape } from './icons';
import { wrapNow, yearsOf } from './insights';
import { canWrap } from './wrap/can';
import { arranged } from './order';
import { color } from './theme';
import { GAP } from './photo';
import { Cell, Grid, InPhoto } from './ui';
import { planOf } from './weight';

/** `wide`: a row of its own */
export type CardOf = { name: string; shape: Shape; tint: string; wide?: true };
/** The ids are stored: never rename one */
export const TODAY: Record<string, CardOf> = {
  wrap: { name: 'Your wrap', shape: 'star', tint: color.orange },
  rings: { name: 'Rings', shape: 'flame', tint: color.red, wide: true },
  forecast: { name: 'Weight forecast', shape: 'scale', tint: color.cyan, wide: true },
  insights: { name: 'Workout Receipt', shape: 'receipt', tint: color.orange, wide: true },
  readiness: { name: 'Recovery score', shape: 'bolt', tint: color.green },
  stress: { name: 'Stress', shape: 'pulse', tint: color.cyan },
  training: { name: 'Training load', shape: 'lift', tint: color.violet },
  lifts: { name: 'Strength log', shape: 'lift', tint: color.violet },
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
  about: { name: 'About you', shape: 'star', tint: color.dim, wide: true },
};
export const HISTORY: Record<string, CardOf> = {
  week: { name: 'Last 7 days', shape: 'flame', tint: color.red, wide: true },
  chart: { name: 'Chart', shape: 'steps', tint: color.green, wide: true },
  insights: { name: 'Workout Receipt', shape: 'receipt', tint: color.orange, wide: true },
  activities: { name: 'Activities', shape: 'run', tint: color.orange, wide: true },
};
export const KINDS: Record<string, CardOf> = Object.fromEntries(
  Object.entries(ACTIVITIES).map(([id, { name, shape, tint }]) => [id, { name, shape, tint }]),
);

/** Nothing but a watch on the arm can measure these */
const MEASURED = ['readiness', 'stress', 'training', 'sleep', 'heart', 'oxygen', 'stand'];

export type List = 'today' | 'history' | 'kinds';
export const LISTS: Record<List, Record<string, CardOf>> = { today: TODAY, history: HISTORY, kinds: KINDS };

/** The cards of a list that there could be now, also those taken off, in their order. `used`: activities to show next to the first eight. */
function possible(data: Data, list: List, used?: string[]): string[] {
  const { settings, activity } = data;
  const all = arranged(settings.order?.[list], Object.keys(LISTS[list]));
  if (list === 'today') {
    const plan = planOf(data);
    const year = wrapNow(data.today);
    // The wrap is only there around the new year
    // The rings are always on top, About you always at the end: nobody moves them or takes them off, see homeOf
    const not = ['rings', 'about', ...(plan && typeof plan !== 'string' ? [] : ['target']), ...(canWrap && year && yearsOf(data).includes(year) ? [] : ['wrap']), ...(watchless(settings) ? MEASURED : [])];
    return all.filter((id) => !not.includes(id));
  }
  if (list === 'history') return all;
  const types = new Set([...FIRST_EIGHT, ...(settings.added ?? []), ...(used ?? activity.map((item) => item.type))]);
  return all.filter((id) => types.has(id));
}

/** The ones on the page */
export const cardsOf = (data: Data, list: List, used?: string[]) =>
  possible(data, list, used).filter((id) => !data.settings.hidden?.[list]?.includes(id));
/** Today: first the rings, whatever was arranged or taken off, then the cards, and who it is at the end */
export const homeOf = (data: Data) => ['rings', ...cardsOf(data, 'today'), 'about'];
/** The ones that can be put on it: taken off before, or an activity that was never done */
export const removedOf = (data: Data, list: List) => {
  const shown = new Set(cardsOf(data, list));
  return list === 'kinds' ? Object.keys(KINDS).filter((id) => !shown.has(id)) : possible(data, list).filter((id) => !shown.has(id));
};

/** Two cards in a row. What is `wide` has a row of its own: the rings, the chart, the row of days, and the cards of all activities. */
export function Cards({ order, of, children }: { order: string[]; of: Record<string, CardOf>; children: Record<string, ReactNode> }) {
  const photo = useContext(InPhoto);
  if (photo) return <OnPhoto cell={photo.cell} order={order} of={of}>{children}</OnPhoto>;
  return (
    <Grid>
      {order.map((id) => (of[id].wide ? <View key={id} style={styles.wide}>{children[id]}</View> : <Fragment key={id}>{children[id]}</Fragment>))}
    </Grid>
  );
}

/** Three cards in a row. The rings are as wide as two, with the first two cards next to them. */
function OnPhoto({ cell, order, of, children }: { cell: number; order: string[]; of: Record<string, CardOf>; children: Record<string, ReactNode> }) {
  // The show of the year is a button and nothing to see, and how old somebody is concerns nobody else
  const all = order.filter((id) => id !== 'wrap' && id !== 'about');
  const wide = all.filter((id) => of[id].wide);
  const rest = all.filter((id) => !of[id].wide);
  const beside = wide.length ? rest.splice(0, 2) : [];
  return (
    <>
      {wide.map((id, at) => (
        <View key={id} style={styles.top}>
          <View style={[styles.stretched, { width: 2 * cell + GAP }]}>{children[id]}</View>
          {at === 0 && beside.length > 0 && (
            <View style={styles.beside}>
              {beside.map((id) => <View key={id} style={styles.each}><Cell width={cell}>{children[id]}</Cell></View>)}
            </View>
          )}
        </View>
      ))}
      <Grid>{rest.map((id) => <Fragment key={id}>{children[id]}</Fragment>)}</Grid>
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', gap: 12 },
  top: { flexDirection: 'row', justifyContent: 'center', gap: GAP },
  stretched: { flexDirection: 'row' },
  beside: { gap: GAP },
  each: { flexGrow: 1, flexDirection: 'row' },
});
