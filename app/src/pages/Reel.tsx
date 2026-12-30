import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { ACTIVITIES } from '../activities';
import { dayStart } from '../calc';
import type { Activity, With } from '../data';
import { volumeOf, type LiftSet } from '../lifts';
import { HEADING } from '../letters';
import { numberAt, pathAt, REEL, wallAt } from '../reel';
import { duration, heights, shapeOf, tempo, type RoutePoint } from '../route';
import { ENDING, SIGNED_HIGH } from '../signed';
import { Text } from '../Text';
import { color } from '../theme';
import { DRAWN, Recorder } from './Recorder';
import { longDate, number } from './Today';

const EDGE = 24;
const ART = DRAWN.width - 2 * EDGE;
/** One over the other they are bright at the path and gone at the ground */
const LAYERS = [0.17, 0.34, 0.51, 0.68, 0.85, 1];
type Said = { name: string; value: string; unit?: string };

/** The same numbers as on the page of the workout, the ones that say most first */
function saidOf(item: Activity, points: RoutePoint[], sets: LiftSet[]): Said[] {
  const seconds = item.seconds ?? item.minutes * 60;
  const fast = tempo(ACTIVITIES[item.type].tempo ?? 'pace', item.km, seconds);
  const high = heights(points);
  return [
    item.km > 0 && { name: 'Distance', value: item.km.toFixed(2), unit: 'km' },
    { name: 'Time', value: duration(seconds) },
    fast && { name: fast.name, value: fast.value, unit: fast.unit },
    item.type === 'strength' && sets.length > 0 && { name: 'Lifted', value: number(volumeOf(sets)), unit: 'kg' },
    item.type === 'strength' && sets.length > 0 && { name: 'Sets', value: String(sets.length) },
    item.calories > 0 && { name: 'Calories', value: number(item.calories), unit: 'kcal' },
    high && { name: 'Highest point', value: number(Math.round(Math.max(...high))), unit: 'm' },
    item.heart?.average && { name: 'Heart rate', value: String(item.heart.average), unit: 'bpm' },
    item.steps && { name: 'Steps', value: number(item.steps) },
  ].filter((one) => !!one).slice(0, 6);
}

/** A workout as a video of 9:16: its path draws itself while it turns, and its numbers come one after the other */
export function Reel({ item, points, sets }: { item: With<Activity>; points: RoutePoint[]; sets: LiftSet[] }) {
  return (
    <Recorder name={`sticky-shoes-${item.day}`} seconds={REEL} note={`A video of ${REEL + ENDING} seconds.${points.length > 1 ? ' It shows the shape of your path, but no map and no names of places.' : ''}`}>
      {(began) => <Moving key={began} item={item} points={points} sets={sets} />}
    </Recorder>
  );
}

function Moving({ item, points, sets }: { item: Activity; points: RoutePoint[]; sets: LiftSet[] }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const began = Date.now();
    let frame = requestAnimationFrame(function next() {
      const now = (Date.now() - began) / 1000;
      // As often as the film takes a picture
      setAt(Math.min(REEL, Math.floor(now * 30) / 30));
      if (now < REEL) frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const said = useMemo(() => saidOf(item, points, sets), [item, points, sets]);
  const shape = useMemo(() => shapeOf(points, 110), [points]);
  const path = shape.length > 1;
  return (
    <View style={[DRAWN, styles.page, !path && styles.middle]}>
      <View>
        <Text style={styles.title} adjustsFontSizeToFit numberOfLines={1}>{ACTIVITIES[item.type].name}</Text>
        <Text style={styles.date}>{longDate(dayStart(item.day))}</Text>
      </View>
      {path && <Wall seen={pathAt(shape, ART, at)} />}
      <View style={styles.numbers}>
        {said.map(({ name, value, unit }, index) => {
          const there = numberAt(index, said.length, at, path);
          return (
            <View key={name} style={[styles.number, { opacity: there, transform: [{ translateY: (1 - there) * 14 }] }]}>
              <Text style={styles.name}>{name}</Text>
              <Text style={styles.value} adjustsFontSizeToFit numberOfLines={1}>{value}{unit && <Text style={styles.unit}> {unit}</Text>}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** Like the path on the page of the workout. With SVG: what the graphics chip draws by itself may be missing on a film. */
function Wall({ seen }: { seen: ReturnType<typeof pathAt> }) {
  const line = seen.map(({ x, top }) => `${x.toFixed(1)} ${top.toFixed(1)}`).join('L');
  const [first, last] = [seen[0], seen[seen.length - 1]];
  return (
    <Svg width={ART} height={ART}>
      {LAYERS.map((deep) => <Path key={deep} d={wallAt(seen, deep)} fill="#ffffff" fillOpacity={0.075} />)}
      <Path d={`M${line}`} stroke={color.text} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />
      <Circle cx={first.x} cy={first.top} r={5} fill={color.green} />
      <Circle cx={last.x} cy={last.top} r={6} fill={color.orange} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: color.page, paddingHorizontal: EDGE, paddingTop: 20, paddingBottom: SIGNED_HIGH, gap: 6 },
  middle: { justifyContent: 'center', gap: 34 },
  title: { color: color.text, fontFamily: HEADING, fontSize: 34 },
  date: { color: color.dim, fontSize: 15, fontWeight: '600' },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  number: { width: '50%', paddingRight: 10 },
  name: { color: color.dim, fontSize: 13, fontWeight: '600' },
  value: { color: color.text, fontSize: 27, fontWeight: '800' },
  unit: { color: color.dim, fontSize: 15, fontWeight: '600' },
});
