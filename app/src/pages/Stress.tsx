import { StyleSheet, Text, View } from 'react-native';
import { average } from '../calc';
import { useData } from '../data';
import { color } from '../theme';
import { stressWord } from '../training';
import { Button, Card, Head, Label, Note, Section } from '../ui';
import { giveUpListening, startStress, stopStress, useWatch } from '../watch';
import { atMinute, STRESS } from './Today';

/** Turning the measuring of the watch on, and the scores of today */
export function Stress({ close }: { close: () => void }) {
  const data = useData();
  const { phase, message, rest } = useWatch();
  const free = phase === 'off';
  const scores = data.days[data.today]?.stress ?? [];
  const all = scores.map(([, score]) => score);

  return (
    <>
      <Head title="Stress"><Button small title="Done" onPress={close} /></Head>
      {rest.going ? (
        <Card>
          <Text style={styles.big}>{message}</Text>
          {rest.left !== null && (
            <View style={styles.between}>
              <Text style={styles.count}>{rest.left}<Text style={styles.dim}> s</Text></Text>
              {rest.rate !== null && <Text style={styles.count}>{rest.rate}<Text style={styles.dim}> bpm</Text></Text>}
            </View>
          )}
          <Label>Sit still, keep your arm on the table and do not talk.</Label>
          <Button title="Stop" onPress={giveUpListening} />
        </Card>
      ) : rest.message !== '' && (
        <Card><Text style={[styles.big, rest.failed && { color: color.red }]}>{rest.message}</Text></Card>
      )}
      {!free && !rest.going && <Card><Text style={styles.big}>Syncing first, one moment…</Text></Card>}
      {!rest.going && (
        <>
          <Section>ON YOUR WATCH</Section>
          <Card>
            <Text style={styles.big}>{rest.on ? 'Measuring is on' : 'Measuring is off'}</Text>
            <Label>
              {rest.on
                ? 'Your watch measures by itself, about every half hour while you wear it. The scores come with every sync.'
                : 'Your watch first needs to know your heart at rest. Sit down, wear it snugly, and keep still for one minute.'}
            </Label>
            <Button strong={!rest.on} title={rest.on ? 'Set up again' : 'Start the minute'} disabled={!free} onPress={startStress} />
            {rest.on && <Button title="Turn off" disabled={!free} onPress={stopStress} />}
          </Card>
        </>
      )}
      <Section>TODAY</Section>
      <Card>
        {all.length > 0 && <Text style={styles.big}>Average {average(all)}<Text style={styles.dim}>  from {Math.min(...all)} to {Math.max(...all)}</Text></Text>}
        {[...scores].reverse().map(([minute, score]) => (
          <View key={minute} style={styles.between}>
            <Text style={styles.dim}>{atMinute(minute)}</Text>
            <Text style={[styles.word, { color: STRESS[stressWord(score)] }]}>{score} · {stressWord(score)}</Text>
          </View>
        ))}
        {all.length === 0 && <Label>No scores yet today.</Label>}
      </Card>
      <Note>The scores are made by your watch from the time between your heartbeats: 1–29 relaxed, 30–59 normal, 60–79 medium, 80–99 high.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  big: { color: color.text, fontSize: 18, fontWeight: '700' },
  count: { color: color.text, fontSize: 44, fontWeight: '800' },
  dim: { color: color.dim, fontSize: 15, fontWeight: '400' },
  word: { fontSize: 15, fontWeight: '700' },
});
