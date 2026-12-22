import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayStart, lastDays } from '../calc';
import { useData } from '../data';
import { streaksOf, type Streak } from '../streaks';
import { color } from '../theme';
import { Button, Card, CardTitle, Grid, Head, Note, Section, Touch } from '../ui';
import type { Open } from '../../App';

const GOALS = ['steps', 'water', 'move', 'exercise', 'stand', 'sleep'];
const inDays = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`;

function One({ streak: { name, shape, tint, now, best, today, week }, letters }: { streak: Streak; letters: string[] }) {
  return (
    <Card style={styles.tile}>
      <CardTitle shape={shape} tint={tint}>{name}</CardTitle>
      <View>
        <Text style={[styles.big, !now && styles.none]}>{now}<Text style={styles.small}> {now === 1 ? 'day' : 'days'}</Text></Text>
        <Text style={styles.small}>{today ? 'Done today' : now ? 'Not yet today' : 'Starts with today'} · best {best}</Text>
      </View>
      <View style={styles.week} accessible accessibilityLabel={`${week.filter(Boolean).length} of the last 7 days`}>
        {week.map((done, index) => (
          <View key={index} style={[styles.day, done && { backgroundColor: tint }]}>
            <Text style={[styles.letter, done && styles.done]}>{letters[index]}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Days in a row, for every goal and every kind of workout */
export function Streaks({ close }: { close: () => void }) {
  const data = useData();
  const all = useMemo(() => streaksOf(data), [data]);
  const letters = lastDays(data.today, 7).map((id) => dayStart(id).toLocaleDateString('en', { weekday: 'narrow' }));
  const show = (goal: boolean) =>
    all.filter(({ id }) => GOALS.includes(id) === goal).map((streak) => <One key={streak.id} streak={streak} letters={letters} />);
  return (
    <>
      <Head title="Streaks"><Button small title="Done" onPress={close} /></Head>
      <Section>GOALS</Section>
      <Grid>{show(true)}</Grid>
      <Section>WORKOUTS</Section>
      <Grid>{show(false)}</Grid>
      <Note>A goal counts on the days you reach it, a workout from 5 minutes. A day the watch has not handed over yet does not break a streak.</Note>
    </>
  );
}

/** The three on the Today page */
export function StreakCard({ open }: { open: Open }) {
  const data = useData();
  const all = useMemo(() => streaksOf(data), [data]);
  return (
    <Touch name="Streaks" radius={22} onPress={() => open('streaks')} style={styles.card}>
      <CardTitle shape="flame" tint={color.orange}>Streaks</CardTitle>
      <View style={styles.row}>
        {all.filter(({ id }) => ['workouts', 'steps', 'water'].includes(id)).map(({ id, name, tint, now, today }) => (
          <View key={id} accessible accessibilityLabel={`${name}: ${inDays(now)} in a row`}>
            <Text style={[styles.big, !now && styles.none]}>{now}<Text style={styles.small}> {now === 1 ? 'day' : 'days'}</Text></Text>
            <Text style={[styles.small, today && { color: tint }]}>{name}</Text>
          </View>
        ))}
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  tile: { flexGrow: 1, flexBasis: '45%', minHeight: 142, justifyContent: 'space-between' },
  card: { backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  none: { color: color.off },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1c1c1e' },
  letter: { color: color.dim, fontSize: 10, fontWeight: '700' },
  done: { color: '#000000' },
});
