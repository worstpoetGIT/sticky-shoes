// Shows the way like finding something lost: an arrow that turns with the phone, and how far to the next turn
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { keepScreenOn } from './core';
import { say, shortWay, type Lead } from './lead';
import { log } from './log';
import { Text } from './Text';
import { color } from './theme';

const SIZE = 230;
/** Degrees to either side that still count as going the right way */
const RIGHT = 20;
const SHAPE = 'M50 6C52.5 6 54.4 7.3 55.6 9.8L88.4 80.2C91.2 86.4 85.6 92 79.6 89.4L53 77.8C51 77 49 77 47 77.8L20.4 89.4C14.4 92 8.8 86.4 11.6 80.2L44.4 9.8C45.6 7.3 47.5 6 50 6Z';

const Shape = ({ tint }: { tint: string }) => (
  <Svg width={SIZE} height={SIZE} viewBox="0 0 100 100"><Path d={SHAPE} fill={tint} /></Svg>
);

export function Arrow({ lead }: { lead?: Lead }) {
  const [compass, setCompass] = useState<'waiting' | 'here' | 'none'>('waiting');
  const facing = useSharedValue(0);
  const bearing = useSharedValue(0);
  const known = lead?.bearing;

  useEffect(() => {
    if (typeof known === 'number') bearing.value = known;
  }, [known]);
  useEffect(() => {
    let over = false;
    let watching: Location.LocationSubscription | undefined;
    const none = (error: unknown) => {
      log(`✗ Compass: ${error}`);
      if (!over) setCompass('none');
    };
    void keepScreenOn(true).catch(() => {});
    Location.watchHeadingAsync(({ trueHeading, magHeading }) => {
      // Below zero: not known. True north needs a position first.
      const now = trueHeading >= 0 ? trueHeading : magHeading;
      if (now < 0) return;
      facing.value = now;
      setCompass('here');
    }, none).then((found) => (over ? found.remove() : (watching = found)), none);
    return () => {
      over = true;
      watching?.remove();
      void keepScreenOn(false).catch(() => {});
    };
  }, []);

  // `goal` is where it should point, going on beyond 360 degrees; `angle` follows it
  const goal = useSharedValue(0);
  const angle = useSharedValue(0);
  const green = useSharedValue(0);
  useAnimatedReaction(
    () => bearing.value - facing.value,
    (next, before) => {
      if (next === before) return;
      goal.value = shortWay(goal.value, next);
      angle.value = withSpring(goal.value, { duration: 420, dampingRatio: 1 });
      green.value = withTiming(Math.abs(shortWay(0, next)) <= RIGHT ? 1 : 0, { duration: 200 });
    },
  );
  const turning = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const going = useAnimatedStyle(() => ({ opacity: green.value }));

  const said = say(lead);
  if (!said) return null;
  const pointing = typeof known === 'number' && compass === 'here' && said.sign !== 'there';
  return (
    <View style={styles.all} accessible accessibilityLabel={`${said.far} ${said.then}`}>
      <View style={styles.room}>
        {pointing && (
          <Animated.View style={turning}>
            <Shape tint={color.text} />
            <Animated.View style={[StyleSheet.absoluteFill, going]}><Shape tint={color.green} /></Animated.View>
          </Animated.View>
        )}
      </View>
      <View>
        {said.far !== '' && <Text style={[styles.far, said.sign === 'lost' && styles.lost]} adjustsFontSizeToFit numberOfLines={1}>{said.far}</Text>}
        {said.then !== '' && <Text style={[styles.then, said.sign === 'lost' && styles.lost]}>{said.then}</Text>}
        {compass === 'none' && <Text style={styles.small}>This phone gives no direction, so there is no arrow. The distances are right.</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 14, paddingHorizontal: 4 },
  room: { height: 300, alignItems: 'center', justifyContent: 'center' },
  far: { color: color.text, fontSize: 60, fontWeight: '700', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  then: { color: color.soft, fontSize: 28, fontWeight: '600' },
  lost: { color: color.orange },
  small: { color: color.dim, fontSize: 14 },
});
