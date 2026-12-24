import { Fragment, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { span } from '../activities';
import { Bars } from '../Bars';
import { average, dayStart, lastDays, moveDay, sum, wokeUp } from '../calc';
import { napsOf, sleepOf, useData } from '../data';
import { METRICS, PERIODS, barsOf, goalOf, show, valueOf, type Period } from '../metrics';
import { asleepIn } from '../naps';
import { Night, STAGES, minutesIn } from '../Night';
import { color } from '../theme';
import { Button, Choice, Fact, Grid, HALF, Head, Label, Note, Touch } from '../ui';
import { useSlide } from '../useSlide';
import type { Open } from '../../App';
import { Naps } from './Naps';
import { longDate, number } from './Today';

export type Shown = 'Steps' | 'Stand' | 'Sleep';
const DAYS: Record<Period, number> = { Day: 1, Week: 7, Month: 30, Year: 365 };
const times = (count: number) => `${count} ${count === 1 ? 'time' : 'times'}`;
const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Everything about steps, standing or sleep */
export function Stats({ metric, from, open, close }: { metric: Shown; from?: string; open: Open; close: () => void }) {
  const data = useData();
  const [period, setPeriod] = useState<Period>('Week');
  const [end, setEnd] = useState(from ?? data.today);
  const [width, setWidth] = useState(0);
  const { tint } = METRICS[metric];
  const bars = barsOf(data, period, end, metric);
  const { chosen, clear, slide } = useSlide((x) => (width ? Math.min(bars.length - 1, Math.max(0, Math.floor((x / width) * bars.length))) : null));

  const move = (by: number) => {
    const next = moveDay(end, by * DAYS[period]);
    setEnd(next > data.today ? data.today : next);
    clear();
  };
  const name =
    period === 'Day'
      ? end === data.today ? `Today, ${short(end)}` : longDate(dayStart(end))
      : period === 'Year'
        ? `Year to ${dayStart(end).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
        : `${short(moveDay(end, 1 - DAYS[period]))} – ${short(end)}`;

  const whole = period === 'Day' ? valueOf(data, end, metric) : average(bars.map((bar) => bar.value));
  const bar = chosen === null ? undefined : bars[chosen];
  const read = !bar
    ? { over: period === 'Day' ? 'Total' : 'Average a day', value: whole === null ? 'No data' : show(whole, metric) }
    : {
        over: bar.name,
        value:
          bar.value === null ? 'No data'
          : metric === 'Stand' && period === 'Day' ? (bar.value ? 'Stood up' : 'Not stood up')
          : `${show(bar.value, metric)}${metric === 'Steps' ? ' steps' : ''}`,
      };

  const goal = goalOf(data, period === 'Day' ? end : data.today, metric);
  const reached = goal && whole ? Math.min(1, whole / goal) : 0;
  const missing = goal - (whole ?? 0);
  const nights = period === 'Day' && metric === 'Sleep' ? sleepOf(data, end) : [];
  const napped = metric === 'Sleep' && period !== 'Day' ? lastDays(end, DAYS[period]).flatMap((id) => napsOf(data, id)) : [];
  const day = data.days[end];
  const known = bars.filter((item) => item.value !== null);
  const best = known.length ? known.reduce((a, b) => (b.value! > a.value! ? b : a)) : undefined;

  return (
    <>
      <Head title={metric}>
        <Button small title="Done" onPress={close} />
      </Head>
      <Choice options={PERIODS} chosen={period} onChoose={(next) => { setPeriod(next); clear(); }} />
      <View style={styles.between}>
        <Touch name="Earlier" onPress={() => move(-1)} style={styles.arrow}><Text style={styles.arrowText}>‹</Text></Touch>
        <Text style={styles.date}>{name}</Text>
        <Touch name="Later" disabled={end >= data.today} onPress={() => move(1)} style={styles.arrow}><Text style={styles.arrowText}>›</Text></Touch>
      </View>
      {/* No card: what is slid over needs the whole width */}
      <View style={styles.open}>
        <Text style={styles.dim}>{read.over}</Text>
        <Text style={styles.big}>{read.value}</Text>
        {period === 'Day' && metric === 'Sleep' ? (
          nights.map((night) => <Night key={night.id} night={night} />)
        ) : (
          <Bars bars={bars} metric={metric} marks={period === 'Week'} height={190} chosen={chosen} slide={slide} onWidth={setWidth} />
        )}
      </View>
      {metric === 'Sleep' && period === 'Day' && <Naps key={end} day={end} night={nights.length > 0} />}
      <Grid>
        <Touch name="Goal, change it" radius={22} onPress={() => open('goals')} style={styles.goal}>
          <Label>{period === 'Day' ? 'Goal' : 'Goal, average day'}</Label>
          {goal > 0 ? (
            <>
              <View>
                <Text style={styles.amount} adjustsFontSizeToFit numberOfLines={1}>{whole === null ? '–' : show(whole, metric)}</Text>
                <Text style={styles.dim}>of {show(goal, metric)}</Text>
              </View>
              <View style={styles.track}><View style={[styles.done, { width: `${reached * 100}%`, backgroundColor: tint }]} /></View>
              <Text style={styles.dim}>{missing > 0 ? `${show(missing, metric)} to go` : 'Goal reached'}</Text>
            </>
          ) : (
            <Text style={styles.dim}>No goal for this day.</Text>
          )}
        </Touch>
        {nights.map((night) => {
          const awake = wokeUp(night.stages);
          return (
            <Fragment key={night.id}>
              {night.score ? <Fact name="Score" value={String(night.score)} unit="points" /> : null}
              {STAGES.filter(({ name }) => name !== 'Awake').reverse().map(({ name, kinds, tint: own }) => {
                const minutes = minutesIn(night, kinds);
                return <Fact key={name} name={`${name} sleep`} tint={own} value={span(minutes)} under={`${Math.round((100 * minutes) / Math.max(1, night.asleep))}% of your sleep`} />;
              })}
              <Fact name="Woke up" tint={color.orange} value={times(awake.count)} under={span(awake.minutes)} />
              {night.heart ? <Fact name="Heart rate" value={String(night.heart)} unit="bpm" /> : null}
              {night.oxygen ? <Fact name="Blood oxygen" value={`${night.oxygen}%`} /> : null}
              {night.breaths ? <Fact name="Breathing" value={String(night.breaths)} unit="a minute" /> : null}
              {night.hrv ? <Fact name="Heart rate variability" value={String(night.hrv)} unit="ms" /> : null}
            </Fragment>
          );
        })}
        {napped.length > 0 && <Fact name="Naps" tint={color.purple} value={times(napped.length)} under={`${span(napped.reduce((all, nap) => all + asleepIn(nap), 0))} together`} />}
        {metric === 'Steps' && known.length > 0 && (
          <>
            {period === 'Day' && day && <Fact name="Distance" value={day.distance == null ? '–' : (day.distance / 1000).toFixed(2)} unit="km" />}
            {period === 'Day' && day && <Fact name="Calories from moving" value={number(day.calories)} unit="kcal" />}
            {period !== 'Day' && period !== 'Year' && <Fact name="All together" value={number(sum(bars.map((item) => item.value)))} unit="steps" />}
            {best?.value ? <Fact name={period === 'Day' ? 'Busiest hour' : 'Best'} value={number(best.value)} under={best.name} /> : null}
          </>
        )}
      </Grid>
      {metric === 'Stand' && <Note>An hour counts when you walked in at least one minute of it.</Note>}
      {metric === 'Sleep' && period === 'Day' && !nights.length && <Note>No night from the watch for this day.</Note>}
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  arrow: { width: 44, height: 38, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: color.text, fontSize: 26, lineHeight: 30 },
  date: { color: color.text, fontSize: 16, fontWeight: '600' },
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  big: { color: color.text, fontSize: 34, fontWeight: '700' },
  amount: { color: color.text, fontSize: 24, fontWeight: '700' },
  open: { gap: 8, paddingHorizontal: 4 },
  goal: { ...HALF, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  track: { height: 16, borderRadius: 8, backgroundColor: '#1c1c1e', overflow: 'hidden' },
  done: { height: 16, borderRadius: 8 },
});
