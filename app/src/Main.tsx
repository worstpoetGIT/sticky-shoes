import { memo, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { AppState, BackHandler, Keyboard, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedRef, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAdvice } from './advice';
import { askOnce } from './asking';
import { syncByItself } from './auto';
import { useWhoPays } from './credits';
import { keepHealth } from './healthSync';
import { Footer } from './Footer';
import { ChartIcon, FoodIcon, GearIcon, RingsIcon, TargetIcon } from './icons';
import { Layer, Pager } from './Pager';
import { Activity } from './pages/Activity';
import { Body } from './pages/Body';
import { Correct } from './pages/Correct';
import { Credits } from './pages/Credits';
import { Eaten } from './pages/Eaten';
import { Food } from './pages/Food';
import { Goals } from './pages/Goals';
import { Gym } from './pages/Gym';
import { History, leftHistory } from './pages/History';
import { Insights } from './pages/Insights';
import { Lifts } from './pages/Lifts';
import { Meal } from './pages/Meal';
import { AddToMenu } from './pages/Menu';
import { showFood, type FoodView } from './foodView';
import type { Slot } from './menu';
import { Photo } from './pages/Photo';
import { Plan } from './pages/Plan';
import { Readiness } from './pages/Readiness';
import { Reminders } from './pages/Reminders';
import { notices, onNotice } from './core';
import { topOf } from './edge';
import { openingReady, skipOpening, useMayWork } from './openingState';
import { Running } from './pages/Running';
import { Session } from './pages/Session';
import { Settings } from './pages/Settings';
import { SetUp } from './pages/SetUp';
import { SignIn } from './pages/SignIn';
import { Arrange, type Arranged } from './pages/Arrange';
import { Stats, type Shown } from './pages/Stats';
import { Stress } from './pages/Stress';
import { Today } from './pages/Today';
import { Watch } from './pages/Watch';
import { WatchApps } from './pages/WatchApps';
import { Weight } from './pages/Weight';
import { Find } from './pages/Find';
import { Maps } from './pages/Maps';
import { Weather } from './pages/Weather';
import { WatchFaces } from './pages/WatchFaces';
import { Wrap } from './pages/Wrap';
import { YumYum } from './pages/YumYum';
import { getData, saveSettings, useData } from './data';
import { start, useAccount } from './server';
import { color } from './theme';
import { useWatch } from './watch';
import { useLiveWeather } from './weather';

type Page = 'activity' | 'session' | 'plan' | 'running' | 'watch' | 'stats' | 'apps' | 'faces' | 'stress' | 'readiness' | 'weight' | 'arrange' | 'meal' | 'lifts' | 'insights' | 'wrap' | 'correct' | 'maps' | 'weather' | 'find' | 'gym' | 'menu' | 'reminders' | 'photo' | 'yumyum' | 'body' | 'eaten';
export type Open = (page: Page | 'goals' | 'food', detail?: string) => void;

/** The same order as in Dock.swift */
const TABS: { name: string; Icon: ComponentType<{ white?: boolean }>; Screen: ComponentType<{ open: Open }> }[] = [
  { name: 'Today', Icon: RingsIcon, Screen: Today },
  { name: 'History', Icon: ChartIcon, Screen: History },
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
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: topOf(top), paddingBottom: Math.max(bottom, 16) + 90, paddingHorizontal: 16, gap: 12 }}
      >
        {children}
      </ScrollView>
    </View>
  );
}

// Not drawn again when only the page changes: that would cost frames while the pages move
const Tab = memo(({ Screen, open }: { Screen: ComponentType<{ open: Open }>; open: Open }) => <Scroll><Screen open={open} /></Scroll>);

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
  if (name === 'stress') return <Stress first={detail} close={close} />;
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
  if (name === 'eaten') return <Eaten day={detail!} close={close} />;
  if (name === 'body') return <Body close={close} />;
  if (name === 'find') return <Find close={close} />;
  if (name === 'maps') return <Maps close={close} />;
  if (name === 'faces') return <WatchFaces close={close} />;
  return <Watch close={close} />;
}

type OpenPage = { id: number; name: Page; detail?: string; leaving?: true };
let opened = 0;

export function Main() {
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
  // Two frames later all pages are drawn, and the film may go
  useEffect(() => {
    if (!ready) return;
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(openingReady)));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  const mayWork = useMayWork();
  useEffect(() => {
    if (!signedIn) return setPages([]);
    if (mayWork) return syncByItself();
  }, [signedIn, mayWork]);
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

  useWhoPays(signedIn);
  useEffect(() => {
    if (mayWork && signedIn && setUp === 'yes') keepHealth();
  }, [mayWork, signedIn, setUp]);
  useLiveWeather(signedIn && setUp === 'yes', () => open('weather'));
  useAdvice(signedIn);

  // Whoever was there before these questions is asked them once, on one of their phones
  const { coach } = useData().settings;
  useEffect(() => {
    if (!mayWork || !signedIn || setUp !== 'yes' || coach?.life) return;
    const timer = setTimeout(() => {
      const { coach } = getData().settings;
      if (coach?.life) return;
      saveSettings({ coach: { look: '', ...coach, life: {} } });
      open('body');
    }, 6000);
    return () => clearTimeout(timer);
  }, [mayWork, signedIn, setUp, coach]);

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
      // The one that only shows that they come
      if (!about || about === 'test') return;
      skipOpening();
      if (about === 'gym') open('lifts');
      else if (about === 'weigh') open('weight');
      else if (about === 'receipt') open('insights');
      else if (about === 'stress') open('stress');
      else if (about === 'stressweek') open('stress', 'Week');
      else if (about === 'water') select(0);
      else open('food');
    };
    go();
    const listening = onNotice(go);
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
        {TABS.map(({ name, Screen }) => <Tab key={name} Screen={Screen} open={open} />)}
      </Pager>
      {pages.filter(({ name }) => name !== 'wrap').map(layer)}
      <Footer tabs={TABS} selected={selected} bottom={under} onSelect={select} />
      {/* The only one that takes the whole screen */}
      {pages.filter(({ name }) => name === 'wrap').map(layer)}
      <Credits />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  scroll: { flex: 1 },
});
