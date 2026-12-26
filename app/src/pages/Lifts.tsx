import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { dayStart, isGymDay } from '../calc';
import { saveLifts, skipGym, useData } from '../data';
import { aimOn, planOn, planText, progress } from '../gym';
import { feel } from '../haptics';
import { against, bestOf, doneBefore, findExercise, lastTime, setsOf, setText, volumeOf, type LiftSet } from '../lifts';
import { LiftLine } from '../LiftLine';
import { Moving } from '../Moving';
import { Swipe } from '../Swipe';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Fact, Field, Grid, HALF, Head, Label, Note, Section, Tile, Touch } from '../ui';
import type { Open } from '../../App';
import { longDate, number } from './Today';

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const inSets = (count: number) => `${count} ${count === 1 ? 'set' : 'sets'}`;
const AGAINST = { stronger: ['Stronger than last time', color.green], same: ['As last time', color.dim], less: ['Less than last time', color.orange] } as const;
const exercisesOf = (sets: LiftSet[]) => doneBefore([{ day: '', sets }]).reverse();

/** Exercises, kilos and how often. Always next to the numbers of the last time. */
export function Lifts({ day: given, open, close }: { day?: string; open: Open; close: () => void }) {
  const { lifts, today, settings } = useData();
  const day = given ?? today;
  const sets = lifts.find((one) => one.day === day)?.sets ?? [];
  const plan = progress(planOn(day, settings), sets);
  const aim = aimOn(day, settings);
  const plannedOf = (name: string) => plan.each.find((one) => one.name.toLowerCase() === name.toLowerCase());
  const [exercise, setExercise] = useState('');
  const [chosen, setChosen] = useState(false);
  const [kg, setKg] = useState('');
  const [reps, setReps] = useState('');
  const [slid, setSlid] = useState<number>();
  const [editing, setEditing] = useState<LiftSet>();

  const fill = (set?: LiftSet | null) => {
    setKg(set ? String(set.kg || '') : '');
    setReps(set ? String(set.reps) : '');
  };
  const choose = (name: string) => {
    setExercise(name);
    setChosen(true);
    setEditing(undefined);
    setSlid(undefined);
    // The next set is mostly as the one before, and the first one as that of the last time
    const last = lastTime(lifts, name, day)?.sets[0];
    const planned = plannedOf(name);
    fill(setsOf(sets, name).at(-1) ?? (planned ? { exercise: name, kg: planned.kg ?? last?.kg ?? 0, reps: planned.reps, time: 0 } : last));
  };
  const back = () => {
    setChosen(false);
    setExercise('');
    setEditing(undefined);
  };
  const add = () => {
    const set = { exercise, kg: Math.round(Number(kg) * 100) / 100 || 0, reps: Number(reps), time: editing?.time ?? Date.now() };
    saveLifts(day, editing ? sets.map((other) => (other.time === editing.time ? set : other)) : [...sets, set]);
    setEditing(undefined);
    feel.done();
  };

  const own = setsOf(sets, exercise);
  const planned = chosen ? plannedOf(exercise) : undefined;
  const besides = exercisesOf(sets).filter((name) => !plannedOf(name));
  const last = chosen ? lastTime(lifts, exercise, day) : null;
  const best = chosen ? bestOf(lifts.filter((one) => one.day <= day).flatMap((one) => setsOf(one.sets, exercise))) : null;
  const how = last && against(own, last.sets);
  const found = findExercise(exercise, lifts, exercise ? 6 : 8);
  const typed = exercise.trim();
  const { gymOff = [] } = settings;
  const off = gymOff.includes(day);
  const earlier = [...lifts, ...gymOff.filter((id) => id < today && !lifts.some((one) => one.day === id)).map((id) => ({ day: id, sets: [] as LiftSet[] }))].filter((one) => one.day !== day).sort((a, b) => (a.day < b.day ? 1 : -1));

  return (
    <>
      <Head over={day === today ? 'Strength, today' : longDate(dayStart(day))} title={chosen ? exercise : 'Strength log'}>
        <Button small title={chosen ? 'Back' : 'Done'} onPress={chosen ? back : close} />
      </Head>
      {chosen ? (
        <>
          {!!planned?.pictures?.length && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pictures}>
              {planned.pictures.map((file) => <Moving key={file} name={exercise} file={file} size={210} />)}
            </ScrollView>
          )}
          <Grid>
            {planned && <Fact name="Your plan" tint={color.violet} value={planText(planned)} under={planned.done ? 'done' : `${planned.count} of ${planned.sets} sets`} underTint={planned.done ? color.green : undefined} />}
            {planned?.note && <Tile title="Note" value={planned.note} />}
            {last && <Fact name={`Last time, ${short(last.day)}`} value={setText(bestOf(last.sets)!)} under={inSets(last.sets.length)} />}
            {best && <Fact name="Your best" tint={color.violet} value={setText(best)} />}
            <Card>
              <Label>Kilos</Label>
              <Field value={kg} onChangeText={(text) => setKg(text.replace(',', '.').replace(/[^\d.]/g, ''))} placeholder="own body" keyboardType="decimal-pad" maxLength={6} selectTextOnFocus style={kg ? styles.field : undefined} />
            </Card>
            <Card>
              <Label>Times</Label>
              <Field value={reps} onChangeText={(text) => setReps(text.replace(/\D/g, ''))} placeholder="0" keyboardType="number-pad" maxLength={3} selectTextOnFocus style={styles.field} />
            </Card>
          </Grid>
          <Button strong title={editing ? 'Save this set' : `+ Add set ${own.length + 1}`} disabled={!Number(reps)} onPress={add} />
          {editing && <Button small title="Cancel" onPress={() => { setEditing(undefined); fill(own.at(-1)); }} />}
          {how && <Text style={[styles.how, { color: AGAINST[how][1] }]}>{AGAINST[how][0]}</Text>}
          <LiftLine key={exercise} lifts={lifts.filter((one) => one.day <= day)} exercise={exercise} />
          {own.length > 0 && (
            <>
              <Section>{day === today ? 'SETS TODAY' : 'SETS ON THIS DAY'}</Section>
              <Grid>
                {own.map((set, index) => (
                  <Swipe
                    key={`${set.time} ${index}`}
                    name={`Set ${index + 1}`}
                    open={slid === index}
                    onOpen={(opened) => setSlid(opened ? index : undefined)}
                    onEdit={() => {
                      setSlid(undefined);
                      setEditing(set);
                      fill(set);
                    }}
                    onDelete={() => {
                      setSlid(undefined);
                      setEditing(undefined);
                      saveLifts(day, sets.filter((other) => other.time !== set.time));
                    }}
                  >
                    <Text style={styles.small}>Set {index + 1}</Text>
                    <Text style={styles.name}>{setText(set)}</Text>
                  </Swipe>
                ))}
              </Grid>
              <Note>Slide a set to the left to edit or delete it.</Note>
            </>
          )}
        </>
      ) : (
        <>
          {off && <Note>Not today. This counts as a normal day, with the goals of one.</Note>}
          {off && day === today && <Button title="I go to the gym after all" onPress={() => skipGym(day, false)} />}
          {plan.each.length > 0 && (
            <>
              <Section>{day === today ? 'YOUR PLAN FOR TODAY' : 'THE PLAN'}</Section>
              {aim !== '' && <Note>{aim}</Note>}
              <Grid>
                {plan.each.map((one) => (
                  <Touch key={one.id} name={one.name} radius={22} onPress={() => choose(one.name)} style={styles.card}>
                    <Moving name={one.name} file={one.pictures?.[0]} />
                    <View>
                      <Text style={styles.name} numberOfLines={3}>{one.name}</Text>
                      <Text style={styles.small}>{planText(one)}</Text>
                      <Text style={[styles.small, { color: one.done ? color.green : one.count ? color.orange : color.dim }]}>{one.done ? '✓ Done' : `${one.count} of ${one.sets} sets`}</Text>
                    </View>
                  </Touch>
                ))}
              </Grid>
            </>
          )}
          {day === today && isGymDay(day, settings) && !sets.length && <Button title="Not today" onPress={() => skipGym(day)} />}
          {besides.length > 0 && (
            <Grid>
              {besides.map((name) => (
                <Tile key={name} title={name} value={`${inSets(setsOf(sets, name).length)}, best ${setText(bestOf(setsOf(sets, name))!)}`} onPress={() => choose(name)} />
              ))}
            </Grid>
          )}
          <Section>{sets.length ? 'NEXT EXERCISE' : 'WHAT ARE YOU DOING?'}</Section>
          <Grid>
            <Card>
              <Label>Exercise</Label>
              <Field value={exercise} onChangeText={setExercise} placeholder="Bench press…" maxLength={40} autoCorrect={false} />
            </Card>
            {typed !== '' && !found.some((name) => name.toLowerCase() === typed.toLowerCase()) && <Tile title={`Add “${typed}”`} value="as your own" tint={color.blue} onPress={() => choose(typed)} />}
            {found.map((name) => {
              const before = lastTime(lifts, name, day);
              return <Tile key={name} title={name} value={before ? `${short(before.day)}: ${setText(bestOf(before.sets)!)}` : ''} onPress={() => choose(name)} />;
            })}
          </Grid>
          {earlier.length > 0 && (
            <>
              <Section>EARLIER</Section>
              <Grid>
                {earlier.slice(0, 30).map((one) => (
                  <Tile key={one.day} title={longDate(dayStart(one.day))} value={one.sets.length ? `${inSets(one.sets.length)}, ${number(volumeOf(one.sets))} kg together` : 'Not today: a normal day'} onPress={() => open('lifts', one.day)} />
                ))}
              </Grid>
            </>
          )}
        </>
      )}
    </>
  );
}

export function LiftsCard({ open }: { open: Open }) {
  const { lifts, today, settings } = useData();
  const plan = progress(planOn(today, settings), lifts.find((one) => one.day === today)?.sets ?? []);
  const last = lifts.reduce<(typeof lifts)[number] | null>((newest, one) => (newest && newest.day > one.day ? newest : one), null);
  return (
    <Touch name="Strength log" radius={22} onPress={() => open('lifts')} style={styles.card}>
      <CardTitle shape="lift" tint={color.violet}>Strength log</CardTitle>
      {last ? (
        <View>
          <Text style={styles.big}>{number(volumeOf(last.sets))}<Text style={styles.small}> kg</Text></Text>
          <Text style={styles.small}>{last.day === today ? 'today' : `on ${short(last.day)}`} · {inSets(last.sets.length)}</Text>
        </View>
      ) : (
        <Text style={styles.small}>Your sets, next to those of the last time</Text>
      )}
      {settings.gymOff?.includes(today) && <Text style={styles.small}>Gym: not today</Text>}
      {plan.each.length > 0 && <Text style={[styles.small, { color: plan.done === plan.each.length ? color.green : color.violet }]}>Plan today: {plan.done} of {plan.each.length} done</Text>}
      <Button strong small title="+ Log sets" onPress={() => open('lifts')} />
    </Touch>
  );
}

const styles = StyleSheet.create({
  card: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  field: { fontSize: 29, fontWeight: '700', paddingVertical: 2 },
  how: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  pictures: { flexDirection: 'row', gap: 8 },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
  name: { color: color.text, fontSize: 18, fontWeight: '700' },
});
