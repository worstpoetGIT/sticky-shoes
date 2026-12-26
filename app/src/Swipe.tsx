import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from './haptics';
import { LIVELY } from './motion';
import { Text } from './Text';
import { color } from './theme';
import { HALF, Touch } from './ui';

/** Two of them fit into a card */
const BUTTON = 66;
const OPEN = 2 * BUTTON + 8;

/** A card that slides left to show Edit and Delete. A tap opens it too. */
export function Swipe({ open, onOpen, onEdit, onDelete, name, children }: {
  open: boolean;
  onOpen: (open: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
  name: string;
  children: ReactNode;
}) {
  const x = useSharedValue(0);
  // Letting go after a slide must not count as a tap
  const slidAt = useRef(0);
  const slid = (to: boolean) => {
    slidAt.current = Date.now();
    if (to !== open) feel.tick();
    onOpen(to);
  };
  useEffect(() => {
    x.value = withSpring(open ? -OPEN : 0, LIVELY);
  }, [open]);

  const pan = usePanGesture({
    // Only a sideways slide: up and down still scrolls the page
    activeOffsetX: open ? [-8, 8] : -8,
    failOffsetX: open ? undefined : 8,
    failOffsetY: [-10, 10],
    onUpdate: ({ translationX }) => {
      const at = Math.min(0, translationX - (open ? OPEN : 0));
      x.value = at < -OPEN ? -OPEN + (at + OPEN) / 4 : at;
    },
    onDeactivate: ({ velocityX }) => {
      const to = x.value + velocityX * 0.15 < -OPEN / 2;
      x.value = withSpring(to ? -OPEN : 0, { ...LIVELY, velocity: velocityX });
      scheduleOnRN(slid, to);
    },
  });
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <Animated.View style={HALF} layout={LinearTransition.duration(260)} entering={FadeIn.duration(200)} exiting={FadeOut.duration(160)}>
      <View style={styles.buttons} pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open}>
        <Touch name={`Edit ${name}`} onPress={onEdit} style={styles.button}>
          <Text style={[styles.text, { color: color.blue }]}>Edit</Text>
        </Touch>
        <Touch name={`Delete ${name}`} onPress={onDelete} style={styles.button}>
          <Text style={[styles.text, { color: color.red }]}>Delete</Text>
        </Touch>
      </View>
      <GestureDetector gesture={pan}>
      <Animated.View style={place}>
        <Touch radius={22} onPress={() => Date.now() - slidAt.current > 300 && onOpen(!open)} style={styles.card}>
          {children}
        </Touch>
      </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  buttons: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  button: { width: BUTTON, height: 44, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: color.card, borderRadius: 22, padding: 14 },
});
