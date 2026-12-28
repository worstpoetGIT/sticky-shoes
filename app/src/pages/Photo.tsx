import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Image, StyleSheet, View, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { routeOf, useData } from '../data';
import { cellOf, EDGE, fit } from '../photo';
import { keepFile } from '../send';
import { sharePicture } from '../share';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Choice, Head, InPhoto } from '../ui';
import { Reel } from './Reel';
import { Session } from './Session';
import { Today } from './Today';

const nothing = () => {};
const WAYS = ['Picture', 'Video'] as const;

/** Today as a picture, or the workout with this id, as a picture or as a video */
export function Photo({ id, close }: { id?: string; close: () => void }) {
  const { activity, lifts } = useData();
  const [way, setWay] = useState<(typeof WAYS)[number]>('Picture');
  // It stays what it was while the page is open
  const [item] = useState(() => activity.find((one) => one.id === id));
  const [points] = useState(() => (id ? routeOf(id) : []));
  const [sets] = useState(() => lifts.find(({ day }) => day === item?.day)?.sets ?? []);
  return (
    <>
      <Head title="Share"><Button small title="Done" onPress={close} /></Head>
      {item && <Choice options={WAYS} chosen={way} onChoose={setWay} />}
      {item && way === 'Video' ? <Reel item={item} points={points} sets={sets} /> : <Picture id={id} />}
    </>
  );
}

/** Everything that is on the page, as a picture of 9:16 */
function Picture({ id }: { id?: string }) {
  const { today, activity } = useData();
  const window = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const picture = useRef<ComponentRef<typeof View>>(null);
  const [path] = useState(() => !!id && routeOf(id).length > 1);
  const [size, setSize] = useState(() => fit(0, path));
  const { width, height, art } = size;
  const photo = useMemo(() => ({ cell: cellOf(width), art }), [width, art]);

  // Measured first, and then made as big as it has to be
  const measured = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    const next = fit(Math.ceil(layout.height) - (path ? art : 0), path, width);
    if (next.width !== width || next.art !== art) setSize(next);
  };

  // The whole of it is on the screen, with the button below
  const shown = Math.min(window.width - 32, ((window.height - top - bottom - (id ? 270 : 210)) * 9) / 16);
  const what = id ? activity.find((item) => item.id === id)?.day : today;
  return (
    <>
      <View style={[styles.frame, { width: shown, height: (shown * 16) / 9 }]} accessible accessibilityLabel="The picture that will be shared">
        <View style={{ width, height, transformOrigin: 'top left', transform: [{ scale: shown / width }] }}>
          <View ref={picture} collapsable={false} style={[styles.sheet, { width, height }]}>
            <InPhoto value={photo}>
              <View onLayout={measured} style={styles.all}>
                {id ? <Session id={id} open={nothing} close={nothing} /> : <Today open={nothing} />}
                <View style={styles.from}>
                  <Image source={require('../../assets/icon.png')} style={styles.icon} />
                  <Text style={styles.name}>Sticky Shoes</Text>
                </View>
              </View>
            </InPhoto>
          </View>
        </View>
      </View>
      <Button strong title="Share" onPress={() => void sharePicture(picture, `sticky-shoes-${what ?? today}`)} />
      {keepFile && <Button title="Save to photos" onPress={() => void sharePicture(picture, `sticky-shoes-${what ?? today}`, true)} />}
    </>
  );
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', overflow: 'hidden', borderRadius: 18 },
  sheet: { backgroundColor: color.page, justifyContent: 'center', paddingHorizontal: EDGE },
  all: { gap: 12 },
  from: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  icon: { width: 22, height: 22, borderRadius: 5 },
  name: { color: color.dim, fontSize: 13, fontWeight: '600' },
});
