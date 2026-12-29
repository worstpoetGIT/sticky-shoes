import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withSpring, type AnimatedRef, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { feel } from './haptics';
import { LAND } from './motion';
import { color } from './theme';

/** Pages next to each other. Only the footer moves them, not a swipe. `at` is where it is: 0.5 is halfway to the second. */
export function Pager({ at, scroller, children }: {
  at: SharedValue<number>;
  scroller: AnimatedRef<Animated.ScrollView>;
  children: ReactNode[];
}) {
  const { width } = useWindowDimensions();
  const onScroll = useAnimatedScrollHandler(
    {
      onScroll: ({ contentOffset }) => {
        at.value = contentOffset.x / width;
      },
    },
    [width],
  );
  // To be felt while they move: every page that goes by, and the one that comes to stand
  useAnimatedReaction(
    () => ({ page: Math.round(at.value), moving: Math.abs(at.value - Math.round(at.value)) > 0.004 }),
    (now, before) => {
      if (!before) return;
      if (now.page !== before.page) scheduleOnRN(feel.brush);
      if (before.moving && !now.moving) scheduleOnRN(feel.press);
    },
  );
  return (
    <Animated.ScrollView
      ref={scroller}
      horizontal
      scrollEnabled={false}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      scrollEventThrottle={1}
      onScroll={onScroll}
    >
      {children.map((page, index) => (
        <View key={index} style={{ width }}>{page}</View>
      ))}
    </Animated.ScrollView>
  );
}

/** A page that slides in over the others. Slide it away from the left edge of the screen. */
export function Layer({ leaving, onGone, children }: { leaving: boolean; onGone: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(width);

  useEffect(() => {
    x.value = withSpring(leaving ? width : 0, LAND, (finished) => {
      if (finished && leaving) scheduleOnRN(onGone);
    });
  }, [leaving]);

  const back = usePanGesture({
    enabled: !leaving,
    hitSlop: { left: 0, width: 26 },
    activeOffsetX: 10,
    failOffsetX: -10,
    failOffsetY: [-16, 16],
    onUpdate: (event) => {
      x.value = Math.max(0, event.translationX);
    },
    onDeactivate: (event) => {
      const away = !event.canceled && event.translationX + event.velocityX * 0.2 > width / 2;
      if (away) scheduleOnRN(feel.tick);
      x.value = withSpring(away ? width : 0, { ...LAND, velocity: event.velocityX }, (finished) => {
        if (finished && away) scheduleOnRN(onGone);
      });
    },
  });
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <GestureDetector gesture={back}>
      <Animated.View style={[styles.layer, place]} pointerEvents={leaving ? 'none' : 'auto'}>{children}</Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, backgroundColor: color.page },
});
