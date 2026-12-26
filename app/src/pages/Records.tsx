import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { dayStart, moveDay } from '../calc';
import { routeOf, useData, type Data } from '../data';
import { personalOf, type Personal } from '../records';
import { duration, type RoutePoint } from '../route';
import { Text } from '../Text';
import { color } from '../theme';
import { Grid, HALF, Note, Section, Touch } from '../ui';
import type { Open } from '../../App';
import { number } from './Today';

/** Newer than this it is marked */
const NEW_DAYS = 7;

/** Paths do not change once they are here, and reading all of them takes time */
const paths = new Map<string, RoutePoint[]>();
function pathOf(id: string) {
  const known = paths.get(id) ?? routeOf(id);
  if (known.length > 1) paths.set(id, known);
  return known;
}

export const recordsOf = (data: Data) => personalOf(data.activity, data.days, data.lifts, pathOf);
export const isNew = (one: Personal, today: string) => one.before !== null && one.day > moveDay(today, -NEW_DAYS);
const isLift = ({ id }: Personal) => id.startsWith('lift-');

function amount({ id, value, text }: Pick<Personal, 'id' | 'value' | 'text'>) {
  if (text) return text;
  if (id === 'steps') return number(value);
  if (id.endsWith('-far')) return `${value.toFixed(2)} km`;
  return duration(value);
}

const Card = ({ one, today, open }: { one: Personal; today: string; open: Open }) => (
  <Touch
    radius={22}
    disabled={!one.activity && !isLift(one)}
    onPress={() => (one.activity ? open('session', one.activity) : open('lifts', one.day))}
    style={styles.card}
  >
    <Text style={styles.name}>{one.name}</Text>
    <Text style={styles.value} adjustsFontSizeToFit numberOfLines={1}>{amount(one)}</Text>
    <Text style={styles.dim}>
      {isNew(one, today) && <Text style={styles.fresh}>New · </Text>}
      {dayStart(one.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
    </Text>
    {one.before !== null && !one.text && <Text style={styles.dim}>before {amount({ ...one, value: one.before })}</Text>}
  </Touch>
);

/** The best so far, of whoever is signed in. A part of the Workout Receipt. */
export function Records({ open }: { open: Open }) {
  const data = useData();
  const all = useMemo(() => recordsOf(data), [data.activity, data.days, data.lifts]);
  const [lifts, moves] = [all.filter(isLift), all.filter((one) => !isLift(one))];
  const cards = (list: Personal[]) => <Grid>{list.map((one) => <Card key={one.id} one={one} today={data.today} open={open} />)}</Grid>;
  return (
    <>
      {moves.length > 0 && cards(moves)}
      {lifts.length > 0 && <Section>STRENGTH</Section>}
      {lifts.length > 0 && cards(lifts)}
      {!all.length && <Note>Your records show up here after your first workouts.</Note>}
      <Note>The fastest kilometres need a GPS path, so they come from outdoor workouts, anywhere on the way and not only from the start.</Note>
    </>
  );
}

/** The newest record of this week in a few words, or how many there are */
export function newestRecord(all: Personal[], today: string): string {
  const newest = all.filter((one) => isNew(one, today)).sort((a, b) => (a.day < b.day ? 1 : -1));
  if (!newest.length) return all.length ? `${all.length} personal records` : '';
  const more = newest.length > 1 ? `, and ${newest.length - 1} more` : '';
  return `New record: ${newest[0].name.toLowerCase()}, ${amount(newest[0])}${more}`;
}

const styles = StyleSheet.create({
  card: { ...HALF, backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 4 },
  name: { color: color.soft, fontSize: 14, fontWeight: '600' },
  value: { color: color.text, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dim: { color: color.dim, fontSize: 13 },
  fresh: { color: color.orange, fontWeight: '700' },
});
