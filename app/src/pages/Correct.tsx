import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dayStart, moveDay } from '../calc';
import { correctDay, useData, hasWatch } from '../data';
import { HEADING } from '../letters';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Grid, Head, Label, Note, NumberField, Section, Touch } from '../ui';
import { byPhone } from '../trio';
import { longDate } from './Today';

const NUMBERS = [
  { key: 'calories', name: 'Move, kcal', tint: color.red, most: 20_000 },
  { key: 'exercise', name: 'Exercise, min', tint: color.leaf, most: 1440 },
  { key: 'stand', name: 'Stand, hours', tint: color.blue, most: 24 },
  { key: 'steps', name: 'Steps', tint: color.green, most: 200_000 },
  { key: 'distance', name: 'Distance, metres', tint: color.orange, most: 300_000 },
] as const;
const GOALS = [
  { key: 'move', name: 'Move, kcal', tint: color.red, most: 5000 },
  { key: 'exercise', name: 'Exercise, min', tint: color.leaf, most: 600 },
  { key: 'stand', name: 'Stand, hours', tint: color.blue, most: 24 },
  { key: 'steps', name: 'Steps', tint: color.green, most: 99_999 },
] as const;

/** For a day the watch did not hand over, or not all of it: the numbers as another app shows them */
export function Correct({ day: first, close }: { day?: string; close: () => void }) {
  const { days, today, settings } = useData();
  // Nobody stands by the phone, and there is no ring for moving, see trio.ts
  const phone = byPhone(settings);
  const yesterday = moveDay(today, -1);
  const [day, setDay] = useState(first && first < today ? first : yesterday);
  const own = days[day];
  const arrow = (sign: string, name: string, by: number, disabled = false) => (
    <Touch name={name} disabled={disabled} onPress={() => setDay(moveDay(day, by))} style={styles.arrow}>
      <Text style={styles.sign}>{sign}</Text>
    </Touch>
  );
  return (
    <>
      <Head title="Correct a day"><Button small title="Done" onPress={close} /></Head>
      <View style={styles.between}>
        {arrow('‹', 'The day before', -1)}
        <Text style={styles.title}>{longDate(dayStart(day))}</Text>
        {arrow('›', 'The day after', 1, day >= yesterday)}
      </View>
      <Note>{own?.corrected ? 'You entered this day yourself.' : own?.steps == null ? 'Nothing is known about this day.' : `These are the numbers from your ${hasWatch() ? 'watch' : 'phone'}.`} Tap a number to change it.</Note>
      <Grid>
        {NUMBERS.filter(({ key }) => !phone || key !== 'stand').map(({ key, name, tint, most }) => (
          <Card key={`${day} ${key}`}>
            <Text style={[styles.name, { color: tint }]}>{phone && key === 'calories' ? 'Calories' : name}</Text>
            <NumberField value={own?.[key] ?? 0} most={most} onDone={(value) => correctDay(day, { [key]: value })} style={styles.number} />
          </Card>
        ))}
      </Grid>
      <Section>GOALS OF THAT DAY</Section>
      <Grid>
        {GOALS.filter(({ key }) => !phone || key === 'exercise' || key === 'steps').map(({ key, name, most }) => (
          <Card key={`${day} ${key}`}>
            <Label>{name}</Label>
            <NumberField value={own?.goals[key] ?? 0} most={most} onDone={(value) => correctDay(day, {}, { [key]: value })} />
          </Card>
        ))}
      </Grid>
      <Note>What you enter here stays: a later sync does not replace it.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 52, height: 44, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 30, lineHeight: 34, fontWeight: '600' },
  title: { color: color.text, fontFamily: HEADING, fontSize: 17 },
  name: { fontSize: 14, fontWeight: '600' },
  number: { fontSize: 24, fontWeight: '700' },
});
