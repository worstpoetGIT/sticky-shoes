import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { feel } from '../haptics';
import { NativeFilm, type Filming } from '../native';
import { keepFile } from '../send';
import { handOver } from '../share';
import { ENDING } from '../signed';
import { Ending, Signed } from '../Signed';
import { Button, Note } from '../ui';

/** What is filmed is made for a whole screen, so it is drawn that wide and then made smaller */
export const DRAWN = { width: 393, height: Math.round((393 * 16) / 9) };

/**
 * Films what is in it into a video of 9:16, and hands that to the phone. `children` gets how often it began: the film starts at the
 * beginning, and ends with our icon. `first`: so many milliseconds until everything is where it belongs.
 */
export function Recorder({ name, seconds, first = 0, note, children }: { name: string; seconds: number; first?: number; note: string; children: (began: number) => ReactNode }) {
  const window = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const camera = useRef<Filming>(null);
  const [left, setLeft] = useState(0);
  const [again, setAgain] = useState(0);
  const [ending, setEnding] = useState(false);

  // All of it is on the screen, with the button below. As wide as an iPhone, or a little less.
  const width = Math.floor(Math.min(window.width - 32, ((window.height - top - bottom - 230) * 9) / 16));
  const height = Math.round((width * 16) / 9);

  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => setLeft((now) => Math.max(1, now - 1)), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const share = async (keep = false) => {
    setAgain((count) => count + 1);
    setLeft(seconds + ENDING);
    let last: ReturnType<typeof setTimeout> | undefined;
    try {
      await new Promise((go) => setTimeout(go, first));
      last = setTimeout(() => setEnding(true), seconds * 1000);
      const film = await camera.current!.record(seconds + ENDING, name);
      setLeft(0);
      feel.done();
      await handOver(film, keep);
    } catch (error) {
      setLeft(0);
      feel.failed();
      Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
    } finally {
      clearTimeout(last);
      setEnding(false);
    }
  };

  return (
    <>
      <View style={[styles.frame, { width, height }]} accessible accessibilityLabel="The video that will be shared">
        <NativeFilm ref={camera} style={{ width, height, backgroundColor: '#000000' }}>
          <View style={[DRAWN, styles.drawn, { transform: [{ scale: width / DRAWN.width }] }]}>
            {children(again)}
            <View style={styles.signed}><Signed size={22} text={9} /></View>
            {ending && <Ending />}
          </View>
        </NativeFilm>
      </View>
      <Button strong title={left ? `Recording, ${left} s` : 'Share'} disabled={left > 0} onPress={() => void share()} />
      {keepFile && !left && <Button title="Save to photos" onPress={() => void share(true)} />}
      <Note>{left ? 'Keep the app open until it is ready.' : note}</Note>
    </>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', overflow: 'hidden', borderRadius: 18 },
  drawn: { transformOrigin: 'top left' },
  /** All the time, below what is filmed. As high as SIGNED_HIGH says. */
  signed: { position: 'absolute', left: 0, right: 0, bottom: 10 },
});
