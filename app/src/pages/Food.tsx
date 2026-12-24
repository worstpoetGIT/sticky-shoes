import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { balance, remove, saveFood, useData } from '../data';
import { Swipe } from '../Swipe';
import { color } from '../theme';
import { Button, Card, Fact, Field, Grid, Head, Label, Note, Section } from '../ui';
import { planOf } from '../weight';
import { clock, longDate, number } from './Today';

export function Food({ close }: { close: () => void }) {
  const data = useData();
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [editing, setEditing] = useState<(typeof data.food)[number]>();
  const [slid, setSlid] = useState<string>();
  const { eaten, burned, resting, moving, aDay } = balance(data);
  const left = burned === null ? null : eaten - burned;
  const plan = planOf(data);
  const goal = data.settings.food || (plan && typeof plan !== 'string' ? plan.eat : 0);
  const today = data.food.filter((item) => item.day === data.today);

  const clear = () => {
    setName('');
    setCalories('');
    setEditing(undefined);
  };
  const add = () => {
    saveFood(name.trim(), Number(calories), editing);
    clear();
  };
  const edit = (item: (typeof data.food)[number]) => {
    setSlid(undefined);
    setEditing(item);
    setName(item.name);
    setCalories(String(item.calories));
  };
  const erase = (id: string) => {
    remove('food', id);
    if (editing?.id === id) clear();
  };

  return (
    <>
      <Head over={longDate(new Date())} title="Food">
        <Button small title="Done" onPress={close} />
      </Head>
      <Grid>
        <Fact name="Moving" tint={color.red} value={number(moving)} unit="kcal" />
        {resting !== null && <Fact name="At rest, estimate" value={`≈${number(resting)}`} unit="kcal" />}
        {eaten > 0 && <Fact name="Eaten" tint={color.orange} value={number(eaten)} unit="kcal" />}
        {eaten > 0 && left !== null && (
          <Fact name={left <= 0 ? 'Burned more than eaten' : 'Eaten more than burned'} tint={left <= 0 ? color.green : color.soft} value={number(Math.abs(left))} unit="kcal" />
        )}
        {goal > 0 && <Fact name={eaten > goal ? 'Over your goal' : 'Left to eat'} value={number(Math.abs(goal - eaten))} unit="kcal" under={`of ${number(goal)}`} />}
      </Grid>
      <Note>
        {resting === null
          ? 'Fill in About you in Goals to see what your body burns at rest.'
          : `Moving is counted by your watch from your steps and heart rate. At rest, a body with your age, height and weight burns about ${number(aDay)} kcal in 24 hours. It is ${clock(new Date())} now, so about ${number(resting)} so far.`}
      </Note>
      <Section>{editing ? 'EDIT' : 'ADD'}</Section>
      <Grid>
        <Card>
          <Label>What did you eat?</Label>
          <Field key={editing?.id ?? 'new'} autoFocus={!!editing} value={name} onChangeText={setName} placeholder="Name" maxLength={60} />
        </Card>
        <Card>
          <Label>Calories</Label>
          <Field value={calories} onChangeText={(text) => setCalories(text.replace(/\D/g, ''))} placeholder="0 kcal" keyboardType="number-pad" maxLength={5} />
        </Card>
      </Grid>
      <Button strong title={editing ? 'Save' : 'Add'} onPress={add} disabled={!name.trim() || !calories} />
      {editing && <Button small title="Cancel" onPress={clear} />}
      {today.length > 0 && (
        <>
          <Section>TODAY</Section>
          <Grid>
            {today.map((item) => (
              <Swipe
                key={item.id}
                name={item.name}
                open={slid === item.id}
                onOpen={(open) => setSlid(open ? item.id : undefined)}
                onEdit={() => edit(item)}
                onDelete={() => erase(item.id)}
              >
                <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
                <Text style={styles.dim}>{item.calories} kcal · {clock(item.time)}</Text>
              </Swipe>
            ))}
          </Grid>
          <Note>Slide an entry to the left to edit or delete it.</Note>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
});
