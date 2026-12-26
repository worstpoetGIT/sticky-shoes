import { useContext, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { dayStart } from '../calc';
import { remove, routeOf, stepsAround, useData, zonesIn } from '../data';
import { beatenBy } from '../records';
import { Route, RouteStill } from '../Route';
import { duration, tempo } from '../route';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Choice, Fact, Grid, Head, InPhoto, Note, Section, ShareButton } from '../ui';
import { ZONES } from '../zones';
import { skyWord } from '../sky';
import { recordsOf } from './Records';
import type { Open } from '../../App';
import { volumeOf } from '../lifts';
import { clock, longDate, number } from './Today';
import { canPlan } from '../places';

/** From easy to hard */
const HARD = [color.cyan, color.green, color.leaf, color.orange, color.red];
const VIEWS = ['3D', 'From above'] as const;

/** One workout: the path when it was outside, and all its numbers */
export function Session({ id, open, close }: { id: string; open: Open; close: () => void }) {
  const data = useData();
  const { activity, lifts } = data;
  const [view, setView] = useState<(typeof VIEWS)[number]>('3D');
  const [width, setWidth] = useState(0);
  const photo = useContext(InPhoto);
  // After Delete it is still on the screen while the page slides away
  const [first] = useState(() => activity.find((other) => other.id === id)!);
  const item = activity.find((other) => other.id === id) ?? first;
  const points = useMemo(() => routeOf(id), [item]);
  const zones = useMemo(() => zonesIn(item), [item]);
  const around = useMemo(() => stepsAround(item), [item]);
  const beaten = useMemo(() => beatenBy(recordsOf(data), id), [activity]);

  const { name, outdoor, tempo: kind = 'pace' } = ACTIVITIES[item.type];
  const seconds = item.seconds ?? item.minutes * 60;
  const fast = tempo(kind, item.km, seconds);
  const sets = lifts.find((one) => one.day === item.day)?.sets ?? [];
  const fact = (title: string, value: string, unit = '', under = '') => <Fact key={title} name={title} value={value} unit={unit} under={under} />;
  // A workout from the watch has the time it began, one added by hand the time it was added
  const when = item.seconds ? `${clock(item.time)} – ${clock(item.end ?? item.time + seconds * 1000)}` : '';

  return (
    <>
      <Head over={longDate(dayStart(item.day))} title={name} fit>
        <View style={styles.right}>
          <ShareButton onPress={() => open('photo', id)} />
          <Button small title="Done" onPress={close} />
        </View>
      </Head>
      {when !== '' && <Note>{when}</Note>}
      {beaten.map((one) => <Text key={one.id} style={styles.record}>★  {one.name}: your best so far</Text>)}
      {photo && points.length > 1 && <View style={styles.middle}><RouteStill points={points} size={photo.art} /></View>}
      {!photo && points.length > 1 && (
        <>
          <View style={styles.map} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            {width > 0 && <Route points={points} size={width} upright={view === '3D'} />}
          </View>
          <Choice options={VIEWS} chosen={view} onChoose={setView} />
        </>
      )}
      {!photo && points.length < 2 && outdoor && <Note>{item.partial ? 'The path did not come through yet. The next sync tries again.' : 'No GPS path was recorded for this one.'}</Note>}
      <Grid>
        {item.km > 0 && fact('Distance', item.km.toFixed(2), 'km', fast ? `${fast.name} ${fast.value} ${fast.unit}` : '')}
        {fact('Time', duration(seconds))}
        {item.steps ? fact('Steps', number(item.steps)) : around ? fact('Steps, with pauses', number(around)) : null}
        {fact(item.spans && !item.watched ? 'Calories, estimate' : 'Calories', item.calories ? number(item.calories) : '–', 'kcal')}
        {fact('Heart rate, low – high', item.heart ? `${item.heart.low} – ${item.heart.high}` : '–', 'bpm')}
        {item.heart?.average ? fact('Heart rate, average', String(item.heart.average), 'bpm') : null}
        {item.weather && (
          <Fact
            name="Weather"
            tint={color.cyan}
            value={`${Math.round(item.weather.temperature)}°`.replace('-', '−')}
            under={[skyWord(item.weather.code), `wind ${item.weather.wind} km/h`, item.weather.rain >= 0.1 && `${item.weather.rain} mm`].filter(Boolean).join(', ')}
          />
        )}
        {item.type === 'strength' && (!photo || sets.length > 0) && (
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
  middle: { alignItems: 'center' },
  right: { flexDirection: 'row', alignItems: 'center' },
  record: { color: color.orange, fontSize: 16, fontWeight: '700', marginHorizontal: 4 },
});
