import { memo, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { dayStart } from '../calc';
import { addActivity, routeOf, useData, type Activity as Done, hasWatch } from '../data';
import { Icon } from '../icons';
import { canPlan } from '../places';
import { RouteSmall } from '../Route';
import { duration, tempoOf } from '../route';
import { begin, useSession } from '../session';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Field, Grid, HALF, Head, Label, Note, Section, Touch } from '../ui';
import type { Open } from '../../App';
import { fastestAt } from '../air/past';
import { skyWord } from '../sky';
import { bpm, number } from './Today';

const Entry = memo(({ item, open }: { item: Done & { id: string }; open: Open }) => {
  const { shape, tint, tempo } = ACTIVITIES[item.type];
  const pace = tempoOf(tempo, [item]);
  const path = useMemo(() => routeOf(item.id), [item]);
  const time = duration(item.seconds ?? item.minutes * 60);
  return (
    <Touch radius={22} style={styles.entry} onPress={() => open('session', item.id)}>
      {path.length > 1 ? <RouteSmall points={path} size={74} tint={tint} /> : <Icon shape={shape} tint={tint} size={34} />}
      <View>
        <Text style={styles.main}>{item.km ? `${item.km.toFixed(2)} km` : time}</Text>
        {pace !== '' && <Text style={styles.pace}>{pace}</Text>}
        <Text style={styles.dim}>{dayStart(item.day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}{item.km ? ` · ${time}` : ''}</Text>
        {!!item.steps && <Text style={styles.dim}>{number(item.steps)} steps</Text>}
        {item.weather && <Text style={styles.dim}>{`${Math.round(item.weather.temperature)}°, ${skyWord(item.weather.code).toLowerCase()}`.replace('-', '−')}</Text>}
        <Text style={styles.dim}>{[item.calories && `${item.calories} kcal`, item.heart && bpm(item.heart)].filter(Boolean).join(' · ')}</Text>
      </View>
    </Touch>
  );
});

/** Start an activity, add one by hand, or look at the ones of one type */
export function Activity({ type, open, close }: { type?: string; open: Open; close: () => void }) {
  const { activity } = useData();
  const session = useSession();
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

  const { name, km, outdoor } = ACTIVITIES[chosen];
  const past = activity.filter((item) => item.type === chosen).reverse();
  const best = km && outdoor ? fastestAt(past) : null;
  const field = (key: keyof typeof typed, label: string, decimal = false) => (
    <Card>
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
      <Button
        strong
        title={session ? 'Show the running session' : `Start ${name.toLowerCase()}`}
        onPress={() => {
          if (session) return open('running');
          if (outdoor && canPlan(chosen)) return open('plan', chosen);
          begin(chosen);
          open('running');
        }}
      />
      {chosen === 'strength' && <Button title="Log your sets" onPress={() => open('lifts')} />}
      {best && (
        <Card style={styles.whole}>
          <Text style={styles.name}>{`You are fastest at ${best.from} to ${best.to}°`.replace(/-/g, '−')}</Text>
          <Text style={styles.dim}>{`${duration(Math.round(best.pace))} /km in ${best.count} of them, usually ${duration(Math.round(best.usual))} /km`}</Text>
        </Card>
      )}
      <Grid>{past.slice(0, 50).map((item) => <Entry key={item.id} item={item} open={open} />)}</Grid>
      <Section>ADD ONE BY HAND</Section>
      <Grid>
        {field('minutes', 'Minutes')}
        {km && field('km', 'Kilometres', true)}
        {field('calories', 'Calories')}
      </Grid>
      <Button strong title="Save for today" onPress={save} disabled={!Number(typed.minutes)} />
      {hasWatch() && <Note>Workouts you start on the watch come in by themselves at the next sync.</Note>}
    </>
  );
}

const styles = StyleSheet.create({
  type: { ...HALF, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: color.card, borderRadius: 22, padding: 15 },
  name: { color: color.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  whole: { width: '100%', gap: 3 },
  big: { fontSize: 25, fontWeight: '700', paddingVertical: 2 },
  entry: { ...HALF, justifyContent: 'space-between', gap: 10, backgroundColor: color.card, borderRadius: 22, padding: 14 },
  main: { color: color.text, fontSize: 21, fontWeight: '700' },
  pace: { color: color.soft, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  dim: { color: color.dim, fontSize: 13 },
});
