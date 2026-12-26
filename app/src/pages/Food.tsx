import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { balance, remove, saveFood, saveSettings, useData } from '../data';
import { FOOD_VIEWS, showFood, useFoodView } from '../foodView';
import { eatenBefore, proteinGoal, together } from '../foods';
import { feel } from '../haptics';
import { Swipe } from '../Swipe';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Choice, Fact, Grid, Head, Note, Section, Tile } from '../ui';
import { eatGoal } from '../weight';
import type { Open } from '../../App';
import { FoodForm } from './FoodForm';
import { EveryDay, TargetWeight } from './forms';
import { inside } from './Meal';
import { Menu, MenuToday } from './Menu';
import { calibration } from './Weight';
import { clock, longDate, number } from './Today';

/** What was eaten, what is planned, and what to reach: all about food in one tab */
export function Food({ open }: { open: Open }) {
  const view = useFoodView();
  return (
    <>
      <Head over={longDate(new Date())} title="Food" />
      <Choice options={FOOD_VIEWS} chosen={view} onChoose={showFood} />
      {view === 'Log' ? <Log open={open} /> : view === 'Plan' ? <Menu open={open} /> : <FoodGoals />}
    </>
  );
}

function FoodGoals() {
  const { settings } = useData();
  const edit = { settings, change: saveSettings };
  const wanted = proteinGoal(settings.profile.weight);
  return (
    <>
      <Section>EVERY DAY</Section>
      <EveryDay {...edit} only={['food']}>
        {wanted > 0 && <Fact name="Protein" value={number(wanted)} unit="g" under="1.6 g for every kilo you weigh" />}
      </EveryDay>
      <Note>Leave food at 0 to follow your target weight.</Note>
      <Section>TARGET WEIGHT</Section>
      <TargetWeight {...edit} />
      <Note>An estimate, in kcal. When your weight changes, change it in Goals under About you, and the numbers follow. Moving more than now is welcome, but the plan never needs it.</Note>
    </>
  );
}

function Log({ open }: { open: Open }) {
  const data = useData();
  const [editing, setEditing] = useState<(typeof data.food)[number]>();
  const [slid, setSlid] = useState<string>();
  const { eaten, burned, resting, moving, aDay, measured } = balance(data);
  const left = burned === null ? null : eaten - burned;
  const goal = eatGoal(data);
  const { meals = [], profile } = data.settings;
  // A meal has its own card
  const before = eatenBefore(data.food.filter((item) => !meals.some((meal) => meal.name === item.name)));
  const today = data.food.filter((item) => item.day === data.today);
  const { protein, fat, carbs } = together(today);
  const wanted = proteinGoal(profile.weight);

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
      <Grid>
        <Fact name="Moving" tint={color.red} value={number(moving)} unit="kcal" />
        {resting !== null && <Fact name={measured ? 'At rest' : 'At rest, estimate'} value={`${measured ? '' : '≈'}${number(resting)}`} unit="kcal" />}
        {eaten > 0 && <Fact name="Eaten" tint={color.orange} value={number(eaten)} unit="kcal" />}
        {eaten > 0 && left !== null && (
          <Fact name={left <= 0 ? 'Burned more than eaten' : 'Eaten more than burned'} tint={left <= 0 ? color.green : color.soft} value={number(Math.abs(left))} unit="kcal" />
        )}
        {goal > 0 && <Fact name={eaten > goal ? 'Over your goal' : 'Left to eat'} value={number(Math.abs(goal - eaten))} unit="kcal" under={`of ${number(goal)}`} />}
        {eaten > 0 && <Fact name="Protein" tint={protein && protein >= wanted ? color.green : color.soft} value={protein === undefined ? '–' : number(protein)} unit="g" under={wanted ? `of ${wanted}` : ''} />}
        {fat !== undefined && <Fact name="Fat" value={number(fat)} unit="g" />}
        {carbs !== undefined && <Fact name="Carbs" value={number(carbs)} unit="g" />}
      </Grid>
      <Note>
        {resting === null
          ? 'Fill in About you in Goals to see what your body burns at rest.'
          : `Moving is counted by your watch from your steps and heart rate. At rest, ${measured ? 'your body burns' : 'a body with your age, height and weight burns about'} ${number(aDay)} kcal in 24 hours. It is ${clock(new Date())} now, so ${number(resting)} so far. ${calibration(data)}.`}
      </Note>
      {!editing && <MenuToday />}
      <Section>{editing ? 'EDIT' : 'ADD'}</Section>
      <FoodForm
        key={editing?.id ?? 'new'}
        old={editing}
        button={editing ? 'Save' : 'Add'}
        onSave={(item) => {
          saveFood(item, editing);
          setEditing(undefined);
        }}
        onCancel={editing && (() => setEditing(undefined))}
      />
      {!editing && (
        <Grid><Tile title="From Yum Yum" value="Choose one of your recipes" tint={color.blue} onPress={() => open('yumyum')} /></Grid>
      )}
      {!editing && (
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
            <Tile title="+ New meal" value="Put it together once, log it with one tap" tint={color.blue} onPress={() => open('meal')} />
          </Grid>
        </>
      )}
      {!editing && before.length > 0 && (
        <>
          <Section>EAT IT AGAIN</Section>
          <Grid>
            {before.map((item) => <Tile key={item.id} title={item.name} value={inside(item)} onPress={() => saveFood(item)} />)}
          </Grid>
        </>
      )}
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
                <Text style={styles.dim}>{inside(item)} · {clock(item.time)}</Text>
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
  meal: { justifyContent: 'space-between' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  edit: { paddingHorizontal: 8 },
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
});
