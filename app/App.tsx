import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { AppState, BackHandler, Keyboard, Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedRef, useSharedValue } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdvice } from './src/advice';
import { askOnce } from './src/asking';
import { syncByItself } from './src/auto';
import { useLiveCredits } from './src/credits';
import { Footer } from './src/Footer';
import { SkySign } from './src/air/Signs';
import { ChartIcon, FoodIcon, GearIcon, RingsIcon, TargetIcon } from './src/icons';
import { Layer, Pager } from './src/Pager';
import { Activity } from './src/pages/Activity';
import { Body } from './src/pages/Body';
import { Correct } from './src/pages/Correct';
import { Credits } from './src/pages/Credits';
import { Eaten } from './src/pages/Eaten';
import { Film } from './src/pages/Film';
import { Food } from './src/pages/Food';
import { Goals } from './src/pages/Goals';
import { Gym } from './src/pages/Gym';
import { History, leftHistory } from './src/pages/History';
import { Insights } from './src/pages/Insights';
import { Lifts } from './src/pages/Lifts';
import { Meal } from './src/pages/Meal';
import { AddToMenu } from './src/pages/Menu';
import { showFood, type FoodView } from './src/foodView';
import type { Slot } from './src/menu';
import { Photo } from './src/pages/Photo';
import { Plan } from './src/pages/Plan';
import { Readiness } from './src/pages/Readiness';
import { Report } from './src/pages/Report';
import { Reminders } from './src/pages/Reminders';
import { notices, onNotice } from './src/core';
import { Opening } from './src/Opening';
import { openingReady, skipOpening, useMayWork } from './src/openingState';
import { Running } from './src/pages/Running';
import { Session } from './src/pages/Session';
import { Settings } from './src/pages/Settings';
import { SetUp } from './src/pages/SetUp';
import { SignIn } from './src/pages/SignIn';
import { Arrange, type Arranged } from './src/pages/Arrange';
import { Sky } from './src/pages/Sky';
import { Stats, type Shown } from './src/pages/Stats';
import { Stress } from './src/pages/Stress';
import { Today } from './src/pages/Today';
import { Watch } from './src/pages/Watch';
import { WatchApps } from './src/pages/WatchApps';
import { Weight } from './src/pages/Weight';
import { Find } from './src/pages/Find';
import { Maps } from './src/pages/Maps';
import { Weather } from './src/pages/Weather';
import { WatchFaces } from './src/pages/WatchFaces';
import { Wrap } from './src/pages/Wrap';
import { YumYum } from './src/pages/YumYum';
import { getData, saveSettings, useData } from './src/data';
import { useMayAsk } from './src/workOut';
import { start, useAccount } from './src/server';
import { color } from './src/theme';
import { useWatch } from './src/watch';

type Page = 'activity' | 'session' | 'plan' | 'running' | 'watch' | 'stats' | 'apps' | 'faces' | 'stress' | 'readiness' | 'weight' | 'arrange' | 'meal' | 'lifts' | 'insights' | 'wrap' | 'correct' | 'maps' | 'weather' | 'find' | 'gym' | 'menu' | 'reminders' | 'photo' | 'yumyum' | 'report' | 'credits' | 'body' | 'eaten' | 'film';
export type Open = (page: Page | 'goals' | 'food', detail?: string) => void;

const WeatherIcon = () => <SkySign sign="some" size={34} line={2} still />;
/** `whole`: it has no scrolling and fills the screen by itself. The same order as in Dock.swift. */
const TABS: { name: string; Icon: ComponentType; Screen: ComponentType<{ open: Open; on: boolean }>; whole?: true }[] = [
  { name: 'Today', Icon: RingsIcon, Screen: Today },
  { name: 'History', Icon: ChartIcon, Screen: History },
  { name: 'Weather', Icon: WeatherIcon, Screen: Sky, whole: true },
  { name: 'Food', Icon: FoodIcon, Screen: Food },
  { name: 'Goals', Icon: TargetIcon, Screen: Goals },
  { name: 'Settings', Icon: GearIcon, Screen: Settings },
];

/** How high the keyboard is, where the page does not move out of its way by itself */
function useKeyboard() {
  const [high, setHigh] = useState(0);
  useEffect(() => {
    if (Platform.OS === 'ios') return;
    const all = [Keyboard.addListener('keyboardDidShow', ({ endCoordinates }) => setHigh(endCoordinates.height)), Keyboard.addListener('keyboardDidHide', () => setHigh(0))];
    return () => all.forEach((one) => one.remove());
  }, []);
  return high;
}

/** One page that scrolls up and down */
function Scroll({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const keyboard = useKeyboard();
  return (
    <View style={[styles.scroll, { paddingBottom: keyboard && keyboard + bottom }]}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top + 12, paddingBottom: Math.max(bottom, 16) + 90, paddingHorizontal: 16, gap: 12 }}
      >
        {children}
      </ScrollView>
      {/* Nothing runs through the clock and the battery */}
      <View pointerEvents="none" style={[styles.clock, { height: top }]} />
    </View>
  );
}

// Not drawn again when only the page changes: that would cost frames while the pages move
const Tab = memo(({ Screen, open, on, whole }: { Screen: ComponentType<{ open: Open; on: boolean }>; open: Open; on: boolean; whole?: true }) =>
  whole ? <Screen open={open} on={on} /> : <Scroll><Screen open={open} on={on} /></Scroll>,
);

function Detail({ name, detail, open, close }: { name: Page; detail?: string; open: Open; close: () => void }) {
  if (name === 'activity') return <Activity type={detail} open={open} close={close} />;
  if (name === 'plan') return <Plan type={detail!.split(' ')[0]} again={detail!.split(' ')[1]} open={open} close={close} />;
  if (name === 'running') return <Running open={open} close={close} />;
  if (name === 'session') return <Session id={detail!} open={open} close={close} />;
  if (name === 'stats') {
    const [metric, from] = detail!.split(' ');
    return <Stats metric={metric as Shown} from={from} open={open} close={close} />;
  }
  if (name === 'arrange') return <Arrange page={detail as Arranged} close={close} />;
  if (name === 'apps') return <WatchApps close={close} />;
  if (name === 'weight') return <Weight open={open} close={close} />;
  if (name === 'readiness') return <Readiness close={close} />;
  if (name === 'stress') return <Stress close={close} />;
  if (name === 'meal') return <Meal id={detail} close={close} />;
  if (name === 'photo') return <Photo id={detail} close={close} />;
  if (name === 'yumyum') return <YumYum to={detail} close={close} />;
  if (name === 'menu') {
    const [day, slot] = detail!.split(' ');
    return <AddToMenu day={Number(day)} slot={slot as Slot} open={open} close={close} />;
  }
  if (name === 'reminders') return <Reminders close={close} />;
  if (name === 'gym') return <Gym day={Number(detail)} close={close} />;
  if (name === 'lifts') return <Lifts day={detail} open={open} close={close} />;
  if (name === 'correct') return <Correct day={detail} close={close} />;
  if (name === 'insights') return <Insights open={open} close={close} />;
  if (name === 'weather') return <Weather close={close} />;
  if (name === 'report') return <Report close={close} />;
  if (name === 'film') return <Film close={close} />;
  if (name === 'eaten') return <Eaten day={detail!} close={close} />;
  if (name === 'body') return <Body close={close} />;
  if (name === 'credits') return <Credits close={close} />;
  if (name === 'find') return <Find close={close} />;
  if (name === 'maps') return <Maps close={close} />;
  if (name === 'faces') return <WatchFaces close={close} />;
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
  const scroller = useAnimatedRef<Animated.ScrollView>();
  const under = Math.max(bottom, 16);
  const signedIn = email !== null;
  const { setUp } = useData();

  useEffect(() => void start(), []);
  const mayWork = useMayWork();
  useEffect(() => {
    if (!signedIn) return setPages([]);
    if (mayWork) return syncByItself();
  }, [signedIn, mayWork]);
  // Two frames later all pages are drawn, behind the opening
  useEffect(() => {
    if (!ready) return;
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(openingReady)));
    return () => cancelAnimationFrame(frame);
  }, [ready]);

  const leave = useCallback((which: (page: OpenPage) => boolean) => {
    Keyboard.dismiss();
    setPages((all) => all.map((page) => (which(page) ? { ...page, leaving: true } : page)));
  }, []);
  const select = useCallback((index: number) => {
    leave(() => true);
    setSelected(index);
    scroller.current?.scrollTo({ x: index * width, animated: true });
  }, [width]);
  const open: Open = useCallback((next, detail) => {
    if (next === 'food') {
      showFood((detail as FoodView) ?? 'Log');
      return select(TABS.findIndex((tab) => tab.name === 'Food'));
    }
    if (next === 'goals') return select(TABS.findIndex((tab) => tab.name === 'Goals'));
    Keyboard.dismiss();
    setPages((all) => {
      // A second tap while the page is still coming in
      const top = all.at(-1);
      if (top && !top.leaving && top.name === next && top.detail === detail) return all;
      return [...all, { id: ++opened, name: next, detail }];
    });
  }, [select]);

  useLiveCredits(signedIn, () => open('credits'));
  useAdvice(signedIn);

  // Whoever was there before this question is asked it once, on one of their phones
  const mayAsk = useMayAsk(signedIn);
  const { coach } = useData().settings;
  useEffect(() => {
    if (!mayWork || !signedIn || !mayAsk || setUp !== 'yes' || coach) return;
    const timer = setTimeout(() => {
      if (getData().settings.coach) return;
      saveSettings({ coach: { look: '' } });
      open('body');
    }, 6000);
    return () => clearTimeout(timer);
  }, [mayWork, signedIn, mayAsk, setUp, coach]);

  const { wanted } = useWatch();
  useEffect(() => {
    if (!wanted || !signedIn) return;
    skipOpening();
    open('find');
  }, [wanted]);

  // On a new phone with an account that is set up already, once the page is there
  useEffect(() => {
    if (!mayWork || !signedIn || setUp !== 'yes') return;
    const timer = setTimeout(() => void askOnce(), 1500);
    return () => clearTimeout(timer);
  }, [mayWork, signedIn, setUp]);

  // A notification was tapped, also when that started the app
  useEffect(() => {
    if (!signedIn || setUp !== 'yes') return;
    const go = () => {
      const about = notices.tapped();
      if (!about) return;
      skipOpening();
      if (about === 'gym') open('lifts');
      else if (about === 'weigh') open('weight');
      else if (about === 'receipt') open('insights');
      else if (about === 'water') select(0);
      else if (about === 'outside') select(TABS.findIndex((tab) => tab.name === 'Weather'));
      else open('food');
    };
    go();
    const listening = onNotice(go);
    return () => listening.remove();
  }, [signedIn, setUp]);

  // The weather widget was tapped
  useEffect(() => {
    if (!signedIn || setUp !== 'yes') return;
    const go = (url?: string | null) => {
      if (!url?.includes('://weather')) return;
      skipOpening();
      select(TABS.findIndex((tab) => tab.name === 'Weather'));
    };
    Linking.getInitialURL().then(go, () => {});
    const listening = Linking.addEventListener('url', ({ url }) => go(url));
    return () => listening.remove();
  }, [signedIn, setUp]);

  // Once it is out of sight, so that nothing jumps while the pages move
  useEffect(() => {
    if (TABS[selected].name === 'History') return;
    const timer = setTimeout(leftHistory, 600);
    return () => clearTimeout(timer);
  }, [selected]);
  useEffect(() => {
    const watching = AppState.addEventListener('change', (now) => now === 'background' && leftHistory());
    return () => watching.remove();
  }, []);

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
  const layer = ({ id, name, detail, leaving }: OpenPage) => {
    const close = () => leave((page) => page.id === id);
    return (
      <Layer key={id} leaving={!!leaving} onGone={() => setPages((all) => all.filter((page) => page.id !== id))}>
        {name === 'wrap' ? <Wrap year={Number(detail)} close={close} /> : <Scroll><Detail name={name} detail={detail} open={open} close={close} /></Scroll>}
      </Layer>
    );
  };
  return (
    <View style={styles.page}>
      <Pager at={at} scroller={scroller}>
        {TABS.map(({ name, Screen, whole }, index) => <Tab key={name} Screen={Screen} open={open} whole={whole} on={!!whole && index === selected} />)}
      </Pager>
      {pages.filter(({ name }) => name !== 'wrap').map(layer)}
      <Footer tabs={TABS} selected={selected} at={at} bottom={under} onSelect={select} />
      {/* The only one that takes the whole screen */}
      {pages.filter(({ name }) => name === 'wrap').map(layer)}
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.page}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Pages />
        <Opening />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  scroll: { flex: 1 },
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: color.page },
});
