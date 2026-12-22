import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedReaction, useAnimatedRef, useSharedValue } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { syncByItself } from './src/auto';
import { Footer } from './src/Footer';
import { feel } from './src/haptics';
import { ChartIcon, GearIcon, RingsIcon } from './src/icons';
import { Layer, Pager } from './src/Pager';
import { Activity } from './src/pages/Activity';
import { Food } from './src/pages/Food';
import { History } from './src/pages/History';
import { Plan } from './src/pages/Plan';
import { Running } from './src/pages/Running';
import { Session } from './src/pages/Session';
import { Settings } from './src/pages/Settings';
import { SetUp } from './src/pages/SetUp';
import { SignIn } from './src/pages/SignIn';
import { Arrange } from './src/pages/Arrange';
import { Stats, type Shown } from './src/pages/Stats';
import { Streaks } from './src/pages/Streaks';
import { Today } from './src/pages/Today';
import { Watch } from './src/pages/Watch';
import { WatchApps } from './src/pages/WatchApps';
import { useData } from './src/data';
import { start, useAccount } from './src/server';
import { color } from './src/theme';

type Page = 'food' | 'activity' | 'session' | 'plan' | 'running' | 'watch' | 'stats' | 'streaks' | 'apps' | 'arrange';
export type Open = (page: Page | 'settings', detail?: string) => void;

const TABS = [
  { name: 'Today', Icon: RingsIcon, Screen: Today },
  { name: 'History', Icon: ChartIcon, Screen: History },
  { name: 'Settings', Icon: GearIcon, Screen: Settings },
];

/** One page that scrolls up and down */
function Scroll({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: top + 12, paddingBottom: Math.max(bottom, 16) + 90, paddingHorizontal: 16, gap: 12 }}
    >
      {children}
    </ScrollView>
  );
}

// Not drawn again when only the page changes: that would cost frames in the middle of a swipe
const Tab = memo(({ Screen, open }: { Screen: ComponentType<{ open: Open }>; open: Open }) => <Scroll><Screen open={open} /></Scroll>);

function Detail({ name, detail, open, close }: { name: Page; detail?: string; open: Open; close: () => void }) {
  if (name === 'food') return <Food close={close} />;
  if (name === 'activity') return <Activity type={detail} open={open} close={close} />;
  if (name === 'plan') return <Plan type={detail!} open={open} close={close} />;
  if (name === 'running') return <Running open={open} close={close} />;
  if (name === 'session') return <Session id={detail!} close={close} />;
  if (name === 'stats') {
    const [metric, from] = detail!.split(' ');
    return <Stats metric={metric as Shown} from={from} open={open} close={close} />;
  }
  if (name === 'streaks') return <Streaks close={close} />;
  if (name === 'arrange') return <Arrange page={detail as 'today' | 'history'} close={close} />;
  if (name === 'apps') return <WatchApps close={close} />;
  return <Watch close={close} />;
}

type OpenPage = { id: number; name: Page; detail?: string; leaving?: true };
let opened = 0;

function Pages() {
  const [selected, setSelected] = useState(0);
  const [pages, setPages] = useState<OpenPage[]>([]);
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const { ready, email } = useAccount();
  const at = useSharedValue(0);
  const dragged = useSharedValue(false);
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const under = Math.max(bottom, 16);
  const signedIn = email !== null;
  const { setUp } = useData();

  useEffect(() => void start(), []);
  useEffect(() => (signedIn ? syncByItself() : setPages([])), [signedIn]);

  useAnimatedReaction(
    () => Math.round(at.value),
    (now, before) => {
      if (before === null || now === before) return;
      scheduleOnRN(setSelected, now);
      if (dragged.value) scheduleOnRN(feel.tick);
    },
  );

  const leave = useCallback((which: (page: OpenPage) => boolean) => {
    Keyboard.dismiss();
    setPages((all) => all.map((page) => (which(page) ? { ...page, leaving: true } : page)));
  }, []);
  const select = useCallback((index: number) => {
    dragged.value = false;
    leave(() => true);
    scroller.current?.scrollTo({ x: index * width, animated: true });
  }, [width]);
  const open: Open = useCallback((next, detail) => {
    if (next === 'settings') return select(TABS.findIndex((tab) => tab.name === 'Settings'));
    Keyboard.dismiss();
    setPages((all) => {
      // A second tap while the page is still coming in
      const top = all.at(-1);
      if (top && !top.leaving && top.name === next && top.detail === detail) return all;
      return [...all, { id: ++opened, name: next, detail }];
    });
  }, [select]);

  // The back button and back swipe of Android
  const top = pages.findLast((page) => !page.leaving);
  useEffect(() => {
    if (!top) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leave(({ id }) => id === top.id);
      return true;
    });
    return () => back.remove();
  }, [top?.id]);

  if (!ready) return <View style={styles.page} />;
  if (!signedIn) return <View style={styles.page}><Scroll><SignIn /></Scroll></View>;
  if (setUp !== 'yes') return <View style={styles.page}><SetUp waiting={setUp === 'unknown'} frame={Scroll} /></View>;
  return (
    <View style={styles.page}>
      <Pager at={at} dragged={dragged} scroller={scroller}>
        {TABS.map(({ name, Screen }) => <Tab key={name} Screen={Screen} open={open} />)}
      </Pager>
      {pages.map(({ id, name, detail, leaving = false }) => (
        <Layer key={id} leaving={leaving} onGone={() => setPages((all) => all.filter((page) => page.id !== id))}>
          <Scroll><Detail name={name} detail={detail} open={open} close={() => leave((page) => page.id === id)} /></Scroll>
        </Layer>
      ))}
      <View pointerEvents="none" style={[styles.fade, { height: under + 90 }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color.page} stopOpacity={0} />
              <Stop offset="0.45" stopColor={color.page} stopOpacity={1} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#fade)" />
        </Svg>
      </View>
      <Footer tabs={TABS} selected={selected} at={at} bottom={under} onSelect={select} />
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.page}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Pages />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
