import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, Text, View } from 'react-native';
import { feel } from './haptics';
import { color } from './theme';
import { Touch } from './ui';

const BUTTON = 76;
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
  const x = useRef(new Animated.Value(0)).current;
  const now = useRef({ open, onOpen });
  now.current = { open, onOpen };

  // Letting go after a slide must not count as a tap
  const slidAt = useRef(0);

  const settle = (to: boolean) =>
    Animated.spring(x, { toValue: to ? -OPEN : 0, useNativeDriver: true, speed: 24, bounciness: 4 }).start();
  useEffect(() => settle(open), [open]);

  const pan = useRef(
    PanResponder.create({
      // Only a sideways slide: up and down still scrolls the page
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
        Math.abs(dx) > 8 && Math.abs(dx) > 1.5 * Math.abs(dy) && (dx < 0 || now.current.open),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, { dx }) => {
        const at = Math.min(0, dx - (now.current.open ? OPEN : 0));
        x.setValue(at < -OPEN ? -OPEN + (at + OPEN) / 4 : at);
      },
      onPanResponderRelease: (_, { dx, vx }) => {
        slidAt.current = Date.now();
        const was = now.current.open;
        const to = dx - (was ? OPEN : 0) + vx * 150 < -OPEN / 2;
        if (to !== was) feel.tick();
        settle(to);
        now.current.onOpen(to);
      },
      onPanResponderTerminate: () => settle(now.current.open),
    }),
  ).current;

  return (
    <View>
      <View style={styles.buttons} pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open}>
        <Touch name={`Edit ${name}`} onPress={onEdit} style={styles.button}>
          <Text style={[styles.text, { color: color.blue }]}>Edit</Text>
        </Touch>
        <Touch name={`Delete ${name}`} onPress={onDelete} style={styles.button}>
          <Text style={[styles.text, { color: color.red }]}>Delete</Text>
        </Touch>
      </View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...pan.panHandlers}>
        <Touch radius={22} onPress={() => Date.now() - slidAt.current > 300 && onOpen(!open)} style={styles.card}>
          {children}
        </Touch>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  buttons: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center' },
  button: { width: BUTTON, height: 44, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 16, fontWeight: '600' },
  card: { backgroundColor: color.card, borderRadius: 22, padding: 14 },
});
