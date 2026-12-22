import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { cardsOf, LISTS, type CardOf, type List } from '../cards';
import { saveSettings, useData } from '../data';
import { Glass } from '../Glass';
import { feel } from '../haptics';
import { LAND, LIVELY } from '../motion';
import { arranged, moved, movedTo, placed, type Box } from '../order';
import { color } from '../theme';
import { Button, CardTitle, Head, Note, Section } from '../ui';

const TALL = 52;
const GAP = 8;

function Tile({ card, box, held, onHold, onDrag, onDrop, onStep }: {
  card: CardOf;
  box: Box;
  held: boolean;
  onHold: () => void;
  /** With the middle of the tile */
  onDrag: (x: number, y: number) => void;
  onDrop: () => void;
  /** For VoiceOver: one place up or down */
  onStep: (by: number) => void;
}) {
  const [x, y, width] = [useSharedValue(box.x), useSharedValue(box.y), useSharedValue(box.width)];
  const lifted = useSharedValue(0);
  const from = useSharedValue({ x: 0, y: 0 });

  useEffect(() => {
    lifted.value = withSpring(held ? 1 : 0, LIVELY);
    if (held) return; // the finger decides, and a small card stays small in the hand
    width.value = withSpring(box.width, LAND);
    x.value = withSpring(box.x, LAND);
    y.value = withSpring(box.y, LAND);
  }, [box.x, box.y, box.width, held]);

  const drag = usePanGesture({
    // A short wait, so that a quick slide still scrolls the page
    activateAfterLongPress: 140,
    onActivate: () => {
      from.value = { x: x.value, y: y.value };
      scheduleOnRN(onHold);
    },
    onUpdate: ({ translationX, translationY }) => {
      x.value = from.value.x + translationX;
      y.value = from.value.y + translationY;
      scheduleOnRN(onDrag, x.value + width.value / 2, y.value + TALL / 2);
    },
    onDeactivate: () => {
      scheduleOnRN(onDrop);
    },
  });
  const place = useAnimatedStyle(() => ({
    width: width.value,
    zIndex: lifted.value > 0.01 ? 1 : 0,
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 + 0.04 * lifted.value }],
  }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        accessible
        accessibilityLabel={card.name}
        accessibilityActions={[{ name: 'up', label: 'Move up' }, { name: 'down', label: 'Move down' }]}
        onAccessibilityAction={({ nativeEvent }) => onStep(nativeEvent.actionName === 'up' ? -1 : 1)}
        style={[styles.tile, place]}
      >
        <Glass on={held} radius={16} />
        <CardTitle shape={card.shape} tint={card.tint}>{card.name}</CardTitle>
        <View style={styles.grip}>
          {[0, 1, 2].map((line) => <View key={line} style={styles.line} />)}
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

function Tiles({ list }: { list: List }) {
  const data = useData();
  const cards = LISTS[list];
  const [width, setWidth] = useState(0);
  const saved = cardsOf(data, list);
  const [order, setOrder] = useState(saved);
  const [held, setHeld] = useState<string | null>(null);
  const now = useRef(order);
  const { boxes, height } = useMemo(() => placed(order, (id) => cards[id]?.small === true, width, TALL, GAP), [order, width]);
  const places = useRef(boxes);
  places.current = boxes;

  const show = (next: string[]) => {
    if (next === now.current) return;
    now.current = next;
    setOrder(next);
    feel.tick();
  };
  // Also when it was put back to normal, or changed on another phone
  const key = saved.join();
  useEffect(() => {
    if (held) return;
    now.current = saved;
    setOrder(saved);
  }, [key]);

  // Cards that are not here now keep their place among the others
  const keep = () =>
    saveSettings({ order: { ...data.settings.order, [list]: arranged(now.current, arranged(data.settings.order?.[list], Object.keys(cards))) } });

  return (
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ height }}>
      {width > 0 && [...order].sort().map((id) => (
        <Tile
          key={id}
          card={cards[id]}
          box={boxes[id]}
          held={held === id}
          onHold={() => {
            feel.press();
            setHeld(id);
          }}
          onDrag={(x, y) => show(movedTo(now.current, id, places.current, TALL, x, y))}
          onDrop={() => {
            setHeld(null);
            keep();
          }}
          onStep={(by) => {
            const to = now.current.indexOf(id) + by;
            if (to < 0 || to >= now.current.length) return;
            show(moved(now.current, id, to));
            keep();
          }}
        />
      ))}
    </View>
  );
}

/** Where the cards of Today or History go */
export function Arrange({ page, close }: { page: 'today' | 'history'; close: () => void }) {
  const { settings: { order } } = useData();
  const lists: List[] = page === 'today' ? ['today'] : ['history', 'kinds'];
  const changed = lists.some((list) => order?.[list]);
  return (
    <>
      <Head over={page} title="Edit cards"><Button small title="Done" onPress={close} /></Head>
      <Note>Hold a card, then drag it to its new place.</Note>
      <Tiles list={lists[0]} />
      {page === 'history' && <Section>ACTIVITIES</Section>}
      {page === 'history' && <Tiles list="kinds" />}
      {changed && (
        <Button
          title="Back to the normal order"
          onPress={() => saveSettings({ order: { ...order, ...Object.fromEntries(lists.map((list) => [list, undefined])) } })}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tile: { position: 'absolute', left: 0, top: 0, height: TALL, borderRadius: 16, backgroundColor: color.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grip: { gap: 3, marginLeft: 8 },
  line: { width: 16, height: 2, borderRadius: 1, backgroundColor: color.off },
});
