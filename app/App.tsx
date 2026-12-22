import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Footer } from './src/Footer';
import { ChartIcon, GearIcon, RingsIcon } from './src/icons';
import { LogScreen, Settings, Today } from './src/screens';
import { color } from './src/theme';

const TABS = [
  { name: 'Today', Icon: RingsIcon, Screen: Today },
  { name: 'Log', Icon: ChartIcon, Screen: LogScreen },
  { name: 'Settings', Icon: GearIcon, Screen: Settings },
];

function Pages() {
  const [selected, setSelected] = useState(0);
  const { top, bottom } = useSafeAreaInsets();
  const under = Math.max(bottom, 16);
  const { name, Screen } = TABS[selected];
  return (
    <View style={styles.page}>
      <ScrollView
        key={name}
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: top + 12, paddingBottom: under + 90, paddingHorizontal: 16, gap: 12 }}
      >
        <Screen />
      </ScrollView>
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
      <Footer tabs={TABS} selected={selected} onSelect={setSelected} bottom={under} />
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
