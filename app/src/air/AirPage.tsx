import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { topOf } from '../edge';
import { feel } from '../haptics';
import { Icon } from '../icons';
import { HEADING, SMALLER } from '../letters';
import { skyWord } from '../sky';
import { Text } from '../Text';
import type { Advice } from './advice';
import { Chart } from './Chart';
import { degrees, FAINT, INK, SOFT } from './ink';
import { Roll, wideOf } from './Roll';
import { signOf } from './sign';
import { MoonSign, SIGN_OF, SkySign } from './Signs';
import { PAGES, type Forecast, type Moment } from './sky';
import { LINE, sizeFor } from './fit';
import { sentences } from './moods';
import { inWords, outside } from './outside';
import { BEHIND, STATS } from './stats';

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const dayOf = (time: number, index: number) => (index ? DAYS[new Date(time).getDay()] : 'today');
const hourOf = (time: number) => new Date(time).getHours();
/** What is at the bottom: now, and the six */
const TABS = ['now', 'temp', 'rain', 'sun', 'clouds', 'air', 'moon'];

/** While the page is filmed: how big it is there. Then it shows one place only, and nothing that is there to be pressed. */
export const InFilm = createContext<{ width: number; height: number } | null>(null);
/** The room there is: the film, or the whole screen */
function useRoom() {
  const film = useContext(InFilm);
  const window = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  return film ? { ...film, top: 8 } : { width: window.width, height: window.height, top: topOf(top) - 8 };
}

/** Small words next to each other, a line under the chosen one */
function Words({ names, chosen, onChoose, spread = false }: { names: string[]; chosen: number; onChoose: (index: number) => void; spread?: boolean }) {
  return (
    <View style={[styles.words, spread && styles.spread]}>
      {names.map((name, index) => (
        <Pressable key={name} accessibilityRole="button" accessibilityState={{ selected: index === chosen }} hitSlop={{ top: 14, bottom: 14, left: 7, right: 7 }} onPressIn={feel.tick} onPress={() => onChoose(index)}>
          <Text style={[styles.wordText, { color: index === chosen ? INK : SOFT }]}>{name.toUpperCase()}</Text>
          <View style={[styles.under, index === chosen && { backgroundColor: INK }]} />
        </Pressable>
      ))}
    </View>
  );
}

type Room = { width: number; height: number };
/** The small line over a sentence, and some air above it */
const OVER = 30;

/** Its words come up one after the other. `room`: with more words than fit in there, the letters get smaller. */
function Line({ over, strong, soft, size: wanted, room }: Advice & { size: number; room?: Room }) {
  const size = room ? sizeFor(`${strong} ${soft}`.split(' '), wanted, room.width, room.height - OVER) : wanted;
  const words = [...strong.split(' ').map((word) => ({ word, colour: INK })), ...soft.split(' ').map((word) => ({ word, colour: FAINT }))];
  const [come] = useState(() => words.map(() => new Animated.Value(0)));
  useEffect(() => {
    Animated.stagger(30, come.map((value) => Animated.timing(value, { toValue: 1, duration: 340, easing: Easing.out(Easing.cubic), useNativeDriver: true }))).start();
  }, []);
  return (
    <View accessible accessibilityLabel={`${over} ${strong} ${soft}`}>
      <Text style={styles.over}>{over}</Text>
      <View style={styles.sentence}>
        {words.map(({ word, colour }, index) => (
          <Animated.Text key={index} style={[styles.strong, { color: colour, fontSize: size * SMALLER, lineHeight: size * LINE, opacity: come[index], transform: [{ translateY: come[index].interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{word}{' '}</Animated.Text>
        ))}
      </View>
    </View>
  );
}

/** Long enough to be read, and what is useful a little longer. In milliseconds. */
const readIn = ({ strong, soft }: Advice, useful: boolean) => 1900 + 42 * (strong.length + soft.length) + (useful ? 1500 : 0);

/** Another sentence every few seconds, all of them about this weather. A tap brings the next one at once. */
function Sentences({ forecast, on, size }: { forecast: Forecast; on: boolean; size: number }) {
  const now = forecast.hours[0];
  const all = useMemo(() => sentences(forecast), [forecast.place, now.time, now.code, Math.round(now.feels ?? now.temperature)]);
  const [at, setAt] = useState(0);
  const [room, setRoom] = useState<Room>();
  const [gone] = useState(() => new Animated.Value(1));
  const one = all[at % all.length];
  const next = () => Animated.timing(gone, { toValue: 0, duration: 170, useNativeDriver: true }).start(() => {
    setAt((index) => index + 1);
    gone.setValue(1);
  });
  useEffect(() => setAt(0), [all]);
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(next, readIn(one, one.over.startsWith('for a') || one.over === 'to wear'));
    return () => clearTimeout(timer);
  }, [one, on]);
  return (
    <View style={styles.rest} onLayout={({ nativeEvent: { layout } }) => setRoom(layout)}>
      <Pressable accessibilityRole="button" accessibilityHint="Shows another one" onPressIn={feel.tick} onPress={next}>
        <Animated.View style={{ opacity: gone }}>
          {/* Every sentence is a line of its own: new weather brings another one with more words */}
          <Line room={room} key={`${at} ${one.over} ${one.strong} ${one.soft}`} {...one} size={size * (one.strong.length + one.soft.length > 42 ? 0.8 : 1)} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

function Soon({ soon }: { soon: number[] }) {
  const top = Math.max(2, ...soon);
  const wet = soon.map((rain) => rain >= 0.1);
  const change = wet.findIndex((one) => one !== wet[0]);
  const say = change < 0 ? (wet[0] ? 'rain for the whole hour' : 'dry for the whole hour') : wet[0] ? `rain, dry in ${change * 15} minutes` : `dry, rain in ${change * 15} minutes`;
  return (
    <View style={styles.soon}>
      <Text style={styles.plain}>{say}</Text>
      <View style={styles.bars}>
        {/* A bar for every five minutes, between the quarters the service gives */}
        {Array.from({ length: 13 }, (_, index) => {
          const [before, part] = [Math.floor(index / 3), (index % 3) / 3];
          const rain = soon[before] + ((soon[before + 1] ?? soon[before]) - soon[before]) * part;
          return <View key={index} style={[styles.bar, { height: 3 + (rain / top) * 35, backgroundColor: rain >= 0.1 ? INK : FAINT }]} />;
        })}
      </View>
    </View>
  );
}

/** Under every hour and every day: how likely rain is. Nothing when it is not. */
const likely = ({ chance }: Moment) => ((chance ?? 0) >= 5 ? `${chance}%` : ' ');

const Column = ({ name, moment, children }: { name: string; moment: Pick<Moment, 'code' | 'dark'>; children: ReactNode }) => (
  <View style={styles.column}>
    <Text style={styles.small}>{name}</Text>
    <SkySign sign={signOf(moment)} size={30} line={1.6} still />
    {children}
  </View>
);

function Now({ forecast, on, met, from }: { forecast: Forecast; on: boolean; met?: MetLine; from?: From }) {
  const [span, setSpan] = useState(1);
  const filmed = !!useContext(InFilm);
  const { width, height } = useRoom();
  // Everything has to fit on small phones too
  const short = height < (from && met ? 900 : 780);
  return (
    <>
      <View style={[styles.block, short && { marginTop: 12, gap: 8 }]}>
        <Words names={['next hour', '24 hours', 'week']} chosen={span} onChoose={setSpan} />
        <View style={styles.spans}>
          {span === 0 ? <Soon soon={forecast.soon} /> : (
            <View style={styles.columns}>
              {span === 1
                ? forecast.hours.filter((_, index) => index % 4 === 0).slice(0, 6).map((hour, index) => (
                    <Column key={hour.time} name={index ? `${hourOf(hour.time)}:00` : 'now'} moment={hour}>
                      <Text style={styles.degrees}>{degrees(hour.temperature)}</Text>
                      <Text style={styles.small}>{likely(hour)}</Text>
                    </Column>
                  ))
                : forecast.days.slice(0, 7).map((day, index) => (
                    <Column key={day.time} name={index ? DAYS[new Date(day.time).getDay()].slice(0, 3) : 'today'} moment={{ code: day.code, dark: false }}>
                      <Text style={styles.degrees}>{degrees(day.high)}</Text>
                      <Text style={[styles.degrees, styles.lows]}>{degrees(day.low)}</Text>
                      <Text style={styles.small}>{likely(day)}</Text>
                    </Column>
                  ))}
            </View>
          )}
        </View>
      </View>
      <View style={[styles.ways, short && { marginTop: 0 }]}>
        {from && (
          <View style={styles.row}>
            <Text style={[styles.rowText, { color: SOFT }]}>weather from</Text>
            <View style={styles.from}><Words names={from.names} chosen={from.chosen} onChoose={from.onChoose} /></View>
          </View>
        )}
        {met && (
          <Pressable accessibilityRole="button" onPressIn={feel.tick} onPress={met.onPress} style={styles.row}>
            <Text style={[styles.rowText, { color: SOFT }]}>met éireann</Text>
            <View style={styles.warning}>
              {met.tint && <View style={[styles.dot, { backgroundColor: met.tint }]} />}
              <Text style={[styles.rowText, styles.value, { color: INK }]} numberOfLines={1}>{filmed ? met.text.replace(', report', '') : `${met.text} ›`}</Text>
            </View>
          </Pressable>
        )}
        {(['walk', 'run'] as const).map((way) => {
          const own = outside(forecast, way);
          return (
            <View key={way} style={styles.row} accessible>
              <Text style={[styles.rowText, { color: SOFT }]}>{way}</Text>
              <Text style={[styles.rowText, styles.value, { color: own.is === 'no' ? SOFT : INK }]}>{inWords(own)}</Text>
            </View>
          );
        })}
      </View>
      <Sentences forecast={forecast} on={on} size={Math.min(35, width / 11.6, height / 24)} />
    </>
  );
}

function About({ page, moments, week, onWeek, at, onMove, picked, onPick }: {
  page: number;
  moments: Moment[];
  week: boolean;
  onWeek: (week: boolean) => void;
  at: number;
  onMove: (index: number) => void;
  picked: number;
  onPick: (row: number) => void;
}) {
  const name = PAGES[page];
  const rows = STATS[name];
  const row = rows[picked] ?? rows[0];
  const behind = BEHIND[name];
  const moment = moments[at];
  const { height } = useWindowDimensions();
  return (
    <>
      <View style={styles.rows}>
        {rows.map((one, index) => {
          const can = !!one.chart && moments.some((moment) => one.chart!(moment) !== null);
          const on = one === row;
          return (
            <Pressable key={one.name} disabled={!can} accessibilityRole={can ? 'button' : undefined} onPressIn={feel.tick} onPress={() => onPick(index)} style={styles.row}>
              <Text style={[styles.rowText, { color: on ? INK : SOFT }]}>{one.name.toLowerCase()}</Text>
              <Text style={[styles.rowText, styles.value, { color: on || !can ? INK : SOFT }]}>{one.say(moment, week).replace('°C', '°').replace(/^-(?=\d)/, '−').toLowerCase()}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.rest} />
      <Chart
        values={moments.map((moment) => row.chart?.(moment) ?? null)}
        behind={behind !== undefined && !picked ? moments.map((moment) => rows[behind].chart?.(moment) ?? null) : undefined}
        names={moments.map(({ time }, index) => (week ? (index ? DAYS[new Date(time).getDay()].slice(0, 3) : 'today') : index % 6 === 0 || index === 23 ? (index ? `${hourOf(time)}:00` : 'now') : ''))}
        full={!!row.full}
        least={row.least}
        most={row.most}
        at={at}
        onMove={onMove}
        high={Math.max(64, Math.min(210, height * 0.292 - 23.5 * rows.length))}
      />
      <View style={styles.spanWords}><Words names={['24 hours', 'week']} chosen={week ? 1 : 0} onChoose={(index) => onWeek(index === 1)} /></View>
    </>
  );
}

/** The weather, and nothing around it. `below`: how much room the dock takes. */
export function AirPage({ forecast, message, on = true, ...rest }: Around & {
  /** Null: there is none yet, and `message` says why */
  forecast: Forecast | null;
  message: Pick<Advice, 'strong' | 'soft'>;
  /** Whether anyone sees it */
  on?: boolean;
}) {
  const { top } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  if (forecast) return <Weather forecast={forecast} on={on} {...rest} />;
  return (
    <View style={[styles.page, { paddingTop: topOf(top), paddingBottom: rest.below }]}>
      <Places {...rest} />
      <View style={styles.rest} />
      <Line key={`${message.strong}${message.soft}`} over="weather" {...message} size={Math.min(35, width / 11.6, height / 24)} />
      <View style={styles.tabs} />
    </View>
  );
}

/** The line of Met Éireann. `tint`: the colour of a warning. */
export type MetLine = { text: string; tint?: string; onPress: () => void };
/** Who can be asked for the weather, and who is */
export type From = { names: string[]; chosen: number; onChoose: (index: number) => void };
type Around = {
  places: string[];
  place: number;
  onPlace: (index: number) => void;
  onAdd: () => void;
  /** Something small in the upper right corner */
  corner?: { text: string; onPress: () => void };
  below: number;
  met?: MetLine;
  from?: From;
  /** Shares this place as a film */
  onShare?: () => void;
  /** Whose numbers these are */
  source?: string;
  /** Whose weather it is, which all of them ask for */
  credit?: { text: string; onPress: () => void };
};

function Places({ places, place, onPlace, onAdd, corner }: Around) {
  const filmed = !!useContext(InFilm);
  return (
    <View style={styles.places}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.placeRow}>
        {filmed ? <Words names={[places[place]]} chosen={0} onChoose={() => {}} /> : (
          <Words names={[...places, places.length ? 'add…' : 'add a place…']} chosen={places.length ? place : -1} onChoose={(index) => (index < places.length ? onPlace(index) : onAdd())} />
        )}
      </ScrollView>
      {corner && (
        <Pressable accessibilityRole="button" hitSlop={12} onPressIn={feel.tick} onPress={corner.onPress} style={styles.corner}><Text style={[styles.wordText, { color: SOFT }]}>{corner.text}</Text></Pressable>
      )}
    </View>
  );
}

function Weather({ forecast, on, ...around }: Around & { forecast: Forecast; on: boolean }) {
  const { below, met, from, credit, onShare } = around;
  const filmed = !!useContext(InFilm);
  const { width, height, top } = useRoom();
  const [tab, setTab] = useState(0);
  const [week, setWeek] = useState(false);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState(0);
  const moments = week ? forecast.days.slice(0, 7) : forecast.hours.slice(0, 24);
  const moment = tab ? moments[Math.min(at, moments.length - 1)] : forecast.hours[0];
  const stat = tab ? STATS[PAGES[tab - 1]][picked] : STATS.Temperature[0];
  const [, figure = '–', unit = ''] = /^(-?[\d.]+)\s*(.*)$/.exec(stat.say(moment, week && tab > 0)) ?? [];
  const when = week ? dayOf(moment.time, at) : at ? `${hourOf(moment.time)}:00` : 'now';
  const [today] = forecast.days;
  const under = tab ? `${stat.name.toLowerCase()}, ${when}` : `today ${degrees(today.low)} – ${degrees(today.high)}${today.chance === null ? '' : `, rain ${today.chance}%`}`;
  const more = tab ? '' : `${skyWord(moment.code).toLowerCase()}${moment.feels === null ? '' : `, feels like ${degrees(moment.feels)}`}`;
  const degree = unit === '°C';
  const size = Math.min(172, height / 4.9, (width - 134) / wideOf(figure));

  // What is below the number leaves to one side and comes in from the other
  const [slide] = useState(() => new Animated.Value(0));
  const go = (next: number) => {
    if (next === tab) return void Animated.spring(slide, { toValue: 0, stiffness: 260, damping: 26, mass: 1, useNativeDriver: true }).start();
    const way = next > tab ? 1 : -1;
    Animated.timing(slide, { toValue: -way, duration: 110, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      setTab(next);
      setPicked(0);
      if (!next) {
        setAt(0);
        setWeek(false);
      }
      slide.setValue(way);
      Animated.spring(slide, { toValue: 0, stiffness: 240, damping: 27, mass: 1, useNativeDriver: true }).start();
    });
  };
  const finger = useRef({ x: 0, y: 0, time: 0 });
  const swipe = {
    onMoveShouldSetResponder: ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => Math.abs(pageX - finger.current.x) > 9 && Math.abs(pageX - finger.current.x) > 1.4 * Math.abs(pageY - finger.current.y),
    onStartShouldSetResponderCapture: ({ nativeEvent: { pageX, pageY } }: GestureResponderEvent) => {
      finger.current = { x: pageX, y: pageY, time: Date.now() };
      return false;
    },
    onResponderMove: ({ nativeEvent: { pageX } }: GestureResponderEvent) => slide.setValue(((pageX - finger.current.x) / width) * 0.9),
    onResponderRelease: ({ nativeEvent: { pageX } }: GestureResponderEvent) => {
      const x = pageX - finger.current.x;
      const far = Math.abs(x) > 60 || Math.abs(x) / Math.max(30, Date.now() - finger.current.time) > 0.35;
      if (far) feel.press();
      go(far ? Math.min(TABS.length - 1, Math.max(0, tab - Math.sign(x))) : tab);
    },
    onResponderTerminate: () => go(tab),
  };

  return (
    <View style={[styles.page, { paddingTop: top + 8, paddingBottom: below }]} {...swipe}>
      <Places {...around} />
      <View style={[styles.head, { height: size * 0.86 }]}>
        <View style={{ marginTop: -size * 0.07, marginLeft: -size * 0.035 }}><Roll text={figure} size={size} of={around.source} /></View>
        <View style={styles.beside}>
          {tab === 6 ? <MoonSign {...moment.moon} size={46} /> : <SkySign key={tab ? PAGES[tab - 1] : signOf(moment)} sign={tab ? SIGN_OF[PAGES[tab - 1]] : signOf(moment)} size={50} still={!on} />}
          {tab > 0 && !degree && unit !== '' && <Text style={styles.unit}>{unit.toLowerCase().replace('/', '/\u200b')}</Text>}
        </View>
        {onShare && (
          <Pressable accessibilityRole="button" accessibilityLabel="Share as a video" hitSlop={14} onPressIn={feel.tick} onPress={onShare} style={styles.share}><Icon shape="share" tint={SOFT} size={21} /></Pressable>
        )}
      </View>
      <Animated.View style={[styles.below, { opacity: slide.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 1, 0] }), transform: [{ translateX: slide.interpolate({ inputRange: [-1, 1], outputRange: [-70, 70] }) }] }]}>
        <Text style={styles.line}>{under}</Text>
        {more !== '' && <Text style={[styles.line, { color: SOFT }]}>{more}</Text>}
        {tab ? (
          <About page={tab - 1} moments={moments} week={week} onWeek={(next) => { setWeek(next); setAt(0); }} at={Math.min(at, moments.length - 1)} onMove={setAt} picked={picked} onPick={setPicked} />
        ) : (
          <Now forecast={forecast} on={on} met={met} from={from} />
        )}
      </Animated.View>
      {!filmed && <View style={styles.tabs}><Words names={TABS} chosen={tab} onChoose={go} spread /></View>}
      {credit && <Text style={styles.credit} onPress={credit.onPress} suppressHighlighting>{credit.text}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#000000', paddingHorizontal: 28 },
  places: { height: 30, marginBottom: 26 },
  corner: { position: 'absolute', top: 4, right: 0, paddingLeft: 12, backgroundColor: '#000000' },
  placeRow: { paddingRight: 20, paddingTop: 4 },
  words: { flexDirection: 'row', gap: 20 },
  spread: { justifyContent: 'space-between', gap: 0 },
  wordText: { fontSize: 10.5, fontWeight: '700', letterSpacing: 0.5 },
  under: { height: 1.5, marginTop: 4 },
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  beside: { marginLeft: 8, marginTop: 0, gap: 3, flexShrink: 1 },
  share: { position: 'absolute', top: 0, right: 0 },
  unit: { color: INK, marginLeft: 5, fontSize: 15, fontWeight: '600' },
  below: { flex: 1 },
  line: { color: INK, fontSize: 18, lineHeight: 24, fontWeight: '600' },
  block: { marginTop: 24, gap: 14 },
  spans: { height: 106 },
  columns: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -4 },
  column: { alignItems: 'center', gap: 2, minWidth: 38 },
  small: { color: SOFT, fontSize: 11.5, fontWeight: '500' },
  degrees: { color: INK, fontSize: 16, lineHeight: 19, fontWeight: '600' },
  lows: { color: SOFT, marginTop: -4 },
  soon: { gap: 14 },
  plain: { color: INK, fontSize: 16, fontWeight: '600' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 40 },
  bar: { width: 7, borderRadius: 3.5 },
  ways: { marginTop: 14 },
  /** What is left of the page, and the sentence stands at its end */
  rest: { flex: 1, justifyContent: 'flex-end' },
  over: { color: SOFT, fontSize: 12.5, fontWeight: '500', marginBottom: 5 },
  sentence: { flexDirection: 'row', flexWrap: 'wrap' },
  strong: { fontFamily: HEADING, letterSpacing: -0.4 },
  rows: { marginTop: 22 },
  /** On one line with the word next to it: these have a line under them */
  from: { marginTop: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 29 },
  rowText: { fontSize: 16, fontWeight: '600' },
  value: { fontVariant: ['tabular-nums'] },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  dot: { width: 9, height: 9, borderRadius: 4.5 },
  credit: { color: FAINT, fontSize: 10, textAlign: 'center', marginTop: 4 },
  spanWords: { marginTop: 8 },
  tabs: { marginTop: 18, marginBottom: 4 },
});
