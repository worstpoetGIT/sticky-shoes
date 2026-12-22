import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { dayStart } from '../calc';
import { remove, routeOf, useData } from '../data';
import { Icon } from '../icons';
import { Route } from '../Route';
import { duration, tempo } from '../route';
import { color } from '../theme';
import { Button, Card, Choice, Head, Note } from '../ui';
import { clock, longDate, number } from './Today';

const VIEWS = ['3D', 'From above'] as const;

/** One workout: the path when it was outside, and all its numbers */
export function Session({ id, close }: { id: string; close: () => void }) {
  const { activity } = useData();
  const [view, setView] = useState<(typeof VIEWS)[number]>('3D');
  const [width, setWidth] = useState(0);
  // After Delete it is still on the screen while the page slides away
  const [first] = useState(() => activity.find((other) => other.id === id)!);
  const item = activity.find((other) => other.id === id) ?? first;
  const points = useMemo(() => routeOf(id), [item]);

  const { name, shape, tint, outdoor, tempo: kind = 'pace' } = ACTIVITIES[item.type];
  const seconds = item.seconds ?? item.minutes * 60;
  const fast = tempo(kind, item.km, seconds);
  const fact = (title: string, value: string, unit = '') => (
    <View key={title} style={styles.fact}>
      <Text style={styles.value} adjustsFontSizeToFit numberOfLines={1}>{value}<Text style={styles.unit}>{unit && ` ${unit}`}</Text></Text>
      <Text style={styles.name}>{title}</Text>
    </View>
  );
  // A workout from the watch has the time it began, one added by hand the time it was added
  const when = item.seconds ? `${clock(item.time)} – ${clock(item.end ?? item.time + seconds * 1000)}` : '';

  return (
    <>
      <Head over={longDate(dayStart(item.day))} title={name}>
        <Button small title="Done" onPress={close} />
      </Head>
      {points.length > 1 ? (
        <Card>
          <View style={styles.map} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            {width > 0 && <Route points={points} size={width} upright={view === '3D'} />}
          </View>
          <Choice options={VIEWS} chosen={view} onChoose={setView} />
        </Card>
      ) : (
        outdoor && <Note>{item.partial ? 'The path did not come through yet. The next sync tries again.' : 'No GPS path was recorded for this one.'}</Note>
      )}
      <Card>
        <View style={styles.title}>
          <Icon shape={shape} tint={tint} />
          <Text style={styles.type}>{name}</Text>
          <Text style={styles.unit}>{when}</Text>
        </View>
        <View style={styles.facts}>
          {item.km > 0 && fact('Distance', item.km.toFixed(2), 'km')}
          {fact('Time', duration(seconds))}
          {fast && fact(fast.name, fast.value, fast.unit)}
          {fact(item.spans && !item.watched ? 'Calories, estimate' : 'Calories', item.calories ? number(item.calories) : '–', 'kcal')}
          {fact('BPM, low – high', item.heart ? `${item.heart.low} – ${item.heart.high}` : '–', 'bpm')}
          {item.steps ? fact('Steps', number(item.steps)) : null}
          {item.heart?.average ? fact('BPM, average', String(item.heart.average), 'bpm') : null}
        </View>
      </Card>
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
  title: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  type: { color: color.text, fontSize: 18, fontWeight: '700', flex: 1 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, paddingTop: 8 },
  fact: { width: '50%', paddingRight: 8 },
  value: { color: color.text, fontSize: 31, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { color: color.dim, fontSize: 14, fontWeight: '500' },
  name: { color: color.dim, fontSize: 13 },
});
