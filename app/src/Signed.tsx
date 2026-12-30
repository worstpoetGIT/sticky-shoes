import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LINES } from './signed';
import { Text } from './Text';

/** Our icon, and under it who made this. On every picture and every video that leaves our app. `size` of the icon, `text` of the letters. */
export const Signed = ({ size = 44, text = 13 }: { size?: number; text?: number }) => (
  <View style={[styles.all, { gap: Math.max(8, size * 0.24) }]} accessible accessibilityLabel={LINES.join(', ')}>
    <Image source={require('../assets/icon-small.png')} style={{ width: size, height: size, borderRadius: size * 0.225 }} />
    <View>
      {LINES.map((line, index) => <Text key={line} style={[styles.line, { fontSize: text, lineHeight: text * 1.4 }, index === 0 && [styles.first, { marginBottom: text * 0.6 }]]}>{line}</Text>)}
    </View>
  </View>
);

const FADE = 450;
/** The last seconds of a video: nothing but that, in the middle. Counted here and not animated, so that the film sees it on every phone. */
export function Ending() {
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    const began = Date.now();
    let frame = requestAnimationFrame(function next() {
      const now = Math.min(1, (Date.now() - began) / FADE);
      setSeen(now);
      if (now < 1) frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return <View style={[StyleSheet.absoluteFill, styles.ending, { opacity: seen }]}><Signed size={104} text={19} /></View>;
}

const styles = StyleSheet.create({
  all: { alignItems: 'center' },
  line: { color: '#8e8e93', fontWeight: '600', textAlign: 'center' },
  first: { color: '#ffffff' },
  ending: { backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
});
