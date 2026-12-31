import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { remove, saveFood, useData } from '../data';
import { FOOD_VIEWS, showFood, useFoodView } from '../foodView';
import { mealAt, proteinOf, together } from '../foods';
import { mealTimes } from '../reminders';
import { plateOf } from '../tally';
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
import { Maintenance, Plate, TodaysCalories, Shake } from './Calories';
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
      {view === 'Log' ? <Log open={open} /> : view === 'Plan' ? <><Menu open={open} /><MealIdeas /></> : <FoodGoals open={open} />}
    </>
  );
}

/** In the order somebody thinks of it: the wish, the goals that follow from it, today, and what a body burns. The numbers of other days are in History. */
function FoodGoals({ open }: { open: Open }) {
  const { settings } = useData();
  return (
    <>
      <Wanted settings={settings} open={open} />
      <Suggested open={open} />
      <TodaysCalories />
      <Maintenance />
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
  // Then they stand below with a bar each, and not twice
  const judged = plateOf(data).length > 0;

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
            {!judged && protein !== undefined && <Fact name="Protein" tint={wanted && protein >= wanted ? color.green : color.soft} value={number(protein)} unit="g" under={wanted ? `of ${wanted}` : ''} />}
            {!judged && fat !== undefined && <Fact name="Fat" value={number(fat)} unit="g" />}
            {!judged && carbs !== undefined && <Fact name="Carbs" value={number(carbs)} unit="g" />}
            {!judged && fibre !== undefined && <Fact name="Fibre" value={number(fibre)} unit="g" />}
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
          <Plate />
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
