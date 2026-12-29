import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Main } from './src/Main';
import { color } from './src/theme';

export type { Open } from './src/Main';

export default function App() {
  return (
    <GestureHandlerRootView style={styles.page}>
      <SafeAreaProvider>
        {/* Nothing but our app is on the screen: no clock, no network, no battery */}
        <StatusBar hidden style="light" />
        <Main />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.page } });
