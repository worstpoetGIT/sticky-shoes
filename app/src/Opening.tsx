// The first seconds of the app: the two people of the icon walk, a shoe sticks, the camera comes close, and with the shoe the name comes out of the gum. The camera dives into it, and out of its dark comes the app. It waits until
// the app behind it is ready, so that nothing else goes on while they move, and everything on it is drawn in one go.
import { Canvas, Group, Image as SkiaImage, ImageShader, Rect, Text, useFont, useImage, Vertices, type SkFont, type SkImage } from '@shopify/react-native-skia';
import { hide } from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaFrame } from 'react-native-safe-area-context';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { sound } from './core';
import { feel } from './haptics';
import { log } from './log';
import { openingMoves, openingOver, useOpening } from './openingState';
import { soundFile } from './soundFile';
import { BANG, cameraAt, DARK, diveAt, DIVES, DONE, drawnAt, filmAt, letterAt, START, STUCK, TEXTURE, TRIANGLES } from './walk';

const PAPER = '#f0f0ec';
const DARKEST = '#060706';
/** How large the icon is drawn, in points for each of its 1024. The picture of the start has the same size, see app.json. */
const SCALE = 0.42;
/** How much closer the camera gets to the shoe */
const NEAR = 2.5;
/** In the name, in sizes of the letters: the place with the most ink around it, which fills the screen in the end */
const INK = { x: -0.781, y: -0.431 };
const sizeFor = (width: number) => Math.min(92, width / 4.3);
/** Android shows a start picture only in a small circle, so there they grow to their size */
const FIRST = Platform.OS === 'android' ? 0.184 : SCALE;

/** `clock`: in milliseconds. A plain number draws only that moment. */
export function Scene({ clock, image, icon: drawn, font, width, height }: { clock: SharedValue<number> | number; image: SkImage; /** The picture of the start: the icon without its paper */ icon: SkImage; font: SkFont; width: number; height: number }) {
  const at = <T,>(of: (t: number) => T) => (typeof clock === 'number' ? of(clock) : useDerivedValue(() => of(clock.value)));
  const [middle, centre] = [width / 2, height / 2];
  const vertices = at((t) => {
    'worklet';
    return filmAt(t);
  });
  // The first drawing is the icon as it is
  const still = at((t) => {
    'worklet';
    return drawnAt(t) <= START ? 1 : 0;
  });
  const moving = at((t) => {
    'worklet';
    // Not quite 0: what cannot be seen at all is not drawn, and then the large picture would only be unpacked when they begin to walk
    return drawnAt(t) <= START ? 0.01 : 1;
  });
  // The shoe and the gum come to stand here, and out of the gum comes the name: in the middle of the screen
  const ground = height * 0.6;
  const icon = at((t) => {
    'worklet';
    const part = Math.min(1, (t - START) / 420);
    const first = FIRST + (SCALE - FIRST) * (1 - (1 - part) ** 3);
    const { near, x, y } = cameraAt(t);
    const scale = first * NEAR ** near;
    // Where that spot would be without the camera, and where the camera brings it
    const [left, top] = [middle + (x - 512) * first, centre + (y - 512) * first];
    return [{ translateX: left + (middle - left) * near }, { translateY: top + (ground - top) * near }, { scale }, { translateX: -x }, { translateY: -y }];
  });
  const size = sizeFor(width);
  /** Where a line of the name stands: the second on the gum, the first on the second */
  const foot = ground - 2;
  const line = foot - size * 0.88;
  const letters = ['Sticky', 'Shoes'].flatMap((word, row) => [...word].map((letter, own) => {
    const wide = font.measureText(word).width;
    const [before, after] = [font.measureText(word.slice(0, own)).width, font.measureText(word.slice(0, own + 1)).width];
    return { letter, row, own, x: middle - wide / 2 + (before + after) / 2, half: (after - before) / 2 };
  }));
  const dive = at((t) => {
    'worklet';
    const { into, times } = diveAt(t);
    // The middle of the thickest letter
    const [x, y] = [INK.x * size, INK.y * size];
    const spot = { x: middle + x, y: line + y };
    const slow = Math.min(1, into * 2.2);
    const on = slow * slow * (3 - 2 * slow);
    return [{ translateX: spot.x + (middle - spot.x) * on }, { translateY: spot.y + (centre - spot.y) * on }, { scale: times }, { translateX: -spot.x }, { translateY: -spot.y }];
  });
  // In the letter there is only its dark, and that goes away from over the app
  const scene = at((t) => {
    'worklet';
    return t < DARK ? 1 : 0;
  });
  const dark = at((t) => {
    'worklet';
    return t < DARK ? 0 : 1 - diveAt(t).app;
  });
  return (
    <Group>
      <Group opacity={scene}>
        <Rect x={0} y={0} width={width} height={height} color={PAPER} />
        <Group transform={dive}>
          <Group transform={icon}>
            <Group opacity={still}><SkiaImage image={drawn} x={0} y={0} width={1024} height={1024} fit="fill" sampling={{ filter: 1, mipmap: 2 }} /></Group>
            <Group opacity={moving}>
              <Vertices vertices={vertices} textures={TEXTURE} indices={TRIANGLES}>
                <ImageShader image={image} tx="clamp" ty="clamp" fit="none" sampling={{ filter: 1, mipmap: 2 }} />
              </Vertices>
            </Group>
          </Group>
          {letters.map((one) => <Letter key={`${one.row}${one.own}`} {...one} at={at} font={font} foot={foot} size={size} />)}
        </Group>
      </Group>
      <Rect x={0} y={0} width={width} height={height} color={DARKEST} opacity={dark} />
    </Group>
  );
}

type At = <T>(of: (t: number) => T) => T | SharedValue<T>;
/** One letter of the name, on its own feet */
function Letter({ letter, row, own, x, half, at, font, foot, size }: { letter: string; row: number; own: number; x: number; half: number; at: At; font: SkFont; foot: number; size: number }) {
  const transform = at((t) => {
    'worklet';
    const { high, wide, skew } = letterAt(t, own);
    // The first line stands on the second, and goes up and down with it
    const under = row ? 0 : letterAt(t, own).high * size * 0.88;
    return [{ translateX: x }, { translateY: foot - under }, { skewX: -skew }, { scaleX: wide }, { scaleY: high }];
  });
  return <Group transform={transform}><Text font={font} text={letter} x={-half} y={0} color={DARKEST} /></Group>;
}

/** If the picture or the letters never come, the app opens without */
const GIVE_UP = 3000;
/** Of the screen, until the canvas has surely drawn once */
const FRAMES = 3;

/** Over everything. Drawn only while somebody looks: until then the picture of the start stays. */
export const Opening = () => (useOpening().stage === 'on' ? <Film /> : null);

function Film() {
  const { skip } = useOpening();
  const { width, height } = useSafeAreaFrame();
  const image = useImage(require('../assets/opening.webp'));
  const icon = useImage(require('../assets/splash.png'));
  const font = useFont(require('../assets/fonts/PeaceSans.otf'), sizeFor(width));
  const clock = useSharedValue(START);
  const calm = useReducedMotion();
  const [drawn, setDrawn] = useState(false);
  /** Below the canvas lies the picture of the start, for as long as the canvas needs for its first picture */
  const [under, setUnder] = useState(true);
  /** The signs of the phone at the top are dark on the paper, and light on the app */
  const [dark, setDark] = useState(false);
  const loaded = !!image && !!icon && !!font;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const playing = useRef<'walk' | 'end' | null>(null);

  const later = (wait: number, work: () => void) => void timers.current.push(setTimeout(work, wait));
  const stop = () => {
    timers.current.splice(0).forEach(clearTimeout);
    sound.stop();
  };
  const play = (part: 'walk' | 'end') => {
    if (playing.current === part || playing.current === 'end') return;
    if (playing.current) stop();
    playing.current = part;
    const from = part === 'walk' ? START : DARK;
    clock.value = from;
    clock.value = withTiming(DONE, { duration: DONE - from, easing: Easing.linear });
    // Reading the rest of the app keeps this thread busy, but not the one that moves the picture
    later(30, openingMoves);
    later(DONE - from + 60, openingOver);
    if (part === 'end') {
      setUnder(false);
      return setDark(true);
    }
    sound.play();
    later(500, () => setUnder(false));
    later(STUCK - START, feel.press);
    later(BANG - START, feel.press);
    later(DARK - START, () => setDark(true));
    log(`Opening: began ${Math.round(performance.now())} ms after our code did`);
  };

  useEffect(() => {
    if (!calm) sound.load(Image.resolveAssetSource(soundFile)?.uri ?? '');
    const end = setTimeout(() => playing.current || openingOver(), GIVE_UP);
    return () => {
      clearTimeout(end);
      stop();
    };
  }, []);
  useEffect(() => {
    if (!loaded) return;
    // Android draws nothing below its picture of the start
    if (Platform.OS === 'android') hide();
    const ready = () => setDrawn(true);
    // Asked on the thread that draws: the first time takes longest, because the picture is unpacked for it
    scheduleOnUI(() => {
      'worklet';
      const wait = (left: number) => {
        'worklet';
        if (left) requestAnimationFrame(() => wait(left - 1));
        else scheduleOnRN(ready);
      };
      wait(FRAMES);
    });
  }, [loaded]);
  useEffect(() => {
    if (!drawn) return;
    hide();
    play(skip || calm ? 'end' : 'walk');
  }, [drawn, skip]);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Sticky Shoes" accessibilityHint="Goes on to the app" accessibilityViewIsModal style={StyleSheet.absoluteFill} onPress={() => !dark && playing.current && play('end')}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      {under && (
        <View style={styles.under}>
          <Image source={require('../assets/splash.png')} fadeDuration={0} style={styles.first} />
        </View>
      )}
      {/* The same colours as in the picture of the start, which knows no others */}
      {loaded && (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none" colorSpace="srgb">
          <Scene clock={clock} image={image} icon={icon} font={font} width={width} height={height} />
        </Canvas>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  under: { ...StyleSheet.absoluteFill, backgroundColor: PAPER, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  first: { width: 1024 * FIRST, height: 1024 * FIRST },
});
