import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { remove, saveFood, useData } from '../data';
import { FOOD_VIEWS, showFood, useFoodView } from '../foodView';
import { eatenAt, isShake, MEALS, ONLY_SOME, mealNow, mealsIn, mealsOf, proteinOf, smallOf, together, type MealName } from '../foods';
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
import { Maintenance, MEAL, Plate, TodaysCalories } from './Calories';
import { Shake } from './Shake';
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
      <Plate />
      <Maintenance />
    </>
  );
}

function Log({ open }: { open: Open }) {
  const data = useData();
  const [editing, setEditing] = useState<(typeof data.food)[number]>();
  const [slid, setSlid] = useState<string>();
  const goal = eatGoal(data);
  useMinute();
  // The one somebody chose for what comes next, else the one it is time for
  const [chosen, setChosen] = useState<MealName>();
  // Put together in an earlier version
  const { meals = [] } = data.settings;
  const today = data.food.filter((item) => item.day === data.today);
  const times = mealTimes(data.settings.reminders);
  const meal = chosen ?? (editing ? mealsIn(data.food.filter((item) => item.day === editing.day), times)(editing) : mealNow(today, Date.now(), times));
  const { calories, protein, fat, carbs, fibre } = together(today);
  const slot = meal;
  const eaten = mealsOf(today, times);
  const cards = MEALS.map((name) => {
    const items = eaten.find((one) => one.name === name)?.items ?? [];
    return { ask: editing ? `${MEAL[name]}: what was it?` : `What’s for ${name}?`, under: items.length ? `${number(together(items).calories)} kcal so far` : 'Nothing logged yet' };
  });
  const wanted = proteinOf(data.settings);
  /** Belongs to no meal, so there is none to choose */
  const shake = !!editing && isShake(editing);

  const edit = (item: (typeof data.food)[number]) => {
    setSlid(undefined);
    setChosen(undefined);
    setEditing(item);
  };
  const erase = (id: string) => {
    remove('food', id);
    if (editing?.id === id) setEditing(undefined);
  };

  return (
    <>
      <Section>{editing ? 'EDIT' : 'ADD'}</Section>
      {/* The cards can be swiped here too, but whoever wants to move an entry has to see where to */}
      {editing && !shake && <Choice options={MEALS} names={MEAL} chosen={meal} onChoose={setChosen} />}
      <FoodForm
        key={editing?.id ?? 'new'}
        old={editing}
        ask="What was it?"
        deck={shake ? undefined : { cards, at: MEALS.indexOf(meal), onLand: (index) => setChosen(MEALS[index]) }}
        button={editing ? 'Save' : 'Add'}
        onSave={(item) => {
          // Another meal has another time. The same one keeps its own.
          const moved = !editing || (!shake && mealsIn(today, times)(editing) !== meal);
          saveFood(item, editing, shake ? undefined : meal, moved ? eatenAt(meal, Date.now(), times) : editing.time);
          setEditing(undefined);
          setChosen(undefined);
        }}
        onCancel={editing && (() => {
          setEditing(undefined);
          setChosen(undefined);
        })}
      />
      {!editing && (
        <><Shake /><Grid><Tile title="From Yum Yum" value="Choose one of your recipes" tint={color.blue} onPress={() => open('yumyum')} /></Grid></>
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
            {smallOf(together(today)).map(({ key, name, value, unit }) => <Fact key={key} name={name} value={`≈${value}`} unit={unit} />)}
          </Grid>
          {smallOf(together(today)).length > 0 && today.some((item) => item.iron === undefined) && <Note>{ONLY_SOME}</Note>}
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
                      saveFood({ name: meal.name, ...together(meal.items) }, undefined, slot, eatenAt(slot, Date.now(), times));
                      setChosen(undefined);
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
