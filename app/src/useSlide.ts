import { useRef, useState } from 'react';
import { PanResponder } from 'react-native';
import { feel } from './haptics';

/** Tap a chart, or slide over it: tells which part the finger is on. Up and down still scrolls the page. */
export function useSlide(find: (x: number) => number | null) {
  const [chosen, setChosen] = useState<number | null>(null);
  const now = useRef({ find, chosen, from: 0 });
  now.current.find = find;
  now.current.chosen = chosen;
  const at = (x: number) => {
    const next = now.current.find(x);
    if (next === null || next === now.current.chosen) return;
    now.current.chosen = next;
    setChosen(next);
    feel.tick();
  };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onShouldBlockNativeResponder: () => false,
      onPanResponderGrant: (event) => {
        now.current.from = event.nativeEvent.locationX;
        at(now.current.from);
      },
      onPanResponderMove: (_, { dx }) => at(now.current.from + dx),
    }),
  ).current;
  return { chosen, clear: () => setChosen(null), slide: pan.panHandlers };
}
