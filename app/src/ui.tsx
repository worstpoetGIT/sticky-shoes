import { Children, createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { openCredits, useCredits } from './credits';
import { Glass } from './Glass';
import { feel } from './haptics';
import { Icon, type Shape } from './icons';
import { HEADING } from './letters';
import { SkySign } from './SkySign';
import { nowOf } from './sky';
import { heldBy, wordsIn } from './spoken';
import { Text, TextInput } from './Text';
import { color } from './theme';
import { openAreas, useWeather, weatherOf } from './weather';

type Inside = { children: ReactNode };
type Style = { style?: StyleProp<ViewStyle> };

/** Half of the page, for every card: two next to each other, and one alone is not wider */
export const HALF = { width: '48.5%' } as const;

/** While a page is drawn as a picture to share: how wide a card is, and how big the path. Nothing can be pressed there. */
export const InPhoto = createContext<{ cell: number; art: number } | null>(null);
/** Makes a card of half a page exactly `width` wide, whatever is around it */
export const Cell = ({ width, children }: { width: number } & Inside) => (
  <View style={[styles.row, { width }]}><View style={[styles.row, { width: width / 0.485 }]}>{children}</View></View>
);

export const Card = ({ children, style }: Inside & Style) => <View style={[styles.card, style]}>{children}</View>;
export function Grid({ children }: Inside) {
  const photo = useContext(InPhoto);
  return <View style={photo ? styles.cells : styles.grid}>{photo ? Children.map(children, (card) => card && <Cell width={photo.cell}>{card}</Cell>) : children}</View>;
}
export const Label = ({ children }: Inside) => <Text style={styles.label}>{children}</Text>;
export const Note = ({ children }: Inside) => <Text style={styles.note}>{children}</Text>;
/** What is going on, or what went wrong: a line on the page, no card */
export const Status = ({ failed = false, children }: { failed?: boolean } & Inside) => (
  <Text style={[styles.status, failed && { color: color.red }]}>{children}</Text>
);
/** `big`: for what somebody came to the page for */
export const Section = ({ big = false, children }: { big?: boolean } & Inside) => <Text style={big ? styles.bigSection : styles.section}>{children}</Text>;

/** How warm it is, and the kind of weather. A tap chooses the place. */
function Outside() {
  const weather = weatherOf(useWeather());
  const now = weather && nowOf(weather, Date.now() / 1000);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={now ? `${now.degrees}, ${now.word}. Choose the place` : 'Choose a place for the weather'} hitSlop={{ top: 12, bottom: 12, left: 12, right: 5 }} onPressIn={feel.tick} onPress={openAreas} style={styles.outside}>
      {now && <Text style={styles.creditsText}>{now.degrees}</Text>}
      <SkySign sign={now ? now.sign : 'some'} size={17} tint={color.dim} />
    </Pressable>
  );
}

/** `fit`: a title that may be long gets smaller, not wider */
export const Head = ({ over, title, fit = false, children }: { over?: string; title: string; fit?: boolean; children?: ReactNode }) => {
  const { mine } = useCredits();
  const photo = useContext(InPhoto);
  return (
  <View style={[styles.head, !photo && !over && styles.lower]}>
    <View style={fit && styles.headline}>
      {over && <View style={styles.above}><Text style={styles.over}>{over.toUpperCase()}</Text></View>}
      <Text style={styles.title} adjustsFontSizeToFit={fit} numberOfLines={fit ? 1 : undefined}>{title}</Text>
    </View>
    {children}
    {!photo && (
      <View style={styles.corner}>
        <Outside />
        {mine && (
          <Pressable accessibilityLabel={mine.left ? `Credits left: ${mine.left}` : 'Credits'} hitSlop={{ top: 12, bottom: 12, left: 5, right: 12 }} onPressIn={feel.tick} onPress={openCredits}>
            <Text style={styles.creditsText}>{mine.left ?? 'Credits'}</Text>
          </Pressable>
        )}
      </View>
    )}
  </View>
  );
};

/** The square with the arrow, as everywhere on an iPhone. Not on the picture itself. */
export const ShareButton = ({ onPress }: { onPress: () => void }) =>
  useContext(InPhoto) ? null : (
    <Touch name="Share as a picture" onPress={onPress} radius={18} style={styles.share}><Icon shape="share" tint={color.blue} size={23} /></Touch>
  );

export const CardTitle = ({ shape, tint, children }: { shape: Shape; tint: string } & Inside) => (
  <View style={styles.cardTitle}>
    <Icon shape={shape} tint={tint} />
    <Text style={styles.label}>{children}</Text>
  </View>
);

type Said = { name: string; value: string; unit?: string; under?: string; tint?: string; underTint?: string };
const Told = ({ name, value, unit = '', under = '', tint = color.soft, underTint }: Said) => (
  <>
    <Text style={[styles.label, { color: tint }]}>{name}</Text>
    <View>
      <Text style={styles.fact} adjustsFontSizeToFit minimumFontScale={0.5} numberOfLines={1}>{value}<Text style={styles.unit}>{unit && ` ${unit}`}</Text></Text>
      {under !== '' && <Text style={[styles.unit, underTint !== undefined && { color: underTint }]}>{under}</Text>}
    </View>
  </>
);

/** One number with its name, as a card */
export function Fact({ onPress, ...said }: Said & { onPress?: () => void }) {
  const content = <Told {...said} />;
  return onPress ? (
    <Touch onPress={onPress} radius={22} style={[styles.card, styles.spread]}>{content}</Touch>
  ) : (
    <View style={[styles.card, styles.spread]} accessible>{content}</View>
  );
}

/** Several numbers in one card: slide sideways for the next one */
export function Facts({ sides }: { sides: Said[] }) {
  const [wide, setWide] = useState(0);
  const [at, setAt] = useState(0);
  const land = (x: number) => {
    const next = Math.min(sides.length - 1, Math.max(0, Math.round(x / wide)));
    if (next !== at) feel.tick();
    setAt(next);
  };
  return (
    <View style={[styles.card, styles.sides]} onLayout={({ nativeEvent }) => setWide(nativeEvent.layout.width)}>
      <ScrollView horizontal pagingEnabled nestedScrollEnabled directionalLockEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={({ nativeEvent }) => land(nativeEvent.contentOffset.x)}>
        {(wide ? sides : sides.slice(0, 1)).map((said) => (
          <View key={said.name} style={[styles.side, styles.spread, { width: wide || undefined }]} accessible><Told {...said} /></View>
        ))}
      </ScrollView>
      <View style={styles.dots} pointerEvents="none">
        {sides.map(({ name }, index) => <View key={name} style={[styles.dot, index === at && styles.dotOn]} />)}
      </View>
    </View>
  );
}

/** Anything that can be pressed: a tick on touch, and glass only while the finger is on it */
export function Touch({ onPress, name, radius = 20, disabled, style, children }: {
  onPress: () => void;
  name?: string;
  radius?: number;
  disabled?: boolean;
} & Inside & Style) {
  const [held, setHeld] = useState(false);
  if (useContext(InPhoto)) return <View style={style}>{children}</View>;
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
  if (useContext(InPhoto)) return null;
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

/** Something that can be opened or done, as a card */
export const Tile = ({ title, value = '', onPress, tint = color.text }: { title: string; value?: string; onPress?: () => void; tint?: string }) => {
  const content = (
    <>
      <Text style={[styles.tileTitle, { color: tint }]}>{title}</Text>
      {value !== '' && <Text numberOfLines={2} style={styles.unit}>{value}</Text>}
    </>
  );
  return onPress ? (
    <Touch onPress={onPress} radius={22} style={[styles.card, styles.tile]}>{content}</Touch>
  ) : (
    <View style={[styles.card, styles.tile]} accessible>{content}</View>
  );
};

/** On or off, with the switch of the phone itself */
export const Toggle = ({ title, about, on, onChange }: { title: string; about: string; on: boolean; onChange: (on: boolean) => void }) => (
  <View style={[styles.card, styles.toggle]}>
    <View style={styles.toggleText}>
      <Text style={styles.tileTitle}>{title}</Text>
      <Text style={styles.unit}>{about}</Text>
    </View>
    <Switch accessibilityLabel={title} value={on} onValueChange={onChange} trackColor={{ true: color.leaf, false: '#39393d' }} thumbColor="#ffffff" />
  </View>
);

/** Words next to each other, of which one is chosen */
export const Choice = <T extends string>({ options, names, chosen, onChoose }: { options: readonly T[]; names?: Record<T, string>; chosen: T; onChoose: (option: T) => void }) =>
  useContext(InPhoto) ? null : (
    <View style={styles.choice}>
      {options.map((option) => (
        <Touch key={option} onPress={() => onChoose(option)} style={styles.option}>
          <Text style={[styles.optionText, option === chosen && styles.chosen]}>{names?.[option] ?? option}</Text>
        </Touch>
      ))}
    </View>
  );

export const Field = (props: TextInputProps) => (props.multiline && Platform.OS === 'ios' ? <Lines {...props} /> : <Plain {...props} />);
const Plain = (props: TextInputProps) => (
  <TextInput placeholderTextColor={color.off} selectionColor={color.blue} keyboardAppearance="dark" {...props} style={[styles.field, props.style]} />
);
/** As high as its words. iOS would make it as high as the picture that it puts in while it listens, and that one is huge. */
function Lines({ value = '', onChangeText, onBlur, style, ...rest }: TextInputProps) {
  const [inside, setInside] = useState(value);
  const write = (next: string) => {
    setInside(next);
    if (wordsIn(next) !== value) onChangeText?.(wordsIn(next));
  };
  // Nobody listens any more: the picture goes too
  const left: TextInputProps['onBlur'] = (event) => {
    setInside(wordsIn(inside));
    onBlur?.(event);
  };
  return (
    <View>
      {/* The empty sign at the end: also a last line without words is a line */}
      <Text style={[styles.field, style, styles.unseen]} accessible={false} accessibilityElementsHidden>{`${value || rest.placeholder || ''}\u200B`}</Text>
      <Plain {...rest} value={heldBy(inside, value)} onChangeText={write} onBlur={left} scrollEnabled={false} style={[style, StyleSheet.absoluteFill]} />
    </View>
  );
}

/** Saved when typing ends, and also when the page closes in the middle of it */
export function Words({ value, onDone, placeholder, most }: { value: string; onDone: (text: string) => void; placeholder: string; most: number }) {
  const [text, setText] = useState(value);
  const now = useRef({ text, saved: value, onDone });
  now.current.text = text;
  now.current.onDone = onDone;
  const done = () => {
    const { text, saved, onDone } = now.current;
    if (text.trim() === saved) return;
    now.current.saved = text.trim();
    onDone(text.trim());
  };
  useEffect(() => done, []);
  // Changed from somewhere else, as by copying another day
  useEffect(() => {
    if (value === now.current.saved) return;
    now.current.saved = value;
    setText(value);
  }, [value]);
  return <Field value={text} onChangeText={setText} onBlur={done} placeholder={placeholder} maxLength={most} multiline submitBehavior="blurAndSubmit" />;
}

/** A number that is kept when typing ends, and also when the field goes away in the middle of it */
export function NumberField({ value, onDone, most = 99_999, plain = false, decimal = false, unknown = false, style }: {
  value: number;
  onDone: (value: number) => void;
  most?: number;
  /** Without a thousands separator, for years */
  plain?: boolean;
  /** Two digits behind the point, for kilos and centimetres: kept as they were measured */
  decimal?: boolean;
  /** Nobody said it: that is no 0 */
  unknown?: boolean;
  style?: TextInputProps['style'];
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const now = useRef(() => {});
  now.current = () => {
    const number = Math.min(most, Math.round((Number(typed ?? value) || 0) * 100) / 100);
    if (typed !== null && (number !== value || (unknown && typed !== ''))) onDone(number);
  };
  useEffect(() => () => now.current(), []);
  return (
    <Field
      value={typed ?? (unknown ? '' : plain ? String(value || '') : value.toLocaleString('en'))}
      onFocus={() => setTyped(value ? String(value) : '')}
      onChangeText={(text) => setTyped(decimal ? text.replace(',', '.').replace(/[^\d.]/g, '') : text.replace(/\D/g, ''))}
      onBlur={() => {
        now.current();
        setTyped(null);
      }}
      selectTextOnFocus
      keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
      placeholder={unknown ? '–' : '0'}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  card: { ...HALF, backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  spread: { justifyContent: 'space-between' },
  sides: { padding: 0, overflow: 'hidden' },
  side: { padding: 14, gap: 8 },
  dots: { position: 'absolute', right: 14, bottom: 14, flexDirection: 'row', gap: 5 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: color.off },
  dotOn: { backgroundColor: color.text },
  fact: { color: color.text, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { color: color.dim, fontSize: 13, fontWeight: '400' },
  // Two halves are 97 % of the page, and the gap is the rest, on every phone. With a gap of 10 points the second card fell into the next
  // row on all phones that are only 360 points wide.
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  cells: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  row: { flexDirection: 'row' },
  headline: { flexShrink: 1 },
  share: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 2 },
  /** Room for the weather and the credits, where nothing stands above the title */
  lower: { paddingTop: 16 },
  corner: { position: 'absolute', top: 0, right: 2, height: 15, flexDirection: 'row', alignItems: 'center', gap: 10 },
  outside: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  creditsText: { color: color.dim, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  /** It may be longer than the title, and then runs above what stands next to that */
  above: { height: 15 },
  over: { position: 'absolute', left: 0, top: 0, width: 250, color: color.dim, fontSize: 12, lineHeight: 15, fontWeight: '600' },
  title: { color: color.text, fontFamily: HEADING, fontSize: 34, letterSpacing: -0.5 },
  section: { color: color.dim, fontFamily: HEADING, fontSize: 12, marginTop: 8, marginLeft: 4 },
  bigSection: { color: color.text, fontFamily: HEADING, fontSize: 20, marginTop: 14, marginLeft: 4 },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  label: { color: color.soft, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  status: { color: color.text, fontSize: 17, fontWeight: '700', marginHorizontal: 4 },
  note: { color: color.dim, fontSize: 13, lineHeight: 18, marginHorizontal: 4 },
  button: { height: 44, borderRadius: 22, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  small: { height: 32, borderRadius: 16, paddingHorizontal: 14 },
  strong: { backgroundColor: color.blue },
  pressed: { opacity: 0.75 },
  faded: { opacity: 0.35 },
  buttonText: { color: color.text, fontSize: 16, fontWeight: '600' },
  smallText: { fontSize: 14 },
  tile: { minHeight: 64, justifyContent: 'center', gap: 3 },
  tileTitle: { color: color.text, fontSize: 16, fontWeight: '600' },
  toggle: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 14 },
  toggleText: { flex: 1, gap: 3 },
  choice: { flexDirection: 'row' },
  option: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center' },
  optionText: { color: color.off, fontSize: 14, fontWeight: '600' },
  chosen: { color: color.text },
  field: { color: color.text, fontSize: 17, fontWeight: '600', paddingVertical: 8 },
  unseen: { opacity: 0 },
});
