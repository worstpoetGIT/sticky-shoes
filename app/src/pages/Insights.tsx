import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES, span } from '../activities';
import { dayStart } from '../calc';
import { useData, type Data, hasWatch } from '../data';
import { insightOf, newestOf, rangeOf, WRAP_FROM, WRAP_UNTIL, wrapNow, yearsOf, type Part, type Range, type Shown } from '../insights';
import { HEADING } from '../letters';
import { setText } from '../lifts';
import { duration } from '../route';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, CardTitle, Choice, Fact, Grid, HALF, Head, Note, Section, Status, Tile, Touch } from '../ui';
import type { Open } from '../../App';
import { newestRecord, Records, recordsOf } from './Records';
import { number } from './Today';

const VIEWS = ['Week', 'Month', 'Year', 'Records'] as const;
const date = (id: string) => dayStart(id).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' });
const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const weekday = (index: number) => ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][index];
const titleOf = (part: Part, { from, to }: Range) =>
  part === 'Month' ? dayStart(from).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : `${short(from)} – ${short(to)}`;
const TONES = { good: color.green, bad: color.orange, same: color.dim };

const amount = ({ unit }: Shown, value: number) => (unit === 'time' ? span(value) : number(value));
const unitOf = ({ unit }: Shown) => (unit === 'time' ? '' : unit);

function against(one: Shown, part: Part) {
  const { change, days } = one;
  if (change === null) return days === null ? 'all together' : `a day, over ${days} ${days === 1 ? 'day' : 'days'}`;
  return change === 0 ? `as the ${part.toLowerCase()} before` : `${amount(one, Math.abs(change))} ${change > 0 ? 'more' : 'less'}`;
}

/** The Workout Receipt: what a week or a month was like against the one before it, the wrap of the year, and the personal records */
export function Insights({ open, close }: { open: Open; close: () => void }) {
  const data = useData();
  const [view, setView] = useState<(typeof VIEWS)[number]>('Week');
  const [moved, setMoved] = useState<Range>();
  const choose = (next: (typeof VIEWS)[number]) => {
    setView(next);
    setMoved(undefined);
  };
  return (
    <>
      <Head title="Workout Receipt"><Button small title="Done" onPress={close} /></Head>
      <Choice options={VIEWS} chosen={view} onChoose={choose} />
      {view === 'Records' ? <Records open={open} /> : view === 'Year' ? <Years data={data} open={open} /> : <Period data={data} open={open} part={view} range={moved ?? newestOf(data, view)} onMove={setMoved} />}
    </>
  );
}

function Period({ data, open, part, range, onMove }: { data: Data; open: Open; part: Part; range: Range; onMove: (range: Range) => void }) {
  const found = useMemo(() => insightOf(data, part, range), [data, part, range.from]);
  const { headline, numbers, best, rings, nights, weekdays, records, over, total, workouts } = found;
  const first = useMemo(() => Object.keys(data.days).reduce((a, b) => (b < a ? b : a), data.today), [data]);
  const step = (sign: string, name: string, by: number, disabled: boolean) => (
    <Touch name={name} disabled={disabled} onPress={() => onMove(rangeOf(part, range.from, by))} style={styles.arrow}>
      <Text style={styles.sign}>{sign}</Text>
    </Touch>
  );
  return (
    <>
      <View style={styles.between}>
        {step('‹', `The ${part.toLowerCase()} before`, -1, range.from <= first)}
        <View style={styles.middle}>
          <Text style={styles.title}>{titleOf(part, range)}</Text>
          {!over && <Text style={styles.dim}>still going on, up to yesterday</Text>}
        </View>
        {step('›', `The ${part.toLowerCase()} after`, 1, range.to >= data.today)}
      </View>
      {headline !== '' && <Status>{headline}</Status>}
      {!numbers.length ? (
        <Note>Nothing here yet.</Note>
      ) : (
        <Grid>
          {numbers.map((one) => (
            <Fact key={one.id} name={one.name} tint={one.tint} value={amount(one, one.value)} unit={unitOf(one)} under={against(one, part)} underTint={TONES[one.tone]} />
          ))}
        </Grid>
      )}
      {part === 'Week' && workouts.length > 0 && (
        <>
          <Section>WORKOUTS</Section>
          <Grid>
            {workouts.map(({ id, type, day, km, seconds, minutes }) => (
              <Fact
                key={id}
                name={ACTIVITIES[type].name}
                tint={ACTIVITIES[type].tint}
                value={km > 0 ? km.toFixed(2) : duration(seconds ?? minutes * 60)}
                unit={km > 0 ? 'km' : ''}
                under={`${dayStart(day).toLocaleDateString('en-GB', { weekday: 'long' })}${km > 0 ? `, ${duration(seconds ?? minutes * 60)}` : ''}`}
                onPress={() => open('session', id)}
              />
            ))}
          </Grid>
        </>
      )}
      {(total || best || rings || nights || records.length > 0) && <Section>WORTH KNOWING</Section>}
      <Grid>
        {total && <Fact name="Steps together" tint={color.green} value={number(total.steps)} under={`${total.km.toFixed(1)} km`} />}
        {best && <Fact name="Most steps" tint={color.green} value={number(best.steps)} under={date(best.day)} />}
        {rings && <Fact name="All rings closed" tint={color.red} value={String(rings.closed)} unit={`of ${rings.of} days`} />}
        {nights && <Fact name="Longest night" tint={color.purple} value={span(nights.longest.asleep)} under={`to ${date(nights.longest.day)}`} />}
        {nights && <Fact name="Shortest night" tint={color.purple} value={span(nights.shortest.asleep)} under={`to ${date(nights.shortest.day)}`} />}
        {weekdays && <Fact name="You walk most on" tint={color.green} value={weekday(weekdays.most[0])} under={`${number(weekdays.most[1])} steps`} />}
        {weekdays && <Fact name="And least on" tint={color.orange} value={weekday(weekdays.least[0])} under={`${number(weekdays.least[1])} steps`} />}
        {records.map((set) => <Fact key={set.exercise} name={`New best: ${set.exercise}`} tint={color.violet} value={setText(set)} />)}
      </Grid>
      <Note>
        {found.known} {found.known === 1 ? 'day' : 'days'} from your {hasWatch() ? 'watch' : 'phone'}. The numbers are of a day, on average, over the days that are known. Workouts, training and lifted are all of it together.
        {headline === '' ? ` The next ${part.toLowerCase()} is compared with this one.` : ''}
      </Note>
    </>
  );
}

function Years({ data, open }: { data: Data; open: Open }) {
  const running = Number(data.today.slice(0, 4));
  const now = wrapNow(data.today);
  const there = now !== null && yearsOf(data).includes(now);
  return (
    <>
      <Grid>
        {there && <WrapCard year={now} open={open} />}
        {now !== running && <Tile title={`${running} wrap`} value={`Calculating everything, ready on ${WRAP_FROM} December`} />}
      </Grid>
      <Note>Your whole year as a show: steps, water, workouts, sleep and more. Our app adds everything up all year long. It comes every year on {WRAP_FROM} December and is gone after {WRAP_UNTIL} January. Share its last picture to keep it.</Note>
    </>
  );
}

export const WrapCard = ({ year, open }: { year: number; open: Open }) => (
  <Touch name={`Your ${year}`} radius={22} onPress={() => open('wrap', String(year))} style={styles.wrap}>
    <CardTitle shape="star" tint={color.orange}>Your wrap</CardTitle>
    <View>
      <Text style={styles.year}>{year}</Text>
      <Text style={styles.dim}>Tap to play, until {WRAP_UNTIL} January</Text>
    </View>
  </Touch>
);

/** As wide as the page: on Today, and on History below the chart */
export function InsightsCard({ open }: { open: Open }) {
  const data = useData();
  const range = newestOf(data, 'Week');
  const { headline, over } = useMemo(() => insightOf(data, 'Week', range), [data]);
  const record = useMemo(() => newestRecord(recordsOf(data), data.today), [data.activity, data.days, data.lifts]);
  return (
    <Touch name={`Workout Receipt. ${headline} ${record}`} radius={22} onPress={() => open('insights')} style={styles.wide}>
      <CardTitle shape="receipt" tint={color.orange}>Workout Receipt</CardTitle>
      <View style={styles.words}>
        <Text style={styles.line}>{headline || (over ? 'Your last week' : 'Your week so far')}</Text>
        <Text style={styles.dim}>{titleOf('Week', range)}</Text>
        {record !== '' && <Text style={styles.record}>★  {record}</Text>}
      </View>
    </Touch>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  middle: { alignItems: 'center' },
  arrow: { width: 52, height: 44, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 30, lineHeight: 34, fontWeight: '600' },
  title: { color: color.text, fontFamily: HEADING, fontSize: 17 },
  dim: { color: color.dim, fontSize: 13 },
  wrap: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  wide: { backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 10 },
  words: { gap: 4 },
  line: { color: color.text, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  record: { color: color.orange, fontSize: 14, fontWeight: '600', marginTop: 4 },
  year: { color: color.text, fontSize: 38, fontWeight: '800', letterSpacing: -1 },
});
