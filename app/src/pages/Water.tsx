import { useContext, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { addWater, remove, saveSettings, useData } from '../data';
import { feel } from '../haptics';
import { Drink } from '../icons';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, HALF, InPhoto, Touch } from '../ui';
import { Wheel } from '../Wheel';
import { number } from './Today';

/** The two buttons of the water card, and of the protein shake */
export const MoreOrLess = ({ Drawing, less, more, none, full = false, onLess, onMore }: {
  Drawing: (props: { minus?: boolean }) => ReactNode;
  less: string;
  more: string;
  none: boolean;
  full?: boolean;
  onLess: () => void;
  onMore: () => void;
}) => (
  <View style={styles.drinks}>
    <Touch name={less} radius={24} disabled={none} onPress={onLess} style={styles.drink}><Drawing minus /></Touch>
    <Touch name={more} radius={24} disabled={full} onPress={onMore} style={styles.drink}><Drawing /></Touch>
  </View>
);

/** Today's water. A tap on it opens a wheel in the card itself, for any other amount than the preset. */
export function WaterCard() {
  const { water, today, settings: { bottle, water: goal } } = useData();
  const [ml, setMl] = useState<number | null>(null);
  const photo = useContext(InPhoto);
  const drinks = water.filter((drink) => drink.day === today);
  const last = drinks.at(-1);
  const close = () => setMl(null);
  const top = (
    <>
      <CardTitle shape="water" tint={color.blue}>Water</CardTitle>
      <View>
        <Text style={styles.big} adjustsFontSizeToFit numberOfLines={1}>{number(drinks.reduce((total, drink) => total + drink.ml, 0))}</Text>
        <Text style={styles.small}>{goal ? `of ${number(goal)} ml` : 'ml'}</Text>
      </View>
    </>
  );

  if (ml === null)
    return (
      <Touch name="Water. Choose another amount" radius={22} onPress={() => setMl(bottle)} style={styles.card}>
        {top}
        {!photo && (
          <>
            <Text style={styles.small}>+ adds {number(bottle)} ml</Text>
            <MoreOrLess Drawing={Drink} less="Take the last water back" more={`Add ${bottle} ml of water`} none={!last} onLess={() => last && remove('water', last.id)} onMore={() => addWater(bottle)} />
          </>
        )}
      </Touch>
    );
  return (
    <Card>
      {/* Only this closes it: a slide over the wheel must not */}
      <Touch name="Close" radius={14} onPress={close} style={styles.top}>{top}</Touch>
      <Animated.View entering={FadeIn.duration(220)} style={styles.open}>
        <Text style={styles.chosen} adjustsFontSizeToFit numberOfLines={1}>{number(ml)}<Text style={styles.unit}> ml</Text></Text>
        <Wheel value={ml} step={10} tint={color.blue} onChange={setMl} />
        <Button
          strong
          small
          title="+ Add"
          disabled={!ml}
          onPress={() => {
            addWater(ml);
            feel.done();
            close();
          }}
        />
        <Button
          small
          title="Set as preset"
          disabled={!ml || ml === bottle}
          onPress={() => {
            saveSettings({ bottle: ml });
            feel.done();
            close();
          }}
        />
      </Animated.View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  top: { gap: 8 },
  open: { gap: 6 },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
  drinks: { flexDirection: 'row', gap: 6 },
  drink: { flex: 1, aspectRatio: 168 / 96, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)' },
  chosen: { color: color.blue, fontSize: 29, fontWeight: '800', textAlign: 'center', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 15, fontWeight: '600' },
});
