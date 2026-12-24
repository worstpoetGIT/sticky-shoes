import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDecay, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from './haptics';
import { LAND } from './motion';
import { color } from './theme';

/** Points on the screen for one step */
const WIDE = 9;
/** Every tenth line is a long one, and after that they look the same: moving by so much can start over */
const ROUND = 10;
const LINES = Array.from({ length: 80 }, (_, index) => index);
const MIDDLE = 40;

/** A wheel to turn with a finger: like a ruler under the needle, so to the left is more, without an end. It runs on after a quick turn. */
export function Wheel({ value, step, tint, onChange }: { value: number; step: number; tint: string; onChange: (value: number) => void }) {
  const at = useSharedValue(value / step);
  const from = useSharedValue(0);
  // What the wheel itself said last, so that it is not turned back to it
  const told = useRef(value);
  const tickAt = useRef(0);
  const turned = (steps: number) => {
    if (steps * step === told.current) return;
    told.current = steps * step;
    onChange(told.current);
    if (Date.now() - tickAt.current < 28) return;
    tickAt.current = Date.now();
    feel.tick();
  };
  useEffect(() => {
    if (value === told.current) return;
    told.current = value;
    at.value = withSpring(value / step, LAND);
  }, [value]);
  // Only what the finger does is told, not the way to a number that was set from outside
  const held = useSharedValue(false);
  useAnimatedReaction(
    () => Math.round(at.value),
    (now, before) => {
      if (held.value && before !== null && now !== before) scheduleOnRN(turned, now);
    },
  );

  const pan = usePanGesture({
    activeOffsetX: [-4, 4],
    failOffsetY: [-12, 12],
    onActivate: () => {
      cancelAnimation(at);
      held.value = true;
      from.value = at.value;
    },
    onUpdate: ({ translationX }) => {
      at.value = Math.max(0, from.value - translationX / WIDE);
    },
    onDeactivate: ({ velocityX }) => {
      at.value = withDecay({ velocity: -velocityX / WIDE, deceleration: 0.994, clamp: [0, Number.MAX_SAFE_INTEGER] }, (finished) => {
        if (!finished) return;
        held.value = false;
        at.value = withSpring(Math.round(at.value), LAND);
      });
    },
  });
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: -(at.value % ROUND) * WIDE }] }));

  return (
    <GestureDetector gesture={pan}>
      <View
        style={styles.wheel}
        accessible
        accessibilityRole="adjustable"
        accessibilityValue={{ now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => onChange(Math.max(0, value + (nativeEvent.actionName === 'increment' ? step : -step)))}
      >
        <Animated.View style={[styles.lines, place]}>
          {LINES.map((line) => {
            const long = (line - MIDDLE) % ROUND === 0;
            return <View key={line} style={styles.cell}><View style={[styles.line, long ? styles.long : (line - MIDDLE) % 5 === 0 && styles.half]} /></View>;
          })}
        </Animated.View>
        <View pointerEvents="none" style={[styles.needle, { backgroundColor: tint }]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wheel: { height: 84, overflow: 'hidden', justifyContent: 'center' },
  lines: { position: 'absolute', left: '50%', marginLeft: -(MIDDLE + 0.5) * WIDE, flexDirection: 'row', alignItems: 'center' },
  cell: { width: WIDE, alignItems: 'center' },
  line: { width: 2, height: 18, borderRadius: 1, backgroundColor: '#48484c' },
  half: { height: 28, backgroundColor: '#77777c' },
  long: { height: 44, backgroundColor: color.soft },
  needle: { position: 'absolute', left: '50%', marginLeft: -2, width: 4, height: 72, borderRadius: 2 },
});
