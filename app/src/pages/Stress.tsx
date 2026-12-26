import { StyleSheet, View } from 'react-native';
import { average } from '../calc';
import { useData } from '../data';
import { Text } from '../Text';
import { color } from '../theme';
import { moodWord, stressWord } from '../training';
import { Button, Card, Fact, Grid, Head, Label, Note, Section, Status } from '../ui';
import { giveUpListening, measureStress, startStress, stopStress, useWatch } from '../watch';
import { atMinute, MOOD, STRESS } from './Today';

/** Turning the measuring of the watch on, and the scores of today */
export function Stress({ close }: { close: () => void }) {
  const data = useData();
  const { phase, message, rest } = useWatch();
  const free = phase === 'off';
  const scores = data.days[data.today]?.stress ?? [];
  const all = scores.map(([, score]) => score);
  const moods = data.days[data.today]?.moods ?? [];

  return (
    <>
      <Head title="Stress"><Button small title="Done" onPress={close} /></Head>
      {rest.going ? (
        <>
          <Status>{message}</Status>
          {rest.left !== null && (
            <Grid>
              <Fact name="Keep still for" value={String(rest.left)} unit="s" />
              <Fact name="Heart rate" tint={color.red} value={rest.rate === null ? '–' : String(rest.rate)} unit="bpm" />
            </Grid>
          )}
          <Note>Sit still, keep your arm on the table and do not talk.</Note>
          <Button title="Stop" onPress={giveUpListening} />
        </>
      ) : (
        <>
          {rest.message !== '' && <Status failed={rest.failed}>{rest.message}</Status>}
          {!free && <Status>Syncing first, one moment…</Status>}
          <Button strong title="Measure now" disabled={!free} onPress={measureStress} />
          <Note>Sit still for a minute. Our app works this score out itself from your heartbeats.</Note>
          <Section>ON YOUR WATCH</Section>
          <Grid>
            <Card>
              <Label>By itself</Label>
              <Text style={styles.big}>{rest.on ? 'On' : 'Off'}</Text>
              <Button small title={rest.on ? 'Set up again' : 'Turn on'} disabled={!free} onPress={startStress} />
              {rest.on && <Button small title="Turn off" disabled={!free} onPress={stopStress} />}
            </Card>
          </Grid>
          <Note>
            {rest.on
              ? 'Your watch measures by itself, about every half hour while you wear it. The scores come with every sync.'
              : 'Your watch first needs to know your heart at rest. Sit down, wear it snugly, and keep still for one minute.'}
          </Note>
        </>
      )}
      <Section>{moods.length > 0 ? 'STRESS TODAY' : 'TODAY'}</Section>
      {all.length > 0 ? (
        <Grid>
          <Fact name="Average" value={String(average(all))} />
          <Fact name="Lowest to highest" value={`${Math.min(...all)} – ${Math.max(...all)}`} />
          <Card style={styles.whole}>
            <Label>Scores</Label>
            {[...scores].reverse().map(([minute, score, own]) => (
              <View key={minute} style={styles.between}>
                <Text style={styles.dim}>{atMinute(minute)}{own ? ' · by you' : ''}</Text>
                <Text style={[styles.word, { color: STRESS[stressWord(score)] }]}>{score} {stressWord(score)}</Text>
              </View>
            ))}
          </Card>
        </Grid>
      ) : (
        <Note>No scores yet today.</Note>
      )}
      <Note>The scores come from the time between your heartbeats: 1–29 relaxed, 30–59 normal, 60–79 medium, 80–99 high.</Note>
      {moods.length > 0 && (
        <>
          <Section>MOOD TODAY</Section>
          <Card style={styles.whole}>
            {[...moods].reverse().map(([minute, state]) => {
              const word = moodWord(state);
              return (
                <View key={minute} style={styles.between}>
                  <Text style={styles.dim}>{atMinute(minute)}</Text>
                  <Text style={[styles.word, word !== null && { color: MOOD[word] }]}>{word ?? 'Not known'}</Text>
                </View>
              );
            })}
          </Card>
          <Note>From the Emotional wellbeing app on your watch. This is your mood, not a stress score.</Note>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  whole: { width: '100%' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  big: { color: color.text, fontSize: 24, fontWeight: '700' },
  dim: { color: color.dim, fontSize: 14 },
  word: { color: color.dim, fontSize: 14, fontWeight: '700' },
});
