import { useEffect } from 'react';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { color } from './theme';

const RINGS = [
  { full: color.red, dim: '#4a1010' },
  { full: color.yellow, dim: '#4a400c' },
  { full: color.blue, dim: '#0d2b52' },
];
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

const MovingPath = Animated.createAnimatedComponent(Path);

/** Fills up to where it should be, from where it was */
function Filling({ d, length, part, stroke }: { d: string; length: number; part: number; stroke: string }) {
  const filled = useSharedValue(0);
  useEffect(() => {
    filled.value = withTiming(Math.min(part, 1), { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [part]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - filled.value) }));
  // The gap is longer than the arc, so that the round end of the next dash stays out of sight
  return <MovingPath d={d} stroke={stroke} strokeDasharray={[length, length * 2]} animatedProps={props} />;
}

/** Move, exercise and stand as three open arcs. 1 is a reached goal. */
export function Rings({ size, parts, signs = false }: { size: number; parts: number[]; signs?: boolean }) {
  const width = size * (signs ? 0.095 : 0.118);
  const step = width * 1.14;
  const middle = size / 2;
  const point = (radius: number, degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return [middle + radius * Math.sin(angle), middle - radius * Math.cos(angle)];
  };
  const arc = (radius: number, part: number) => {
    const turn = 270 * Math.min(part, 1);
    return `M${point(radius, 225).join(' ')}A${radius} ${radius} 0 ${turn > 180 ? 1 : 0} 1 ${point(radius, 225 + turn).join(' ')}`;
  };
  return (
    <Svg width={size} height={size} fill="none" strokeWidth={width} strokeLinecap="round">
      {RINGS.map(({ full, dim }, index) => {
        const radius = middle - width / 2 - (signs ? 2 : 0) - index * step;
        const [x, y] = point(radius, 225);
        return (
          <G key={full}>
            <Path d={arc(radius, 1)} stroke={dim} />
            {parts[index] > 0.005 && (signs
              ? <Filling d={arc(radius, 1)} length={1.5 * Math.PI * radius} part={parts[index]} stroke={full} />
              : <Path d={arc(radius, parts[index])} stroke={full} />)}
            {signs && parts[index] > 0.005 && <G transform={`translate(${x} ${y}) scale(${width / 27})`}>{SIGNS[index]}</G>}
          </G>
        );
      })}
    </Svg>
  );
}
