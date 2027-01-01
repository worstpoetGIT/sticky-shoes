import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { feel } from './haptics';

const APART = 12;
/** Cards of the whole width, to be swiped. `at`: the one to begin with, and to go to when it changes. Each child gets the width. */
export function Deck({ at, onLand, children }: { at: number; onLand?: (index: number) => void; children: ReactNode }) {
  const [wide, setWide] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const landed = useRef(at);
  // Only for the beginning: when this changed along with a swipe, iOS would jump in the middle of it
  const first = useRef(at).current;
  const far = wide + APART;
  useEffect(() => {
    if (!wide || landed.current === at) return;
    landed.current = at;
    scroller.current?.scrollTo({ x: at * far, animated: false });
  }, [at, wide]);
  const look = (x: number) => {
    const next = Math.min(Children.count(children) - 1, Math.max(0, Math.round(x / far)));
    if (next === landed.current) return;
    landed.current = next;
    feel.tick();
    onLand?.(next);
  };
  return (
    <View style={{ width: '100%' }} onLayout={({ nativeEvent }) => setWide(nativeEvent.layout.width)}>
      {wide > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          nestedScrollEnabled
          directionalLockEnabled
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          disableIntervalMomentum
          snapToInterval={far}
          contentOffset={{ x: first * far, y: 0 }}
          contentContainerStyle={{ gap: APART }}
          scrollEventThrottle={32}
          onScroll={({ nativeEvent }) => look(nativeEvent.contentOffset.x)}
        >
          {Children.map(children, (child) => <View style={{ width: wide }}>{child}</View>)}
        </ScrollView>
      )}
    </View>
  );
}
