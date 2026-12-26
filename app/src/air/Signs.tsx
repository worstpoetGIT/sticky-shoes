import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { INK } from './ink';
import { PATHS, type Line } from './signPaths';
import { isSnow, isStorm, type Moment, type Page } from './sky';

export type Sign = 'sun' | 'moon' | 'some' | 'some night' | 'cloud' | 'shower' | 'shower night' | 'rain' | 'snow' | 'storm' | 'fog' | 'wind' | 'warm';

export function signOf({ code, dark }: Pick<Moment, 'code' | 'dark'>): Sign {
  if (code <= 1) return dark ? 'moon' : 'sun';
  if (code === 2) return dark ? 'some night' : 'some';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 80 && code <= 82) return dark ? 'shower night' : 'shower';
  return isStorm(code) ? 'storm' : isSnow(code) ? 'snow' : code === 3 ? 'cloud' : 'rain';
}
export const SIGN_OF: Record<Page, Sign> = { Temperature: 'warm', Precipitation: 'rain', Sun: 'sun', Clouds: 'cloud', Air: 'wind', Moon: 'moon' };

type Move = 'turn' | 'fall' | 'later' | 'glow' | 'blow' | 'against' | 'flash' | 'strike';
/** The lines of a sign, and how some of them move */
const SIGNS: Record<Sign, [line: Line, move?: Move][]> = {
  sun: [['sun'], ['rays', 'turn']],
  moon: [['moon']],
  some: [['low'], ['some'], ['someRays', 'glow']],
  'some night': [['low'], ['someMoon', 'glow']],
  cloud: [['cloud', 'blow']],
  shower: [['mid'], ['shower'], ['showerRays', 'glow'], ['rainMid', 'later'], ['rainMidLong', 'fall']],
  'shower night': [['mid'], ['showerMoon'], ['rainMid', 'later'], ['rainMidLong', 'fall']],
  rain: [['high'], ['rain', 'later'], ['rainLong', 'fall']],
  snow: [['high'], ['flake', 'fall'], ['flakeSmall', 'later']],
  storm: [['open'], ['bolt', 'flash'], ['boltBack', 'strike'], ['boltRain', 'later']],
  fog: [['high'], ['fog', 'blow'], ['fogLow', 'against']],
  wind: [['gust', 'blow'], ['gustMid', 'against'], ['gustLow', 'blow']],
  warm: [['warm'], ['warmth', 'glow']],
};
const TIME: Record<Move, number> = { turn: 24_000, fall: 1500, later: 1500, glow: 2400, blow: 2600, against: 2600, flash: 3200, strike: 3200 };

/** From 0 to 1 for ever. `back`: and to 0 again. */
function useLoop(time: number, back: boolean, still: boolean) {
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const go = (to: number) => Animated.timing(at, { toValue: to, duration: time, easing: back ? Easing.inOut(Easing.sin) : Easing.linear, useNativeDriver: true });
    const loop = Animated.loop(back ? Animated.sequence([go(1), go(0)]) : go(1));
    loop.start();
    return () => loop.stop();
  }, [still]);
  return at;
}

const Drawn = ({ lines, size, thick }: { lines: Line[]; size: number; thick: number }) => (
  <Svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke={INK} strokeWidth={thick} strokeLinecap="round" strokeLinejoin="round">
    {lines.map((line) => <Path key={line} d={PATHS[line]} />)}
  </Svg>
);

function Moving({ line, move, size, thick }: { line: Line; move: Move; size: number; thick: number }) {
  const back = move === 'glow' || move === 'blow' || move === 'against';
  const at = useLoop(TIME[move], back, false);
  const one = size / 32;
  const to = (inputRange: number[], outputRange: number[]) => at.interpolate({ inputRange, outputRange });
  // Along the slant of the drops. The two halves of the rain take turns, so that there is always some.
  const falling = (off: number) => ({
    opacity: off ? to([0, 0.3, 0.5, 0.7, 1], [1, 0.2, 0.2, 1, 1]) : to([0, 0.2, 0.75, 1], [0.2, 1, 1, 0.2]),
    transform: [{ translateX: to([0, 1], [0.7 * one, -0.7 * one]) }, { translateY: to([0, 1], [-0.8 * one, 0.8 * one]) }],
  });
  const style = {
    turn: { transform: [{ rotate: at.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
    fall: falling(0),
    later: falling(1),
    glow: { opacity: to([0, 1], [1, 0.45]) },
    blow: { transform: [{ translateX: to([0, 1], [-0.7 * one, 0.7 * one]) }] },
    against: { transform: [{ translateX: to([0, 1], [0.9 * one, -0.9 * one]) }] },
    flash: { opacity: to([0, 0.04, 0.1, 0.16, 0.3, 1], [1, 0.1, 1, 0.2, 1, 1]) },
    strike: { opacity: to([0, 0.5, 0.54, 0.6, 0.66, 0.8, 1], [1, 1, 0.1, 1, 0.2, 1, 1]) },
  }[move];
  return <Animated.View style={[StyleSheet.absoluteFill, style]}><Drawn lines={[line]} size={size} thick={thick} /></Animated.View>;
}

/** The weather in lines, some of which move a little. `still`: for the small ones. */
export function SkySign({ sign, size, line: thick = 1.5, still = false }: { sign: Sign; size: number; line?: number; still?: boolean }) {
  const all = SIGNS[sign];
  const rest = all.filter(([, move]) => still || !move).map(([line]) => line);
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {rest.length > 0 && <View style={StyleSheet.absoluteFill}><Drawn lines={rest} size={size} thick={thick} /></View>}
      {!still && all.map(([line, move]) => move && <Moving key={line} line={line} move={move} size={size} thick={thick} />)}
    </View>
  );
}

/** The moon as it is tonight: only the part with light on it is drawn full */
export function MoonSign({ lit, growing, size }: { lit: number; growing: boolean; size: number }) {
  const r = 9.4;
  // The edge of the shadow is half an ellipse
  const edge = Math.abs(1 - 2 * lit) * r;
  const outer = growing ? 1 : 0;
  const inner = lit > 0.5 ? outer : 1 - outer;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={r} stroke={INK} strokeWidth={1.1} fill="none" />
      <Path d={`M12 ${12 - r}A${r} ${r} 0 0 ${outer} 12 ${12 + r}A${edge} ${r} 0 0 ${inner} 12 ${12 - r}Z`} fill={INK} />
    </Svg>
  );
}
