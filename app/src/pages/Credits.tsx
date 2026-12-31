import { useEffect, useState } from 'react';
import { AppState, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { amountIn, PAGE, placeOf, READER } from '../balance';
import { closeCredits, isDue, keepCredits, looked, useCredits } from '../credits';
import { color } from '../theme';
import { Button, Head } from '../ui';

/** So long the page may take when nobody sees it */
const PATIENCE = 30_000;

/** Google's own page with the credits. `onAsked`: Google wants to know first who it is. */
function Google({ onRead, onAsked }: { onRead?: () => void; onAsked?: () => void }) {
  const [round, setRound] = useState(0);
  return (
    <WebView
      key={round}
      source={{ uri: PAGE }}
      originWhitelist={['https://*']}
      injectedJavaScript={READER}
      onMessage={({ nativeEvent }) => {
        const amount = placeOf(nativeEvent.url) === 'billing' ? amountIn(nativeEvent.data) : null;
        if (!amount) return;
        keepCredits(amount);
        onRead?.();
      }}
      onNavigationStateChange={({ url }) => placeOf(url) === 'sign-in' && onAsked?.()}
      onContentProcessDidTerminate={() => setRound((now) => now + 1)}
      style={styles.google}
    />
  );
}

/**
 * One tap on the credits, and Google's page is there. The sign-in stays between Google and the phone: our app sees neither the password nor
 * the account. Now and then the page is also looked at out of sight, so that the amount on top of our pages is the real one.
 */
export function Credits() {
  const { mine, open } = useCredits();
  const { top } = useSafeAreaInsets();
  const [looking, setLooking] = useState(false);
  const seen = !!mine?.left;

  useEffect(() => {
    if (!seen || open) return setLooking(false);
    const look = () => {
      if (AppState.currentState !== 'active' || !isDue()) return;
      looked();
      setLooking(true);
    };
    // Not while the opening walks
    const first = setTimeout(look, 10_000);
    const again = setInterval(look, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(again);
    };
  }, [seen, open]);
  useEffect(() => {
    if (!looking) return;
    const timer = setTimeout(() => setLooking(false), PATIENCE);
    return () => clearTimeout(timer);
  }, [looking]);

  if (!mine) return null;
  if (open)
    return (
      <Modal animationType="slide" onRequestClose={closeCredits}>
        <View style={[styles.full, { paddingTop: top }]}>
          <View style={styles.head}><Head title="Credits"><Button small title="Done" onPress={closeCredits} /></Head></View>
          <Google />
        </View>
      </Modal>
    );
  if (!looking) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.hidden}>
      <Google onRead={() => setLooking(false)} onAsked={() => setLooking(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  full: { flex: 1, backgroundColor: color.page },
  head: { paddingHorizontal: 16 },
  google: { flex: 1, backgroundColor: 'transparent' },
  // As wide as a phone, so that Google draws it as usual, but not to be seen
  hidden: { position: 'absolute', left: 0, top: 0, width: 390, height: 700, opacity: 0.01, zIndex: -1 },
});
