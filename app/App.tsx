import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Opening } from './src/Opening';
import { useMayLoad } from './src/openingState';
import { color } from './src/theme';

export type { Open } from './src/Main';

/** Read only now: with all its pages it takes a moment, and in that time the opening is moving already */
function Rest() {
  const { Main } = require('./src/Main') as typeof import('./src/Main');
  return <Main />;
}

export default function App() {
  const mayLoad = useMayLoad();
  return (
    <GestureHandlerRootView style={styles.page}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {mayLoad && <Rest />}
        <Opening />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: color.page } });
