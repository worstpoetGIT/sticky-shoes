import { Canvas, Group, Path as Line } from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Easing, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { laps } from './calc';
import { color } from './theme';

/** One colour from start to end, and a more vibrant one for what is beyond the goal. The same in Widgets.swift. */
const RINGS = [
  { shades: ['#c4161c', '#ff2424'], track: '#360d0f' },
  { shades: [color.leaf, '#2fe62f'], track: '#0c2a0c' },
  { shades: [color.blue, '#00b4ff'], track: '#0a2142' },
];
/** Dark in front of a ring that lies on another, as a share of the ring */
const SHADOW = 0.02;
const QUARTER = Math.PI / 2;
const SIGNS = [
  <Path key="move" d="M0-8C4-3 7 0 6 4C5 8-5 8-6 4C-7 0-3-1-2-4C0-2 1-2 0-8Z" fill="#000" />,
  <G key="exercise" stroke="#000" strokeWidth={2.2} fill="none" strokeLinecap="round">
    <Circle cx={3} cy={-7} r={1.6} fill="#000" />
    <Path d="M1-3L-2 2L2 4L1 8M-2 2L-6 6M1-3L5 0L8-1M1-3L-4-2" />
  </G>,
  <G key="stand" stroke="#000" strokeWidth={2.2} fill="none" strokeLinecap="round">
    <Circle cx={0} cy={-7} r={1.8} fill="#000" />
    <Path d="M-7-3H7M0-3V2L-4 8M0 2L4 8" />
  </G>,
];

/** One time round. `filled` is the whole of it, and `lap` how many rings lie under this one. */
function Lap({ path, width, shades, lap, filled }: { path: string; width: number; shades: string[]; lap: number; filled: SharedValue<number> }) {
  const end = useDerivedValue(() => Math.min(1, Math.max(0, filled.value - lap)));
  const front = useDerivedValue(() => Math.min(1, end.value + SHADOW));
  // Nothing yet: not even the round end
  const there = useDerivedValue(() => (end.value > 0 ? 1 : 0));
  return (
    <Group opacity={there}>
      {lap > 0 && <Line path={path} end={front} style="stroke" strokeWidth={width} strokeCap="round" color="rgba(0,0,0,0.5)" />}
      <Line path={path} end={end} style="stroke" strokeWidth={width} strokeCap="round" color={shades[Math.min(lap, 1)]} />
    </Group>
  );
}

function Ring({ part, still, ...rest }: { part: number; still: boolean; path: string; width: number; shades: string[] }) {
  const filled = useSharedValue(still ? part : 0);
  useEffect(() => {
    // Fills up to where it should be, from where it was
    filled.value = still ? part : withTiming(part, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [part, still]);
  return laps(part).map((_, lap) => <Lap key={lap} lap={lap} filled={filled} {...rest} />);
}

/** Move, exercise and stand as three open arcs. 1 is a reached goal, and what is beyond it goes round again on top. */
export function Rings({ size, parts, signs = false }: { size: number; parts: number[]; signs?: boolean }) {
  const width = size * (signs ? 0.095 : 0.118);
  const middle = size / 2;
  const radiusOf = (index: number) => middle - width / 2 - (signs ? 2 : 0) - index * width * 1.14;
  // Open to the right, and then turned a quarter
  const arc = (radius: number) => {
    const away = radius * Math.SQRT1_2;
    return `M${middle + away} ${middle + away}A${radius} ${radius} 0 1 1 ${middle + away} ${middle - away}`;
  };
  return (
    <View style={{ width: size, height: size }}>
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Group origin={{ x: middle, y: middle }} transform={[{ rotate: QUARTER }]}>
          {RINGS.map(({ shades, track }, index) => {
            const path = arc(radiusOf(index));
            return (
              <Group key={track}>
                <Line path={path} style="stroke" strokeWidth={width} strokeCap="round" color={track} />
                {parts[index] > 0.005 && <Ring part={parts[index]} still={!signs} path={path} width={width} shades={shades} />}
              </Group>
            );
          })}
        </Group>
      </Canvas>
      {signs && (
        <Svg width={size} height={size} pointerEvents="none">
          {RINGS.map(({ track }, index) => {
            const away = radiusOf(index) * Math.SQRT1_2;
            return parts[index] > 0.005 && <G key={track} transform={`translate(${middle - away} ${middle + away}) scale(${width / 27})`}>{SIGNS[index]}</G>;
          })}
        </Svg>
      )}
    </View>
  );
}
