import { StyleSheet, View } from 'react-native';
import { dayStart, lastDays, moveDay } from '../calc';
import { useData } from '../data';
import { isShake, mealsOf, together, ONLY_SOME, smallOf } from '../foods';
import { mealTimes } from '../reminders';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Fact, Grid, Head, Note, Section, Tile } from '../ui';
import type { Open } from '../../App';
import { inside } from './Meal';
import { clock, longDate, number } from './Today';

const grams = (name: string, value: number | undefined) => (value === undefined ? `${name} –` : `${name} ${number(value)} g`);
const fact = (value: number | undefined) => (value === undefined ? { value: '–' } : { value: number(value), unit: 'g' });

/** The seven days before today, the newest first. A tap opens one of them. */
export function EatenDays({ open }: { open: Open }) {
  const { food, today } = useData();
  return (
    <>
      <Section>WHAT YOU ATE</Section>
      <Grid>
        {lastDays(moveDay(today, -1), 7).reverse().map((day) => {
          const items = food.filter((item) => item.day === day);
          const name = dayStart(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
          return items.length ? (
            <Tile key={day} title={name} value={`${number(together(items).calories)} kcal · ${items.map(({ name }) => (name.length > 60 ? `${name.slice(0, 60).trimEnd()}…` : name)).join(', ')}`} onPress={() => open('eaten', day)} />
          ) : (
            <Tile key={day} title={name} value="Nothing logged" tint={color.off} />
          );
        })}
      </Grid>
    </>
  );
}

/** Everything that was eaten on one day, meal by meal */
export function Eaten({ day, close }: { day: string; close: () => void }) {
  const { food, settings } = useData();
  const items = food.filter((item) => item.day === day);
  const { calories, protein, carbs, fat, fibre } = together(items);
  const some = items.some((item) => item.protein === undefined || item.carbs === undefined || item.fat === undefined || item.fibre === undefined);
  const small = smallOf(together(items));
  const shakes = items.filter(isShake);
  const parts: { name: string; items: typeof items }[] = [...mealsOf(items, mealTimes(settings.reminders)), ...(shakes.length ? [{ name: 'protein shake', items: shakes }] : [])];
  return (
    <>
      <Head over={longDate(dayStart(day))} title="Food"><Button small title="Done" onPress={close} /></Head>
      <Grid>
        <Fact name="Eaten" tint={color.orange} value={number(calories)} unit="kcal" />
        <Fact name="Protein" tint={color.blue} {...fact(protein)} />
        <Fact name="Carbs" {...fact(carbs)} />
        <Fact name="Fat" {...fact(fat)} />
        <Fact name="Fibre" tint={color.green} {...fact(fibre)} />
        {small.map(({ key, name, value, unit }) => <Fact key={key} name={name} value={`≈${value}`} unit={unit} />)}
      </Grid>
      {small.length > 0 && items.some((item) => item.iron === undefined) && <Note>{ONLY_SOME}</Note>}
      {some && <Note>Some of it was logged without protein, carbs, fat or fibre, so there was more of them than this.</Note>}
      {parts.map(({ name, items }) => (
        <View key={name} style={styles.meal}>
          <Section>{name.toUpperCase()}</Section>
          {items.length > 1 && <Note>{inside(together(items))}</Note>}
          <Grid>
            {items.map((item) => (
              <Card key={item.id}>
                <Text style={styles.name}>{item.name}</Text>
                <View>
                  <Text style={styles.dim}>{number(item.calories)} kcal · {clock(item.time)}</Text>
                  <Text style={styles.dim}>{grams('Protein', item.protein)}</Text>
                  <Text style={styles.dim}>{grams('Carbs', item.carbs)}</Text>
                  <Text style={styles.dim}>{grams('Fat', item.fat)}</Text>
                  <Text style={styles.dim}>{grams('Fibre', item.fibre)}</Text>
                  {smallOf(item).map(({ key, name, value, unit }) => <Text key={key} style={styles.dim}>{name} ≈{value} {unit}</Text>)}
                </View>
              </Card>
            ))}
          </Grid>
        </View>
      ))}
      {items.length > 0 && <Note>Each meal is as you chose it. Without a choice it goes by the time it was logged, and by the times of your notifications.</Note>}
    </>
  );
}

const styles = StyleSheet.create({
  meal: { gap: 12 },
  name: { color: color.text, fontSize: 16, fontWeight: '600' },
  dim: { color: color.dim, fontSize: 13, fontWeight: '400', lineHeight: 18 },
});
