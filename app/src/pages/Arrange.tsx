import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { cardsOf, LISTS, removedOf, type CardOf, type List } from '../cards';
import { saveSettings, useData } from '../data';
import { Glass } from '../Glass';
import { feel } from '../haptics';
import { LAND, LIVELY } from '../motion';
import { arranged, moved, movedTo, placed, type Box } from '../order';
import { color } from '../theme';
import { Button, CardTitle, Head, Note, Section } from '../ui';

const TALL = 52;
const GAP = 8;

/** A minus or a plus in front of a card */
function Sign({ name, plus, onPress }: { name: string; plus?: true; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      hitSlop={8}
      onPress={() => {
        feel.press();
        onPress();
      }}
      style={[styles.sign, { backgroundColor: plus ? color.green : color.red }]}
    >
      <View style={styles.across} />
      {plus && <View style={[styles.across, styles.down]} />}
    </Pressable>
  );
}

function Tile({ card, box, held, onRemove, onHold, onDrag, onDrop, onStep }: {
  card: CardOf;
  box: Box;
  held: boolean;
  onRemove: () => void;
  onHold: () => void;
  /** With the middle of the tile */
  onDrag: (x: number, y: number) => void;
  onDrop: () => void;
  /** For VoiceOver: one place up or down */
  onStep: (by: number) => void;
}) {
  const [x, y] = [useSharedValue(box.x), useSharedValue(box.y)];
  const lifted = useSharedValue(0);
  const from = useSharedValue({ x: 0, y: 0 });

  useEffect(() => {
    lifted.value = withSpring(held ? 1 : 0, LIVELY);
    if (held) return; // the finger decides
    x.value = withSpring(box.x, LAND);
    y.value = withSpring(box.y, LAND);
  }, [box.x, box.y, held]);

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
      scheduleOnRN(onDrag, x.value + box.width / 2, y.value + TALL / 2);
    },
    onDeactivate: () => {
      scheduleOnRN(onDrop);
    },
  });
  const place = useAnimatedStyle(() => ({
    zIndex: lifted.value > 0.01 ? 1 : 0,
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: 1 + 0.04 * lifted.value }],
  }));

  return (
    <GestureDetector gesture={drag}>
      <Animated.View
        accessible
        accessibilityLabel={card.name}
        accessibilityActions={[{ name: 'up', label: 'Move up' }, { name: 'down', label: 'Move down' }, { name: 'remove', label: 'Remove' }]}
        onAccessibilityAction={({ nativeEvent }) => (nativeEvent.actionName === 'remove' ? onRemove() : onStep(nativeEvent.actionName === 'up' ? -1 : 1))}
        style={[styles.tile, { width: box.width }, place]}
      >
        <Glass on={held} radius={16} />
        <Sign name={`Remove ${card.name}`} onPress={onRemove} />
        <View style={styles.title}><CardTitle shape={card.shape} tint={card.tint}>{card.name}</CardTitle></View>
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
  const saved = useMemo(() => cardsOf(data, list), [data, list]);
  const [order, setOrder] = useState(saved);
  const [held, setHeld] = useState<string | null>(null);
  const now = useRef(order);
  const { boxes, height } = useMemo(() => placed(order, width, TALL, GAP), [order, width]);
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

  const removed = useMemo(() => removedOf(data, list), [data, list]);
  const hide = (hidden: string[]) => saveSettings({ hidden: { ...data.settings.hidden, [list]: hidden } });
  const before = data.settings.hidden?.[list] ?? [];
  const putBack = (id: string) => {
    const { hidden, added = [] } = data.settings;
    saveSettings({
      hidden: { ...hidden, [list]: before.filter((other) => other !== id) },
      ...(list === 'kinds' && { added: [...added.filter((other) => other !== id), id] }),
    });
  };

  return (
    <>
    <View onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={{ height }}>
      {width > 0 && [...order].sort().map((id) => (
        <Tile
          key={id}
          card={cards[id]}
          box={boxes[id]}
          held={held === id}
          onRemove={() => hide([...before, id])}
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
    {removed.length > 0 && <Section>{list === 'kinds' ? 'MORE ACTIVITIES' : 'REMOVED'}</Section>}
    {removed.length > 0 && (
      <View style={styles.rows}>
        {removed.map((id) => (
          <View key={id} style={[styles.tile, styles.removed, { width: Math.floor((width - GAP) / 2) }]}>
            <Sign plus name={`Add ${cards[id].name}`} onPress={() => putBack(id)} />
            <View style={styles.title}><CardTitle shape={cards[id].shape} tint={cards[id].tint}>{cards[id].name}</CardTitle></View>
          </View>
        ))}
      </View>
    )}
    </>
  );
}

export type Arranged = 'today' | 'history';
const PAGES: Record<Arranged, { list: List; title?: string }[]> = {
  today: [{ list: 'today' }],
  history: [{ list: 'history' }, { list: 'kinds', title: 'ACTIVITIES' }],
};

/** Where the cards of a page go */
export function Arrange({ page, close }: { page: Arranged; close: () => void }) {
  const { settings: { order, hidden, added } } = useData();
  const changed = PAGES[page].some(({ list }) => order?.[list] || hidden?.[list]?.length || (list === 'kinds' && added?.length));
  const without = Object.fromEntries(PAGES[page].map(({ list }) => [list, undefined]));
  return (
    <>
      <Head over={page} title="Edit cards"><Button small title="Done" onPress={close} /></Head>
      <Note>Hold a card, then drag it to its new place. The minus takes it off the page; its data is kept, and you can add it again below.</Note>
      {PAGES[page].map(({ list, title }) => (
        <Fragment key={list}>
          {title && <Section>{title}</Section>}
          <Tiles list={list} />
        </Fragment>
      ))}
      {changed && (
        <Button
          title="Back to normal"
          onPress={() => saveSettings({ order: { ...order, ...without }, hidden: { ...hidden, ...without }, ...(page === 'history' && { added: undefined }) })}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tile: { position: 'absolute', left: 0, top: 0, height: TALL, borderRadius: 16, backgroundColor: color.card, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1 },
  rows: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  removed: { position: 'relative', opacity: 0.75 },
  sign: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 7 },
  across: { position: 'absolute', width: 10, height: 2, borderRadius: 1, backgroundColor: '#fff' },
  down: { transform: [{ rotate: '90deg' }] },
  grip: { gap: 3, marginLeft: 4 },
  line: { width: 14, height: 2, borderRadius: 1, backgroundColor: color.off },
});
