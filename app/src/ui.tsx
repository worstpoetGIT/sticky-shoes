import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Glass } from './Glass';
import { feel } from './haptics';
import { color } from './theme';

export const Card = ({ children }: { children: ReactNode }) => <View style={styles.card}>{children}</View>;
export const Title = ({ children }: { children: ReactNode }) => <Text style={styles.title}>{children}</Text>;
export const Label = ({ children }: { children: ReactNode }) => <Text style={styles.label}>{children}</Text>;
export const Note = ({ children }: { children: ReactNode }) => <Text style={styles.note}>{children}</Text>;

export const Figure = ({ name, value, unit }: { name: string; value: number | null; unit: string }) => (
  <View style={[styles.card, styles.figure]}>
    <Text style={styles.label}>{name}</Text>
    <Text style={styles.number}>{value === null ? '–' : value.toLocaleString('en')}</Text>
    <Text style={styles.note}>{value === null ? 'no data yet' : unit}</Text>
  </View>
);

/** Plain text until touched; then the glass appears. `strong` is the solid blue kind. */
export function Button({ title, onPress, strong = false, disabled = false }: {
  title: string;
  onPress: () => void;
  strong?: boolean;
  disabled?: boolean;
}) {
  const [held, setHeld] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => {
        setHeld(true);
        if (strong) feel.press();
        else feel.tick();
      }}
      onPressOut={() => setHeld(false)}
      style={[styles.button, strong && styles.strong, disabled && styles.off]}
    >
      {!strong && <Glass on={held} radius={22} />}
      <Text style={[styles.buttonText, !strong && { color: color.blue }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: 22, padding: 16, gap: 10 },
  figure: { flexGrow: 1, flexBasis: '45%', gap: 2 },
  title: { color: color.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  label: { color: '#d1d1d6', fontSize: 14, fontWeight: '600' },
  number: { color: color.text, fontSize: 30, fontWeight: '700' },
  note: { color: color.dim, fontSize: 13, lineHeight: 18 },
  button: { height: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  strong: { backgroundColor: color.blue },
  off: { opacity: 0.35 },
  buttonText: { color: color.text, fontSize: 16, fontWeight: '600' },
});
