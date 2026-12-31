import { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { balanceIn, PAGE, placeOf, READER } from '../balance';
import { color } from '../theme';
import { Button, Head } from '../ui';

/** So long the page may take before our own count has to do */
const PATIENCE = 25_000;

/**
 * Google's page with the credits, opened inside our app. Out of sight when somebody is signed in to it already, and in full when Google asks
 * who they are. The sign-in stays between Google and the phone: our app sees neither the password nor the account.
 */
export function FromGoogle({ seen, onRead, onAsked, onFailed, close }: {
  seen: boolean;
  onRead: (dollars: number) => void;
  /** Google wants a sign-in first */
  onAsked: () => void;
  onFailed: (why: string) => void;
  close: () => void;
}) {
  const { top } = useSafeAreaInsets();
  const [round, setRound] = useState(0);
  const told = useRef(false);
  const once = (tell: () => void) => {
    if (told.current) return;
    told.current = true;
    tell();
  };
  useEffect(() => {
    if (seen) return;
    const timer = setTimeout(() => once(() => onFailed('Google’s page did not show the credits.')), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  const page = (
    <WebView
      key={round}
      source={{ uri: PAGE }}
      originWhitelist={['https://*']}
      injectedJavaScript={READER}
      onMessage={({ nativeEvent }) => {
        if (placeOf(nativeEvent.url) !== 'billing') return;
        const dollars = balanceIn(nativeEvent.data);
        once(() => (dollars === null ? onFailed('Google’s page shows the credits in a way our app cannot read.') : onRead(dollars)));
      }}
      onNavigationStateChange={({ url }) => {
        if (!seen && placeOf(url) === 'sign-in') once(onAsked);
      }}
      onError={() => !seen && once(() => onFailed('Google’s page could not be opened.'))}
      onContentProcessDidTerminate={() => setRound((now) => now + 1)}
      style={styles.page}
    />
  );
  if (!seen) return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.hidden}>{page}</View>;
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <View style={[styles.full, { paddingTop: top }]}>
        <View style={styles.head}><Head title="Google"><Button small title="Done" onPress={close} /></Head></View>
        {page}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // As wide as a phone, so that Google draws it as usual, but not to be seen
  hidden: { position: 'absolute', left: 0, top: 0, width: 390, height: 700, opacity: 0.01, zIndex: -1 },
  full: { flex: 1, backgroundColor: color.page },
  head: { paddingHorizontal: 16 },
  page: { flex: 1, backgroundColor: 'transparent' },
});
