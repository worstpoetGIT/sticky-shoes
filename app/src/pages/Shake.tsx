// The protein shake: a tap for every scoop, and which powder it is. It is food, so it counts in the day, but it is no meal.
import { useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, StyleSheet, View } from 'react-native';
import { getData, setScoop, setScoops, useData } from '../data';
import { feel } from '../haptics';
import { Shaker } from '../icons';
import { MOST_SCOOPS, powderAsked, scoopFrom, scoopOf, scoopsToday, shakeWith, type Scoop } from '../shake';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Field, HALF, Label, NumberField, Status, Touch } from '../ui';
import { useMayAsk, workOut } from '../workOut';
import { number } from './Today';
import { MoreOrLess } from './Water';

const title = <CardTitle shape="shaker" tint={color.blue}>Protein shake</CardTitle>;

export function Shake() {
  const data = useData();
  const [open, setOpen] = useState(false);
  const scoops = scoopsToday(data);
  const one = scoopOf(data);
  const powder = data.settings.scoop?.name;
  const { calories, protein = 0 } = scoops ? shakeWith(one, scoops) : one;
  if (open) return <Powder close={() => setOpen(false)} />;
  return (
    <Touch name="Protein shake. Choose your powder" radius={22} onPress={() => setOpen(true)} style={styles.closed}>
      {title}
      {scoops === null ? <Text style={styles.small}>Already in your food log</Text> : (
        <>
          <View>
            <View style={styles.count}>
              <Text style={styles.scoops}>{scoops}</Text>
              <Text style={styles.small}>{scoops === 1 ? 'scoop' : 'scoops'}</Text>
            </View>
            {powder && <Text style={styles.small} numberOfLines={2}>{powder}</Text>}
            <Text style={styles.small}>{scoops ? '' : 'One has '}{number(protein)} g protein, {number(calories)} kcal</Text>
          </View>
          <MoreOrLess Drawing={Shaker} less="One scoop less" more="One scoop more" none={scoops === 0} full={scoops === MOST_SCOOPS} onLess={() => setScoops(scoops - 1)} onMore={() => setScoops(scoops + 1)} />
        </>
      )}
    </Touch>
  );
}

/** Which powder, and what one scoop of it has: from Google, or typed from the bag */
function Powder({ close }: { close: () => void }) {
  const data = useData();
  const mayAsk = useMayAsk();
  const one = scoopOf(data);
  const saved = data.settings.scoop?.name ?? '';
  const [name, setName] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [told, setTold] = useState('');
  const [why, setWhy] = useState('');
  const latest = useRef(name);
  latest.current = name;
  const words = name.trim().replace(/\s+/g, ' ');

  const set = (part: Partial<Scoop>) => {
    const now = getData();
    const { calories, protein = 0 } = scoopOf(now);
    const next = { ...now.settings.scoop, calories, protein, ...part };
    if (next.calories > 0) setScoop(next);
  };
  // Fat, carbs and fibre were those of the other powder
  const rename = () => words !== saved && setScoop({ calories: one.calories, protein: one.protein ?? 0, ...(words && { name: words }) });
  const leave = () => {
    rename();
    close();
  };
  const ask = async () => {
    Keyboard.dismiss();
    setBusy(true);
    setWhy('');
    setTold('');
    try {
      const answer = await workOut(powderAsked(words));
      // Another powder was typed in the meantime
      if (latest.current === name) {
        setScoop(scoopFrom(words, answer));
        setTold(`From Google, for a scoop of ${Math.round(answer.grams)} g. Compare it with the label on the bag, and correct it here.`);
        feel.done();
      }
    } catch (error) {
      feel.failed();
      setWhy(`${error instanceof Error ? error.message : error} You can type the numbers from the bag.`);
    }
    setBusy(false);
  };
  const rest = (['fat', 'carbs', 'fibre'] as const).flatMap((key) => (one[key] === undefined ? [] : [`${one[key]} g ${key}`]));
  return (
    <Card style={styles.open}>
      <Touch name="Close" radius={14} onPress={leave}>{title}</Touch>
      <View>
        <Label>Which powder do you drink?</Label>
        <Field accessibilityLabel="Your protein powder" value={name} onChangeText={setName} onBlur={rename} placeholder="Brand, name and flavour" autoCorrect={false} maxLength={80} returnKeyType="done" />
      </View>
      {busy ? <ActivityIndicator color={color.dim} /> : mayAsk && words.length > 1 && <Button small strong title="Ask what is in one scoop" onPress={() => void ask()} />}
      {why !== '' && <Status failed>{why}</Status>}
      <View style={styles.numbers}>
        <View style={styles.half}>
          <Label>kcal in one scoop</Label>
          <NumberField value={one.calories} most={2000} onDone={(calories) => set({ calories })} />
        </View>
        <View style={styles.half}>
          <Label>Protein, g</Label>
          <NumberField decimal value={one.protein ?? 0} most={200} onDone={(protein) => set({ protein })} />
        </View>
      </View>
      {rest.length > 0 && <Text style={styles.small}>{rest.join(', ')}</Text>}
      {told !== '' && <Text style={styles.small}>{told}</Text>}
      <Button small title="Done" onPress={leave} />
    </Card>
  );
}

const styles = StyleSheet.create({
  closed: { ...HALF, backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8, justifyContent: 'space-between' },
  open: { width: '100%', gap: 12 },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  scoops: { color: color.text, fontSize: 29, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400', lineHeight: 18 },
  numbers: { flexDirection: 'row', gap: 14 },
  half: { flex: 1 },
});
