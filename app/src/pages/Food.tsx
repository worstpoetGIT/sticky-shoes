import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { remove, saveFood, saveSettings, useData } from '../data';
import { FOOD_VIEWS, showFood, useFoodView } from '../foodView';
import { mealAt, proteinOf, together } from '../foods';
import { mealTimes } from '../reminders';
import { useMinute } from '../useMinute';
import { feel } from '../haptics';
import { Swipe } from '../Swipe';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Choice, Fact, Grid, Head, Note, Section, Tile } from '../ui';
import { eatGoal } from '../weight';
import type { Open } from '../../App';
import { FoodForm } from './FoodForm';
import { MealIdeas, Suggested, Wanted } from './Body';
import { Maintenance, Plate, ThisWeek, TodaysCalories, Shake, YourDeficit } from './Calories';
import { EveryDay, Goal, TargetWeight } from './forms';
import { inside } from './Meal';
import { Menu, MenuToday } from './Menu';
import { clock, longDate, number } from './Today';

/** What was eaten, what is planned, and what to reach: all about food in one tab */
export function Food({ open }: { open: Open }) {
  const view = useFoodView();
  return (
    <>
      <Head over={longDate(new Date())} title="Food" />
      <Choice options={FOOD_VIEWS} chosen={view} onChoose={showFood} />
      {view === 'Log' ? <Log open={open} /> : view === 'Plan' ? <Menu open={open} /> : <FoodGoals open={open} />}
    </>
  );
}

function FoodGoals({ open }: { open: Open }) {
  const { settings } = useData();
  const edit = { settings, change: saveSettings };
  const { food, foodGym, gymDays } = settings;
  return (
    <>
      <TodaysCalories />
      <YourDeficit />
      <Maintenance />
      <ThisWeek />
      <Plate />
      <Suggested open={open} />
      <MealIdeas />
      <Wanted settings={settings} open={open} />
      <Section big>Target weight</Section>
      <TargetWeight short {...edit} />
      <Section big>Change it yourself</Section>
      <EveryDay {...edit} only={['food']}>
        {food > 0 && gymDays.length > 0 && <Goal name="Food, gym day" unit="kcal" step={50} most={10_000} tint={color.orange} value={foodGym || food} onChange={(value) => saveSettings({ foodGym: value })} />}
        <Goal name="Protein" unit="g" step={5} most={500} tint={color.blue} value={proteinOf(settings)} onChange={(protein) => saveSettings({ protein })} />
      </EveryDay>
      <Note>With food at 0 it follows your target weight, and with protein at 0 it is 1.6 g for every kilo you weigh.</Note>
    </>
  );
}

function Log({ open }: { open: Open }) {
  const data = useData();
  const [editing, setEditing] = useState<(typeof data.food)[number]>();
  const [slid, setSlid] = useState<string>();
  const goal = eatGoal(data);
  const minute = useMinute();
  const meal = mealAt(minute, mealTimes(data.settings.reminders));
  // Put together in an earlier version
  const { meals = [] } = data.settings;
  const today = data.food.filter((item) => item.day === data.today);
  const { calories, protein, fat, carbs, fibre } = together(today);
  const wanted = proteinOf(data.settings);

  const edit = (item: (typeof data.food)[number]) => {
    setSlid(undefined);
    setEditing(item);
  };
  const erase = (id: string) => {
    remove('food', id);
    if (editing?.id === id) setEditing(undefined);
  };

  return (
    <>
      <Section>{editing ? 'EDIT' : 'ADD'}</Section>
      <FoodForm
        key={editing?.id ?? 'new'}
        old={editing}
        ask={editing ? 'What was it?' : `What’s for ${meal}?`}
        button={editing ? 'Save' : 'Add'}
        onSave={(item) => {
          saveFood(item, editing);
          setEditing(undefined);
        }}
        onCancel={editing && (() => setEditing(undefined))}
      />
      {!editing && <Shake />}
      {!editing && (
        <Grid><Tile title="From Yum Yum" value="Choose one of your recipes" tint={color.blue} onPress={() => open('yumyum')} /></Grid>
      )}
      {!editing && today.length > 0 && (
        <>
          <Section>TODAY</Section>
          <Grid>
            <Fact name="Eaten" tint={color.orange} value={number(calories)} unit="kcal" under={goal > 0 ? `of ${number(goal)}` : ''} />
            {protein !== undefined && <Fact name="Protein" tint={wanted && protein >= wanted ? color.green : color.soft} value={number(protein)} unit="g" under={wanted ? `of ${wanted}` : ''} />}
            {fat !== undefined && <Fact name="Fat" value={number(fat)} unit="g" />}
            {carbs !== undefined && <Fact name="Carbs" value={number(carbs)} unit="g" />}
            {fibre !== undefined && <Fact name="Fibre" value={number(fibre)} unit="g" />}
          </Grid>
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
                <Text style={styles.dim}>{inside(item)} · {clock(item.time)}</Text>
              </Swipe>
            ))}
          </Grid>
          <Note>Slide an entry to the left to edit or delete it.</Note>
        </>
      )}
      {!editing && <MenuToday />}
      {!editing && meals.length > 0 && (
        <>
          <Section>YOUR MEALS</Section>
          <Grid>
            {meals.map((meal) => (
              <Card key={meal.id} style={styles.meal}>
                <View>
                  <Text style={styles.name}>{meal.name}</Text>
                  <Text style={styles.dim}>{inside(together(meal.items))}</Text>
                </View>
                <View style={styles.between}>
                  <Button
                    strong
                    small
                    title="+ Eat"
                    onPress={() => {
                      saveFood({ name: meal.name, ...together(meal.items) });
                      feel.done();
                    }}
                  />
                  <Button small title="Edit" onPress={() => open('meal', meal.id)} style={styles.edit} />
                </View>
              </Card>
            ))}
          </Grid>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  meal: { justifyContent: 'space-between' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  edit: { paddingHorizontal: 8 },
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
});
