import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { caloriesIn, findFood, proteinIn, type Dish, type Eaten } from '../foods';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Field, Grid, Label, Tile } from '../ui';

const digits = (text: string) => text.replace(/\D/g, '');

/** One food with its calories and protein. Out of the list both fill in by themselves. */
export function FoodForm({ old, button, ask = 'What did you eat?', onSave, onCancel }: { old?: Eaten; button: string; ask?: string; onSave: (item: Eaten) => void; onCancel?: () => void }) {
  const [name, setName] = useState(old?.name ?? '');
  const [calories, setCalories] = useState(old ? String(old.calories) : '');
  const [protein, setProtein] = useState(old?.protein === undefined ? '' : String(old.protein));
  const [dish, setDish] = useState<Dish>();
  const [grams, setGrams] = useState('');

  const weigh = (item: Dish, typed: string) => {
    setGrams(typed);
    setCalories(typed ? String(caloriesIn(item, Number(typed))) : '');
    setProtein(typed ? String(proteinIn(item, Number(typed))) : '');
  };
  const choose = (item: Dish) => {
    setDish(item);
    setName(item.name);
    weigh(item, String(item.grams));
  };
  const save = () => {
    onSave({ name: dish && Number(grams) ? `${name.trim()}, ${grams} g` : name.trim(), calories: Number(calories), ...(protein && { protein: Number(protein) }) });
    setName('');
    setCalories('');
    setProtein('');
    setDish(undefined);
  };

  return (
    <>
      <Grid>
        <Card>
          <Label>{ask}</Label>
          <Field
            autoFocus={!!old}
            value={name}
            onChangeText={(text) => {
              setName(text);
              setDish(undefined);
            }}
            placeholder="Chicken, rice…"
            maxLength={60}
          />
        </Card>
        {dish && (
          <Card>
            <Label>Grams</Label>
            <Field value={grams} onChangeText={(text) => weigh(dish, digits(text))} placeholder="0 g" keyboardType="number-pad" maxLength={4} selectTextOnFocus />
            <Text style={styles.dim}>{dish.portion}: about {dish.grams} g</Text>
          </Card>
        )}
        <Card>
          <Label>Calories</Label>
          <Field value={calories} onChangeText={(text) => setCalories(digits(text))} placeholder="0 kcal" keyboardType="number-pad" maxLength={5} />
          {dish && <Text style={styles.dim}>{dish.kcal} in 100 g</Text>}
        </Card>
        <Card>
          <Label>Protein, g</Label>
          <Field value={protein} onChangeText={(text) => setProtein(digits(text))} placeholder="if you know it" keyboardType="number-pad" maxLength={4} />
          {dish && <Text style={styles.dim}>{dish.protein} g in 100 g</Text>}
        </Card>
        {!dish && !old && findFood(name).map((item) => (
          <Tile
            key={item.name}
            title={item.name}
            value={`${item.portion}, ${caloriesIn(item, item.grams)} kcal, ${proteinIn(item, item.grams)} g protein`}
            onPress={() => choose(item)}
          />
        ))}
      </Grid>
      <Button strong title={button} onPress={save} disabled={!name.trim() || !calories} />
      {onCancel && <Button small title="Cancel" onPress={onCancel} />}
    </>
  );
}

const styles = StyleSheet.create({
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
});
