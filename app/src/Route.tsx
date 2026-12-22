import { Canvas, Circle, LinearGradient, Path as Line, Vertices, usePathValue } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, withDecay, withSpring, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { heights, look, shapeOf, type RoutePoint, type Seen } from './route';
import { color } from './theme';

/** The path from above, small enough for a card */
export function RouteSmall({ points, size, tint }: { points: RoutePoint[]; size: number; tint: string }) {
  const line = useMemo(
    () => look(shapeOf(points, 80), size, 0, 0).map(({ x, top }, index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${top.toFixed(1)}`).join(''),
    [points, size],
  );
  return (
    <Svg width={size} height={size}>
      <Path d={line} stroke={tint} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function Height({ seen, index, upright, size, children }: {
  seen: SharedValue<Seen[]>;
  index: number;
  upright: SharedValue<number>;
  size: number;
  children: string;
}) {
  const place = useAnimatedStyle(() => {
    const { x, top } = seen.value[index];
    return { opacity: upright.value, transform: [{ translateX: Math.min(size - 70, Math.max(0, x - 35)) }, { translateY: top - 24 }] };
  });
  return <Animated.Text style={[styles.height, place]}>{children}</Animated.Text>;
}

/** The path as a wall that is as high as the ground was. Slide sideways to turn it. Drawn by the graphics chip. */
export function Route({ points, size, upright }: { points: RoutePoint[]; size: number; upright: boolean }) {
  const turn = useSharedValue(0.45);
  const from = useSharedValue(0);
  const up = useSharedValue(upright ? 1 : 0);
  useEffect(() => {
    // Without the whole turns, or it would spin back through all of them
    turn.value = Math.atan2(Math.sin(turn.value), Math.cos(turn.value));
    up.value = withSpring(upright ? 1 : 0, { duration: 520, dampingRatio: 1 });
  }, [upright]);

  const turning = usePanGesture({
    enabled: upright,
    activeOffsetX: [-5, 5],
    failOffsetY: [-12, 12],
    onActivate: () => {
      from.value = turn.value;
    },
    onUpdate: ({ translationX }) => {
      turn.value = from.value - translationX / 90;
    },
    onDeactivate: ({ velocityX }) => {
      turn.value = withDecay({ velocity: -velocityX / 90, deceleration: 0.996 });
    },
  });

  const { shape, shades, high, highest, lowest } = useMemo(() => {
    const shape = shapeOf(points, 160);
    const find = (z: number) => shape.reduce((best, point, index) => (Math.abs(point.z - z) < Math.abs(shape[best].z - z) ? index : best), 0);
    return {
      shape,
      // Every corner's place in the gradient: bright at the path, gone at the ground
      shades: shape.flatMap(() => [{ x: 0, y: 0 }, { x: 0, y: 1 }]),
      high: heights(points),
      highest: find(1),
      lowest: find(0),
    };
  }, [points]);
  const seen = useDerivedValue(() => look(shape, size, turn.value, up.value));
  const wall = useDerivedValue(() => seen.value.flatMap(({ x, top, foot }) => [{ x, y: top }, { x, y: foot }]));
  const line = usePathValue((path) => {
    'worklet';
    seen.value.forEach(({ x, top }, index) => (index ? path.lineTo(x, top) : path.moveTo(x, top)));
  });
  const start = useDerivedValue(() => ({ x: seen.value[0].x, y: seen.value[0].top }));
  const finish = useDerivedValue(() => {
    const { x, top } = seen.value[seen.value.length - 1];
    return { x, y: top };
  });

  return (
    <GestureDetector gesture={turning}>
      <View style={{ width: size, height: size }} accessible accessibilityLabel="The path you took">
        <Canvas style={{ width: size, height: size }} pointerEvents="none">
          <Vertices vertices={wall} textures={shades} mode="triangleStrip">
            <LinearGradient start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} colors={['rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']} />
          </Vertices>
          <Line path={line} style="stroke" strokeWidth={3} strokeJoin="round" strokeCap="round" color={color.text} />
          <Circle c={start} r={5} color={color.green} />
          <Circle c={finish} r={6} color={color.orange} />
        </Canvas>
        {high && (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <Height seen={seen} index={highest} upright={up} size={size}>{`▲ ${Math.round(Math.max(...high))} m`}</Height>
            <Height seen={seen} index={lowest} upright={up} size={size}>{`▼ ${Math.round(Math.min(...high))} m`}</Height>
          </View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  height: { position: 'absolute', width: 70, textAlign: 'center', color: color.text, fontSize: 12, fontWeight: '700' },
});
