import { useBrutal } from '../credits';
import { ENOUGH, forecastOf, wordsOf } from '../forecast';
import { StyleSheet, View } from 'react-native';
import { burnOf, dayChange, SPAN, WEIGHED, weekChange } from '../burn';
import { dayStart } from '../calc';
import { saveWeight, useData, type Data } from '../data';
import { Text } from '../Text';
import { color } from '../theme';
import { pathOf } from '../weight';
import { WeightLine } from '../WeightLine';
import { Button, Card, CardTitle, Fact, Facts, Grid, HALF, Head, Label, Note, NumberField, Section, Touch } from '../ui';
import type { Open } from '../../App';
import { Suggested } from './Body';
import { Maintenance } from './Calories';

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const signed = (kilos: number) => `${kilos > 0 ? '+' : kilos < 0 ? '−' : ''}${Math.abs(kilos)} kg`;

/** When the calories are measured and no longer worked out by a formula, in a few words */
export function calibration(data: Data) {
  const burn = burnOf(data);
  if (burn.is === 'measured') return `Calories measured on ${short(burn.on)}`;
  if (burn.is === 'odd') return 'Food and weight do not fit';
  if (burn.is === 'unknown') return data.settings.profile.weight ? 'Fill in About you first' : 'Type your weight first';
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
        <Text style={styles.big}>{last ? weights[last] : data.settings.profile.weight || '–'}<Text style={styles.small}> kg</Text></Text>
        <Text style={[styles.small, last !== data.today && { color: color.orange }]}>
          {last === data.today ? (change === null ? 'today' : `today · ${signed(change)} in a week`) : 'Not weighed today'}
        </Text>
        <Text style={styles.small}>{calibration(data)}</Text>
      </View>
    </Touch>
  );
}

const TONE = { down: color.green, up: color.green, there: color.green, same: color.green, stuck: color.orange, more: color.orange, less: color.orange, fatter: color.red, thinner: color.red, starving: color.red };
/** Where the weight goes at the pace of the last seven days, with an honest word about it */
export function ForecastCard({ open }: { open: Open }) {
  const data = useData();
  const brutal = useBrutal(data.settings.brutal);
  const forecast = forecastOf(data);
  const starving = forecast?.way === 'starving';
  return (
    <Touch name="Weight forecast" radius={22} onPress={() => open('weight')} style={styles.forecast}>
      <CardTitle shape="scale" tint={color.cyan}>Weight forecast</CardTitle>
      {!forecast ? (
        <Text style={styles.small}>Say “That was all for today” in Food, under Goals, on {ENOUGH} days of a week. Then our app tells you where your weight is going.</Text>
      ) : (
        <>
          <Text style={styles.big}>{starving ? 'Eat more' : `${forecast.kilos} kg`}<Text style={styles.small}>{starving ? '' : ` ${forecast.way === 'there' ? 'around' : 'by'} ${forecast.date}`}</Text></Text>
          <Text style={[styles.said, { color: TONE[forecast.way] }]}>{wordsOf(forecast, data.today, brutal)}</Text>
          <Text style={styles.small}>From {forecast.days} whole days of the last 7. An estimate, not a promise.</Text>
        </>
      )}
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
      <Note>Weigh yourself in the morning, after the toilet and before you eat or drink. Most mornings are best: a single one is mostly water, and only the average of a week counts.</Note>
      <WeightLine weights={weights} today={data.today} path={pathOf(data)} />
      <Suggested open={open} />
      <Maintenance />
      {burn.is === 'learning' && (
        <Grid>
          <Fact name="Weighed" value={String(burn.weighed)} unit={`of ${WEIGHED} times`} />
          <Fact name="Whole days of food" value={String(burn.days)} unit={`of ${Math.ceil(SPAN * 0.8)}`} onPress={() => open('food')} />
        </Grid>
      )}
      {burn.is === 'learning' && (
        <Note>
          {burn.ready
            ? 'Our app measures what your body really burns: what you ate, against how your weight changed. A day counts when you said that all your food is logged, and your steps were counted.'
            : 'Your weight jumps too much from day to day to be sure. Weigh yourself every morning for a few more days.'}
        </Note>
      )}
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
  forecast: { width: '100%', backgroundColor: color.card, borderRadius: 22, padding: 16, gap: 8 },
  said: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  card: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
});
