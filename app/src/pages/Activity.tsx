import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES, span } from '../activities';
import { dayStart } from '../calc';
import { addActivity, remove, useData } from '../data';
import { Icon } from '../icons';
import { color } from '../theme';
import { Button, Card, Field, Grid, Head, Label, Note, Section, Touch } from '../ui';

/** Add an activity by hand, or look at the ones of one type */
export function Activity({ type, close }: { type?: string; close: () => void }) {
  const { activity } = useData();
  const [chosen, setChosen] = useState(type);
  const [typed, setTyped] = useState({ minutes: '', km: '', calories: '' });
  if (!chosen)
    return (
      <>
        <Head title="Activity"><Button small title="Done" onPress={close} /></Head>
        <Grid>
          {Object.entries(ACTIVITIES).map(([id, { name, shape, tint }]) => (
            <Touch key={id} radius={22} onPress={() => setChosen(id)} style={styles.type}>
              <Icon shape={shape} tint={tint} />
              <Text style={styles.name}>{name}</Text>
            </Touch>
          ))}
        </Grid>
      </>
    );

  const { name, km } = ACTIVITIES[chosen];
  const past = activity.filter((item) => item.type === chosen).reverse();
  const field = (key: keyof typeof typed, label: string, decimal = false) => (
    <Card style={styles.field}>
      <Label>{label}</Label>
      <Field
        value={typed[key]}
        onChangeText={(text) => setTyped({ ...typed, [key]: text.replace(',', '.').replace(decimal ? /[^\d.]/g : /\D/g, '') })}
        placeholder="0"
        maxLength={6}
        keyboardType={decimal ? 'decimal-pad' : 'number-pad'}
        style={styles.big}
      />
    </Card>
  );
  const save = () => {
    addActivity({ type: chosen, minutes: Number(typed.minutes), km: km ? Number(typed.km) || 0 : 0, calories: Number(typed.calories) });
    close();
  };
  return (
    <>
      <Head over="Activity" title={name}><Button small title="Done" onPress={close} /></Head>
      <View style={styles.fields}>
        {field('minutes', 'Minutes')}
        {km && field('km', 'Kilometres', true)}
        {field('calories', 'Calories')}
      </View>
      <Button strong title="Save for today" onPress={save} disabled={!Number(typed.minutes)} />
      {past.length > 0 && (
        <>
          <Section>EARLIER</Section>
          <Grid>
            {past.slice(0, 50).map((item) => (
              <Touch
                key={item.id}
                radius={22}
                style={styles.entry}
                onPress={() =>
                  Alert.alert('Delete this activity?', undefined, [
                    { text: 'Delete', style: 'destructive', onPress: () => remove('activity', item.id) },
                    { text: 'Cancel', style: 'cancel' },
                  ])
                }
              >
                <Text style={styles.name}>{item.km ? `${item.km} km · ` : ''}{span(item.minutes)}</Text>
                <Text style={styles.dim}>
                  {dayStart(item.day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}
                  {item.calories ? ` · ${item.calories} kcal` : ''}
                </Text>
              </Touch>
            ))}
          </Grid>
        </>
      )}
      <Note>Workouts you start on the watch are not read yet. Until then you can add them here.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  type: { flexGrow: 1, flexBasis: '45%', flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: color.card, borderRadius: 22, padding: 15 },
  name: { color: color.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  fields: { flexDirection: 'row', gap: 10 },
  field: { flex: 1 },
  big: { fontSize: 25, fontWeight: '700', paddingVertical: 2 },
  entry: { flexGrow: 1, flexBasis: '45%', backgroundColor: color.card, borderRadius: 22, padding: 14 },
  dim: { color: color.dim, fontSize: 13 },
});
