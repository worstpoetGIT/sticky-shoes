import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { FONT, INK } from './ink';

/** Of its size: a digit is this wide, set tight */
const WIDE = 0.535;
const NARROW: Record<string, number> = { '.': 0.25, '-': 0.36, ':': 0.25 };
export const wideOf = (text: string) => [...text].reduce((sum, sign) => sum + (NARROW[sign] ?? WIDE), 0);

function Sign({ sign, size }: { sign: string; size: number }) {
  const digit = /\d/.test(sign) ? Number(sign) : null;
  const [at] = useState(() => new Animated.Value(digit ?? 0));
  const [come] = useState(() => new Animated.Value(0));
  const first = useRef(true);
  useEffect(() => {
    Animated.timing(come, { toValue: 1, duration: 260, useNativeDriver: true }).start();
  }, []);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (digit !== null) Animated.spring(at, { toValue: digit, stiffness: 190, damping: 24, mass: 1, useNativeDriver: true }).start();
  }, [digit]);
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

/** A number of which every digit rolls to its new place, as on a counter */
export const Roll = ({ text, size }: { text: string; size: number }) => (
  <View style={styles.row} accessible accessibilityLabel={text}>
    {/* From the right, so that a digit more does not turn all of them */}
    {[...text].map((sign, index) => <Sign key={`${text.length - index} ${/\d/.test(sign)}`} sign={sign} size={size} />)}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  sign: { color: INK, fontFamily: FONT, fontWeight: '500', textAlign: 'center', marginHorizontal: -20 },
});
