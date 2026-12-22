import { useMemo, useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';
import { heights, look, shapeOf, type RoutePoint, type Seen } from './route';
import { color } from './theme';

const line = (seen: Seen[]) => seen.map(({ x, top }, index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${top.toFixed(1)}`).join('');

/** The path from above, small enough for a card */
export function RouteSmall({ points, size, tint }: { points: RoutePoint[]; size: number; tint: string }) {
  const seen = useMemo(() => look(shapeOf(points, 80), size, 0, false), [points, size]);
  if (!seen.length) return null;
  return (
    <Svg width={size} height={size}>
      <Path d={line(seen)} stroke={tint} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** The path as a wall that is as high as the ground was. Slide sideways to turn it. */
export function Route({ points, size, upright }: { points: RoutePoint[]; size: number; upright: boolean }) {
  const [turn, setTurn] = useState(0.45);
  const now = useRef({ turn, from: 0 });
  now.current.turn = turn;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 5 && Math.abs(dx) > Math.abs(dy),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => (now.current.from = now.current.turn),
      onPanResponderMove: (_, { dx }) => setTurn(now.current.from - dx / 90),
    }),
  ).current;

  const shape = useMemo(() => shapeOf(points, 110), [points]);
  const high = useMemo(() => heights(points), [points]);
  const seen = look(shape, size, upright ? turn : 0, upright);
  if (!seen.length) return null;

  const walls = seen
    .slice(1)
    .map((to, index) => ({ from: seen[index], to }))
    .sort((a, b) => b.from.far + b.to.far - a.from.far - a.to.far);
  const label = (index: number, sign: string, metres: number) => {
    const { x, top } = seen[index];
    const at = Math.min(size - 30, Math.max(30, x));
    return (
      <G key={sign}>
        <Path d={`M${x} ${top - 3}V${top - 18}`} stroke={color.text} strokeOpacity={0.6} strokeWidth={1} />
        <SvgText x={at} y={top - 23} fill={color.text} fontSize={12} fontWeight="700" textAnchor="middle">{`${sign} ${Math.round(metres)} m`}</SvgText>
      </G>
    );
  };
  const [first, last] = [seen[0], seen[seen.length - 1]];
  const find = (z: number) => shape.reduce((best, point, index) => (Math.abs(point.z - z) < Math.abs(shape[best].z - z) ? index : best), 0);

  return (
    <View {...(upright ? pan.panHandlers : {})} style={{ width: size, height: size }} accessibilityLabel="The path you took">
      <View pointerEvents="none">
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#fff" stopOpacity={0.6} />
              <Stop offset="1" stopColor="#fff" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          {upright &&
            walls.map(({ from, to }, index) => (
              <Polygon
                key={index}
                points={`${from.x},${from.top} ${to.x},${to.top} ${to.x},${to.foot} ${from.x},${from.foot}`}
                fill="url(#wall)"
                // Walls that face you are lighter than those seen from the side
                fillOpacity={0.3 + 0.7 * Math.abs((to.x - from.x) / (Math.hypot(to.x - from.x, to.foot - from.foot) || 1))}
              />
            ))}
          <Path d={line(seen)} stroke={color.text} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          <Circle cx={first.x} cy={first.top} r={5} fill={color.green} />
          <Circle cx={last.x} cy={last.top} r={6} fill={color.orange} />
          {upright && high && [label(find(1), '▲', Math.max(...high)), label(find(0), '▼', Math.min(...high))]}
        </Svg>
      </View>
    </View>
  );
}
