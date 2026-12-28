import { StyleSheet, View } from 'react-native';
import { burnOf, dayChange, SPAN, WEIGHED, weekChange } from '../burn';
import { dayStart } from '../calc';
import { balance, saveWeight, useData, type Data } from '../data';
import { Text } from '../Text';
import { color } from '../theme';
import { pathOf } from '../weight';
import { WeightLine } from '../WeightLine';
import { Button, Card, CardTitle, Fact, Facts, Grid, HALF, Head, Label, Note, NumberField, Section, Touch } from '../ui';
import type { Open } from '../../App';
import { Suggested } from './Body';
import { number } from './Today';

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const signed = (kilos: number) => `${kilos > 0 ? '+' : kilos < 0 ? '−' : ''}${Math.abs(kilos)} kg`;

/** When the calories are measured and no longer worked out by a formula, in a few words */
export function calibration(data: Data) {
  const burn = burnOf(data);
  if (burn.is === 'measured') return `Calories measured on ${short(burn.on)}`;
  if (burn.is === 'odd') return 'Food and weight do not fit';
  if (burn.is === 'unknown') return 'Fill in About you first';
  return burn.ready ? `Calories ready on ${short(burn.ready)}` : 'A few more days';
}

export function WeightCard({ open }: { open: Open }) {
  const data = useData();
  const { weights = {} } = data.settings;
  const last = Object.keys(weights).sort().at(-1);
  const change = weekChange(data);
  return (
    <Touch name="Weight" radius={22} onPress={() => open('weight')} style={styles.card}>
      <CardTitle shape="scale" tint={color.cyan}>Weight</CardTitle>
      <View>
        <Text style={styles.big}>{last ? weights[last] : '–'}<Text style={styles.small}> kg</Text></Text>
        <Text style={[styles.small, last !== data.today && { color: color.orange }]}>
          {last === data.today ? (change === null ? 'today' : `today · ${signed(change)} in a week`) : 'Not weighed today'}
        </Text>
        <Text style={styles.small}>{calibration(data)}</Text>
      </View>
    </Touch>
  );
}

/** Weighing, and how far our app is in measuring what the body burns */
export function Weight({ open, close }: { open: Open; close: () => void }) {
  const data = useData();
  const { weights = {} } = data.settings;
  const days = Object.keys(weights).sort().reverse();
  const burn = burnOf(data);
  const change = weekChange(data);
  const day = dayChange(data);
  const { aDay } = balance(data);
  return (
    <>
      <Head title="Weight"><Button small title="Done" onPress={close} /></Head>
      <Grid>
        <Card>
          <Label>Today, kg</Label>
          <NumberField decimal value={weights[data.today] ?? 0} most={400} onDone={(kilos) => saveWeight(kilos)} style={styles.big} />
        </Card>
        <Facts
          sides={[
            { name: 'Against last week', value: change === null ? '–' : signed(change), under: change === null ? 'after two weeks' : 'on average' },
            { name: 'Against yesterday', value: day === null ? '–' : signed(day), under: day !== null ? 'mostly water' : weights[data.today] ? 'not weighed then' : 'not weighed yet' },
          ]}
        />
      </Grid>
      <Note>Weigh yourself in the morning, after the toilet and before you eat or drink. Every Friday is enough for the line. To measure what your body burns it takes about three times a week.</Note>
      <WeightLine weights={weights} today={data.today} path={pathOf(data)} />
      <Suggested open={open} />
      <Section>YOUR CALORIES</Section>
      <Grid>
        {burn.is === 'measured' ? (
          <>
            <Fact name="At rest, a day" value={number(burn.rest)} unit="kcal" under="measured" />
            <Fact name="All together, a day" value={number(burn.total)} unit="kcal" under={burn.margin ? `give or take ${number(burn.margin)}` : 'measured'} />
          </>
        ) : (
          <>
            <Fact name="Ready on" value={burn.is === 'learning' && burn.ready ? short(burn.ready) : '–'} under="with food and weight every day" />
            {burn.is === 'learning' && <Fact name="Weighed" value={String(burn.weighed)} unit={`of ${WEIGHED} times`} />}
            {burn.is === 'learning' && <Fact name="Whole days of food" value={String(burn.days)} unit={`of ${Math.ceil(SPAN * 0.8)}`} onPress={() => open('food')} />}
            {aDay !== null && <Fact name="At rest, until then" value={`≈${number(aDay)}`} unit="kcal" under="by a formula" />}
          </>
        )}
      </Grid>
      <Note>
        {burn.is === 'measured'
          ? `Measured from what you ate and how your weight changed, up to ${short(burn.on)}. It goes on by itself as long as you log your food and weigh yourself.`
          : burn.is === 'odd'
            ? 'What you ate and how your weight changed do not fit together. Most often some food was not logged.'
            : burn.is === 'unknown'
              ? 'Fill in About you in Goals first.'
              : burn.ready
                ? 'Our app measures what your body really burns: what you ate, against how your weight changed. That takes three weeks. A day counts when all your food is logged and your steps were counted.'
                : 'Your weight jumps too much from day to day to be sure. Weigh yourself every morning for a few more days.'}
      </Note>
      {days.length > 0 && (
        <>
          <Section>WEIGHED</Section>
          <Grid>
            {days.slice(0, 30).map((day) => (
              <Card key={day}>
                <Label>{short(day)}</Label>
                <NumberField decimal value={weights[day]} most={400} onDone={(kilos) => saveWeight(kilos, day)} />
              </Card>
            ))}
          </Grid>
          <Note>Tap a number to correct it. 0 takes it off.</Note>
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
});
