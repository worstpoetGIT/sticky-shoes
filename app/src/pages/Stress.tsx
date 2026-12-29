import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dayId, dayStart, moveDay } from '../calc';
import { useData } from '../data';
import { Text } from '../Text';
import { color } from '../theme';
import { mondayOf } from '../learn';
import { atTime, lastByItself, summaryOf, thanBefore, type Moment, type Summary } from '../stress';
import { moodWord, stressWord } from '../training';
import { Button, Card, Choice, Fact, Grid, Head, Label, Note, Section, Status, Touch } from '../ui';
import { giveUpListening, measureStress, startStress, stopStress, useWatch, wantsStress } from '../watch';
import { atMinute, longDate, MOOD, STRESS } from './Today';

const VIEWS = ['Day', 'Week', 'Month'] as const;
type View_ = (typeof VIEWS)[number];
const short = (day: string) => dayStart(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
/** A day in the one that is so many back */
function dayIn(view: View_, today: string, back: number) {
  if (view !== 'Month') return moveDay(today, -back * (view === 'Day' ? 1 : 7));
  const date = dayStart(today);
  return dayId(new Date(date.getFullYear(), date.getMonth() - back, 1));
}
function called(view: View_, day: string) {
  if (view === 'Day') return longDate(dayStart(day));
  if (view === 'Month') return dayStart(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  return `${short(mondayOf(day))} – ${short(moveDay(mondayOf(day), 6))}`;
}
const when = ({ day, minute }: Moment, view: View_) => (view === 'Day' ? `at ${atTime(minute)}` : `${dayStart(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', ...(view === 'Month' && { month: 'short' }) })}, ${atTime(minute)}`);

const TITLES = { Day: 'Hardest part of the day', Week: 'Day by day', Month: 'Which weekdays' };
/** One report in plain words: no list of single scores */
function Report({ found, view }: { found: Summary; view: View_ }) {
  const { average, word, high, low, shares, parts, hardest, days } = found;
  const than = thanBefore(found);
  return (
    <>
      <Card style={[styles.whole, styles.roomy]}>
        <View accessible>
          <Text style={[styles.score, { color: STRESS[word] }]}>{average}<Text style={styles.scoreWord}> {word}</Text></Text>
          <Text style={styles.dim}>on average{view === 'Day' ? '' : `, from ${days} ${days === 1 ? 'day' : 'days'}`}</Text>
          {than !== '' && <Text style={styles.said}>{than}</Text>}
        </View>
        <View accessible accessibilityLabel={shares.map(({ word, part }) => `${word} ${part}%`).join(', ')} style={styles.gap}>
          <View style={styles.shares}>{shares.map(({ word, part }) => part > 0 && <View key={word} style={{ flex: part, backgroundColor: STRESS[word] }} />)}</View>
          <View style={styles.between}>
            {shares.map(({ word, part }) => (
              <View key={word}>
                <Text style={[styles.word, { color: part ? STRESS[word] : color.off }]}>{part}%</Text>
                <Text style={styles.little}>{word}</Text>
              </View>
            ))}
          </View>
        </View>
      </Card>
      <Grid>
        <Fact name="Highest" tint={STRESS[stressWord(high.score)]} value={String(high.score)} under={when(high, view)} />
        <Fact name="Lowest" tint={STRESS[stressWord(low.score)]} value={String(low.score)} under={when(low, view)} />
      </Grid>
      {parts.length > 1 && (
        <Card style={[styles.whole, styles.gap]}>
          <Label>{TITLES[view]}</Label>
          {parts.map(({ name, score }) => (
            <View key={name} style={styles.between} accessible>
              <Text style={[styles.part, name === hardest?.name && styles.hardest]}>{name}</Text>
              <View style={styles.bar}><View style={[styles.full, { width: `${score}%`, backgroundColor: STRESS[stressWord(score)] }]} /></View>
              <Text style={[styles.word, { color: STRESS[stressWord(score)] }]}>{score}</Text>
            </View>
          ))}
        </Card>
      )}
      {found.with.length > 0 && (
        <Card style={[styles.whole, styles.gap]}>
          <Label>What went with it</Label>
          {found.with.map((line) => <Text key={line} style={styles.said}>{line}</Text>)}
          <Text style={styles.little}>Seen together, which does not mean that one makes the other.</Text>
        </Card>
      )}
    </>
  );
}

/** The report of a day, a week or a month, and turning the measuring of the watch on. `first`: what the notification was about. */
export function Stress({ first, close }: { first?: string; close: () => void }) {
  const data = useData();
  const { phase, message, rest } = useWatch();
  const free = phase === 'off';
  const [view, setView] = useState<View_>(VIEWS.find((one) => one === first) ?? 'Day');
  // The notification on Monday is about the week that is over
  const [back, setBack] = useState(first === 'Week' ? 1 : 0);
  const shown = dayIn(view, data.today, back);
  const found = summaryOf(data, view.toLowerCase() as 'day', shown);
  const moods = data.days[data.today]?.moods ?? [];
  const last = lastByItself(data);
  const wanted = wantsStress();
  /** Only a score of the last three hours says that it measures: the watch itself never confirms it */
  const measures = wanted && !!last && dayStart(last.day).getTime() + last.minute * 60_000 > Date.now() - 3 * 3_600_000;

  return (
    <>
      <Head title="Stress"><Button small title="Done" onPress={close} /></Head>
      <Choice options={VIEWS} chosen={view} onChoose={(next) => { setView(next); setBack(0); }} />
      <View style={styles.between}>
        <Touch name="Earlier" radius={18} onPress={() => setBack(back + 1)} style={styles.step}><Text style={styles.sign}>‹</Text></Touch>
        <Text style={styles.when}>{called(view, shown)}</Text>
        <Touch name="Later" radius={18} disabled={back === 0} onPress={() => setBack(back - 1)} style={styles.step}><Text style={styles.sign}>›</Text></Touch>
      </View>
      {found ? <Report found={found} view={view} /> : <Note>{view === 'Day' ? 'Not enough scores on this day. It takes three while you are awake.' : 'Not enough scores yet.'}</Note>}
      <Note>1–29 is relaxed, 30–59 normal, 60–79 medium and 80–99 high. Only while you were awake. The report comes every evening, the week on Monday and the month on its last evening.</Note>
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
              <Text style={styles.big}>{measures ? 'On' : wanted ? 'Waiting' : 'Off'}</Text>
              <Button small title={wanted ? 'Set up again' : 'Turn on'} disabled={!free} onPress={startStress} />
              {wanted && <Button small title="Turn off" disabled={!free} onPress={stopStress} />}
            </Card>
          </Grid>
          <Note>
            {measures
              ? 'Your watch measures by itself, about every half hour while you wear it. The scores come with every sync.'
              : wanted
                ? `Waiting for the next score that your watch takes by itself. ${last ? `The last one was on ${dayStart(last.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} at ${atMinute(last.minute)}. ` : ''}A watch forgets this when it is restarted, so our app tells it again every hour until a score comes.`
                : 'Your watch first needs to know your heart at rest. Sit down, wear it snugly, and keep still for one minute.'}
          </Note>
        </>
      )}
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
  roomy: { padding: 16, gap: 16 },
  gap: { gap: 10 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  big: { color: color.text, fontSize: 24, fontWeight: '700' },
  score: { fontSize: 44, lineHeight: 52, fontWeight: '700', fontVariant: ['tabular-nums'] },
  scoreWord: { fontSize: 22 },
  dim: { color: color.dim, fontSize: 14 },
  little: { color: color.dim, fontSize: 12 },
  said: { color: color.soft, fontSize: 15, lineHeight: 21 },
  word: { color: color.dim, fontSize: 14, fontWeight: '700' },
  shares: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  part: { color: color.soft, fontSize: 14, width: 92 },
  hardest: { color: color.text, fontWeight: '700' },
  bar: { flex: 1, height: 6, borderRadius: 3, marginHorizontal: 10, backgroundColor: '#1c1c1e', overflow: 'hidden' },
  full: { height: 6, borderRadius: 3 },
  when: { color: color.text, fontSize: 15, fontWeight: '600' },
  step: { width: 44, height: 36, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 26, lineHeight: 30, fontWeight: '600' },
});
