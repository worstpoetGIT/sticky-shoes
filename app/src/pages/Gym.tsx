import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getData, saveSettings, useData } from '../data';
import { change, earlier, planText, type GymPlan, type Planned } from '../gym';
import { feel } from '../haptics';
import { bestOf, findExercise, lastTime } from '../lifts';
import { log } from '../log';
import { dropPictures, Moving, pickPictures } from '../Moving';
import { color } from '../theme';
import { Button, Card, Field, Grid, HALF, Head, Label, Note, NumberField, Section, Tile, Touch } from '../ui';
import type { Open } from '../../App';

const WEEK = [1, 2, 3, 4, 5, 6, 0];
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const many = (plan: Planned[]) => `${plan.length} ${plan.length === 1 ? 'exercise' : 'exercises'}`;

function save(gymPlan: GymPlan) {
  saveSettings({ gymPlan });
  try {
    dropPictures(gymPlan);
  } catch (error) {
    log(`✗ Old pictures: ${error}`);
  }
}

/** Saved when typing ends, and also when the page closes in the middle of it */
function Words({ value, onDone, placeholder, most }: { value: string; onDone: (text: string) => void; placeholder: string; most: number }) {
  const [text, setText] = useState(value);
  const now = useRef({ text, saved: value, onDone });
  now.current.text = text;
  now.current.onDone = onDone;
  const done = () => {
    const { text, saved, onDone } = now.current;
    if (text.trim() === saved) return;
    now.current.saved = text.trim();
    onDone(text.trim());
  };
  useEffect(() => done, []);
  return <Field value={text} onChangeText={setText} onBlur={done} placeholder={placeholder} maxLength={most} multiline submitBehavior="blurAndSubmit" />;
}

/** On Goals: one card for every gym day */
export function GymPlans({ open }: { open: Open }) {
  const { gymDays, gymPlan = {}, gymAims = {} } = useData().settings;
  if (!gymDays.length) return null;
  return (
    <Grid>
      {WEEK.filter((day) => gymDays.includes(day)).map((day) => {
        const plan = gymPlan[day] ?? [];
        const pictures = plan.flatMap((one) => one.pictures?.slice(0, 1) ?? []).slice(0, 2);
        return (
          <Touch key={day} name={`Plan for ${NAMES[day]}`} radius={22} onPress={() => open('gym', String(day))} style={styles.card}>
            <Text style={styles.name}>{NAMES[day]}</Text>
            {!!gymAims[day] && <Text style={styles.small} numberOfLines={2}>{gymAims[day]}</Text>}
            {pictures.length > 0 && <View style={styles.row}>{pictures.map((file) => <Moving key={file} name={NAMES[day]} file={file} size={62} />)}</View>}
            <Text style={plan.length ? styles.small : styles.add}>{plan.length ? many(plan) : '+ Plan your workout'}</Text>
          </Touch>
        );
      })}
    </Grid>
  );
}

/** What to do on one day of the week, in one's own words and with one's own pictures */
export function Gym({ day, close }: { day: number; close: () => void }) {
  const { settings, lifts, today } = useData();
  const { gymPlan = {}, gymAims = {}, gymDays } = settings;
  const plan = gymPlan[day] ?? [];
  const [adding, setAdding] = useState(false);
  const [chosen, setChosen] = useState<string>();
  const [typed, setTyped] = useState('');
  const one = plan.find(({ id }) => id === chosen);
  // Picking pictures takes a while: what is saved then goes by what the plan is at that moment
  const put = (make: (plan: Planned[]) => Planned[]) => {
    const now = getData().settings.gymPlan ?? {};
    save({ ...now, [day]: make(now[day] ?? []) });
  };
  const add = (name: string) => {
    const best = bestOf(lastTime(lifts, name, today)?.sets ?? []);
    const id = String(Date.now());
    put((all) => [...all, { id, name, sets: 3, reps: best?.reps ?? 10, ...(best?.kg && { kg: best.kg }) }]);
    feel.done();
    setAdding(false);
    setTyped('');
    setChosen(id);
  };
  const attach = async (id: string) => {
    try {
      const files = await pickPictures();
      if (files.length) put((all) => change(all, id, { pictures: [...(all.find((other) => other.id === id)?.pictures ?? []), ...files] }));
    } catch (error) {
      log(`✗ Picture: ${error}`);
      feel.failed();
      Alert.alert('That picture could not be used', 'Try another one.');
    }
  };

  if (one) {
    const { id, name, pictures = [], sets, reps, kg = 0, note = '' } = one;
    // A number still being typed is saved when the keyboard goes, so the page waits for that
    const finish = () => {
      Keyboard.dismiss();
      setTimeout(() => setChosen(undefined), 60);
    };
    const set = (part: Partial<Planned>) => put((all) => change(all, id, part));
    const take = (file: string) =>
      Alert.alert('Remove this picture?', 'It stays in Photos.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => set({ pictures: pictures.filter((other) => other !== file) }) },
      ]);
    return (
      <>
        <Head over={NAMES[day]} title={name}><Button small title="Done" onPress={finish} /></Head>
        {pictures.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {pictures.map((file) => (
              <Touch key={file} name="Remove this picture" radius={14} onPress={() => take(file)}><Moving name={name} file={file} size={pictures.length > 1 ? 230 : 300} /></Touch>
            ))}
          </ScrollView>
        )}
        <Button strong={!pictures.length} title={pictures.length ? 'Attach more' : 'Attach pictures or GIFs'} onPress={() => void attach(id)} />
        <Grid>
          <Card><Label>Sets</Label><NumberField value={sets} most={20} onDone={(value) => set({ sets: Math.max(1, value) })} style={styles.field} /></Card>
          <Card><Label>Times</Label><NumberField value={reps} most={500} onDone={(value) => set({ reps: Math.max(1, value) })} style={styles.field} /></Card>
          <Card><Label>Kilos, 0 for own body</Label><NumberField value={kg} most={999} decimal onDone={(value) => set({ kg: value || undefined })} style={styles.field} /></Card>
          <Card><Label>Note</Label><Words value={note} onDone={(text) => set({ note: text || undefined })} placeholder="60 seconds, slowly…" most={200} /></Card>
        </Grid>
        {plan[0]?.id !== id && <Button title="One place earlier" onPress={() => put((all) => earlier(all, id))} />}
        <Button title={`Remove from ${NAMES[day]}`} tint={color.red} onPress={() => { setChosen(undefined); put((all) => all.filter((other) => other.id !== id)); }} />
        <Note>{pictures.length ? 'Tap a picture to remove it. ' : ''}Pictures stay on this phone. They do not go to the server.</Note>
      </>
    );
  }

  if (adding) {
    const own = typed.trim();
    const found = findExercise(typed, lifts, own ? 6 : 8);
    return (
      <>
        <Head over={NAMES[day]} title="Add exercise"><Button small title="Back" onPress={() => { setAdding(false); setTyped(''); }} /></Head>
        <Field value={typed} onChangeText={setTyped} placeholder="Write an exercise…" maxLength={40} autoCorrect={false} autoFocus />
        <Grid>
          {own !== '' && !found.some((name) => name.toLowerCase() === own.toLowerCase()) && <Tile title={`Add “${own}”`} tint={color.blue} onPress={() => add(own)} />}
          {found.map((name) => <Tile key={name} title={name} onPress={() => add(name)} />)}
        </Grid>
      </>
    );
  }

  const others = WEEK.filter((other) => other !== day && gymDays.includes(other) && gymPlan[other]?.length);
  return (
    <>
      <Head over="Gym plan" title={NAMES[day]}><Button small title="Done" onPress={close} /></Head>
      <Section>MY GOAL FOR THIS DAY</Section>
      <Words
        value={gymAims[day] ?? ''}
        onDone={(text) => saveSettings({ gymAims: { ...getData().settings.gymAims, [day]: text } })}
        placeholder="Chest and triceps, bench 80 kg…"
        most={300}
      />
      <Section>EXERCISES</Section>
      <Grid>
        {plan.map(({ id, name, pictures, note, ...rest }) => (
          <Touch key={id} name={name} radius={22} onPress={() => setChosen(id)} style={styles.card}>
            <Moving name={name} file={pictures?.[0]} />
            <View>
              <Text style={styles.name} numberOfLines={3}>{name}</Text>
              <Text style={styles.sets}>{planText(rest)}</Text>
              {!!note && <Text style={styles.small} numberOfLines={3}>{note}</Text>}
            </View>
          </Touch>
        ))}
      </Grid>
      <Button strong title="+ Add exercise" onPress={() => setAdding(true)} />
      {!plan.length && others.map((other) => (
        <Button key={other} title={`Same as ${NAMES[other]}`} onPress={() => put(() => gymPlan[other].map((one, at) => ({ ...one, id: `${Date.now()}-${at}` })))} />
      ))}
      <Note>{plan.length ? 'Tap an exercise to change it. On the day itself the plan is in your Strength log, and every set you log counts.' : 'Write what you want to do, and attach your own pictures or GIFs.'}</Note>
    </>
  );
}

const styles = StyleSheet.create({
  card: { ...HALF, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  name: { color: color.text, fontSize: 16, fontWeight: '700' },
  sets: { color: color.soft, fontSize: 15, fontWeight: '600' },
  small: { color: color.dim, fontSize: 13 },
  add: { color: color.blue, fontSize: 14, fontWeight: '600' },
  field: { fontSize: 29, fontWeight: '700', paddingVertical: 2 },
});
