import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { dayStart } from '../calc';
import { remove, routeOf, useData, zonesIn } from '../data';
import { beatenBy } from '../records';
import { Route, RouteSmall } from '../Route';
import { duration, tempo } from '../route';
import { color } from '../theme';
import { Button, CardTitle, Choice, Fact, Grid, HALF, Head, Note, Section, Touch } from '../ui';
import { ZONES } from '../zones';
import { recordsOf } from './Records';
import type { Open } from '../../App';
import { volumeOf } from '../lifts';
import { clock, longDate, number } from './Today';
import { canPlan } from '../places';

/** From easy to hard */
const HARD = [color.cyan, color.green, color.leaf, color.orange, color.red];
const VIEWS = ['3D', 'From above', 'Small'] as const;

/** One workout: the path when it was outside, and all its numbers */
export function Session({ id, open, close }: { id: string; open: Open; close: () => void }) {
  const data = useData();
  const { activity, lifts } = data;
  const [view, setView] = useState<Exclude<(typeof VIEWS)[number], 'Small'>>('3D');
  const [big, setBig] = useState(false);
  const [width, setWidth] = useState(0);
  // After Delete it is still on the screen while the page slides away
  const [first] = useState(() => activity.find((other) => other.id === id)!);
  const item = activity.find((other) => other.id === id) ?? first;
  const points = useMemo(() => routeOf(id), [item]);
  const zones = useMemo(() => zonesIn(item), [item]);
  const beaten = useMemo(() => beatenBy(recordsOf(data), id), [activity]);

  const { name, shape, tint, outdoor, tempo: kind = 'pace' } = ACTIVITIES[item.type];
  const seconds = item.seconds ?? item.minutes * 60;
  const fast = tempo(kind, item.km, seconds);
  const sets = lifts.find((one) => one.day === item.day)?.sets ?? [];
  const fact = (title: string, value: string, unit = '', under = '') => <Fact key={title} name={title} value={value} unit={unit} under={under} />;
  // A workout from the watch has the time it began, one added by hand the time it was added
  const when = item.seconds ? `${clock(item.time)} – ${clock(item.end ?? item.time + seconds * 1000)}` : '';

  return (
    <>
      <Head over={longDate(dayStart(item.day))} title={name}>
        <Button small title="Done" onPress={close} />
      </Head>
      {when !== '' && <Note>{when}</Note>}
      {beaten.map((one) => <Text key={one.id} style={styles.record}>★  {one.name}: your best so far</Text>)}
      {/* Small like all cards, and as big as the page after a tap */}
      {big && points.length > 1 && (
        <>
          <View style={styles.map} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            {width > 0 && <Route points={points} size={width} upright={view === '3D'} />}
          </View>
          <Choice options={VIEWS} chosen={view} onChoose={(next) => (next === 'Small' ? setBig(false) : setView(next))} />
        </>
      )}
      {points.length < 2 && outdoor && <Note>{item.partial ? 'The path did not come through yet. The next sync tries again.' : 'No GPS path was recorded for this one.'}</Note>}
      <Grid>
        {!big && points.length > 1 && (
          <Touch name="Make the path big" radius={22} onPress={() => setBig(true)} style={styles.path}>
            <CardTitle shape={shape} tint={tint}>Path</CardTitle>
            <RouteSmall points={points} size={110} tint={tint} />
          </Touch>
        )}
        {item.km > 0 && fact('Distance', item.km.toFixed(2), 'km', fast ? `${fast.name} ${fast.value} ${fast.unit}` : '')}
        {fact('Time', duration(seconds))}
        {fact(item.spans && !item.watched ? 'Calories, estimate' : 'Calories', item.calories ? number(item.calories) : '–', 'kcal')}
        {fact('Heart rate, low – high', item.heart ? `${item.heart.low} – ${item.heart.high}` : '–', 'bpm')}
        {item.heart?.average ? fact('Heart rate, average', String(item.heart.average), 'bpm') : null}
        {item.steps ? fact('Steps', number(item.steps)) : null}
        {item.type === 'strength' && (
          <Fact name="Your sets" tint={color.violet} value={sets.length ? String(sets.length) : 'Add'} under={sets.length ? `${number(volumeOf(sets))} kg together` : 'none logged that day'} onPress={() => open('lifts', item.day)} />
        )}
      </Grid>
      {zones && (
        <>
          <Section>HEART RATE ZONES</Section>
          <Grid>
            {ZONES.map(({ name: zone }, at) => (
              <Fact
                key={zone}
                name={zone}
                tint={HARD[at]}
                value={duration(zones.seconds[at])}
                under={at + 1 < ZONES.length ? `${zones.starts[at]} – ${zones.starts[at + 1] - 1} bpm` : `${zones.starts[at]} bpm and more`}
              />
            ))}
          </Grid>
        </>
      )}
      {points.length > 1 && canPlan(item.type) && <Button strong title="Do this route again" onPress={() => open('plan', `${item.type} ${id}`)} />}
      <Button
        small
        tint={color.red}
        title="Delete"
        onPress={() =>
          Alert.alert('Delete this activity?', undefined, [
            { text: 'Delete', style: 'destructive', onPress: () => { remove('activity', id); close(); } },
            { text: 'Cancel', style: 'cancel' },
          ])
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  map: { aspectRatio: 1 },
  record: { color: color.orange, fontSize: 16, fontWeight: '700', marginHorizontal: 4 },
  path: { ...HALF, alignItems: 'center', justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
});
