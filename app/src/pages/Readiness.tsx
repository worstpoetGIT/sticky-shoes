import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useData } from '../data';
import { readinessOf, SETTLED, type Part } from '../readiness';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Fact, Grid, HALF, Head, Note, Touch } from '../ui';
import type { Open } from '../../App';

const LEVELS = { good: color.green, fair: color.orange, low: color.red };
const amount = ({ value, unit }: Part) => (unit === 'min' ? `${value < 30 ? 0 : Math.round(value / 60)} h` : `${value} ${unit}`.trim());
const missing = (ready: ReturnType<typeof readinessOf>) =>
  ready.is === 'no night'
    ? 'Needs last night’s sleep from the watch.'
    : ready.is === 'learning'
      ? `Needs ${ready.missing} more ${ready.missing === 1 ? 'night' : 'nights'} to know what is usual for you.`
      : '';

/** How rested the body is this morning. A tap shows how it is worked out. */
export function ReadinessCard({ open }: { open: Open }) {
  const data = useData();
  const ready = useMemo(() => readinessOf(data), [data]);
  const tint = ready.is === 'ready' ? LEVELS[ready.level] : color.green;
  return (
    <Touch name={ready.is === 'ready' ? `Recovery score ${ready.score} of 100. ${ready.word}` : 'Recovery score'} radius={22} onPress={() => open('readiness')} style={styles.card}>
      <CardTitle shape="bolt" tint={tint}>Recovery score</CardTitle>
      {ready.is === 'ready' ? (
        <>
          <View>
            <Text style={[styles.score, { color: tint }]}>{ready.score}</Text>
            <Text style={styles.word}>{ready.word}</Text>
          </View>
          <View>
            {ready.parts.map((part) => (
              <View key={part.name} style={styles.between}>
                <Text style={styles.small}>{part.name}</Text>
                <Text style={styles.value}>{amount(part)}</Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <Text style={styles.small}>{missing(ready)}</Text>
      )}
    </Touch>
  );
}

export function Readiness({ close }: { close: () => void }) {
  const data = useData();
  const ready = useMemo(() => readinessOf(data), [data]);
  return (
    <>
      <Head title="Recovery score"><Button small title="Done" onPress={close} /></Head>
      {ready.is !== 'ready' ? (
        <Note>{missing(ready)}</Note>
      ) : (
        <>
          <Grid>
            <Card>
              <Text style={[styles.score, { color: LEVELS[ready.level] }]}>{ready.score}</Text>
              <Text style={styles.word}>{ready.word}</Text>
            </Card>
            {ready.parts.map((part) => (
              <Fact
                key={part.name}
                name={part.name}
                value={amount(part)}
                under={`${part.usual === null ? '' : `usually ${part.usual}\n`}${part.points} of 100 points\ncounts for ${part.share}%`}
              />
            ))}
          </Grid>
          <Note>HRV and heart rate are from your sleep, against your last {ready.nights} nights. As usual gives 75 points. A higher HRV and a lower heart rate give more.</Note>
          <Note>Rest left is what your watch said your workouts still needed when you woke up. None gives 100 points, and every hour takes off 2.5.</Note>
          <Note>85 and more: ready for a hard day. From 70: a normal day. From 55: keep it moderate. Below: take it easy. It stays the same all day.</Note>
          {ready.nights < SETTLED && <Note>Still learning what is usual for you: {ready.nights} of {SETTLED} nights.</Note>}
        </>
      )}
      <Note>An estimate made by our app, not by Huawei, and not medical advice.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  card: { ...HALF, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  score: { fontSize: 52, lineHeight: 58, fontWeight: '800' },
  word: { color: color.soft, fontSize: 15, fontWeight: '700' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 21 },
  small: { color: color.dim, fontSize: 13 },
  value: { color: color.soft, fontSize: 13, fontWeight: '700' },
});
