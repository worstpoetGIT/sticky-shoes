import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { INK } from './ink';

/** Of its size: a digit is this wide, set tight */
const WIDE = 0.58;
const NARROW: Record<string, number> = { '.': 0.24, '-': 0.5, ':': 0.24 };
export const wideOf = (text: string) => [...text].reduce((sum, sign) => sum + (NARROW[sign] ?? WIDE), 0);

function Sign({ sign, size, of }: { sign: string; size: number; of?: string }) {
  const digit = /\d/.test(sign) ? Number(sign) : null;
  const [at] = useState(() => new Animated.Value(digit ?? 0));
  const [come] = useState(() => new Animated.Value(0));
  const was = useRef({ digit, of });
  useEffect(() => {
    Animated.timing(come, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, []);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { digit, of };
    if (digit === null || digit === before.digit) return;
    // From somebody else: there at once
    if (of !== before.of) at.setValue(digit);
    else Animated.spring(at, { toValue: digit, stiffness: 190, damping: 24, mass: 1, useNativeDriver: true }).start();
  }, [digit, of]);
  const text = [styles.sign, { fontSize: size, lineHeight: size, height: size }];
  return (
    <Animated.View style={{ width: size * (NARROW[sign] ?? WIDE), height: size, overflow: 'hidden', opacity: come }}>
      {digit === null ? (
        <Text style={text}>{sign === '-' ? '−' : sign}</Text>
      ) : (
        <Animated.View style={{ transform: [{ translateY: Animated.multiply(at, -size) }] }}>
          {Array.from({ length: 10 }, (_, index) => <Text key={index} style={text}>{index}</Text>)}
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** A number of which every digit rolls to its new place, as on a counter. `of`: whose number it is. Another one's does not roll. */
export const Roll = ({ text, size, of }: { text: string; size: number; of?: string }) => (
  <View style={styles.row} accessible accessibilityLabel={text}>
    {/* From the right, so that a digit more does not turn all of them */}
    {[...text].map((sign, index) => <Sign key={`${text.length - index} ${/\d/.test(sign)}`} sign={sign} size={size} of={of} />)}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  sign: { color: INK, fontWeight: '500', textAlign: 'center', marginHorizontal: -20 },
});
