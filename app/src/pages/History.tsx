import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES, span } from '../activities';
import { average, dayStart, lastDays, moveDay } from '../calc';
import { Bars } from '../Bars';
import { useGps } from '../gps';
import { Icon } from '../icons';
import { useSession } from '../session';
import { Cards, cardsOf, HISTORY, KINDS } from '../cards';
import { napsOf, sleepOf, useData, watchless } from '../data';
import { PERIODS, barsOf, show, valueOf, type Metric, type Period } from '../metrics';
import { asleepIn } from '../naps';
import { Night } from '../Night';
import { Rings } from '../Rings';
import { SleepReview } from '../SleepReview';
import { tempoOf, together } from '../route';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Choice, HALF, Head, Label, Section, Touch } from '../ui';
import { useSlide } from '../useSlide';
import type { Open } from '../../App';
import { ThisWeek, YourDeficit } from './Calories';
import { EatenDays } from './Eaten';
import { InsightsCard } from './Insights';
import { bpm, clock, fraction, longDate } from './Today';

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const FIRST_ROW = ['Sleep', 'Steps', 'Calories'] as const;
const SECOND_ROW = ['Distance', 'Water', 'Heart', 'Food'] as const;
/** What a phone can count */
const WITHOUT_WATCH = [['Steps', 'Calories'], ['Distance', 'Water', 'Food']] as const;
const DAYS: Record<Period, number> = { Day: 1, Week: 7, Month: 30, Year: 365 };

/** One number over the period, with a bar for every part of it, and the others to choose below. Slide over the bars to read them. */
function Chart({ metric, period, day, onChoose, open }: { metric: Metric; period: Period; day: string; onChoose: (metric: Metric) => void; open: Open }) {
  const data = useData();
  const [width, setWidth] = useState(0);
  const bars = barsOf(data, period, day, metric);
  const [first, second] = watchless(data.settings) ? WITHOUT_WATCH : [FIRST_ROW, SECOND_ROW];
  const { chosen, slide } = useSlide((x) => (width ? Math.min(bars.length - 1, Math.max(0, Math.floor((x / width) * bars.length))) : null));
  const bar = chosen === null ? undefined : bars[chosen];
  const whole = period === 'Day' ? valueOf(data, day, metric) : average(bars.map((item) => item.value));
  // Only these have a page of their own
  const page = metric === 'Steps' || metric === 'Sleep';
  const about = bar
    ? bar.value === null ? 'no data' : show(bar.value, metric)
    : whole === null ? 'no data yet' : period === 'Day' ? show(whole, metric) : `avg ${show(whole, metric)} a day`;
  const heading = (
    <>
      <Label>{bar ? bar.name : metric}</Label>
      <Text style={styles.dim}>{about}{page ? '  ›' : ''}</Text>
    </>
  );
  const nights = period === 'Day' && metric === 'Sleep' ? sleepOf(data, day) : [];
  const naps = period === 'Day' && metric === 'Sleep' ? napsOf(data, day) : [];
  return (
    <Card style={styles.whole}>
      {page ? (
        <Touch name={`${metric}, all about it`} radius={14} onPress={() => open('stats', `${metric} ${day}`)} style={[styles.between, styles.top]}>{heading}</Touch>
      ) : (
        <View style={[styles.between, styles.top]}>{heading}</View>
      )}
      {nights.length > 0 ? (
        nights.map((night) => <Night key={night.id} night={night} />)
      ) : (
        <Bars bars={bars} metric={metric} marks={period === 'Week'} chosen={chosen} slide={slide} onWidth={setWidth} />
      )}
      {naps.map((nap) => (
        <Text key={nap.start} style={[styles.dim, { color: color.purple }]}>
          Nap {clock(nap.start * 1000)} – {clock(nap.end * 1000)}, {span(asleepIn(nap))}{nap.gaps.length > 0 && `, woke up ${nap.gaps.length === 1 ? 'once' : `${nap.gaps.length} times`}`}
        </Text>
      ))}
      <Choice<Metric> options={first} chosen={metric} onChoose={onChoose} />
      <Choice<Metric> options={second} chosen={metric} onChoose={onChoose} />
    </Card>
  );
}

let toWeek = () => {};
/** Called once another page is shown, or the app is left: History always begins with the week */
export const leftHistory = () => toWeek();

export function History({ open }: { open: Open }) {
  const data = useData();
  const [period, setPeriod] = useState<Period>('Week');
  const [metric, setMetric] = useState<Metric>('Steps');
  const [picked, setPicked] = useState<string>();
  useEffect(() => {
    toWeek = () => {
      setPeriod('Week');
      setPicked(undefined);
    };
  }, []);
  const day = picked ?? data.today;
  const week = lastDays(data.today, 7);
  const first = { Day: day, Week: week[0], Month: moveDay(data.today, -29), Year: moveDay(data.today, -364) }[period];
  const last = period === 'Day' ? day : data.today;

  const done = data.activity.filter((item) => item.day >= first && item.day <= last);
  const types = cardsOf(data, 'kinds', done.map((item) => item.type));

  return (
    <>
      <Head over={period === 'Day' ? longDate(dayStart(day)) : `${short(first)} – ${short(last)}`} title="History" />
      <Choice options={PERIODS} chosen={period} onChoose={setPeriod} />
      <Cards order={cardsOf(data, 'history')} of={HISTORY}>
        {{
          week: (
            <View style={styles.week}>
              {week.map((id) => {
                const past = data.days[id];
                const current = id === (period === 'Day' ? day : data.today);
                return (
                  <Touch
                    key={id}
                    name={longDate(dayStart(id))}
                    onPress={() => {
                      setPicked(id);
                      setPeriod('Day');
                    }}
                    style={styles.day}
                  >
                    {past && past.steps !== null ? (
                      <Rings
                        size={42}
                        parts={[fraction(past.calories, past.goals.move), fraction(past.exercise, past.goals.exercise), fraction(past.stand, past.goals.stand)]}
                      />
                    ) : (
                      <View style={styles.missing}><Text style={styles.dayName}>?</Text></View>
                    )}
                    <Text style={[styles.dayName, current && styles.current]}>{dayStart(id).toLocaleDateString('en', { weekday: 'narrow' })}</Text>
                    <View style={[styles.dot, current && styles.chosen]} />
                  </Touch>
                );
              })}
            </View>
          ),
          // It starts anew when something else is shown
          chart: (
            <>
              <Chart key={`${metric} ${period} ${last}`} metric={metric} period={period} day={last} onChoose={setMetric} open={open} />
              {metric === 'Sleep' && <SleepReview days={lastDays(last, DAYS[period])} />}
              {metric === 'Food' && <EatenDays open={open} />}
              {metric === 'Calories' && <><YourDeficit /><ThisWeek /></>}
            </>
          ),
          insights: <InsightsCard open={open} />,
          activities: (
            <>
              <View style={styles.between}>
                <Section>ACTIVITIES</Section>
                <Button small title="Edit cards" onPress={() => open('arrange', 'history')} />
              </View>
              <Outside open={open} />
              <Cards order={types} of={KINDS}>
                {Object.fromEntries(types.map((type) => {
                  const { name, shape, tint, km, tempo } = ACTIVITIES[type];
                  const own = done.filter((item) => item.type === type);
                  const minutes = own.reduce((total, item) => total + item.minutes, 0);
                  const far = own.reduce((total, item) => total + item.km, 0);
                  const pace = km ? tempoOf(tempo, own) : '';
                  const times = `${own.length} ${own.length === 1 ? 'time' : 'times'}`;
                  const calories = own.reduce((total, item) => total + item.calories, 0);
                  const heart = together(own.map((item) => item.heart));
                  return [type, (
                    <Touch key={type} radius={22} onPress={() => open('activity', type)} style={styles.activity}>
                      <CardTitle shape={shape} tint={tint}>{name}</CardTitle>
                      <Text style={[styles.amount, !own.length && styles.none]}>
                        {!own.length ? 'None' : km && far ? `${far.toFixed(1)} km` : span(minutes)}
                      </Text>
                      {pace !== '' && <Text style={styles.pace}>{own.length > 1 ? 'avg ' : ''}{pace}</Text>}
                      <Text style={styles.dim}>
                        {!own.length ? period === 'Day' ? 'on this day' : `this ${period.toLowerCase()}` : km && far ? `${times} · ${span(minutes)}` : times}
                      </Text>
                      {own.length > 0 && <Text style={styles.dim}>{[calories && `${calories.toLocaleString('en')} kcal`, heart && bpm(heart)].filter(Boolean).join(' · ')}</Text>}
                    </Touch>
                  )];
                }))}
              </Cards>
            </>
          ),
        }}
      </Cards>
      {period === 'Day' && <Button title="Correct a day" onPress={() => open('correct', day)} />}
      {!cardsOf(data, 'history').includes('activities') && <Button title="Edit cards" onPress={() => open('arrange', 'history')} />}
    </>
  );
}

/** What workouts outside need: a location pin that turns GPS on and off, and the maps for where there is no internet */
function Outside({ open }: { open: Open }) {
  const { on, known, turn } = useGps(useSession() !== null);
  return (
    <View style={styles.outside}>
      <Touch name={`GPS, ${on ? 'on' : 'off'}`} radius={22} onPress={() => void turn()} style={styles.tool}>
        <Icon shape="distance" tint={on ? color.green : color.off} size={28} />
        <View style={styles.shrink}>
          <Text style={styles.toolName}>GPS</Text>
          <Text style={[styles.dim, on && { color: color.green }]}>{known ? (on ? 'On' : 'Off') : ' '}</Text>
        </View>
      </Touch>
      <Touch name="Offline maps" radius={22} onPress={() => open('maps')} style={styles.tool}>
        <Icon shape="map" tint={color.cyan} size={28} />
        <Text style={[styles.toolName, styles.shrink]}>Offline maps</Text>
      </Touch>
    </View>
  );
}

const styles = StyleSheet.create({
  outside: { flexDirection: 'row', justifyContent: 'space-between' },
  tool: { ...HALF, flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 64, backgroundColor: color.card, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 11 },
  toolName: { color: color.text, fontSize: 15, fontWeight: '600' },
  shrink: { flexShrink: 1 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 2, width: 46, paddingTop: 2, paddingBottom: 4 },
  dayName: { color: color.dim, fontSize: 11, fontWeight: '600' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  chosen: { backgroundColor: color.blue },
  whole: { width: '100%' },
  top: { minHeight: 32 },
  current: { color: color.text },
  missing: { width: 38, height: 38, margin: 2, borderRadius: 19, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#555', alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dim: { color: color.dim, fontSize: 13 },
  activity: { ...HALF, backgroundColor: color.card, borderRadius: 22, padding: 13, gap: 3 },
  amount: { color: color.text, fontSize: 19, fontWeight: '700' },
  pace: { color: color.soft, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  none: { color: color.off },
});
