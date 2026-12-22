import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { balance, remove, saveFood, useData } from '../data';
import { color } from '../theme';
import { Button, Card, Field, Grid, Head, Label, Note, Section, Touch } from '../ui';
import { Equation, clock, longDate, number } from './Today';

export function Food({ close }: { close: () => void }) {
  const data = useData();
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [editing, setEditing] = useState<(typeof data.food)[number]>();
  const { eaten, resting, moving } = balance(data);
  const goal = data.settings.food;
  const today = data.food.filter((item) => item.day === data.today);

  const often = new Map<string, { name: string; calories: number; times: number }>();
  for (const item of data.food) {
    const key = item.name.toLowerCase();
    often.set(key, { name: item.name, calories: item.calories, times: (often.get(key)?.times ?? 0) + 1 });
  }
  const usuals = [...often.values()].sort((a, b) => b.times - a.times).slice(0, 3);

  const clear = () => {
    setName('');
    setCalories('');
    setEditing(undefined);
  };
  const add = () => {
    saveFood(name.trim(), Number(calories), editing);
    clear();
  };
  const choose = (item: (typeof data.food)[number]) =>
    Alert.alert(item.name, `${item.calories} kcal`, [
      {
        text: 'Edit',
        onPress: () => {
          setEditing(item);
          setName(item.name);
          setCalories(String(item.calories));
        },
      },
      { text: 'Delete', style: 'destructive', onPress: () => remove('food', item.id) },
      { text: 'Cancel', style: 'cancel' },
    ]);

  return (
    <>
      <Head over={longDate(new Date())} title="Food">
        <Button small title="Done" onPress={close} />
      </Head>
      <Card>
        <Equation />
        <Text style={styles.dim}>
          {resting === null
            ? 'Fill in About you in Settings to see what you burn.'
            : `Burned = ${number(resting)} resting (estimate) + ${number(moving)} moving`}
        </Text>
      </Card>
      {goal > 0 && (
        <Card>
          <Text style={styles.dim}>{eaten > goal ? 'Over your goal today' : 'Left to eat today'}</Text>
          <Text style={styles.left}>{number(Math.abs(goal - eaten))}<Text style={styles.dim}>  of {number(goal)} kcal</Text></Text>
        </Card>
      )}
      <Section>{editing ? 'EDIT' : 'ADD'}</Section>
      <Card style={styles.add}>
        <View style={styles.wide}>
          <Label>What did you eat?</Label>
          <Field value={name} onChangeText={setName} placeholder="Name" maxLength={60} />
        </View>
        <View style={styles.calories}>
          <Label>Calories</Label>
          <Field value={calories} onChangeText={(text) => setCalories(text.replace(/\D/g, ''))} placeholder="0 kcal" keyboardType="number-pad" maxLength={5} />
        </View>
        <Button strong small title={editing ? 'Save' : 'Add'} onPress={add} disabled={!name.trim() || !calories} />
      </Card>
      {editing && <Button small title="Cancel" onPress={clear} />}
      {usuals.length > 0 && (
        <>
          <Section>YOUR USUALS</Section>
          <Grid>
            {usuals.map((item) => (
              <Touch key={item.name} radius={22} onPress={() => saveFood(item.name, item.calories)} style={styles.usual}>
                <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
                <Text style={styles.dim}>{item.calories} kcal</Text>
              </Touch>
            ))}
          </Grid>
        </>
      )}
      {today.length > 0 && (
        <>
          <Section>TODAY</Section>
          <Grid>
            {today.map((item) => (
              <Touch key={item.id} radius={22} onPress={() => choose(item)} style={styles.entry}>
                <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
                <Text style={styles.dim}>{item.calories} kcal · {clock(item.time)}</Text>
              </Touch>
            ))}
          </Grid>
          <Note>Tap an entry to change or delete it.</Note>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  left: { color: color.text, fontSize: 34, fontWeight: '700' },
  add: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  wide: { flex: 1, minWidth: 0 },
  calories: { width: 70 },
  usual: { flex: 1, backgroundColor: color.card, borderRadius: 22, padding: 12 },
  entry: { flexGrow: 1, flexBasis: '45%', backgroundColor: color.card, borderRadius: 22, padding: 14 },
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
});
