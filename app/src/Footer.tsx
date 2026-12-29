import { useState, type ComponentType } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { NativeDock } from './native';
import { Glass } from './Glass';
import { feel } from './haptics';
import { LIVELY } from './motion';

const CELL = 56;
const HEIGHT = 54;
const LEFT = 16;
/** How far above the bar the finger may go before letting go means "never mind" */
const GIVE_UP = 70;
const NONE = -1;

/** At most this wide, and less when the phone is too narrow for all of them */
const DOCK_CELL = 66;
const DOCK_HEIGHT = 62;

type Tab = { name: string; Icon: ComponentType };
type Props = {
  tabs: Tab[];
  selected: number;
  at: SharedValue<number>;
  onSelect: (index: number) => void;
  bottom: number;
};

function Cell({ index, at, over, children }: { index: number; at: SharedValue<number>; over: SharedValue<number>; children: React.ReactNode }) {
  // Lights up along with the page that comes in
  const light = useAnimatedStyle(() => ({
    opacity: 1 - 0.58 * Math.min(1, Math.abs((over.value === NONE ? at.value : over.value) - index)),
  }));
  return <Animated.View style={[styles.cell, light]}>{children}</Animated.View>;
}

/** Tap an icon, or hold the bar and slide: the glass follows the finger and the page opens on release. */
export const Footer = isLiquidGlassAvailable() ? Dock : Bar;

/** Apple's own glass, see Dock.swift */
function Dock({ tabs, selected, onSelect, bottom }: Props) {
  const { width } = useWindowDimensions();
  const cell = Math.min(DOCK_CELL, Math.floor((width - 2 * LEFT - 8) / tabs.length));
  return (
    <NativeDock
      style={{ position: 'absolute', left: LEFT, bottom, width: cell * tabs.length + 8, height: DOCK_HEIGHT }}
      selected={selected}
      onChoose={({ nativeEvent }) => onSelect(nativeEvent.index)}
    />
  );
}

/** For phones without Liquid Glass */
function Bar({ tabs, selected, at, onSelect, bottom }: Props) {
  const [held, setHeld] = useState(false);
  const x = useSharedValue(0);
  const size = useSharedValue(1);
  const over = useSharedValue(NONE);
  const last = tabs.length - 1;
  /** Where the finger last felt something, and where it came down */
  const felt = useSharedValue(0);
  const from = useSharedValue(NONE);

  useAnimatedReaction(
    () => over.value,
    (now, before) => {
      if (before === null || now === before) return;
      if (now !== NONE) scheduleOnRN(feel.knock);
      if ((now === NONE) !== (before === NONE)) {
        size.value = withSpring(now === NONE ? 1 : 1.18, LIVELY);
        scheduleOnRN(setHeld, now !== NONE);
      }
    },
  );

  const cell = (finger: number) => {
    'worklet';
    return Math.min(last, Math.max(0, Math.floor(finger / CELL)));
  };
  const pan = usePanGesture({
    minDistance: 0,
    shouldCancelWhenOutside: false,
    onBegin: (event) => {
      over.value = cell(event.x);
      x.value = over.value * CELL;
      felt.value = event.x;
      from.value = over.value;
    },
    onUpdate: (event) => {
      const next = event.translationY < -GIVE_UP ? NONE : cell(event.x);
      if (next !== over.value) felt.value = event.x;
      else if (next !== NONE && Math.abs(event.x - felt.value) >= CELL / 2) {
        felt.value = event.x;
        scheduleOnRN(feel.brush);
      }
      over.value = next;
      if (Math.abs(event.translationX) > 4) x.value = Math.min(last * CELL, Math.max(0, event.x - CELL / 2));
    },
    // Comes after a tap too, which never becomes a slide
    onFinalize: () => {
      if (over.value === NONE) return;
      x.value = withSpring(over.value * CELL, LIVELY);
      if (over.value !== from.value) scheduleOnRN(feel.drop);
      scheduleOnRN(onSelect, over.value);
      over.value = NONE;
    },
  });
  const glass = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { scale: size.value }] }));

  return (
    <GestureDetector gesture={pan}>
      <View style={[styles.bar, { bottom, width: CELL * tabs.length }]}>
        <Animated.View pointerEvents="none" style={[styles.glass, glass]}>
          <Glass on={held} radius={HEIGHT / 2} />
        </Animated.View>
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
            <Cell index={index} at={at} over={over}><Icon /></Cell>
          </View>
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: LEFT, height: HEIGHT, flexDirection: 'row' },
  glass: { position: 'absolute', width: CELL, height: HEIGHT },
  cell: { width: CELL, height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
