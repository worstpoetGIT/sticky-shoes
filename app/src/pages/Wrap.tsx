import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useData } from '../data';
import { feel } from '../haptics';
import { log } from '../log';
import { keepFile } from '../send';
import { handOver } from '../share';
import { Button } from '../ui';
import type { Tools } from '../wrap/draw';
import { toldOf, type Told } from '../wrap/facts';
import { lastSlide } from '../wrap/last';
import { barsAt, Show, type Playing } from '../wrap/Show';
import { toolsOf } from '../wrap/tools';

/** The year as a show, drawn by our app itself. A tap goes on, one on the left goes back, and holding it stops the time. */
export function Wrap({ year, close }: { year: number; close: () => void }) {
  const data = useData();
  // A sync in the middle of it must not start it again
  const [told] = useState(() => toldOf(data, year));
  return <Told told={told} name={`sticky-shoes-${year}`} close={close} />;
}

export function Told({ told, name, close }: { told: Told[]; name: string; close: () => void }) {
  const [tools, setTools] = useState<Tools | null>(null);
  useEffect(() => {
    let there = true;
    toolsOf().then((made) => there && setTools(made), (error) => {
      log(`✗ Wrap: ${error}`);
      Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
      close();
    });
    return () => void (there = false);
  }, []);
  return (
    <View style={styles.show}>
      {tools && <Show tools={tools} told={told}>{(playing) => <Over playing={playing} tools={tools} told={told} name={name} close={close} />}</Show>}
    </View>
  );
}

/** What can be pressed, below the bars that show how far it is */
function Over({ playing: { index, over, go, hold }, tools, told, name, close }: { playing: Playing; tools: Tools; told: Told[]; name: string; close: () => void }) {
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  /** Only the last slide, as a picture: nobody watches a whole minute */
  const share = async (keep = false) => {
    setBusy(true);
    try {
      // First the button shows that it was heard
      await new Promise((go) => setTimeout(go, 50));
      const picture = await lastSlide(tools, told, name);
      feel.done();
      await handOver(picture, keep);
    } catch (error) {
      log(`✗ Picture of the wrap: ${error}`);
      feel.failed();
      Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
    }
    setBusy(false);
  };

  const last = index === told.length - 1;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={last ? 'Back' : 'Next'}
        style={StyleSheet.absoluteFill}
        delayLongPress={260}
        onPressIn={() => hold(true)}
        onPressOut={() => hold(false)}
        onLongPress={() => {}}
        onPress={({ nativeEvent }) => {
          const by = nativeEvent.pageX < width * 0.3 ? -1 : last ? 0 : 1;
          if (!by) return;
          feel.tick();
          go(by);
        }}
      />
      <View pointerEvents="box-none" style={[styles.control, { top: barsAt(top) + 10 }]}>
        {over && (
          <Animated.View entering={FadeIn.duration(400)} style={styles.row}>
            <Button small title={busy ? '…' : 'Share'} tint="#ffffff" disabled={busy} onPress={() => void share()} />
            {keepFile && <Button small title="Save" tint="#ffffff" disabled={busy} onPress={() => void share(true)} />}
            <Button small title="Again" tint="#ffffff" onPress={() => { feel.tick(); go(-told.length); }} />
          </Animated.View>
        )}
        <Button small title="Done" tint="#ffffff" onPress={close} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  show: { flex: 1, overflow: 'hidden', backgroundColor: '#3c28dc' },
  control: { position: 'absolute', right: 4, flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
