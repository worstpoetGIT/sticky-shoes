import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { dayStart } from '../calc';
import { getData, saveFood, saveSettings, useData } from '../data';
import { proteinGoal, together, type Eaten } from '../foods';
import { feel } from '../haptics';
import { change, everyDay, isPlanned, menuOf, SLOTS, sumOf, type DayMenu, type FoodPlan, type Slot } from '../menu';
import { color } from '../theme';
import { eatGoal } from '../weight';
import { Button, Card, Choice, Fact, Grid, HALF, Head, Note, Section, Tile, Words } from '../ui';
import type { Open } from '../../App';
import { FoodForm } from './FoodForm';
import { inside } from './Meal';
import { number } from './Today';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = (short: (typeof DAYS)[number]) => (DAYS.indexOf(short) + 1) % 7;
const save = (make: (plan: FoodPlan) => FoodPlan) => saveSettings({ foodPlan: make(getData().settings.foodPlan ?? {}) });

const itemsOf = (plan: FoodPlan, day: number, slot: Slot) => plan[day]?.[slot]?.items ?? [];

/** On top of the log: what is planned for today, logged with one tap */
export function MenuToday() {
  const { settings, food, today } = useData();
  const menu = menuOf(settings.foodPlan?.[dayStart(today).getDay()], food.filter((item) => item.day === today));
  if (!menu.length) return null;
  return (
    <>
      <Section>YOUR PLAN FOR TODAY</Section>
      <Grid>
        {menu.map(({ id, name, words, items, open, done }) => (
          <Card key={id} style={styles.meal}>
            <View style={styles.lines}>
              <Text style={styles.name}>{name}</Text>
              {words !== '' && <Text style={styles.words}>{words}</Text>}
              {items.map((item, at) => <Text key={at} style={styles.dim}>{item.name}</Text>)}
              {items.length > 0 && <Text style={styles.dim}>{inside(together(items))}</Text>}
            </View>
            {done ? (
              <Text style={styles.done}>✓ Eaten</Text>
            ) : open.length > 0 && (
              <Button
                strong
                small
                title={open.length < items.length ? '+ Eat the rest' : '+ Eat'}
                onPress={() => {
                  open.forEach((item) => saveFood(item));
                  feel.done();
                }}
              />
            )}
          </Card>
        ))}
      </Grid>
    </>
  );
}

/** Puts food into one meal of one day */
export function AddToMenu({ day, slot, close }: { day: number; slot: Slot; close: () => void }) {
  const { foodPlan = {}, meals = [] } = useData().settings;
  const { name } = SLOTS.find(({ id }) => id === slot)!;
  const items = itemsOf(foodPlan, day, slot);
  const add = (more: Eaten) => {
    const { name, calories, protein } = more;
    const kept = { name, calories, ...(protein !== undefined && { protein }) };
    save((plan) => change(plan, day, slot, { items: [...itemsOf(plan, day, slot), kept] }));
    feel.done();
  };
  return (
    <>
      <Head over={`${NAMES[day]}, ${name}`} title="Add food"><Button small title="Done" onPress={close} /></Head>
      {items.length > 0 && <Note>{`${items.map((item) => item.name).join(', ')}. ${inside(together(items))}.`}</Note>}
      {meals.length > 0 && (
        <>
          <Section>YOUR MEALS</Section>
          <Grid>{meals.map((meal) => <Tile key={meal.id} title={meal.name} value={inside(together(meal.items))} onPress={() => add({ name: meal.name, ...together(meal.items) })} />)}</Grid>
          <Section>OR ONE FOOD</Section>
        </>
      )}
      <FoodForm ask="What will you eat?" button={`Add to ${name.toLowerCase()}`} onSave={add} />
    </>
  );
}

/** Breakfast, lunch and dinner for every day of the week */
export function Menu({ open }: { open: Open }) {
  const data = useData();
  const { settings, today } = data;
  const { foodPlan = {}, profile } = settings;
  const [short, setShort] = useState<(typeof DAYS)[number]>(() => DAYS[(dayStart(today).getDay() + 6) % 7]);
  const day = weekday(short);
  const goal = eatGoal(data, day);
  const menu: DayMenu = foodPlan[day] ?? {};
  const sum = sumOf(menu);
  const wanted = proteinGoal(profile.weight);
  const take = (slot: Slot, at: number, name: string) =>
    Alert.alert(`Remove ${name}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => save((plan) => change(plan, day, slot, { items: itemsOf(plan, day, slot).filter((_, other) => other !== at) })) },
    ]);
  const whole = () => {
    const others = NAMES.some((_, other) => other !== day && isPlanned(foodPlan[other]));
    const go = () => {
      save((plan) => everyDay(plan[day] ?? {}));
      feel.done();
    };
    if (!others) return go();
    Alert.alert(`Use ${NAMES[day]} for the whole week?`, 'This replaces what you planned for the other days.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Replace', style: 'destructive', onPress: go },
    ]);
  };
  const copies = isPlanned(menu) ? [] : DAYS.filter((other) => isPlanned(foodPlan[weekday(other)]));

  return (
    <>
      <Choice options={DAYS} chosen={short} onChoose={setShort} />
      {sum && (
        <Grid>
          <Fact name="Planned" tint={color.orange} value={number(sum.calories)} unit="kcal" under={goal ? `of ${number(goal)}` : ''} />
          <Fact name="Protein" value={sum.protein === undefined ? '–' : number(sum.protein)} unit="g" under={wanted ? `of ${wanted}` : ''} />
        </Grid>
      )}
      {copies.map((other) => (
        <Button key={other} title={`Same as ${NAMES[weekday(other)]}`} onPress={() => save((plan) => ({ ...plan, [day]: plan[weekday(other)] }))} />
      ))}
      {SLOTS.map(({ id, name }) => (
        <View key={`${day} ${id}`} style={styles.slot}>
          <Section>{name.toUpperCase()}</Section>
          <Words
            value={menu[id]?.words ?? ''}
            onDone={(words) => save((plan) => change(plan, day, id, { words }))}
            placeholder={{ breakfast: 'Oats with a banana…', lunch: 'Rice, dal and chicken…', dinner: 'Something light…' }[id]}
            most={300}
          />
          <Grid>
            {menu[id]?.items?.map((item, at) => <Tile key={`${at} ${item.name}`} title={item.name} value={inside(item)} onPress={() => take(id, at, item.name)} />)}
            <Tile title="+ Add food" value="with calories, to log it with one tap" tint={color.blue} onPress={() => open('menu', `${day} ${id}`)} />
          </Grid>
        </View>
      ))}
      {isPlanned(menu) && <Button title={`Use ${NAMES[day]} for the whole week`} onPress={whole} />}
      <Note>Write it in your own words, or add food with calories. On the day itself the plan is in your Log. Tap a food here to remove it.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  meal: { ...HALF, justifyContent: 'space-between' },
  lines: { gap: 3 },
  slot: { gap: 12 },
  name: { color: color.text, fontSize: 16, fontWeight: '700' },
  words: { color: color.soft, fontSize: 15 },
  dim: { color: color.dim, fontSize: 13 },
  done: { color: color.green, fontSize: 15, fontWeight: '700' },
});
