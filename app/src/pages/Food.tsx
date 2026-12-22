import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { balance, remove, saveFood, useData } from '../data';
import { Swipe } from '../Swipe';
import { color } from '../theme';
import { Button, Card, Field, Head, Label, Note, Section } from '../ui';
import { planOf } from '../weight';
import { Burned, clock, longDate, number } from './Today';

export function Food({ close }: { close: () => void }) {
  const data = useData();
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [editing, setEditing] = useState<(typeof data.food)[number]>();
  const [slid, setSlid] = useState<string>();
  const { eaten } = balance(data);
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
      <Card>
        <Burned />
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
          <Field key={editing?.id ?? 'new'} autoFocus={!!editing} value={name} onChangeText={setName} placeholder="Name" maxLength={60} />
        </View>
        <View style={styles.calories}>
          <Label>Calories</Label>
          <Field value={calories} onChangeText={(text) => setCalories(text.replace(/\D/g, ''))} placeholder="0 kcal" keyboardType="number-pad" maxLength={5} />
        </View>
        <Button strong small title={editing ? 'Save' : 'Add'} onPress={add} disabled={!name.trim() || !calories} />
      </Card>
      {editing && <Button small title="Cancel" onPress={clear} />}
      {today.length > 0 && (
        <>
          <Section>TODAY</Section>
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
          <Note>Slide an entry to the left to edit or delete it.</Note>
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
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
});
