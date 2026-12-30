import { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { saveMeal, useData } from '../data';
import { nutrientsOf, together, type Eaten } from '../foods';
import { feel } from '../haptics';
import { Swipe } from '../Swipe';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Fact, Field, Grid, Head, Label, Note, Section, Tile } from '../ui';
import { FoodForm } from './FoodForm';
import { number } from './Today';

export const inside = ({ calories, protein, fat, carbs, fibre }: Omit<Eaten, 'name'>) =>
  [`${number(calories)} kcal`, ...[['protein', protein], ['fat', fat], ['carbs', carbs], ['fibre', fibre]].flatMap(([name, grams]) => (grams === undefined ? [] : `${grams} g ${name}`))].join(' · ');

/** Something eaten often, put together once. Without an id it is a new one. */
export function Meal({ id, close }: { id?: string; close: () => void }) {
  const { settings: { meals = [] }, food, today } = useData();
  const [old] = useState(() => meals.find((meal) => meal.id === id));
  const [name, setName] = useState(old?.name ?? '');
  const [items, setItems] = useState<Eaten[]>(old?.items ?? []);
  const [slid, setSlid] = useState<number>();
  const [editing, setEditing] = useState<number>();
  const all = together(items);
  const add = (item: Eaten) => setItems((all) => [...all, { name: item.name, calories: item.calories, ...nutrientsOf(item) }]);
  const eaten = food.filter((item) => item.day === today && !items.some((other) => other.name === item.name));

  return (
    <>
      <Head over="Food" title={old ? 'Edit meal' : 'New meal'}><Button small title="Cancel" onPress={close} /></Head>
      <Grid>
        <Card>
          <Label>Name</Label>
          <Field value={name} onChangeText={setName} placeholder="My lunch" maxLength={40} />
        </Card>
        <Fact name="All of it" tint={color.orange} value={number(all.calories)} unit="kcal" under={inside(all).split(' · ').slice(1).join(', ')} />
      </Grid>
      <Button
        strong
        title="Save this meal"
        disabled={!name.trim() || !items.length}
        onPress={() => {
          saveMeal({ id: old?.id, name: name.trim(), items });
          feel.done();
          close();
        }}
      />
      {items.length > 0 && (
        <>
          <Section>IN THIS MEAL</Section>
          <Grid>
            {items.map((item, index) => (
              <Swipe
                key={`${index} ${item.name}`}
                name={item.name}
                open={slid === index}
                onOpen={(open) => setSlid(open ? index : undefined)}
                onEdit={() => {
                  setSlid(undefined);
                  setEditing(index);
                }}
                onDelete={() => {
                  setSlid(undefined);
                  setEditing(undefined);
                  setItems(items.filter((_, other) => other !== index));
                }}
              >
                <Text numberOfLines={1} style={styles.name}>{item.name}</Text>
                <Text style={styles.dim}>{inside(item)}</Text>
              </Swipe>
            ))}
          </Grid>
        </>
      )}
      <Section>{editing === undefined ? 'PUT INTO IT' : 'EDIT'}</Section>
      <FoodForm
        ask="What is in it?"
        key={editing ?? 'new'}
        old={editing === undefined ? undefined : items[editing]}
        button={editing === undefined ? 'Put it in' : 'Change it'}
        onSave={(item) => {
          if (editing === undefined) return add(item);
          setItems(items.map((other, index) => (index === editing ? item : other)));
          setEditing(undefined);
        }}
        onCancel={editing === undefined ? undefined : () => setEditing(undefined)}
      />
      {eaten.length > 0 && editing === undefined && (
        <>
          <Section>FROM WHAT YOU ATE TODAY</Section>
          <Grid>{eaten.map((item) => <Tile key={item.id} title={item.name} value={inside(item)} onPress={() => add(item)} />)}</Grid>
        </>
      )}
      <Note>Put in every part with its grams. After that, one tap on Food logs the whole meal.</Note>
      {old && (
        <Button
          small
          tint={color.red}
          title="Delete this meal"
          onPress={() =>
            Alert.alert(`Delete ${old.name}?`, 'What you ate stays logged.', [
              { text: 'Delete', style: 'destructive', onPress: () => { saveMeal({ ...old, items: [] }); close(); } },
              { text: 'Cancel', style: 'cancel' },
            ])
          }
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
  dim: { color: color.dim, fontSize: 13 },
});
