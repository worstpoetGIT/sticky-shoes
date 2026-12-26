import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { INK } from './ink';
import { isSnow, isStorm, type Moment, type Page } from './sky';

export type Sign = 'sun' | 'moon' | 'some' | 'some night' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog' | 'wind' | 'warm';

export function signOf({ code, dark }: Pick<Moment, 'code' | 'dark'>): Sign {
  if (code <= 1) return dark ? 'moon' : 'sun';
  if (code === 2) return dark ? 'some night' : 'some';
  if (code === 45 || code === 48) return 'fog';
  return isStorm(code) ? 'storm' : isSnow(code) ? 'snow' : code === 3 ? 'cloud' : 'rain';
}
export const SIGN_OF: Record<Page, Sign> = { Temperature: 'warm', Precipitation: 'rain', Sun: 'sun', Clouds: 'cloud', Air: 'wind', Moon: 'moon' };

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

type Move = 'turn' | 'fall' | 'drift' | 'blow' | 'flash';
/** A part of a sign, and how it moves */
function Part({ d, size, line, move, late = 0, still, children }: { d?: string; size: number; line: number; move?: Move; late?: number; still: boolean; children?: ReactNode }) {
  const at = useLoop({ turn: 16_000, fall: 1500, drift: 2600, blow: 1500, flash: 2400 }[move ?? 'turn'], move === 'drift' || move === 'blow', still || !move);
  const one = size / 24;
  const how = {
    turn: { transform: [{ rotate: at.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] },
    // Falls, fades and starts again, each at its own time
    fall: {
      opacity: at.interpolate({ inputRange: [0, 0.2, 0.7, 1], outputRange: late ? [0.25, 0.3, 1, 0.25] : [0.25, 1, 1, 0.25] }),
      transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [(-1.6 - late) * one, (2.2 - late) * one] }) }],
    },
    drift: { transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [-0.5 * one, 0.5 * one] }) }] },
    blow: { transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [(-1 + late) * one, (1 - late) * one] }) }] },
    flash: { opacity: at.interpolate({ inputRange: [0, 0.08, 0.14, 0.22, 0.6, 1], outputRange: [1, 0.15, 1, 0.3, 1, 1] }) },
  };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, move && !still && how[move]]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={INK} strokeWidth={line} strokeLinecap="round" strokeLinejoin="round">
        {d ? <Path d={d} /> : children}
      </Svg>
    </Animated.View>
  );
}

const CLOUD = 'M7 15.5A3.8 3.8 0 0 1 7.2 8A5.3 5.3 0 0 1 17.3 8.9A3.4 3.4 0 0 1 17.4 15.5Z';
const MOON = 'M19.5 14.2A8 8 0 1 1 9.8 4.5A6.4 6.4 0 0 0 19.5 14.2Z';
const RAYS = 'M12 2.2V4.6M12 19.4V21.8M2.2 12H4.6M19.4 12H21.8M5.1 5.1L6.8 6.8M17.2 17.2L18.9 18.9M5.1 18.9L6.8 17.2M17.2 6.8L18.9 5.1';

/** The weather as a line drawing that moves a little. `still`: for the small ones. */
export function SkySign({ sign, size, line = 1.7, still = false }: { sign: Sign; size: number; line?: number; still?: boolean }) {
  const own = { size, line, still };
  return (
    <View style={{ width: size, height: size }} pointerEvents="none">
      {sign === 'sun' && <><Part {...own}><Circle cx={12} cy={12} r={4.4} /></Part><Part {...own} d={RAYS} move="turn" /></>}
      {sign === 'moon' && <Part {...own} d={MOON} move="drift" />}
      {(sign === 'some' || sign === 'some night') && (
        <>
          <Part {...own} d={sign === 'some' ? 'M12.6 5.4A3.7 3.7 0 0 1 19.4 8.4M15.6 1.6V2.7M20.6 3.6L19.8 4.4M22.6 8.6H21.5M10.6 3.6L11.4 4.4' : 'M14 4.6A5 5 0 0 0 20.6 9.6A5.2 5.2 0 0 0 16.4 3.2A5 5 0 0 1 14 4.6Z'} />
          <Part {...own} d="M6.4 19A3.6 3.6 0 0 1 6.6 11.8A5 5 0 0 1 16.2 12.7A3.2 3.2 0 0 1 16.3 19Z" move="drift" />
        </>
      )}
      {['cloud', 'rain', 'snow', 'storm', 'fog'].includes(sign) && <Part {...own} d={CLOUD} move={sign === 'cloud' ? 'drift' : undefined} />}
      {sign === 'rain' && <><Part {...own} d="M8 18.2L7.3 20.6M16 18.2L15.3 20.6" move="fall" /><Part {...own} d="M12 18.2L11.3 20.6" move="fall" late={0.8} /></>}
      {sign === 'snow' && <><Part {...own} d="M8 19.4V19.5M16 19.4V19.5" move="fall" /><Part {...own} d="M12 19.4V19.5" move="fall" late={0.8} /></>}
      {sign === 'storm' && <Part {...own} d="M12.8 14L10 18.2H13.4L11.2 22.2" move="flash" />}
      {sign === 'fog' && <Part {...own} d="M5 18.6H19M7.5 21.6H16.5" move="drift" />}
      {sign === 'wind' && <><Part {...own} d="M3 9.4H13.4A2.7 2.7 0 1 0 10.9 5.6" move="blow" /><Part {...own} d="M3 13H18.2A2.8 2.8 0 1 1 15.6 16.9M5.5 16.6H10.4" move="blow" late={1.7} /></>}
      {sign === 'warm' && <Part {...own} d="M9.6 13.9V5.4A2.4 2.4 0 0 1 14.4 5.4V13.9A4.3 4.3 0 1 1 9.6 13.9ZM12 9V17.4" />}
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
      <Circle cx={12} cy={12} r={r} stroke={INK} strokeOpacity={0.45} strokeWidth={1.2} fill="none" />
      <Path d={`M12 ${12 - r}A${r} ${r} 0 0 ${outer} 12 ${12 + r}A${edge} ${r} 0 0 ${inner} 12 ${12 - r}Z`} fill={INK} />
    </Svg>
  );
}
