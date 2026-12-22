import { useRef, useState, type ComponentType } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import { Glass } from './Glass';
import { feel } from './haptics';

const CELL = 58;
const HEIGHT = 54;
const LEFT = 16;
/** How far above the bar the finger may go before letting go means "never mind" */
const GIVE_UP = 70;

type Tab = { name: string; Icon: ComponentType };

/** Tap an icon, or hold the bar and slide: the glass follows the finger and the page opens on release. */
export function Footer({ tabs, selected, onSelect, bottom }: {
  tabs: Tab[];
  selected: number;
  onSelect: (index: number) => void;
  bottom: number;
}) {
  const [held, setHeld] = useState<number | null>(null);
  const x = useRef(new Animated.Value(0)).current;
  const size = useRef(new Animated.Value(1)).current;
  const over = useRef<number | null>(null);
  const last = tabs.length - 1;
  const select = useRef(onSelect);
  select.current = onSelect;

  const hold = (index: number | null) => {
    if (index === over.current) return;
    over.current = index;
    if (index !== null) feel.tick();
    setHeld(index);
    Animated.spring(size, { toValue: index === null ? 1 : 1.18, useNativeDriver: false, speed: 30 }).start();
  };
  const cell = (pageX: number) => Math.min(last, Math.max(0, Math.floor((pageX - LEFT) / CELL)));
  const place = (pageX: number) => Math.min(last * CELL, Math.max(0, pageX - LEFT - CELL / 2));

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => {
        const index = cell(event.nativeEvent.pageX);
        x.setValue(index * CELL);
        hold(index);
      },
      onPanResponderMove: (_, move) => {
        if (move.dy < -GIVE_UP) return hold(null);
        if (Math.abs(move.dx) > 4) x.setValue(place(move.moveX));
        hold(cell(move.moveX || move.x0));
      },
      onPanResponderRelease: () => {
        const index = over.current;
        if (index !== null) {
          Animated.spring(x, { toValue: index * CELL, useNativeDriver: false, speed: 30 }).start();
          select.current(index);
        }
        hold(null);
      },
      onPanResponderTerminate: () => hold(null),
    }),
  ).current;

  return (
    <View style={[styles.bar, { bottom, width: CELL * tabs.length }]} {...pan.panHandlers}>
      <Animated.View pointerEvents="none" style={[styles.glass, { transform: [{ translateX: x }, { scale: size }] }]}>
        <Glass on={held !== null} radius={HEIGHT / 2} />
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
          style={[styles.cell, { opacity: index === (held ?? selected) ? 1 : 0.42 }]}
        >
          <Icon />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: LEFT, height: HEIGHT, flexDirection: 'row' },
  glass: { position: 'absolute', width: CELL, height: HEIGHT },
  cell: { width: CELL, height: HEIGHT, alignItems: 'center', justifyContent: 'center' },
});
