import { Canvas, Group, Path as Line } from '@shopify/react-native-skia';
import { useContext, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Easing, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { laps } from './calc';
import { color } from './theme';
import { InPhoto } from './ui';

/**
 * Flat and matte. The colour up to the goal, the one that lies on it beyond the goal, and the two for more than twice the goal.
 * The two that lie on each other are close, so that the end blends in. The same in Widgets.swift.
 */
const RINGS = [
  { shades: ['#b51319', '#cc181d', '#f02424', '#ff3333'], track: '#360d0f' },
  { shades: [color.leaf, '#2aad2a', '#2ed62e', '#33eb33'], track: '#0c2a0c' },
  { shades: [color.blue, '#1195ff', '#06adff', '#00bcff'], track: '#0a2142' },
];
/** Beyond twice the goal the whole ring is more vibrant, not only what lies on top */
const shadeOf = (lap: number, count: number) => (count < 3 || lap === 0 ? lap : (count - lap) % 2 ? 3 : 2);
const QUARTER = Math.PI / 2;
const WATCH = [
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
/** Of someone without a watch, see trio.ts: the feet and the drop of icons.tsx */
const SIGNS = {
  watch: WATCH,
  phone: [
    <G key="steps" transform="scale(0.76) translate(-12 -13)" fill="#000">
      <Ellipse cx={7.5} cy={8} rx={3.3} ry={5} />
      <Ellipse cx={7.8} cy={16} rx={2.3} ry={2} />
      <Ellipse cx={16.5} cy={11} rx={3.3} ry={5} />
      <Ellipse cx={16.2} cy={19} rx={2.3} ry={2} />
    </G>,
    WATCH[1],
    <Path key="water" transform="scale(0.88) translate(-12 -11.5)" d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#000" />,
  ],
};

/** One time round. `filled` is the whole of it, and `lap` how many rings lie under this one. */
function Lap({ path, width, shade, lap, filled }: { path: string; width: number; shade: string; lap: number; filled: SharedValue<number> }) {
  const end = useDerivedValue(() => Math.min(1, Math.max(0, filled.value - lap)));
  // Nothing yet: not even the round end
  const there = useDerivedValue(() => (end.value > 0 ? 1 : 0));
  return (
    <Group opacity={there}>
      <Line path={path} end={end} style="stroke" strokeWidth={width} strokeCap="round" color={shade} />
    </Group>
  );
}

function Ring({ part, still, shades, ...rest }: { part: number; still: boolean; path: string; width: number; shades: string[] }) {
  const filled = useSharedValue(still ? part : 0);
  useEffect(() => {
    // Fills up to where it should be, from where it was
    filled.value = still ? part : withTiming(part, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [part, still]);
  return laps(part).map((_, lap, all) => <Lap key={lap} lap={lap} shade={shades[shadeOf(lap, all.length)]} filled={filled} {...rest} />);
}

/** The same without the graphics chip, whose drawings can be missing on a picture of the screen */
function Drawn({ size, parts, width, radiusOf, arc }: { size: number; parts: number[]; width: number; radiusOf: (index: number) => number; arc: (radius: number) => string }) {
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <G transform={`rotate(90 ${size / 2} ${size / 2})`} fill="none" strokeWidth={width} strokeLinecap="round">
        {RINGS.map(({ shades, track }, index) => {
          const path = arc(radiusOf(index));
          const long = radiusOf(index) * Math.PI * 1.5;
          return (
            <G key={track}>
              <Path d={path} stroke={track} />
              {parts[index] > 0.005 && laps(parts[index]).map((part, lap, all) => (
                <Path key={lap} d={path} stroke={shades[shadeOf(lap, all.length)]} strokeDasharray={part < 1 ? [part * long, 2 * long] : undefined} />
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** The three rings as open arcs, see trio.ts. 1 is a reached goal, and what is beyond it goes round again on top. */
export function Rings({ size, parts, signs }: { size: number; parts: number[]; signs?: 'watch' | 'phone' }) {
  const photo = useContext(InPhoto);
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
      {photo ? <Drawn size={size} parts={parts} width={width} radiusOf={radiusOf} arc={arc} /> : (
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
      )}
      {signs && (
        <Svg width={size} height={size} pointerEvents="none">
          {RINGS.map(({ track }, index) => {
            const away = radiusOf(index) * Math.SQRT1_2;
            return parts[index] > 0.005 && <G key={track} transform={`translate(${middle - away} ${middle + away}) scale(${width / 27})`}>{SIGNS[signs][index]}</G>;
          })}
        </Svg>
      )}
    </View>
  );
}
