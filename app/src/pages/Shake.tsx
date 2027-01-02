// The protein shake. First our app asks what is in it: photos of the label, or typed by hand. After that it is only scoops and water.
// The powder is food and the water is water, so each goes to its own place. A shake counts in the day, and is no meal.
import { useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Keyboard, StyleSheet, View } from 'react-native';
import { logShake, setScoop, undoShake, useData } from '../data';
import { feel } from '../haptics';
import { Icon } from '../icons';
import { MOST_SCOOPS, powderAsked, scoopFrom, scoopOf, scoopsToday, shakeId, shakeWith, usualMix, WATER, type Scoop } from '../shake';
import { MOST_PHOTOS, snap, type Snap } from '../snap';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Field, Grid, Label, Note, NumberField, Status, Touch } from '../ui';
import { readLabel, useMayAsk, workOut } from '../workOut';
import { clock, number } from './Today';

const title = <CardTitle shape="shaker" tint={color.blue}>Protein shake</CardTitle>;
const tenth = (value: number) => Math.round(value * 10) / 10;

export function Shake() {
  const data = useData();
  const { settings: { scoop } } = data;
  const scoops = scoopsToday(data);
  /** What one scoop has, before it is used. `null`: asked for, nothing known yet. */
  const [draft, setDraft] = useState<Scoop | null>();
  const [another, setAnother] = useState(false);
  if (scoops === null) return <Card style={styles.wide}>{title}<Text style={styles.small}>Already in your food log</Text></Card>;
  if (draft) return (
    <OneScoop
      scoop={draft}
      scan={() => setDraft(null)}
      close={() => setDraft(undefined)}
      use={(next) => {
        setScoop({ ...next, ...(scoop?.usual && { usual: scoop.usual }) });
        feel.done();
        setDraft(undefined);
      }}
    />
  );
  if (draft === null || !scoop) return <Asking found={setDraft} close={scoop && (() => setDraft(undefined))} />;
  const change = () => setDraft(scoop);
  if (scoops && !another) return <Logged change={change} again={() => setAnother(true)} />;
  return <Mixing change={change} done={() => setAnother(false)} />;
}

const NONE: Scoop = { calories: 0, protein: 0 };
/** What are you having? A photo is the exact way, and a name or the numbers by hand work too. */
function Asking({ found, close }: { found: (scoop: Scoop) => void; close?: () => void }) {
  const mayAsk = useMayAsk();
  const [photos, setPhotos] = useState<Snap[]>([]);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const words = name.trim().replace(/\s+/g, ' ');
  const room = MOST_PHOTOS - photos.length;

  const doing = async (what: () => Promise<void>, or = '') => {
    Keyboard.dismiss();
    setWhy('');
    try {
      await what();
    } catch (error) {
      feel.failed();
      setWhy(`${error instanceof Error ? error.message : error}${or}`);
    }
    setBusy(false);
  };
  const take = (from: 'camera' | 'photos') => doing(async () => setPhotos([...photos, ...(await snap(from, room))].slice(0, MOST_PHOTOS)));
  const read = () => doing(async () => {
    setBusy(true);
    const { more, ...told } = await readLabel(photos.map(({ data }) => data));
    feel.done();
    found({ ...told, calories: Math.round(told.calories), protein: tenth(told.protein), ...(more.length > 0 && { more }) });
  });
  const ask = () => doing(async () => {
    setBusy(true);
    const answer = await workOut(powderAsked(words));
    feel.done();
    found({ ...scoopFrom(words, answer), grams: Math.round(answer.grams) });
  }, ' You can type the numbers yourself.');

  return (
    <Card style={styles.wide}>
      {title}
      <Text style={styles.question}>{photos.length ? 'Your powder' : 'What are you having for your shake?'}</Text>
      {mayAsk && !photos.length && (
        <>
          <Text style={styles.small}>Take up to {MOST_PHOTOS} photos of your powder: the front, and the label with the nutrition and the ingredients. You do this once.</Text>
          <View style={styles.ways}>
            <Touch name="Take a photo of your powder" onPress={() => void take('camera')} radius={22} style={styles.way}><Icon shape="camera" tint={color.text} size={40} /></Touch>
            <Touch name="Choose photos from the album" onPress={() => void take('photos')} radius={18} style={styles.album}><Icon shape="album" tint={color.orange} size={20} /><Text style={styles.word}>From my album</Text></Touch>
          </View>
        </>
      )}
      {photos.length > 0 && (
        <>
          <View style={styles.shots}>
            {(['Front', 'Nutrition', 'Ingredients'] as const).map((name, index) => {
              const one = photos[index];
              return (
                <View key={name} style={styles.shot}>
                  {one
                    ? <Image source={{ uri: one.address }} style={styles.photo} accessibilityLabel={`Photo ${index + 1} of your powder`} />
                    : <Touch name={`Take a photo: ${name}`} disabled={busy || index > photos.length} onPress={() => void take('camera')} radius={14} style={[styles.photo, styles.free]}><Icon shape="camera" tint={color.text} size={26} /></Touch>}
                  <Text style={styles.small}>{name}</Text>
                  {one && !busy && <Button small title="Remove" onPress={() => setPhotos(photos.filter((other) => other !== one))} />}
                </View>
              );
            })}
          </View>
          <Text style={styles.small}>Make sure the numbers for one scoop can be read.</Text>
          {busy ? <ActivityIndicator color={color.dim} /> : <Button strong title="Read my powder" onPress={() => void read()} />}
          <Text style={[styles.small, styles.middle]}>Gemini reads it once. Logging a shake never asks again.</Text>
        </>
      )}
      {!photos.length && (
        <View>
          <Label>{mayAsk ? 'Or type its name' : 'Which powder do you drink?'}</Label>
          <Field accessibilityLabel="Your protein powder" value={name} onChangeText={setName} placeholder="Brand, name and flavour" autoCorrect={false} maxLength={80} returnKeyType="done" />
          {busy && <ActivityIndicator color={color.dim} />}
          {!busy && words.length > 1 && (
            <View style={styles.two}>
              {mayAsk && <Button small strong title="Ask Gemini" onPress={() => void ask()} />}
              <Button small title="Type the numbers" onPress={() => found({ ...NONE, name: words })} />
            </View>
          )}
        </View>
      )}
      {why !== '' && <Status failed>{why}</Status>}
      {close && !busy && <Button small title="Cancel" onPress={close} />}
    </Card>
  );
}

const NUMBERS = [
  { key: 'protein', name: 'Protein', unit: 'g', tint: color.blue, most: 200 },
  { key: 'calories', name: 'Calories', unit: 'kcal', tint: color.orange, most: 2000 },
  { key: 'fibre', name: 'Fibre', unit: 'g', tint: color.green, most: 200 },
  { key: 'carbs', name: 'Carbs', unit: 'g', tint: color.soft, most: 500 },
  { key: 'fat', name: 'Fat', unit: 'g', tint: color.soft, most: 200 },
  { key: 'sugar', name: 'Sugar', unit: 'g', tint: color.soft, most: 500 },
] as const;
/** What the label says, to be looked over once. Every number can be corrected. */
function OneScoop({ scoop, scan, close, use }: { scoop: Scoop; scan: () => void; close: () => void; use: (scoop: Scoop) => void }) {
  const [own, setOwn] = useState(scoop);
  const latest = useRef(own);
  latest.current = own;
  const [why, setWhy] = useState('');
  const set = (part: Partial<Scoop>) => setOwn((all) => ({ ...all, ...part }));
  const finish = () => {
    // A number that is still being typed is only kept when its field lets go
    Keyboard.dismiss();
    setTimeout(() => {
      if (!latest.current.calories) return setWhy('Type the calories of one scoop first. They are on the label.');
      use(latest.current);
    }, 150);
  };
  return (
    <View style={styles.page}>
      <Card style={styles.wide}>
        {title}
        <Text style={styles.question}>{own.name ?? 'Your powder'}</Text>
        <View style={styles.weight}>
          <Text style={styles.small}>1 scoop is</Text>
          <NumberField decimal value={own.grams ?? 0} unknown={own.grams === undefined} most={500} onDone={(grams) => set({ grams })} style={styles.grams} />
          <Text style={styles.small}>g</Text>
        </View>
      </Card>
      <View style={styles.numbers}>
        {NUMBERS.map(({ key, name, unit, tint, most }) => (
          <View key={key} style={styles.number}>
            <Text style={[styles.numberName, { color: tint }]}>{name}</Text>
            <View style={styles.weight}>
              <NumberField decimal={key !== 'calories'} value={own[key] ?? 0} unknown={own[key] === undefined || (key === 'calories' && !own.calories)} most={most} onDone={(value) => set({ [key]: value })} style={styles.big} />
              <Text style={styles.small}>{unit}</Text>
            </View>
          </View>
        ))}
      </View>
      {!!own.more?.length && (
        <Card style={styles.wide}>
          <Label>Also in one scoop</Label>
          {own.more.map(({ name, amount }, index) => (
            <View key={name} style={[styles.line, index > 0 && styles.under]} accessible><Text style={styles.extra}>{name}</Text><Text style={styles.word}>{amount}</Text></View>
          ))}
        </Card>
      )}
      <Note>Tap a number to correct it. What the label does not say stays empty.</Note>
      {why !== '' && <Status failed>{why}</Status>}
      <Button strong title="Use this powder" onPress={finish} />
      <View style={styles.two}>
        <Button small title="Scan a powder" onPress={scan} />
        <Button small title="Cancel" onPress={close} />
      </View>
    </View>
  );
}

function Head({ change }: { change: () => void }) {
  const { settings: { scoop } } = useData();
  return (
    <View style={styles.line}>
      <View style={styles.named}>
        {title}
        {scoop?.name && <Text style={styles.small} numberOfLines={2}>{scoop.name}</Text>}
      </View>
      <Button small title="Change" onPress={change} />
    </View>
  );
}

function Amount({ name, sign, value, under, step, least, most, onChange }: { name: string; sign: ReactNode; value: number; under: string; step: number; least: number; most: number; onChange: (value: number) => void }) {
  const press = (way: '−' | '+', next: number) => (
    <Touch name={`${name} ${way}`} radius={18} disabled={next < least || next > most} onPress={() => onChange(next)} style={styles.press}><Text style={styles.sign}>{way}</Text></Touch>
  );
  return (
    <Card>
      {sign}
      <View style={[styles.line, styles.tight]}>
        {press('−', value - step)}
        <View style={styles.amount}>
          <Text style={styles.big} adjustsFontSizeToFit numberOfLines={1}>{number(value)}</Text>
        </View>
        {press('+', value + step)}
      </View>
      <Text style={[styles.small, styles.middle]}>{under}</Text>
    </Card>
  );
}

/** Every day: how many scoops, and how much water */
function Mixing({ change, done }: { change: () => void; done: () => void }) {
  const data = useData();
  const usual = usualMix(data);
  const left = MOST_SCOOPS - (scoopsToday(data) ?? 0);
  const [scoops, setScoops] = useState(Math.min(usual.scoops, Math.max(1, left)));
  const [ml, setMl] = useState(usual.ml);
  const { calories, protein = 0, fibre } = shakeWith(scoopOf(data), scoops);
  const grams = data.settings.scoop?.grams;
  const sums = [[`${number(protein)} g`, 'protein', color.blue], [number(calories), 'kcal', color.orange], ...(fibre === undefined ? [] : [[`${number(fibre)} g`, 'fibre', color.green]]), [number(ml), 'ml water', color.cyan]];
  return (
    <View style={styles.page}>
      <Card style={styles.wide}><Head change={change} /></Card>
      <Grid>
        <Amount name="Scoops" sign={<CardTitle shape="shaker" tint={color.blue}>Scoops</CardTitle>} value={scoops} under={grams ? `1 scoop is ${grams} g` : 'of your powder'} step={1} least={1} most={left} onChange={setScoops} />
        <Amount name="Water" sign={<CardTitle shape="water" tint={color.blue}>Water</CardTitle>} value={ml} under={`ml, ${WATER.step} a tap`} step={WATER.step} least={0} most={WATER.most} onChange={setMl} />
      </Grid>
      <Card style={styles.wide}>
        <Text style={styles.small}>This shake</Text>
        <View style={styles.line}>
          {sums.map(([value, name, tint]) => (
            <View key={name} style={styles.sum} accessible><Text style={[styles.sumNumber, { color: tint }]} adjustsFontSizeToFit numberOfLines={1}>{value}</Text><Text style={styles.small}>{name}</Text></View>
          ))}
        </View>
        <Button
          strong
          title="Log this shake"
          disabled={left < 1}
          onPress={() => {
            if (!logShake(scoops, ml)) return;
            feel.done();
            done();
          }}
        />
      </Card>
    </View>
  );
}

/** The food and the water are where they belong, so here it only says what was logged */
function Logged({ change, again }: { change: () => void; again: () => void }) {
  const { food, today } = useData();
  const row = food.find(({ id }) => id === shakeId(today));
  if (!row) return null;
  const mixed = row.mixed ?? [];
  const ml = mixed.reduce((total, one) => total + (one.ml ?? 0), 0);
  const scoops = row.scoops ?? 1;
  return (
    <Card style={styles.wide}>
      <Head change={change} />
      <Text style={styles.done}>✓ Logged at {clock(mixed.at(-1)?.time ?? row.time)}</Text>
      <View style={styles.line}>
        <Text style={styles.extra}>{scoops} {scoops === 1 ? 'scoop' : 'scoops'}{ml ? `, ${number(ml)} ml water` : ''}</Text>
        <Button small title="Undo" onPress={undoShake} />
      </View>
      {scoops < MOST_SCOOPS && <Button title="Another shake" onPress={again} style={styles.quiet} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  page: { gap: 10 },
  wide: { width: '100%', padding: 16, gap: 12 },
  question: { color: color.text, fontSize: 22, lineHeight: 28, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400', lineHeight: 18 },
  middle: { textAlign: 'center' },
  word: { color: color.text, fontSize: 15, fontWeight: '600' },
  ways: { alignItems: 'center', gap: 4 },
  way: { padding: 12 },
  album: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8 },
  two: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10 },
  shots: { flexDirection: 'row', gap: 10 },
  shot: { flex: 1, alignItems: 'center', gap: 4 },
  photo: { width: '100%', height: 120, borderRadius: 14 },
  free: { borderWidth: 2, borderStyle: 'dashed', borderColor: '#3a3a40', alignItems: 'center', justifyContent: 'center' },
  weight: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  grams: { minWidth: 24, fontSize: 15, fontWeight: '700', paddingVertical: 0 },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  number: { width: '31.5%', backgroundColor: color.card, borderRadius: 22, padding: 12, gap: 4 },
  numberName: { fontSize: 13, fontWeight: '600' },
  big: { color: color.text, fontSize: 24, fontWeight: '700', paddingVertical: 0, minWidth: 28 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  /** On a narrow phone the number needs the room */
  tight: { gap: 2, marginHorizontal: -4 },
  under: { borderTopWidth: 1, borderTopColor: '#1d1d21', paddingTop: 10 },
  extra: { color: color.soft, fontSize: 15, flexShrink: 1 },
  named: { flexShrink: 1, gap: 4 },
  press: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#26262b', alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 22, lineHeight: 26, fontWeight: '600' },
  amount: { flex: 1, alignItems: 'center' },
  sum: { flex: 1, alignItems: 'center' },
  sumNumber: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  done: { color: color.green, fontSize: 22, fontWeight: '700' },
  quiet: { backgroundColor: '#1d1d21' },
});
