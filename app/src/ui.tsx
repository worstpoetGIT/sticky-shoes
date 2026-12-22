import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Glass } from './Glass';
import { feel } from './haptics';
import { Icon, type Shape } from './icons';
import { color } from './theme';

type Children = { children: ReactNode };
type Style = { style?: StyleProp<ViewStyle> };

export const Card = ({ children, style }: Children & Style) => <View style={[styles.card, style]}>{children}</View>;
export const Grid = ({ children }: Children) => <View style={styles.grid}>{children}</View>;
export const Label = ({ children }: Children) => <Text style={styles.label}>{children}</Text>;
export const Note = ({ children }: Children) => <Text style={styles.note}>{children}</Text>;
export const Section = ({ children }: Children) => <Text style={styles.section}>{children}</Text>;

export const Head = ({ over, title, children }: { over?: string; title: string; children?: ReactNode }) => (
  <View style={styles.head}>
    <View>
      {over && <Text style={styles.over}>{over.toUpperCase()}</Text>}
      <Text style={styles.title}>{title}</Text>
    </View>
    {children}
  </View>
);

export const CardTitle = ({ shape, tint, children }: { shape: Shape; tint: string } & Children) => (
  <View style={styles.cardTitle}>
    <Icon shape={shape} tint={tint} />
    <Text style={styles.label}>{children}</Text>
  </View>
);

/** Anything that can be pressed: a tick on touch, and glass only while the finger is on it */
export function Touch({ onPress, name, radius = 20, disabled, style, children }: {
  onPress: () => void;
  name?: string;
  radius?: number;
  disabled?: boolean;
} & Children & Style) {
  const [held, setHeld] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      disabled={disabled}
      hitSlop={4}
      onPress={onPress}
      onPressIn={() => {
        setHeld(true);
        feel.tick();
      }}
      onPressOut={() => setHeld(false)}
      style={[style, disabled && styles.faded]}
    >
      <Glass on={held} radius={radius} />
      {children}
    </Pressable>
  );
}

/** Text only, or solid blue when `strong` */
export function Button({ title, onPress, strong = false, small = false, disabled = false, tint = color.blue, style }: {
  title: string;
  onPress: () => void;
  strong?: boolean;
  small?: boolean;
  disabled?: boolean;
  tint?: string;
} & Style) {
  const size = [styles.button, small && styles.small, style];
  const text = [styles.buttonText, small && styles.smallText];
  if (!strong)
    return (
      <Touch onPress={onPress} disabled={disabled} radius={small ? 16 : 22} style={size}>
        <Text style={[text, { color: tint }]}>{title}</Text>
      </Touch>
    );
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPressIn={feel.press}
      onPress={onPress}
      style={({ pressed }) => [size, styles.strong, pressed && styles.pressed, disabled && styles.faded]}
    >
      <Text style={text}>{title}</Text>
    </Pressable>
  );
}

export const Row = ({ title, value, onPress, tint = color.text }: { title: string; value?: string; onPress?: () => void; tint?: string }) => {
  const content = (
    <>
      <Text style={[styles.rowTitle, { color: tint }]}>{title}</Text>
      <Text numberOfLines={1} style={styles.rowValue}>{value}{onPress ? ' ›' : ''}</Text>
    </>
  );
  return onPress ? (
    <Touch onPress={onPress} radius={14} style={styles.row}>{content}</Touch>
  ) : (
    <View style={styles.row}>{content}</View>
  );
};

/** Words next to each other, of which one is chosen */
export const Choice = <T extends string>({ options, chosen, onChoose }: { options: readonly T[]; chosen: T; onChoose: (option: T) => void }) => (
  <View style={styles.choice}>
    {options.map((option) => (
      <Touch key={option} onPress={() => onChoose(option)} style={styles.option}>
        <Text style={[styles.optionText, option === chosen && styles.chosen]}>{option}</Text>
      </Touch>
    ))}
  </View>
);

export const Field = (props: TextInputProps) => (
  <TextInput placeholderTextColor={color.off} selectionColor={color.blue} keyboardAppearance="dark" {...props} style={[styles.field, props.style]} />
);

/** A number that is kept when typing ends */
export function NumberField({ value, onDone, most = 99_999, plain = false, style }: {
  value: number;
  onDone: (value: number) => void;
  most?: number;
  /** Without a thousands separator, for years */
  plain?: boolean;
  style?: TextInputProps['style'];
}) {
  const [typed, setTyped] = useState<string | null>(null);
  return (
    <Field
      value={typed ?? (plain ? String(value || '') : value.toLocaleString('en'))}
      onFocus={() => setTyped(value ? String(value) : '')}
      onChangeText={(text) => setTyped(text.replace(/\D/g, ''))}
      onBlur={() => {
        const number = Math.min(most, Number(typed ?? value));
        setTyped(null);
        if (number !== value) onDone(number);
      }}
      selectTextOnFocus
      keyboardType="number-pad"
      placeholder="0"
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 2 },
  over: { color: color.dim, fontSize: 12, fontWeight: '600' },
  title: { color: color.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.5 },
  section: { color: color.dim, fontSize: 12, fontWeight: '700', marginTop: 8, marginLeft: 4 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  label: { color: color.soft, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  note: { color: color.dim, fontSize: 13, lineHeight: 18, marginHorizontal: 4 },
  button: { height: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  small: { height: 32, borderRadius: 16, paddingHorizontal: 14 },
  strong: { backgroundColor: color.blue },
  pressed: { opacity: 0.75 },
  faded: { opacity: 0.35 },
  buttonText: { color: color.text, fontSize: 16, fontWeight: '600' },
  smallText: { fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 12, paddingHorizontal: 4 },
  rowTitle: { fontSize: 16 },
  rowValue: { color: color.dim, fontSize: 14, flexShrink: 1 },
  choice: { flexDirection: 'row' },
  option: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
  optionText: { color: color.off, fontSize: 14, fontWeight: '600' },
  chosen: { color: color.text },
  field: { color: color.text, fontSize: 17, fontWeight: '600', paddingVertical: 8 },
});
