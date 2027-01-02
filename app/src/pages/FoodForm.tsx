import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Image, Keyboard, StyleSheet, View } from 'react-native';
import { inside, nutrientsOf, SMALL, smallOf, type Dish, type Eaten } from '../foods';
import { Deck } from '../Deck';
import { feel } from '../haptics';
import { Icon, PlateIcon } from '../icons';
import { inWords, mealOf, needsNobody, partsOf, type Part } from '../sentence';
import { MOST_PHOTOS, snap, type Snap } from '../snap';
import { answerOf, mealFrom, weighed, type Heard, type Turn } from '../talk';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Field, Grid, Label, Note, NumberField, Section, Status, Tile, Touch } from '../ui';
import { tellGemini, useMayAsk } from '../workOut';

const tenth = (value: number) => Math.round(value * 10) / 10;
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
  /** The talk about exactly these words: all that was said, and what Gemini made of it */
  const [talk, setTalk] = useState<{ turns: Turn[]; heard: Heard }>();
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [why, setWhy] = useState('');
  const [photos, setPhotos] = useState<Snap[]>([]);
  const photo = photos.length > 0;
  const room = MOST_PHOTOS - photos.length;
  /** Gemini did not help with these words: then the table of this phone counts */
  const [alone, setAlone] = useState(false);
  const latest = useRef(text);
  latest.current = text;
  const mayAsk = useMayAsk();

  const table = useMemo(() => (reading && !photo ? partsOf(text, typing) : []), [text, typing, reading, photo]);
  // "2 eggs" the phone knows as well as anyone. Whatever is less clear than that is for Gemini, and a wrong guess helps nobody.
  const read = !mayAsk || alone || needsNobody(text, table) ? table : [];
  const parts = read.map((part) => changedPart(part, changes[part.text]));
  const known = parts.some(({ dish }) => dish);
  const all = mealOf(parts);
  const valueOf = (name: Name) => own[name] ?? (known && all[name] !== undefined ? String(all[name]) : '');

  /** Something else was eaten: what was understood is no longer about it */
  const anew = () => {
    setTalk(undefined);
    setReply('');
    setWhy('');
    setAlone(false);
  };
  const write = (next: string) => {
    if (known || !reading) setOwn({});
    anew();
    setReading(true);
    setText(next);
  };
  const change = (part: Part, more: Change) => {
    setOwn({});
    setChanges({ ...changes, [part.text]: { ...changes[part.text], ...more } });
  };
  const tell = async () => {
    Keyboard.dismiss();
    const answer = reply.trim();
    const turns: Turn[] = talk ? [...talk.turns, answerOf(talk.heard), { text: answer }] : [{ text: text.trim() }];
    setBusy(true);
    setWhy('');
    try {
      const heard = await tellGemini(turns, photos.map(({ data }) => data));
      // Something else was typed in the meantime
      if (latest.current === text) {
        setTalk({ turns, heard });
        setReply('');
        feel.done();
      }
    } catch (error) {
      feel.failed();
      if (!talk) setAlone(true);
      setWhy(`${error instanceof Error ? error.message : error}${talk ? '' : ' You can type the numbers yourself.'}`);
    }
    setBusy(false);
  };
  const weigh = (index: number, grams: number) => talk && setTalk({ ...talk, heard: { ...talk.heard, items: weighed(talk.heard.items, index, grams) } });
  const show = async (from: 'camera' | 'photos' | 'files') => {
    Keyboard.dismiss();
    try {
      const shots = await snap(from, room);
      if (!shots.length) return;
      // Asked only when all of them are there: every question counts
      setPhotos([...photos, ...shots].slice(0, MOST_PHOTOS));
      setOwn({});
      anew();
    } catch (error) {
      feel.failed();
      setWhy(error instanceof Error ? error.message : String(error));
    }
  };
  const forget = (one: Snap) => {
    setPhotos(photos.filter((other) => other !== one));
    setOwn({});
    anew();
  };
  // An old entry with the same words, moved to another meal or with a number corrected, is no question to pay for
  const same = !!old && text === old.name && !photo;
  /** Gemini knows better than the table of this phone. Not for "2 eggs", and not when the numbers were typed. */
  const better = mayAsk && !same && !talk && !alone && own.calories === undefined && (photo || (text.trim().length > 1 && !needsNobody(text, table)));
  const done = (item: Eaten) => {
    onSave(item);
    setText('');
    setOwn({});
    setChanges({});
    setAsking(undefined);
    setPhotos([]);
    setReading(true);
    anew();
  };
  const save = () => {
    if (better) return void tell();
    const words = text.trim().replace(/\s+/g, ' ');
    const numbers = Object.fromEntries(NUMBERS.flatMap(([name]) => (valueOf(name) === '' ? [] : [[name, Number(valueOf(name))]])));
    // With the same words it is the same food, so what else was in it stays
    const small = same ? Object.fromEntries(SMALL.flatMap(({ key }) => (key in nutrientsOf(old) ? [[key, old[key]]] : []))) : {};
    done({ calories: 0, ...small, ...numbers, name: read.some((part) => changes[part.text]) ? inWords(parts) : words.charAt(0).toUpperCase() + words.slice(1) });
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
      {mayAsk && room > 0 && (
        <View style={styles.sources}>
          <Touch name="Take a photo of the meal" onPress={() => void show('camera')} disabled={busy} radius={16} style={styles.source}><Icon shape="camera" tint={color.orange} size={24} /><Text style={styles.sourceName}>Photo</Text></Touch>
          <Touch name="Choose a photo of the meal" onPress={() => void show('photos')} disabled={busy} radius={16} style={styles.source}><Icon shape="album" tint={color.orange} size={24} /><Text style={styles.sourceName}>Album</Text></Touch>
          <Touch name="Choose a photo from your files" onPress={() => void show('files')} disabled={busy} radius={16} style={styles.source}><Icon shape="folder" tint={color.orange} size={24} /><Text style={styles.sourceName}>Files</Text></Touch>
        </View>
      )}
    </Card>
  );
  const top = deck ? <Deck at={deck.at} onLand={deck.onLand}>{deck.cards.map(({ ask, under }, index) => entry(ask, under, index === deck.at))}</Deck> : entry(ask);

  if (talk) return (
    <>
      {top}
      <Talking heard={talk.heard} said={talk.turns.slice(1).filter(({ app }) => !app).map(({ text }) => text)} reply={reply} onReply={setReply} onSend={() => void tell()} onWeigh={weigh} busy={busy} why={why} button={button} onDone={() => done(mealFrom(talk.heard.items))} />
      {onCancel && <Button small title="Cancel" onPress={onCancel} />}
    </>
  );
  return (
    <>
      {top}
      {busy && <ActivityIndicator color={color.dim} />}
      {better && !busy && (
        <Touch name="Ask" onPress={() => void tell()} radius={24} style={styles.plate}>
          <PlateIcon />
        </Touch>
      )}
      {why !== '' && <Status failed>{why}</Status>}
      {mayAsk && alone && known && <Note>Gemini is not there right now. This is only what your phone works out by itself, so look it over.</Note>}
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
      <Button strong title={button} onPress={save} disabled={busy || (!better && (!text.trim() || valueOf('calories') === ''))} />
      {onCancel && <Button small title="Cancel" onPress={onCancel} />}
    </>
  );
}

/** What Gemini understood, food by food, and its question. Whoever knows better says so, and nothing is logged before that. */
function Talking({ heard: { items, ask, say }, said, reply, onReply, onSend, onWeigh, busy, why, button, onDone }: {
  heard: Heard; said: string[]; reply: string; onReply: (text: string) => void; onSend: () => void; onWeigh: (index: number, grams: number) => void; busy: boolean; why: string; button: string; onDone: () => void;
}) {
  const all = mealFrom(items);
  const { calories, protein = 0, carbs = 0, fat = 0, fibre = 0 } = all;
  return (
    <>
      {said.map((text, index) => <View key={index} style={styles.mine}><Text style={styles.words}>{text}</Text></View>)}
      <View style={styles.theirs}>
        {say !== '' && <Text style={styles.words}>{say}</Text>}
        {ask !== '' && <Text style={styles.question}>{ask}</Text>}
      </View>
      {items.length > 0 && (
        <Card style={styles.wide}>
          {items.map(({ name, grams, said, calories, protein, carbs, fat, fibre, ...rest }, index) => (
            <View key={`${index} ${name}`} style={[styles.item, index > 0 && styles.under]}>
              <View style={styles.what}>
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.sourceName}>{Math.round(calories)} kcal · {tenth(protein)} g protein</Text>
                <Text style={styles.dim}>{tenth(carbs)} g carbs · {tenth(fat)} g fat · {tenth(fibre)} g fibre</Text>
                {smallOf(rest).length > 0 && <Text style={styles.dim}>{smallOf(rest).map(({ name, value, unit }) => `${name} ${value} ${unit}`).join(' · ')}</Text>}
                {!said && <Text style={styles.unsure}>a guess, tell me if you know it</Text>}
              </View>
              <View style={styles.weight}>
                <NumberField value={Math.round(grams)} most={5000} onDone={(grams) => onWeigh(index, grams)} style={styles.grams} />
                <Text style={styles.dim}>g</Text>
              </View>
            </View>
          ))}
          <View style={[styles.item, styles.under]}>
            <Text style={styles.likely}>{calories.toLocaleString('en')} kcal</Text>
            <Text style={styles.sourceName}>{protein} g protein</Text>
          </View>
          <Text style={styles.total}>{[`${carbs} g carbs`, `${fat} g fat`, `${fibre} g fibre`, ...smallOf(all).map(({ name, value, unit }) => `${name} ${value} ${unit}`)].join(' · ')}</Text>
          {smallOf(all).length > 0 && <Text style={styles.dim}>Sugar, salt, iron, calcium and B12 are estimates: how it was cooked changes them the most.</Text>}
        </Card>
      )}
      <Card style={styles.wide}>
        <Label>{ask ? 'Your answer' : 'Is something not right? Just say it'}</Label>
        <Field accessibilityLabel="Your answer" value={reply} onChangeText={onReply} multiline submitBehavior="blurAndSubmit" />
        {busy ? <ActivityIndicator color={color.dim} /> : reply.trim() !== '' && <Button small strong title="Send" onPress={onSend} />}
      </Card>
      {why !== '' && <Status failed>{why}</Status>}
      {items.length > 0 && reply.trim() === '' && <Button strong title={button === 'Save' ? 'That is right, save it' : 'That is right, log it'} onPress={onDone} disabled={busy} />}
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
  mine: { alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: color.blue, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  theirs: { alignSelf: 'flex-start', maxWidth: '85%', backgroundColor: '#1d1d21', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  words: { color: color.text, fontSize: 15, lineHeight: 21 },
  question: { color: color.text, fontSize: 17, lineHeight: 23, fontWeight: '700' },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  under: { borderTopWidth: 1, borderTopColor: '#1d1d21', paddingTop: 10 },
  what: { flexShrink: 1, gap: 2 },
  total: { color: color.soft, fontSize: 14, lineHeight: 20 },
  choices: { gap: 10 },
});
