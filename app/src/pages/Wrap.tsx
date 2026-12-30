import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { keepScreenOn } from '../core';
import { useData } from '../data';
import { feel } from '../haptics';
import { log } from '../log';
import { keepFile } from '../send';
import { handOver } from '../share';
import { Text } from '../Text';
import { Button } from '../ui';
import type { Tools } from '../wrap/draw';
import { toldOf, type Told } from '../wrap/facts';
import { filmWrap } from '../wrap/film';
import { Show, type Playing } from '../wrap/Show';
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

/** What can be pressed. While it runs there is only a word to leave it. */
function Over({ playing: { index, over, go, hold }, tools, told, name, close }: { playing: Playing; tools: Tools; told: Told[]; name: string; close: () => void }) {
  const { width } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  /** How much of the video is made, from 0 to 1 */
  const [part, setPart] = useState<number | null>(null);
  const stopped = useRef(false);

  const film = async (keep = false) => {
    stopped.current = false;
    setPart(0);
    hold(true);
    void keepScreenOn(true);
    // It cannot be drawn while the app is not on the screen
    const away = AppState.addEventListener('change', (state) => state === 'background' && (stopped.current = true));
    try {
      const video = await filmWrap(tools, told, name, setPart, () => stopped.current);
      if (video) {
        feel.done();
        await handOver(video, keep);
      }
    } catch (error) {
      log(`✗ Video of the wrap: ${error}`);
      feel.failed();
      Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
    } finally {
      away.remove();
      void keepScreenOn(false);
      setPart(null);
      hold(false);
    }
  };
  useEffect(() => () => void (stopped.current = true), []);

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
      <View pointerEvents="box-none" style={[styles.control, { top: Math.max(top, 8) }]}>
        {over && (
          <Animated.View entering={FadeIn.duration(400)} style={styles.row}>
            <Button small title="Share" tint="#ffffff" onPress={() => void film()} />
            {keepFile && <Button small title="Save" tint="#ffffff" onPress={() => void film(true)} />}
            <Button small title="Again" tint="#ffffff" onPress={() => { feel.tick(); go(-told.length); }} />
          </Animated.View>
        )}
        <Button small title="Done" tint="#ffffff" onPress={close} />
      </View>
      {part !== null && (
        <View style={styles.making}>
          <Text style={styles.part}>{Math.floor(part * 100)} %</Text>
          <Text style={styles.note}>Making the video. Keep the app open until it is ready.</Text>
          <Button title="Stop" onPress={() => void (stopped.current = true)} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  show: { flex: 1, overflow: 'hidden', backgroundColor: '#3c28dc' },
  control: { position: 'absolute', right: 8, flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  making: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 32 },
  part: { color: '#ffffff', fontSize: 64, fontWeight: '800', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  note: { color: '#8e8e93', fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
