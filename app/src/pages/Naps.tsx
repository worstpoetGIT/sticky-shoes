import { StyleSheet, View } from 'react-native';
import { span } from '../activities';
import { heartIn, napsOf, useData } from '../data';
import { asleepIn, partsOf } from '../naps';
import { Text } from '../Text';
import { color } from '../theme';
import { Card, CardTitle, Note, Section } from '../ui';
import { clock } from './Today';

const times = (start: number, end: number) => `${clock(start * 1000)} to ${clock(end * 1000)}`;

/** Naps of one day, apart from the night: asleep and awake by turns, just as the watch gave it */
export function Naps({ day, night }: { day: string; night: boolean }) {
  const naps = napsOf(useData(), day);
  if (!naps.length) return null;
  return (
    <>
      <Section>{naps.length > 1 ? 'NAPS' : 'NAP'}</Section>
      {naps.map((nap) => {
        const heart = heartIn(day, nap.start, nap.end);
        const { length: woke } = nap.gaps;
        return (
          <Card key={nap.start} style={styles.card}>
            <View style={styles.between}>
              <CardTitle shape="sleep" tint={color.purple}>Nap</CardTitle>
              <Text style={styles.dim}>{times(nap.start, nap.end)}</Text>
            </View>
            <Text style={styles.big}>{span(asleepIn(nap))}<Text style={styles.dim}> asleep</Text></Text>
            <View style={styles.parts}>
              {partsOf(nap).map(({ start, end, awake }) => (
                <View key={start} style={styles.between} accessible>
                  <Text style={[styles.name, { color: awake ? color.orange : color.purple }]}>{awake ? 'Awake' : 'Asleep'}</Text>
                  <Text style={styles.time}>{times(start, end)}</Text>
                  <Text style={styles.long}>{span(Math.round((end - start) / 60))}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.dim}>
              {[woke ? `Woke up ${woke === 1 ? 'once' : `${woke} times`}` : 'Slept through', heart !== null && `heart rate ${heart} bpm on average`].filter(Boolean).join(' · ')}
            </Text>
          </Card>
        );
      })}
      <Note>Your watch gives no deep, light or REM sleep for a nap. It does not count towards your night, its goal or your averages.</Note>
      {night && <Section>NIGHT</Section>}
    </>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  parts: { gap: 7 },
  name: { width: 70, fontSize: 15, fontWeight: '600' },
  time: { flex: 1, color: color.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  long: { color: color.soft, fontSize: 15, fontWeight: '700' },
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
});
