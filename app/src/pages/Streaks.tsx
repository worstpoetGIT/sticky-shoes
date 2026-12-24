import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { dayStart, lastDays } from '../calc';
import { cardsOf } from '../cards';
import { useData, type Data } from '../data';
import { streaksOf, type Streak } from '../streaks';
import { color } from '../theme';
import { Button, Card, CardTitle, Grid, HALF, Head, Note, Section, Touch } from '../ui';
import type { Open } from '../../App';

/** The ones on the page, in their order */
function chosen(data: Data) {
  const all = new Map(streaksOf(data).map((streak) => [streak.id, streak]));
  const [goals, workouts] = (['goalStreaks', 'workoutStreaks'] as const).map((list) => cardsOf(data, list, [...all.keys()]).map((id) => all.get(id)!));
  return { goals, workouts };
}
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
export function Streaks({ open, close }: { open: Open; close: () => void }) {
  const data = useData();
  const { goals, workouts } = useMemo(() => chosen(data), [data]);
  const letters = lastDays(data.today, 7).map((id) => dayStart(id).toLocaleDateString('en', { weekday: 'narrow' }));
  const show = (title: string, streaks: Streak[]) => streaks.length > 0 && (
    <>
      <Section>{title}</Section>
      <Grid>{streaks.map((streak) => <One key={streak.id} streak={streak} letters={letters} />)}</Grid>
    </>
  );
  return (
    <>
      <Head title="Streaks">
        <View style={styles.buttons}>
          <Button small title="Edit" onPress={() => open('arrange', 'streaks')} />
          <Button small title="Done" onPress={close} />
        </View>
      </Head>
      {show('GOALS', goals)}
      {show('WORKOUTS', workouts)}
      {!goals.length && !workouts.length && <Note>No streaks here. Tap Edit to add some again.</Note>}
      <Note>A goal counts on the days you reach it, a workout from 5 minutes. A day the watch has not handed over yet does not break a streak.</Note>
    </>
  );
}

/** The three on the Today page: these, and when one was taken off, the next one in its place */
const FIRST = ['workouts', 'steps', 'water'];

export function StreakCard({ open }: { open: Open }) {
  const data = useData();
  const three = useMemo(() => {
    const { goals, workouts } = chosen(data);
    const all = [...goals, ...workouts];
    const first = FIRST.flatMap((id) => all.filter((streak) => streak.id === id));
    return [...first, ...all.filter((streak) => !first.includes(streak))].slice(0, 3);
  }, [data]);
  return (
    <Touch name="Streaks" radius={22} onPress={() => open('streaks')} style={styles.card}>
      <CardTitle shape="flame" tint={color.orange}>Streaks</CardTitle>
      <View style={styles.three}>
        {!three.length && <Text style={styles.small}>None chosen</Text>}
        {three.map(({ id, name, tint, now, today }) => (
          <View key={id} style={styles.row} accessible accessibilityLabel={`${name}: ${inDays(now)} in a row`}>
            <Text numberOfLines={1} style={[styles.small, styles.name, today && { color: tint }]}>{name}</Text>
            <Text style={[styles.count, !now && styles.none]}>{now}<Text style={styles.small}> {now === 1 ? 'day' : 'days'}</Text></Text>
          </View>
        ))}
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 4 },
  tile: { minHeight: 142, justifyContent: 'space-between' },
  card: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  three: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  name: { flexShrink: 1 },
  count: { color: color.text, fontSize: 21, fontWeight: '700' },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  none: { color: color.off },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1c1c1e' },
  letter: { color: color.dim, fontSize: 10, fontWeight: '700' },
  done: { color: '#000000' },
});
