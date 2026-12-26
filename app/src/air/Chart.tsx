import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { feel } from '../haptics';
import { Text } from '../Text';
import { FAINT, INK, pale, SOFT } from './ink';
import { scaleOf } from './stats';

/** These numbers, a third of a second after they were asked for: until then somewhere between the old and the new */
function useGlide(wanted: number[]) {
  const [shown, setShown] = useState(wanted);
  const now = useRef(shown);
  now.current = shown;
  const name = wanted.join();
  useEffect(() => {
    const from = now.current;
    if (from.join() === name) return;
    const start = Date.now();
    // Another number of points: every new one begins where the old line was there
    const old = wanted.map((_, index) => {
      const at = (index / Math.max(1, wanted.length - 1)) * (from.length - 1);
      const low = Math.floor(at);
      return from[low] + ((from[low + 1] ?? from[low]) - from[low]) * (at - low);
    });
    let frame = 0;
    const next = () => {
      const passed = Math.min(1, (Date.now() - start) / 380);
      const part = 1 - (1 - passed) ** 3;
      setShown(wanted.map((value, index) => old[index] + (value - old[index]) * part));
      if (passed < 1) frame = requestAnimationFrame(next);
    };
    frame = requestAnimationFrame(next);
    return () => cancelAnimationFrame(frame);
  }, [name]);
  return shown.length === wanted.length ? shown : wanted;
}

/** Soft from point to point, and never above or below them */
const curve = (points: [number, number][]) =>
  points.map(([x, y], index) => {
    if (!index) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const [before, over] = points[index - 1];
    const half = ((x + before) / 2).toFixed(1);
    return `C${half} ${over.toFixed(1)} ${half} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('');

const TOP = 12;
const EDGE = 7;

/** One thin line, and a dot on it. Slide anywhere over it to go through the hours or the days. */
export function Chart({ values, behind, names, full, least, most, at, onMove, high: HIGH }: {
  values: (number | null)[];
  behind?: (number | null)[];
  /** Below the line, one for every value. Empty: none. */
  names: string[];
  full: boolean;
  least?: number;
  most?: number;
  at: number;
  onMove: (index: number) => void;
  /** In points */
  high: number;
}) {
  const [width, setWidth] = useState(0);
  const [held, setHeld] = useState(false);
  const marks = scaleOf([...values, ...(behind ?? [])], least, most);
  const [low, high] = [marks[0], marks[marks.length - 1]];
  const part = (list: (number | null)[]) => list.map((value) => (value === null ? 0 : (value - low) / (high - low || 1)));
  const main = useGlide(part(values));
  const other = useGlide(part(behind ?? values));
  const count = values.length;
  const long = width - 2 * EDGE;
  const x = (index: number) => EDGE + (index / Math.max(1, count - 1)) * long;
  const y = (value: number) => TOP + (1 - value) * (HIGH - TOP - 2);
  const line = (list: number[]) => curve(list.map((value, index) => [x(index), y(value)]));
  const known = values.some((value) => value !== null);

  const move = ({ nativeEvent: { locationX } }: GestureResponderEvent) => {
    const index = Math.min(count - 1, Math.max(0, Math.round(((locationX - EDGE) / long) * (count - 1))));
    if (index === at) return;
    feel.tick();
    onMove(index);
  };
  return (
    <View
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(event) => {
        setHeld(true);
        feel.press();
        move(event);
      }}
      onResponderMove={move}
      onResponderRelease={() => setHeld(false)}
      onResponderTerminate={() => setHeld(false)}
      style={{ height: HIGH + 26 }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Time"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={({ nativeEvent }) => onMove(Math.min(count - 1, Math.max(0, at + (nativeEvent.actionName === 'increment' ? 1 : -1))))}
    >
      {width > 0 && (
        <View pointerEvents="none">
          <Svg width={width} height={HIGH + 6}>
            {known && full && <Path d={`${line(main)}V${HIGH}H${EDGE}Z`} fill={pale(0.13)} />}
            {known && behind && <Path d={line(other)} stroke={FAINT} strokeWidth={1.6} fill="none" />}
            <Line x1={x(at)} x2={x(at)} y1={0} y2={HIGH} stroke={pale(held ? 0.6 : 0.28)} strokeWidth={1} />
            {known && <Path d={line(main)} stroke={INK} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
            {known && <Circle cx={x(at)} cy={y(main[at] ?? 0)} r={held ? 8 : 5.5} fill={INK} stroke="#000000" strokeWidth={3} />}
          </Svg>
          <View style={styles.names}>
            {names.map((name, index) => name !== '' && (
              <Text key={index} style={[styles.name, { color: index === at ? INK : SOFT, left: Math.min(width - 44, Math.max(0, x(index) - 22)), textAlign: index ? (index === count - 1 ? 'right' : 'center') : 'left' }]}>{name}</Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  names: { height: 16 },
  name: { position: 'absolute', width: 44, fontSize: 11, fontWeight: '500' },
});
