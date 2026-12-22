import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES, span } from '../activities';
import { average, dayStart, lastDays, moveDay } from '../calc';
import { Bars } from '../Bars';
import { Cards, cardsOf, HISTORY, KINDS } from '../cards';
import { sleepOf, useData } from '../data';
import { PERIODS, barsOf, show, valueOf, type Metric } from '../metrics';
import { Night } from '../Night';
import { Rings } from '../Rings';
import { together } from '../route';
import { streaksOf } from '../streaks';
import { color } from '../theme';
import { Button, Card, CardTitle, Choice, Head, Label, Section, Touch } from '../ui';
import { useSlide } from '../useSlide';
import type { Open } from '../../App';
import { StreakCard } from './Streaks';
import { bpm, fraction, longDate } from './Today';

const FIRST_ROW = ['Steps', 'Calories', 'Distance'] as const;
const SECOND_ROW = ['Water', 'Sleep', 'Heart'] as const;

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function History({ open }: { open: Open }) {
  const data = useData();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('Week');
  const [metric, setMetric] = useState<Metric>('Steps');
  const [picked, setPicked] = useState<string>();
  const streaks = useMemo(() => new Map(streaksOf(data).map((streak) => [streak.id, streak])), [data]);
  const day = picked ?? data.today;
  const week = lastDays(data.today, 7);
  const first = { Day: day, Week: week[0], Month: moveDay(data.today, -29), Year: moveDay(data.today, -364) }[period];
  const last = period === 'Day' ? day : data.today;
  const bars = barsOf(data, period, period === 'Day' ? day : data.today, metric);
  const shown = period === 'Day' ? valueOf(data, day, metric) : average(bars.map((bar) => bar.value));

  const [width, setWidth] = useState(0);
  const { chosen, clear, slide } = useSlide((x) => (width ? Math.min(bars.length - 1, Math.max(0, Math.floor((x / width) * bars.length))) : null));
  const bar = chosen === null ? undefined : bars[chosen];
  const whole = shown === null ? 'no data yet' : period === 'Day' ? show(shown, metric) : `avg ${show(shown, metric)} a day`;
  // Only these have a page of their own
  const page = metric === 'Steps' || metric === 'Sleep';

  const heading = (
    <>
      <Label>{bar ? bar.name : metric}</Label>
      <Text style={styles.dim}>{bar ? (bar.value === null ? 'no data' : show(bar.value, metric)) : whole}{page ? '  ›' : ''}</Text>
    </>
  );

  const done = data.activity.filter((item) => item.day >= first && item.day <= last);
  const types = cardsOf(data, 'kinds', done.map((item) => item.type));

  return (
    <>
      <Head over={period === 'Day' ? longDate(dayStart(day)) : `${short(first)} – ${short(last)}`} title="History" />
      <Choice options={PERIODS} chosen={period} onChoose={(next) => { setPeriod(next); clear(); }} />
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
                      clear();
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
          chart: (
            <Card>
              {page ? (
                <Touch radius={14} onPress={() => open('stats', `${metric} ${period === 'Day' ? day : data.today}`)} style={[styles.between, styles.top]}>
                  {heading}
                </Touch>
              ) : (
                <View style={[styles.between, styles.top]}>{heading}</View>
              )}
              {period === 'Day' && metric === 'Sleep' ? (
                sleepOf(data, day).map((night) => <Night key={night.id} night={night} />)
              ) : (
                <Bars bars={bars} metric={metric} marks={period === 'Week'} chosen={chosen} slide={slide} onWidth={setWidth} />
              )}
              <Choice<Metric> options={FIRST_ROW} chosen={metric} onChoose={(next) => { setMetric(next); clear(); }} />
              <Choice<Metric> options={SECOND_ROW} chosen={metric} onChoose={(next) => { setMetric(next); clear(); }} />
            </Card>
          ),
          streaks: <StreakCard open={open} />,
          activities: (
            <>
              <View style={styles.between}>
                <Section>ACTIVITIES</Section>
                <Button small title="+ Add" onPress={() => open('activity')} />
              </View>
              <Cards order={types} of={KINDS}>
                {Object.fromEntries(types.map((type) => {
                  const { name, shape, tint, km } = ACTIVITIES[type];
                  const own = done.filter((item) => item.type === type);
                  const minutes = own.reduce((total, item) => total + item.minutes, 0);
                  const far = own.reduce((total, item) => total + item.km, 0);
                  const times = `${own.length} ${own.length === 1 ? 'time' : 'times'}`;
                  const calories = own.reduce((total, item) => total + item.calories, 0);
                  const { now = 0, best = 0 } = streaks.get(type) ?? {};
                  const heart = together(own.map((item) => item.heart));
                  return [type, (
                    <Touch key={type} radius={22} onPress={() => open('activity', type)} style={styles.activity}>
                      <CardTitle shape={shape} tint={tint}>{name}</CardTitle>
                      <Text style={[styles.amount, !own.length && styles.none]}>
                        {!own.length ? 'None' : km && far ? `${far.toFixed(1)} km` : span(minutes)}
                      </Text>
                      <Text style={styles.dim}>
                        {!own.length ? period === 'Day' ? 'on this day' : `this ${period.toLowerCase()}` : km && far ? `${times} · ${span(minutes)}` : times}
                      </Text>
                      {own.length > 0 && <Text style={styles.dim}>{[calories && `${calories.toLocaleString('en')} kcal`, heart && bpm(heart)].filter(Boolean).join(' · ')}</Text>}
                      {best > 0 && <Text style={[styles.dim, now > 0 && { color: color.orange }]}>{now} {now === 1 ? 'day' : 'days'} in a row · best {best}</Text>}
                    </Touch>
                  )];
                }))}
              </Cards>
            </>
          ),
        }}
      </Cards>
      <Button title="Edit cards" onPress={() => open('arrange', 'history')} />
    </>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 2, width: 46, paddingTop: 2, paddingBottom: 4 },
  dayName: { color: color.dim, fontSize: 11, fontWeight: '600' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  chosen: { backgroundColor: color.blue },
  top: { minHeight: 32 },
  current: { color: color.text },
  missing: { width: 38, height: 38, margin: 2, borderRadius: 19, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#555', alignItems: 'center', justifyContent: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dim: { color: color.dim, fontSize: 13 },
  activity: { flexGrow: 1, backgroundColor: color.card, borderRadius: 22, padding: 13, gap: 3 },
  amount: { color: color.text, fontSize: 19, fontWeight: '700' },
  none: { color: color.off },
});
