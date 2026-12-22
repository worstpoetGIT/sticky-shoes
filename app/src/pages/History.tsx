import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { ACTIVITIES, FIRST_EIGHT, span } from '../activities';
import { average, dayStart, lastDays, moveDay, sum } from '../calc';
import { minutesOf, sleepOf, useData, type Data } from '../data';
import { Night } from '../Night';
import { Rings } from '../Rings';
import { color } from '../theme';
import { Button, Card, CardTitle, Choice, Grid, Head, Label, Section, Touch } from '../ui';
import type { Open } from '../../App';
import { fraction, longDate, number } from './Today';

const PERIODS = ['Day', 'Week', 'Month', 'Year'] as const;
const METRICS = {
  Steps: { unit: '', goal: 'steps', tint: color.green, dim: '#1c6b40' },
  Calories: { unit: ' kcal', goal: 'move', tint: color.red, dim: '#7a1c1c' },
  Distance: { unit: ' m', goal: null, tint: color.orange, dim: color.orange },
  Water: { unit: ' ml', goal: 'water', tint: color.blue, dim: '#124a86' },
  Sleep: { unit: '', goal: 'sleep', tint: color.purple, dim: '#3b3480' },
  Heart: { unit: ' bpm', goal: null, tint: color.red, dim: color.red },
} as const;
type Metric = keyof typeof METRICS;
const FIRST_ROW = ['Steps', 'Calories', 'Distance'] as const;
const SECOND_ROW = ['Water', 'Sleep', 'Heart'] as const;
const show = (value: number, metric: Metric) => (metric === 'Sleep' ? span(value) : `${number(value)}${METRICS[metric].unit}`);
type Bar = { label: string; value: number | null; goal: number };

function valueOf(data: Data, day: string, metric: Metric): number | null {
  if (metric === 'Water') return sum(data.water.filter((glass) => glass.day === day).map((glass) => glass.ml));
  if (metric === 'Sleep') return sum(sleepOf(data, day).map((night) => night.asleep));
  return data.days[day]?.[({ Steps: 'steps', Calories: 'calories', Distance: 'distance', Heart: 'heart' } as const)[metric]] ?? null;
}
function goalOf(data: Data, day: string, metric: Metric) {
  const { goal } = METRICS[metric];
  if (goal === 'sleep') return data.settings.sleep * 60;
  return !goal ? 0 : goal === 'water' ? data.settings.water : (data.days[day]?.goals[goal] ?? 0);
}

function barsOf(data: Data, period: (typeof PERIODS)[number], day: string, metric: Metric): Bar[] {
  if (period === 'Day') {
    const column = { Steps: 1, Calories: 2, Distance: 3, Water: 0, Sleep: 0, Heart: 4 }[metric];
    const add = metric === 'Heart' ? average : sum;
    const minutes = column ? minutesOf(day) : [];
    return Array.from({ length: 24 }, (_, hour) => ({
      label: hour % 6 === 0 ? String(hour) : '',
      goal: 0,
      value: column
        ? add(minutes.filter((minute) => Math.floor(minute[0] / 60) === hour).map((minute) => minute[column]))
        : sum(data.water.filter((glass) => glass.day === day && new Date(glass.time).getHours() === hour).map((glass) => glass.ml)),
    }));
  }
  if (period === 'Year') {
    const [year, month] = data.today.split('-').map(Number);
    return Array.from({ length: 12 }, (_, index) => {
      const first = new Date(year, month - 12 + index, 1);
      const start = `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}`;
      const days = Array.from({ length: 31 }, (_, date) => `${start}-${String(date + 1).padStart(2, '0')}`);
      return { label: first.toLocaleDateString('en', { month: 'narrow' }), goal: 0, value: average(days.map((id) => valueOf(data, id, metric))) };
    });
  }
  return lastDays(data.today, period === 'Week' ? 7 : 30).map((id, index) => ({
    label: period === 'Week' ? dayStart(id).toLocaleDateString('en', { weekday: 'narrow' }) : index % 7 === 1 ? String(dayStart(id).getDate()) : '',
    goal: goalOf(data, id, metric),
    value: valueOf(data, id, metric),
  }));
}

const HEIGHT = 150;
function Bars({ bars, metric, marks }: { bars: Bar[]; metric: Metric; marks: boolean }) {
  const [width, setWidth] = useState(0);
  const { tint, dim } = METRICS[metric];
  const goal = bars.at(-1)?.goal ?? 0;
  const top = Math.max(1, goal, ...bars.map((bar) => bar.value ?? 0)) * 1.1;
  const cell = width / bars.length;
  const wide = Math.min(26, cell * 0.62);
  const line = HEIGHT - (HEIGHT * goal) / top;
  const text = { fill: color.dim, fontSize: 11, fontWeight: '600' } as const;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height: HEIGHT + 22 }}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT + 22}>
          {bars.map(({ value, goal: own, label }, index) => {
            const x = index * cell + (cell - wide) / 2;
            const height = ((value ?? 0) / top) * HEIGHT;
            return [
              value === null
                ? marks && <Rect key="none" x={x + 1} y={HEIGHT - 40} width={wide - 2} height={39} rx={7} stroke="#555" strokeDasharray="4 4" fill="none" />
                : <Rect key="bar" x={x} y={HEIGHT - height} width={wide} height={height} rx={Math.min(7, wide / 2, height / 2)} fill={own && value < own ? dim : tint} />,
              value === null && marks && <SvgText key="mark" {...text} x={x + wide / 2} y={HEIGHT - 16} textAnchor="middle">?</SvgText>,
              <SvgText key="label" {...text} x={x + wide / 2} y={HEIGHT + 16} textAnchor="middle">{label}</SvgText>,
            ];
          })}
          {goal > 0 && <Line x1={0} x2={width} y1={line} y2={line} stroke="#fff" strokeOpacity={0.45} strokeDasharray="3 4" />}
          {goal > 0 && <SvgText {...text} x={width} y={line - 5} textAnchor="end">{`goal ${show(goal, metric)}`}</SvgText>}
        </Svg>
      )}
    </View>
  );
}

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function History({ open }: { open: Open }) {
  const data = useData();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('Week');
  const [metric, setMetric] = useState<Metric>('Steps');
  const [picked, setPicked] = useState<string>();
  const day = picked ?? data.today;
  const week = lastDays(data.today, 7);
  const first = { Day: day, Week: week[0], Month: moveDay(data.today, -29), Year: moveDay(data.today, -364) }[period];
  const last = period === 'Day' ? day : data.today;
  const bars = barsOf(data, period, day, metric);
  const shown = period === 'Day' ? valueOf(data, day, metric) : average(bars.map((bar) => bar.value));

  const done = data.activity.filter((item) => item.day >= first && item.day <= last);
  const types = [...new Set([...FIRST_EIGHT, ...done.map((item) => item.type)])].filter((type) => type in ACTIVITIES);

  return (
    <>
      <Head over={period === 'Day' ? longDate(dayStart(day)) : `${short(first)} – ${short(last)}`} title="History" />
      <Choice options={PERIODS} chosen={period} onChoose={setPeriod} />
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
            </Touch>
          );
        })}
      </View>
      <Card>
        <View style={styles.between}>
          <Label>{metric}</Label>
          <Text style={styles.dim}>
            {shown === null ? 'no data yet' : period === 'Day' ? show(shown, metric) : `avg ${show(shown, metric)} a day`}
          </Text>
        </View>
        {period === 'Day' && metric === 'Sleep' ? (
          sleepOf(data, day).map((night) => <Night key={night.id} night={night} />)
        ) : (
          <Bars bars={bars} metric={metric} marks={period === 'Week'} />
        )}
        <Choice<Metric> options={FIRST_ROW} chosen={metric} onChoose={setMetric} />
        <Choice<Metric> options={SECOND_ROW} chosen={metric} onChoose={setMetric} />
      </Card>
      <View style={styles.between}>
        <Section>ACTIVITIES</Section>
        <Button small title="+ Add" onPress={() => open('activity')} />
      </View>
      <Grid>
        {types.map((type) => {
          const { name, shape, tint, km } = ACTIVITIES[type];
          const own = done.filter((item) => item.type === type);
          const minutes = own.reduce((total, item) => total + item.minutes, 0);
          const far = own.reduce((total, item) => total + item.km, 0);
          const times = `${own.length} ${own.length === 1 ? 'time' : 'times'}`;
          return (
            <Touch key={type} radius={22} onPress={() => open('activity', type)} style={styles.activity}>
              <CardTitle shape={shape} tint={tint}>{name}</CardTitle>
              <Text style={[styles.amount, !own.length && styles.none]}>
                {!own.length ? 'None' : km && far ? `${far.toFixed(1)} km` : span(minutes)}
              </Text>
              <Text style={styles.dim}>
                {!own.length ? period === 'Day' ? 'on this day' : `this ${period.toLowerCase()}` : km && far ? `${times} · ${span(minutes)}` : times}
              </Text>
            </Touch>
          );
        })}
      </Grid>
    </>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 2, width: 46, paddingTop: 2, paddingBottom: 4 },
  dayName: { color: color.dim, fontSize: 11, fontWeight: '600' },
  current: { color: color.text },
  missing: { width: 38, height: 38, margin: 2, borderRadius: 19, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#555', alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dim: { color: color.dim, fontSize: 13 },
  activity: { flexGrow: 1, flexBasis: '45%', backgroundColor: color.card, borderRadius: 22, padding: 13, gap: 3 },
  amount: { color: color.text, fontSize: 19, fontWeight: '700' },
  none: { color: color.off },
});
