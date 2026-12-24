import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Rect } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { span } from './activities';
import { partAt } from './calc';
import type { Night as Slept } from './data';
import { feel } from './haptics';
import { LAND, LIVELY } from './motion';
import { clock } from './pages/Today';
import { color } from './theme';

/** From top to bottom, as sleep charts usually are */
export const STAGES = [
  { name: 'Awake', kinds: [4], tint: color.orange },
  { name: 'REM', kinds: [2], tint: color.cyan },
  { name: 'Light', kinds: [1, 5], tint: color.purple },
  { name: 'Deep', kinds: [3], tint: '#3d2fd6' },
];
const ROW = 26;
const SMALL_ROW = 20;

export const minutesIn = ({ stages }: Slept, kinds: number[]) =>
  stages.filter(([kind]) => kinds.includes(kind)).reduce((total, [, minutes]) => total + minutes, 0);

const TIMES = 20;
const DOT = 26;
/** What can be touched: the dot and hardly more */
const REACH = 34;

/** The dot below the times, and a line from its middle up through the graph. Only the dot can be moved: the rest of the page scrolls as always. */
function Handle({ width, minutes, tint, reading, onMinute, onStep }: {
  width: number;
  /** In the whole night */
  minutes: number;
  tint: string;
  /** For VoiceOver */
  reading: string;
  onMinute: (minute: number) => void;
  /** For VoiceOver: to the part before or after. Answers with the minute it starts. */
  onStep: (by: number) => number;
}) {
  const [x, from, held, last] = [useSharedValue(0), useSharedValue(0), useSharedValue(0), useSharedValue(0)];
  const pan = usePanGesture({
    // Sooner than the swipe back from the edge of the screen, which starts right next to it
    activeOffsetX: [-2, 2],
    failOffsetY: [-14, 14],
    onBegin: () => {
      held.value = withSpring(1, LIVELY);
      scheduleOnRN(feel.press);
    },
    onActivate: () => {
      from.value = x.value;
    },
    onUpdate: ({ translationX }) => {
      x.value = Math.min(width, Math.max(0, from.value + translationX));
      const minute = Math.round((x.value / width) * minutes);
      if (minute === last.value) return;
      last.value = minute;
      scheduleOnRN(onMinute, minute);
    },
    onFinalize: () => {
      held.value = withSpring(0, LIVELY);
    },
  });
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const grown = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.25 * held.value }] }));

  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.line, place]} />
      <GestureDetector gesture={pan}>
        <Animated.View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Time of the night"
          accessibilityValue={{ text: reading }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={({ nativeEvent }) => {
            const minute = onStep(nativeEvent.actionName === 'increment' ? 1 : -1);
            last.value = minute;
            x.value = withSpring((minute / minutes) * width, LAND);
          }}
          style={[styles.reach, place]}
        >
          <Animated.View style={[styles.dot, { backgroundColor: tint }, grown]} />
        </Animated.View>
      </GestureDetector>
    </>
  );
}

type Part = { x: number; minutes: number; row: number };
const partsOf = (stages: Slept['stages']) => {
  let at = 0;
  return stages.map(([kind, minutes]): Part => {
    const x = at;
    at += minutes;
    return { x, minutes, row: STAGES.findIndex(({ kinds }) => kinds.includes(kind)) };
  });
};

const Graph = ({ parts, all, width, row: tall, chosen = null }: { parts: Part[]; all: number; width: number; row: number; chosen?: number | null }) => (
  <Svg width={width} height={STAGES.length * tall}>
    {parts.map(({ x, minutes, row }, index) =>
      row < 0 ? null : (
        <Rect
          key={index}
          x={(x / all) * width}
          y={row * tall + tall * 0.15}
          width={Math.max(2, (minutes / all) * width - 1)}
          height={tall * 0.7}
          rx={3}
          fill={STAGES[row].tint}
          fillOpacity={chosen === null || chosen === index ? 1 : 0.4}
        />
      ),
    )}
  </Svg>
);

/** Only the graph, to look at */
export function NightSmall({ night: { start, end, stages } }: { night: Slept }) {
  const [width, setWidth] = useState(0);
  const all = Math.max(1, stages.reduce((total, [, minutes]) => total + minutes, 0));
  return (
    <View>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.small}>
        {width > 0 && <Graph parts={partsOf(stages)} all={all} width={width} row={SMALL_ROW} />}
      </View>
      <View style={styles.between}>
        <Text style={styles.dim}>{clock(start * 1000)}</Text>
        <Text style={styles.dim}>{clock(end * 1000)}</Text>
      </View>
    </View>
  );
}

/** One night: when it was which stage. As wide as the page: a card would leave too little room for the dot. */
export function Night({ night }: { night: Slept }) {
  const [width, setWidth] = useState(0);
  const { start, end, stages } = night;
  const all = Math.max(1, stages.reduce((total, [, minutes]) => total + minutes, 0));
  const parts = partsOf(stages);
  // Null until the dot is moved
  const [minute, setMinute] = useState<number | null>(null);
  const chosen = minute === null ? null : partAt(parts, minute);
  const now = useRef(0);
  const felt = useRef(0);
  const go = (to: number) => {
    const next = partAt(parts, to);
    const tenth = Math.floor(to / 10);
    // Another stage is a bump, and every ten minutes a light tick
    if (next !== now.current) feel.press();
    else if (tenth !== felt.current) feel.tick();
    now.current = next;
    felt.current = tenth;
    setMinute(to);
  };
  const step = (by: number) => {
    const to = parts[Math.min(parts.length - 1, Math.max(0, now.current + by))]?.x ?? 0;
    go(to);
    return to;
  };
  const time = (at: number) => clock((start + at * 60) * 1000);
  const part = parts[chosen ?? 0];
  const stage = STAGES[part?.row ?? -1];
  const tint = stage?.tint ?? color.dim;
  const name = !stage ? 'Not known' : stage.name === 'Awake' ? 'Awake' : `${stage.name} sleep`;
  return (
    <View style={styles.night}>
      {part && (
        <View>
          <Text style={styles.at}>{time(minute ?? 0)}  <Text style={{ color: tint }}>{name}</Text></Text>
          <Text style={styles.dim}>{time(part.x)} – {time(part.x + part.minutes)}, {span(part.minutes)}</Text>
        </View>
      )}
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.graph}>
        {width > 0 && part && (
          <>
            <Graph parts={parts} all={all} width={width} row={ROW} chosen={chosen} />
            <View style={[styles.between, styles.times]}>
              <Text style={styles.dim}>{clock(start * 1000)}</Text>
              <Text style={styles.dim}>{clock(end * 1000)}</Text>
            </View>
            <Handle width={width} minutes={all} tint={tint} reading={`${time(minute ?? 0)}, ${name}`} onMinute={go} onStep={step} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  night: { gap: 8, paddingBottom: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  graph: { height: STAGES.length * ROW + TIMES + REACH },
  times: { height: TIMES, alignItems: 'flex-end' },
  line: { position: 'absolute', left: -1, top: 0, width: 2, height: STAGES.length * ROW + TIMES + REACH / 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.45)' },
  reach: { position: 'absolute', left: -REACH / 2, bottom: 0, width: REACH, height: REACH, alignItems: 'center', justifyContent: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 3, borderColor: '#ffffff' },
  at: { color: color.text, fontSize: 18, fontWeight: '700' },
  dim: { color: color.dim, fontSize: 13 },
  small: { height: STAGES.length * SMALL_ROW },
});
