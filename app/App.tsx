import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { syncByItself } from './src/auto';
import { getData } from './src/data';
import { Footer } from './src/Footer';
import { ChartIcon, GearIcon, RingsIcon } from './src/icons';
import { Activity } from './src/pages/Activity';
import { Food } from './src/pages/Food';
import { History } from './src/pages/History';
import { Session } from './src/pages/Session';
import { Settings } from './src/pages/Settings';
import { SignIn } from './src/pages/SignIn';
import { Stats, type Shown } from './src/pages/Stats';
import { Today } from './src/pages/Today';
import { Watch } from './src/pages/Watch';
import { start, useAccount } from './src/server';
import { color } from './src/theme';

type Page = 'food' | 'activity' | 'session' | 'watch' | 'stats';
export type Open = (page: Page | 'settings', detail?: string) => void;

const TABS = [
  { name: 'Today', Icon: RingsIcon, Screen: Today },
  { name: 'History', Icon: ChartIcon, Screen: History },
  { name: 'Settings', Icon: GearIcon, Screen: Settings },
];

function Pages() {
  const [selected, setSelected] = useState(0);
  const [page, setPage] = useState<{ name: Page; detail?: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const { ready, email } = useAccount();
  const under = Math.max(bottom, 16);
  const { name, Screen } = TABS[selected];
  const signedIn = email !== null;

  useEffect(() => void start(), []);
  useEffect(() => (signedIn ? syncByItself() : undefined), [signedIn]);

  const close = () => setPage(undefined);
  const open: Open = (next, detail) => {
    if (next !== 'settings') return setPage({ name: next, detail });
    close();
    setSelected(TABS.findIndex((tab) => tab.name === 'Settings'));
  };
  const content = !signedIn ? (
    <SignIn />
  ) : page?.name === 'food' ? (
    <Food close={close} />
  ) : page?.name === 'activity' ? (
    <Activity type={page.detail} open={open} close={close} />
  ) : page?.name === 'session' ? (
    <Session id={page.detail!} close={() => open('activity', getData().activity.find((item) => item.id === page.detail)?.type)} />
  ) : page?.name === 'stats' ? (
    <Stats metric={page.detail as Shown} open={open} close={close} />
  ) : page?.name === 'watch' ? (
    <Watch close={close} />
  ) : (
    <Screen open={open} />
  );
  if (!ready) return <View style={styles.page} />;
  return (
    <View style={styles.page}>
      <ScrollView
        key={signedIn ? (page?.name ?? name) : 'sign in'}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top + 12, paddingBottom: under + 90, paddingHorizontal: 16, gap: 12 }}
      >
        {content}
      </ScrollView>
      {signedIn && (
        <>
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
      <Footer
        tabs={TABS}
        selected={selected}
        bottom={under}
        onSelect={(index) => {
          close();
          setSelected(index);
        }}
      />
        </>
      )}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Pages />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
