import { useEffect, type ComponentType } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { NativeDock, NativeGlass } from './native';
import { feel } from './haptics';
import { LIVELY } from './motion';

const LEFT = 16;
/** How far above the bar the finger may go before letting go means "never mind" */
const GIVE_UP = 70;
const NONE = -1;

/** At most this wide, and less when the phone is too narrow for all of them */
const DOCK_CELL = 66;
const DOCK_HEIGHT = 62;
/** Around the icons, inside of the glass */
const RIM = 4;
const cellOf = (width: number, count: number) => Math.min(DOCK_CELL, Math.floor((width - 2 * LEFT - 2 * RIM) / count));

type Tab = { name: string; Icon: ComponentType<{ white?: boolean }> };
type Props = {
  tabs: Tab[];
  selected: number;
  onSelect: (index: number) => void;
  bottom: number;
};

/** Tap an icon, or hold the bar and slide: the glass follows the finger and the page opens on release. */
export const Footer = isLiquidGlassAvailable() ? Dock : Bar;

/** Apple's own glass, see Dock.swift */
function Dock({ tabs, selected, onSelect, bottom }: Props) {
  const { width } = useWindowDimensions();
  const cell = cellOf(width, tabs.length);
  return (
    <NativeDock
      style={{ position: 'absolute', left: LEFT, bottom, width: cell * tabs.length + 2 * RIM, height: DOCK_HEIGHT }}
      selected={selected}
      onChoose={({ nativeEvent }) => onSelect(nativeEvent.index)}
    />
  );
}

/** White, and in its colours as far as the lens is over it */
function Cell({ index, lens, width, Icon }: { index: number; lens: SharedValue<number>; width: number; Icon: Tab['Icon'] }) {
  // A value of its own: a function in between would hide from the styles that they have to follow the lens
  const near = useDerivedValue(() => Math.max(0, 1 - Math.abs(lens.value - index)));
  const bright = useAnimatedStyle(() => ({ opacity: near.value }));
  const plain = useAnimatedStyle(() => ({ opacity: 1 - near.value }));
  return (
    <View style={[styles.cell, { width }]}>
      <Animated.View style={plain}><Icon white /></Animated.View>
      <Animated.View style={[styles.cell, styles.over, bright]}><Icon /></Animated.View>
    </View>
  );
}

/**
 * For phones without Apple's glass: as big as the one of the iPhone, on the glass of Glass.kt. Nothing here is drawn anew while a finger is
 * down: that could cost the end of the touch, and then the page never came.
 */
function Bar({ tabs, selected, onSelect, bottom }: Props) {
  const { width } = useWindowDimensions();
  const wide = cellOf(width, tabs.length);
  const last = tabs.length - 1;
  /** Where the lens is, in icons: 0.5 is halfway to the second */
  const lens = useSharedValue(selected);
  const chosen = useSharedValue(selected);
  const size = useSharedValue(1);
  const over = useSharedValue(NONE);
  /** Where the finger last felt something, and where it came down */
  const felt = useSharedValue(0);
  const from = useSharedValue(NONE);

  // Also when something else than the dock opened the page
  useEffect(() => {
    chosen.value = selected;
    if (over.value === NONE) lens.value = withSpring(selected, LIVELY);
  }, [selected]);

  useAnimatedReaction(
    () => over.value,
    (now, before) => {
      if (before === null || now === before) return;
      if (now !== NONE) scheduleOnRN(feel.knock);
      if ((now === NONE) !== (before === NONE)) size.value = withSpring(now === NONE ? 1 : 1.12, LIVELY);
    },
  );

  const cell = (finger: number) => {
    'worklet';
    return Math.min(last, Math.max(0, Math.floor((finger - RIM) / wide)));
  };
  const pan = usePanGesture({
    minDistance: 0,
    shouldCancelWhenOutside: false,
    onBegin: (event) => {
      over.value = cell(event.x);
      lens.value = withSpring(over.value, LIVELY);
      felt.value = event.x;
      from.value = over.value;
    },
    onUpdate: (event) => {
      const next = event.translationY < -GIVE_UP ? NONE : cell(event.x);
      if (next !== over.value) felt.value = event.x;
      else if (next !== NONE && Math.abs(event.x - felt.value) >= wide / 2) {
        felt.value = event.x;
        scheduleOnRN(feel.brush);
      }
      over.value = next;
      if (Math.abs(event.translationX) > 4) lens.value = Math.min(last, Math.max(0, (event.x - RIM) / wide - 0.5));
    },
    // Comes after a tap too, which never becomes a slide
    onFinalize: () => {
      if (over.value === NONE) {
        lens.value = withSpring(chosen.value, LIVELY);
        return;
      }
      chosen.value = over.value;
      lens.value = withSpring(over.value, LIVELY);
      if (over.value !== from.value) scheduleOnRN(feel.drop);
      scheduleOnRN(onSelect, over.value);
      over.value = NONE;
    },
  });
  const glass = useAnimatedStyle(() => ({ transform: [{ translateX: lens.value * wide }, { scale: size.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false} style={[styles.bar, { bottom, width: wide * tabs.length + 2 * RIM }]}>
        {NativeGlass ? <NativeGlass pointerEvents="none" style={StyleSheet.absoluteFill} /> : <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dark]} />}
        <Animated.View pointerEvents="none" style={[styles.lens, { width: wide }, glass]} />
        {tabs.map(({ name, Icon }, index) => (
          <View
            key={name}
            accessible
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected: index === selected }}
            onAccessibilityTap={() => onSelect(index)}
            pointerEvents="none"
          >
            <Cell index={index} lens={lens} width={wide} Icon={Icon} />
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: LEFT, height: DOCK_HEIGHT, padding: RIM, flexDirection: 'row' },
  dark: { borderRadius: DOCK_HEIGHT / 2, backgroundColor: 'rgba(28,28,31,0.92)' },
  lens: { position: 'absolute', left: RIM, top: RIM, height: DOCK_HEIGHT - 2 * RIM, borderRadius: DOCK_HEIGHT / 2 - RIM, backgroundColor: 'rgba(255,255,255,0.15)' },
  cell: { height: DOCK_HEIGHT - 2 * RIM, alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute', left: 0, top: 0, right: 0 },
});
