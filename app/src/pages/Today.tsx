import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES, span } from '../activities';
import { average, dayId } from '../calc';
import { balance, addWater, minutesOf, napsOf, remove, sleepOf, todaysGoals, useData } from '../data';
import { proteinGoal, together } from '../foods';
import { Battery, Drink } from '../icons';
import { wrapNow } from '../insights';
import { Rings } from '../Rings';
import { duration } from '../route';
import { useSession } from '../session';
import { color } from '../theme';
import { Cards, cardsOf, TODAY } from '../cards';
import { stressWord, trainingOf } from '../training';
import { Button, Card, CardTitle, HALF, Head, Note, Touch } from '../ui';
import { syncWatch, useWatch } from '../watch';
import { planOf } from '../weight';
import type { Open } from '../../App';
import { ReadinessCard } from './Readiness';
import { useClock } from './Running';
import { WrapCard } from './Insights';
import { LiftsCard } from './Lifts';
import { WeightCard } from './Weight';

export const number = (value: number | null | undefined) => (value == null ? '–' : value.toLocaleString('en'));
export const longDate = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const clock = (time: number | Date) => new Date(time).toTimeString().slice(0, 5);
export const atMinute = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export const bpm = ({ low, high }: { low: number; high: number }) => (low === high ? `${low} bpm` : `${low}–${high} bpm`);
export const fraction = (value: number | null | undefined, goal: number) => (value && goal ? value / goal : 0);

const RINGS = 284;

function SyncChip({ open }: { open: Open }) {
  const { phase, silent, message, syncedAt, battery } = useWatch();
  const busy = phase !== 'off' && !silent;
  const failed = phase === 'off' && !['Synced', 'Not connected'].includes(message);
  const synced = syncedAt && syncedAt.toDateString() === new Date().toDateString() ? `Synced ${clock(syncedAt)}` : 'Sync watch';
  return (
    <Touch name="Sync the watch" onPress={() => (busy ? open('watch') : syncWatch())} radius={16} style={styles.chip}>
      <View style={[styles.dot, { backgroundColor: failed ? color.red : busy ? color.orange : syncedAt ? color.green : color.off }]} />
      <Text numberOfLines={1} style={styles.chipText}>{busy ? message : failed ? 'Not synced' : synced}</Text>
      {battery !== null && (
        <View style={styles.battery} accessible accessibilityLabel={`Watch battery ${battery}%`}>
          <Battery level={battery} tint={battery <= 20 ? color.red : '#fff'} />
          <Text style={[styles.chipText, { color: battery <= 20 ? color.red : color.green }]}>{battery}%</Text>
        </View>
      )}
    </Touch>
  );
}

/** What you burned, and the balance once there is food to weigh against it. How it is worked out is on the page of food. */
function CaloriesCard({ open }: { open: Open }) {
  const data = useData();
  const { eaten, burned, resting, moving, measured } = balance(data);
  const { protein } = together(data.food.filter((item) => item.day === data.today));
  const wanted = proteinGoal(data.settings.profile.weight);
  const left = burned === null ? null : eaten - burned;
  const line = (name: string, value: string, tint: string = color.dim) => (
    <View style={styles.between}>
      <Text style={[styles.small, styles.shrink, { color: tint }]}>{name}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
  return (
    <Touch name={`Calories. ${number(moving)} by moving`} radius={22} onPress={() => open('food')} style={styles.opens}>
      <CardTitle shape="food" tint={color.orange}>Calories</CardTitle>
      <View>
        <Text style={styles.big}>{number(moving)}<Text style={styles.small}> kcal</Text></Text>
        <Text style={[styles.small, { color: color.red }]}>Moving</Text>
      </View>
      <View>
        {resting !== null && line('At rest', `${measured ? '' : '≈'}${number(resting)}`)}
        {burned !== null && line('All together', `${measured ? '' : '≈'}${number(burned)}`)}
        {eaten > 0 && line('Eaten', number(eaten), color.orange)}
        {protein !== undefined && line('Protein', `${protein}${wanted ? `/${wanted}` : ''} g`)}
        {eaten > 0 && left !== null && line(left <= 0 ? 'Burned more' : 'Eaten more', number(Math.abs(left)), left <= 0 ? color.green : color.dim)}
      </View>
      <Button strong small title="+ Log food" onPress={() => open('food')} />
    </Touch>
  );
}

/** Next to the calories, which are the same with and without a target */
function TargetCard({ open }: { open: Open }) {
  const data = useData();
  const plan = planOf(data);
  if (!plan || typeof plan === 'string') return null;
  const { moving, eaten } = balance(data);
  const left = plan.move - moving;
  const part = (name: string, value: number, of: number, tint: string) => (
    <View>
      <Text style={[styles.small, { color: tint }]}>{name}</Text>
      <Text style={styles.part}>{number(value)}<Text style={styles.small}> of {number(of)} kcal</Text></Text>
    </View>
  );
  return (
    <Touch name="Target weight" radius={22} onPress={() => open('goals')} style={styles.opens}>
      <CardTitle shape="flame" tint={color.green}>Target {data.settings.target.weight} kg</CardTitle>
      {left > 0 ? part('Still to burn by moving', left, plan.move, color.red) : part('Burned enough by moving ✓', moving, plan.move, color.green)}
      {part(eaten <= plan.eat ? 'Left to eat' : 'Eaten too much', Math.abs(plan.eat - eaten), plan.eat, color.orange)}
      {plan.change !== 0 && (
        <Text style={styles.small}>{Math.abs(plan.change)} kg to {plan.change < 0 ? 'lose' : 'gain'}, {plan.weeks} {plan.weeks === 1 ? 'week' : 'weeks'}</Text>
      )}
    </Touch>
  );
}

export const STRESS = { Relaxed: color.cyan, Normal: color.green, Medium: color.orange, High: color.red };

/** The newest score of the watch, and what the day was like. A tap turns the measuring on. */
function StressCard({ open }: { open: Open }) {
  const data = useData();
  const { rest } = useWatch();
  const scores = data.days[data.today]?.stress ?? [];
  const last = scores.at(-1);
  const all = scores.map(([, score]) => score);
  const word = last && stressWord(last[1]);
  return (
    <Touch name="Stress" radius={22} onPress={() => open('stress')} style={styles.opens}>
      <CardTitle shape="pulse" tint={color.cyan}>Stress</CardTitle>
      {last && word ? (
        <View>
          <Text style={styles.big}>{last[1]}</Text>
          <Text style={[styles.small, { color: STRESS[word] }]}>{word}<Text style={styles.small}> at {atMinute(last[0])}</Text></Text>
          <Text style={styles.small}>average {average(all)} · {Math.min(...all)}–{Math.max(...all)}</Text>
        </View>
      ) : (
        <View>
          <Text style={styles.big}>–</Text>
          <Text style={styles.small}>{rest.on ? 'On. Measured about every half hour while you wear the watch.' : 'Off. Tap to turn it on, it takes a minute.'}</Text>
        </View>
      )}
    </Touch>
  );
}

const until = (time: number) => {
  const day = dayId(new Date(time));
  return `${day === dayId(new Date()) ? '' : `${new Date(time).toLocaleDateString('en-GB', { weekday: 'short' })} `}${clock(time)}`;
};

/** How hard the last seven days were for the body */
function TrainingCard() {
  const data = useData();
  const { week, workouts, without, word, recovered } = useMemo(() => trainingOf(data), [data]);
  return (
    <Card style={styles.tile}>
      <CardTitle shape="lift" tint={color.violet}>Training load</CardTitle>
      <View>
        <Text style={styles.big}>{number(week)}</Text>
        <Text style={styles.small}>
          {workouts ? `7 days, ${workouts} ${workouts === 1 ? 'workout' : 'workouts'}` : 'no workout in 7 days'}{word && `, ${word}`}
        </Text>
        {without > 0 && <Text style={styles.small}>{without} without a load</Text>}
        {week !== null && (
          <Text style={[styles.small, { color: recovered ? color.orange : color.green }]}>{recovered ? `rest until ${until(recovered)}` : 'recovered'}</Text>
        )}
      </View>
    </Card>
  );
}

/** The way back to what is running. Starting is done from History. */
function Now({ open }: { open: Open }) {
  const session = useSession();
  const seconds = useClock(session);
  if (!session) return null;
  const { name, shape, tint, outdoor } = ACTIVITIES[session.type];
  return (
    <Touch radius={22} onPress={() => open('running')} style={styles.now}>
      <CardTitle shape={shape} tint={tint}>{session.status.paused ? `${name}, paused` : name}</CardTitle>
      <Text style={styles.nowNumber}>{duration(seconds)}</Text>
      {outdoor && <Text style={styles.small}>{(session.status.metres / 1000).toFixed(2)} km</Text>}
    </Touch>
  );
}

export function Today({ open }: { open: Open }) {
  const data = useData();
  const { phase, message, water: waterProblem } = useWatch();
  const day = data.days[data.today];
  const goals = todaysGoals();
  const drunk = data.water.filter((glass) => glass.day === data.today);
  const last = drunk.at(-1);
  const { water, bottle, sleep } = data.settings;
  const nights = sleepOf(data, data.today);
  const napped = napsOf(data, data.today).reduce((total, nap) => total + nap.asleep, 0);
  const asleep = nights.reduce((total, night) => total + night.asleep, 0);
  const longest = [...nights].sort((a, b) => b.asleep - a.asleep)[0];
  const latest = useMemo(() => {
    const minutes = minutesOf(data.today);
    return { heart: minutes.findLast((minute) => minute[4]), oxygen: minutes.findLast((minute) => minute[5]) };
  }, [data]);
  const rings = [
    { name: 'Move', tint: color.red, value: day?.calories, goal: goals.move, unit: 'kcal', about: '' },
    { name: 'Exercise', tint: color.leaf, value: day?.exercise, goal: goals.exercise, unit: 'min', about: '≈' },
    { name: 'Stand', tint: color.blue, value: day?.stand, goal: goals.stand, unit: 'h', about: '≈' },
  ];
  const problem = phase === 'off' && !['Synced', 'Not connected'].includes(message);

  return (
    <>
      <Head over={longDate(new Date())} title="Today">
        <SyncChip open={open} />
      </Head>
      {problem && <Touch onPress={() => open('watch')} style={styles.problem}><Text style={styles.problemText}>{message}</Text></Touch>}
      <Now open={open} />
      <Cards order={cardsOf(data, 'today')} of={TODAY}>
        {{
          rings: (
            <Card style={styles.whole}>
              <View style={styles.hero}>
                <Rings signs size={RINGS} parts={rings.map(({ value, goal }) => fraction(value, goal))} />
                <View style={styles.middle}>
                  {[...rings].reverse().map(({ name, tint, value }) => (
                    <Text key={name} style={[styles.middleNumber, { color: tint }]}>{number(value)}</Text>
                  ))}
                </View>
              </View>
              <View style={styles.legend}>
                {rings.map(({ name, tint, value, goal, unit, about }) => (
                  <View key={name} style={styles.ring}>
                    <Text style={[styles.ringName, { color: tint }]}>{name}</Text>
                    <Text style={styles.ringNumber} adjustsFontSizeToFit numberOfLines={1}>
                      {value == null ? '' : about}{number(value)}<Text style={styles.small}>{goal ? `/${number(goal)}` : ''} {unit}</Text>
                    </Text>
                  </View>
                ))}
              </View>
            </Card>
          ),
          readiness: <ReadinessCard open={open} />,
          stress: <StressCard open={open} />,
          training: <TrainingCard />,
          wrap: <WrapCard year={wrapNow(data.today) ?? 0} open={open} />,
          lifts: <LiftsCard open={open} />,
          calories: <CaloriesCard open={open} />,
          weight: <WeightCard open={open} />,
          target: <TargetCard open={open} />,
          steps: (
            <Touch radius={22} onPress={() => open('stats', 'Steps')} style={styles.opens}>
              <CardTitle shape="steps" tint={color.green}>Steps</CardTitle>
              <View>
                <Text style={styles.big}>{number(day?.steps)}</Text>
                <Text style={styles.small}>{goals.steps ? `of ${number(goals.steps)}` : day ? 'today' : 'no data yet'}</Text>
              </View>
            </Touch>
          ),
          distance: (
            <Card style={styles.tile}>
              <CardTitle shape="distance" tint={color.orange}>Distance</CardTitle>
              <View>
                <Text style={styles.big}>{day?.distance == null ? '–' : (day.distance / 1000).toFixed(2)}</Text>
                <Text style={styles.small}>{day?.distance == null ? 'no data yet' : 'km'}</Text>
              </View>
            </Card>
          ),
          water: (
            <Touch name="Water" radius={22} onPress={() => open('water')} style={styles.opens}>
              <CardTitle shape="water" tint={color.blue}>Water</CardTitle>
              <View>
                <Text style={styles.big}>{number(drunk.reduce((total, glass) => total + glass.ml, 0))}</Text>
                <Text style={styles.small}>{water ? `of ${number(water)} ml` : 'ml'}</Text>
                <Text style={styles.small}>+ adds {number(bottle)} ml</Text>
              </View>
              <View style={styles.between}>
                <Touch name="Take the last water back" radius={24} disabled={!last} onPress={() => last && remove('water', last.id)} style={styles.drink}>
                  <Drink minus />
                </Touch>
                <Touch name={`Add ${bottle} ml of water`} radius={24} onPress={() => addWater(bottle)} style={styles.drink}>
                  <Drink />
                </Touch>
              </View>
            </Touch>
          ),
          sleep: (
            <Card style={styles.tile}>
              <CardTitle shape="sleep" tint={color.purple}>Sleep</CardTitle>
              <View>
                <Text style={styles.big} adjustsFontSizeToFit numberOfLines={1}>{longest ? span(asleep) : '–'}</Text>
                {longest ? (
                  <>
                    <Text style={styles.small}>{clock(longest.start * 1000)} – {clock(longest.end * 1000)}</Text>
                    <Text style={styles.small}>
                      {[longest.score && `score ${longest.score}`, sleep && `goal ${sleep} h`].filter(Boolean).join(' · ')}
                    </Text>
                  </>
                ) : (
                  <Text style={styles.small}>no night from the watch yet</Text>
                )}
                {napped > 0 && <Text style={[styles.small, { color: color.purple }]}>and a nap, {span(napped)}</Text>}
              </View>
            </Card>
          ),
          stand: (
            <Touch radius={22} onPress={() => open('stats', 'Stand')} style={styles.opens}>
              <CardTitle shape="stand" tint={color.blue}>Stand</CardTitle>
              <View>
                <Text style={styles.big}>{day?.stand == null ? '–' : `${day.stand} h`}</Text>
                <Text style={styles.small}>{goals.stand ? `of ${goals.stand} h` : day ? 'today' : 'no data yet'}</Text>
              </View>
            </Touch>
          ),
          heart: (
            <Card style={styles.tile}>
              <CardTitle shape="heart" tint={color.red}>Heart rate</CardTitle>
              <View>
                <Text style={styles.big}>{number(latest.heart?.[4])}</Text>
                <Text style={styles.small}>
                  {latest.heart ? `bpm at ${atMinute(latest.heart[0])}${day?.resting ? ` · resting ${day.resting}` : ''}` : 'no data yet'}
                </Text>
              </View>
            </Card>
          ),
          oxygen: (
            <Card style={styles.tile}>
              <CardTitle shape="oxygen" tint={color.cyan}>Blood oxygen</CardTitle>
              <View>
                <Text style={styles.big}>{latest.oxygen ? `${latest.oxygen[5]}%` : '–'}</Text>
                <Text style={styles.small}>{latest.oxygen ? `at ${atMinute(latest.oxygen[0])}` : 'not measured today'}</Text>
              </View>
            </Card>
          ),
        }}
      </Cards>
      <Button title="Edit cards" onPress={() => open('arrange', 'today')} />
      {waterProblem !== '' && <Note>{waterProblem}</Note>}
      <Note>≈ Exercise and Stand are worked out from your steps and heart rate, so they can differ from the watch.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 32, paddingLeft: 10, flexShrink: 1, marginLeft: 8 },
  battery: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 3 },
  chipText: { color: color.text, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  problem: { padding: 6 },
  problemText: { color: color.red, fontSize: 14, lineHeight: 19 },
  whole: { width: '100%', gap: 14 },
  legend: { flexDirection: 'row' },
  ring: { flex: 1, alignItems: 'center' },
  ringName: { fontSize: 14, fontWeight: '600' },
  ringNumber: { color: color.text, fontSize: 19, fontWeight: '700' },
  hero: { alignItems: 'center', height: RINGS * 0.89 },
  middle: { position: 'absolute', top: RINGS * 0.59, alignItems: 'center' },
  middleNumber: { fontSize: RINGS * 0.1, lineHeight: RINGS * 0.11, fontWeight: '800' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, minHeight: 21 },
  shrink: { flexShrink: 1 },
  value: { color: color.soft, fontSize: 13, fontWeight: '700' },
  tile: { minHeight: 142, justifyContent: 'space-between' },
  opens: { ...HALF, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  part: { color: color.text, fontSize: 21, fontWeight: '700' },
  drink: { flex: 1, aspectRatio: 168 / 96, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)' },
  now: { ...HALF, backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  nowNumber: { color: color.text, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
