import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Keyboard, StyleSheet, View } from 'react-native';
import { inside, type Dish, type Eaten } from '../foods';
import { Deck } from '../Deck';
import { feel } from '../haptics';
import { Icon, PlateIcon } from '../icons';
import { inWords, mealOf, needsNobody, partsOf, type Part } from '../sentence';
import { MOST_PHOTOS, snap, type Snap } from '../snap';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Field, Grid, Label, Note, Section, Status, Tile, Touch } from '../ui';
import { useMayAsk, workOut, type WorkedOut } from '../workOut';

const digits = (text: string) => text.replace(/\D/g, '');
const NUMBERS = [['calories', 'Calories', 5], ['protein', 'Protein, g', 4], ['fat', 'Fat, g', 4], ['carbs', 'Carbs, g', 4], ['fibre', 'Fibre, g', 3]] as const;
type Name = (typeof NUMBERS)[number][0];

/** What was changed by hand in one part of the sentence */
type Change = { dish?: Dish; grams?: string };
const changedPart = (part: Part, { dish, grams }: Change = {}): Part => ({
  ...part,
  ...(dish && { dish, missed: [], grams: part.about ? dish.grams : part.grams }),
  ...(grams !== undefined && { grams: Number(grams), about: false }),
});

/** A card for every meal, to be swiped, instead of the one question */
export type Cards = { cards: { ask: string; under: string }[]; at: number; onLand: (index: number) => void };
/** Food in one's own words. What is in it is worked out while typing, and every number can still be changed. */
export function FoodForm({ old, button, ask, deck, onSave, onCancel }: { old?: Eaten; button: string; ask: string; deck?: Cards; onSave: (item: Eaten) => void; onCancel?: () => void }) {
  const [text, setText] = useState(old?.name ?? '');
  const [typing, setTyping] = useState(false);
  // An old entry keeps its numbers until its words change
  const [reading, setReading] = useState(!old);
  const [changes, setChanges] = useState<Record<string, Change>>({});
  const [own, setOwn] = useState<Partial<Record<Name, string>>>(() => (old ? Object.fromEntries(NUMBERS.flatMap(([name]) => (old[name] === undefined ? [] : [[name, String(old[name])]]))) : {}));
  const [asking, setAsking] = useState<string>();
  /** From Google, for exactly these words */
  const [told, setTold] = useState<WorkedOut>();
  /** The weight in that answer, when it was corrected */
  const [weighed, setWeighed] = useState('');
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const [photos, setPhotos] = useState<Snap[]>([]);
  const photo = photos.length > 0;
  const room = MOST_PHOTOS - photos.length;
  /** Google did not help with these words: then the numbers of this phone count */
  const [alone, setAlone] = useState(false);
  const latest = useRef(text);
  latest.current = text;

  const read = useMemo(() => (reading ? partsOf(text, typing) : []), [text, typing, reading]);
  const parts = read.map((part) => changedPart(part, changes[part.text]));
  const known = parts.some(({ dish }) => dish);
  const all = mealOf(parts);
  const valueOf = (name: Name) => own[name] ?? (known && all[name] !== undefined ? String(all[name]) : '');

  const write = (next: string) => {
    if (known || !reading) setOwn({});
    // Words next to a photo tell more about it, and do not change what was found on it
    if (!photo) setTold(undefined);
    setWhy('');
    setAlone(false);
    if (!photo) setReading(true);
    setText(next);
  };
  const change = (part: Part, more: Change) => {
    setOwn({});
    setChanges({ ...changes, [part.text]: { ...changes[part.text], ...more } });
  };
  const take = (answer: WorkedOut, times: number) => setOwn(Object.fromEntries(NUMBERS.flatMap(([name]) => {
    const value = name === 'calories' ? answer.likely : answer[name];
    return value === undefined ? [] : [[name, String(Math.round(times * value))]];
  })));
  /** Another weight of the same food needs no new question */
  const times = told && told.grams > 0 && Number(weighed) > 0 ? Number(weighed) / told.grams : 1;
  const weigh = (answer: WorkedOut, typed: string) => {
    setWeighed(typed);
    take(answer, answer.grams > 0 && Number(typed) > 0 ? Number(typed) / answer.grams : 1);
  };
  const askGoogle = async () => {
    Keyboard.dismiss();
    setBusy(true);
    setWhy('');
    try {
      const answer = await workOut(text.trim(), photos.map(({ data }) => data));
      // Something else was typed in the meantime
      if (latest.current === text) {
        setTold(answer);
        setWeighed(String(Math.round(answer.grams)));
        setReading(false);
        take(answer, 1);
        feel.done();
      }
    } catch (error) {
      feel.failed();
      setAlone(true);
      setWhy(`${error instanceof Error ? error.message : error} ${known ? 'Below is what this phone works out by itself.' : 'You can type the numbers yourself.'}`);
    }
    setBusy(false);
  };
  const mayAsk = useMayAsk();
  const show = async (from: 'camera' | 'photos' | 'files') => {
    Keyboard.dismiss();
    try {
      const shots = await snap(from, room);
      if (!shots.length) return;
      // Asked only when all of them are there: every question counts
      setPhotos([...photos, ...shots].slice(0, MOST_PHOTOS));
      setTold(undefined);
      setReading(false);
      setOwn({});
      setWhy('');
    } catch (error) {
      feel.failed();
      setWhy(error instanceof Error ? error.message : String(error));
    }
  };
  const forget = (one: Snap) => {
    const left = photos.filter((other) => other !== one);
    setPhotos(left);
    setTold(undefined);
    setOwn({});
    setWhy('');
    if (!left.length) setReading(true);
  };
  /** Google knows better than the table of this phone. Not for "2 eggs", and not when the numbers were typed. */
  // An old entry with the same words, moved to another meal or with a number corrected, is no question to pay for
  const same = !!old && text === old.name && !photo;
  const better = mayAsk && !same && !told && !alone && own.calories === undefined && (photo || (text.trim().length > 1 && !needsNobody(text, parts)));
  const save = () => {
    if (better) return void askGoogle();
    const words = (photo && told?.name) || text.trim().replace(/\s+/g, ' ');
    const numbers = Object.fromEntries(NUMBERS.flatMap(([name]) => (valueOf(name) === '' ? [] : [[name, Number(valueOf(name))]])));
    onSave({ calories: 0, ...numbers, name: !photo && read.some((part) => changes[part.text]) ? inWords(parts) : words.charAt(0).toUpperCase() + words.slice(1) });
    setText('');
    setOwn({});
    setChanges({});
    setAsking(undefined);
    setTold(undefined);
    setWhy('');
    setPhotos([]);
    setAlone(false);
    setReading(true);
  };

  /** The words and the photos. On every card of a deck the same ones: whoever swipes takes them along to another meal. */
  const entry = (ask: string, under = '', here = true) => (
    <Card key={ask} style={[styles.wide, styles.tall]}>
      <Label>{ask}</Label>
      {under !== '' && <Text style={styles.dim}>{under}</Text>}
      <Field
        autoFocus={!!old && here}
        accessibilityLabel={ask}
        value={text}
        onChangeText={write}
        onFocus={() => setTyping(true)}
        onBlur={() => setTyping(false)}
        autoCorrect={false}
        multiline
        submitBehavior="blurAndSubmit"
      />
      {mayAsk && <Text style={styles.dim}>(not more than {MOST_PHOTOS} photos are allowed)</Text>}
      {photo && (
        <View style={styles.shots}>
          {photos.map((one, index) => (
            <View key={`${index} ${one.address.length}`} style={styles.shot}>
              <Image source={{ uri: one.address }} style={styles.photo} accessibilityLabel={`Photo ${index + 1} of the meal`} />
              <Button small title="Remove" onPress={() => forget(one)} />
            </View>
          ))}
        </View>
      )}
      {photo && told?.name && <Text style={styles.name}>{told.name}</Text>}
      {mayAsk && room > 0 && (
        <View style={styles.sources}>
          <Touch name="Take a photo of the meal" onPress={() => void show('camera')} disabled={busy} radius={16} style={styles.source}><Icon shape="camera" tint={color.orange} size={24} /><Text style={styles.sourceName}>Photo</Text></Touch>
          <Touch name="Choose a photo of the meal" onPress={() => void show('photos')} disabled={busy} radius={16} style={styles.source}><Icon shape="album" tint={color.orange} size={24} /><Text style={styles.sourceName}>Album</Text></Touch>
          <Touch name="Choose a photo from your files" onPress={() => void show('files')} disabled={busy} radius={16} style={styles.source}><Icon shape="folder" tint={color.orange} size={24} /><Text style={styles.sourceName}>Files</Text></Touch>
        </View>
      )}
    </Card>
  );

  return (
    <>
      {deck ? <Deck at={deck.at} onLand={deck.onLand}>{deck.cards.map(({ ask, under }, index) => entry(ask, under, index === deck.at))}</Deck> : entry(ask)}
      {busy && <ActivityIndicator color={color.dim} />}
      {mayAsk && !same && !busy && !told && (photo || (text.trim().length > 1 && !needsNobody(text, parts))) && (
        <Touch name="Ask" onPress={() => void askGoogle()} radius={24} style={styles.plate}>
          <PlateIcon />
        </Touch>
      )}
      {why !== '' && <Status failed>{why}</Status>}
      {told && (
        <Grid>
          <Card style={styles.wide}>
            <Label>{told.known ? 'From Google, asked before' : 'From Google'}</Label>
            <Text style={styles.likely}>≈ {Math.round(times * told.likely)} kcal</Text>
            <Text style={styles.dim}>between {Math.round(times * told.low)} and {Math.round(times * told.high)}</Text>
            <View style={styles.weight}>
              <Field value={weighed} onChangeText={(typed) => weigh(told, digits(typed))} keyboardType="number-pad" maxLength={4} selectTextOnFocus style={styles.grams} />
              <Text style={styles.dim}>g</Text>
            </View>
            <Text style={styles.dim}>{told.left === 0 ? 'That was your last new meal for today' : `${told.left} more to ask today${photo ? `, ${told.photos_left} of them as photos` : ''}`}</Text>
          </Card>
        </Grid>
      )}
      {told && <Note>Is the weight wrong? Change it here, and all numbers follow. That does not cost a question.</Note>}
      <Grid>
        {parts.map((part, index) => {
          const { dish, grams, about, missed, others } = part;
          // The first letters of the next food
          if (!dish && typing && index === parts.length - 1) return null;
          const key = `${index} ${part.text}`;
          return (
            <Card key={key}>
              <Label>{dish ? dish.name : `“${part.text}”`}</Label>
              {dish ? (
                <>
                  <View style={styles.weight}>
                    <Field value={changes[part.text]?.grams ?? String(grams)} onChangeText={(typed) => change(read[index], { grams: digits(typed) })} keyboardType="number-pad" maxLength={4} selectTextOnFocus style={styles.grams} />
                    <Text style={styles.dim}>g{about ? ', estimated' : ''}</Text>
                  </View>
                  <Text style={styles.dim}>{Math.round(inside(dish, grams).calories)} kcal · {Math.round(inside(dish, grams).protein)} g protein</Text>
                  {dish.estimate && <Text style={styles.dim}>worked out from its ingredients</Text>}
                </>
              ) : (
                <Text style={styles.unsure}>Not found. Write it another way, or type its numbers below.</Text>
              )}
              {missed.length > 0 && <Text style={styles.unsure}>I do not know “{missed.join(' ')}”</Text>}
              {others.length > 0 && <Button small title={asking === key ? 'Close' : 'Something else?'} onPress={() => setAsking(asking === key ? undefined : key)} style={styles.other} />}
            </Card>
          );
        })}
      </Grid>
      {parts.map((part, index) => asking === `${index} ${part.text}` && (
        <View key={asking} style={styles.choices}>
          <Section>INSTEAD OF {(part.dish?.name ?? part.text).toUpperCase()}</Section>
          <Grid>
            {read[index].others.map((dish) => (
              <Tile
                key={dish.name}
                title={dish.name}
                value={`${dish.kcal} kcal, ${dish.protein} g protein in 100 g`}
                onPress={() => {
                  change(read[index], { dish });
                  setAsking(undefined);
                }}
              />
            ))}
          </Grid>
        </View>
      ))}
      <Grid>
        {NUMBERS.map(([name, title, most]) => (
          <Card key={name}>
            <Label>{title}</Label>
            <Field value={valueOf(name)} onChangeText={(typed) => setOwn({ ...own, [name]: digits(typed) })} placeholder={name === 'calories' ? '0 kcal' : 'if you know it'} keyboardType="number-pad" maxLength={most} />
          </Card>
        ))}
      </Grid>
      <Button strong title={button} onPress={save} disabled={busy || (better ? false : (!text.trim() && !(photo && told)) || valueOf('calories') === '')} />
      {onCancel && <Button small title="Cancel" onPress={onCancel} />}
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%' },
  tall: { flexGrow: 1 },
  plate: { alignSelf: 'center', paddingHorizontal: 18, paddingVertical: 8 },
  weight: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  grams: { minWidth: 30, fontSize: 24, fontWeight: '700', paddingVertical: 0 },
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  likely: { color: color.text, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unsure: { color: color.orange, fontSize: 13 },
  shots: { flexDirection: 'row', gap: 12 },
  shot: { gap: 2, alignItems: 'center' },
  photo: { width: 96, height: 96, borderRadius: 14 },
  name: { color: color.text, fontSize: 16, fontWeight: '700' },
  sources: { flexDirection: 'row', gap: 6, marginLeft: -8 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8, paddingVertical: 7 },
  sourceName: { color: color.text, fontSize: 15, fontWeight: '600' },
  other: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  choices: { gap: 10 },
});
