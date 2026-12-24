import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ACTIVITIES, span } from '../activities';
import { average, dayId } from '../calc';
import { balance, addWater, minutesOf, remove, sleepOf, todaysGoals, useData } from '../data';
import { Battery } from '../icons';
import { readinessOf, SETTLED } from '../readiness';
import { Rings } from '../Rings';
import { duration } from '../route';
import { useSession } from '../session';
import { color } from '../theme';
import { Cards, cardsOf, TODAY } from '../cards';
import { stressWord, trainingOf } from '../training';
import { Button, Card, CardTitle, Head, Note, Touch } from '../ui';
import { syncWatch, useWatch } from '../watch';
import { planOf } from '../weight';
import type { Open } from '../../App';
import { useClock } from './Running';
import { StreakCard } from './Streaks';

export const number = (value: number | null | undefined) => (value == null ? '–' : value.toLocaleString('en'));
export const longDate = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const clock = (time: number | Date) => new Date(time).toTimeString().slice(0, 5);
export const atMinute = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export const bpm = ({ low, high }: { low: number; high: number }) => (low === high ? `${low} bpm` : `${low}–${high} bpm`);
export const fraction = (value: number | null | undefined, goal: number) => (value && goal ? value / goal : 0);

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

/** What you burned, and the balance once there is food to weigh against it. A tap shows how it is worked out. */
export function Burned() {
  const { eaten, burned, resting, moving, aDay } = balance(useData());
  const [explained, setExplained] = useState(false);
  const left = burned === null ? null : eaten - burned;
  const part = (name: string, value: string, tint: string = color.text) => (
    <View style={styles.half}>
      <Text style={styles.part}>{value}</Text>
      <Text style={[styles.small, { color: tint }]}>{name}</Text>
    </View>
  );
  return (
    <Touch name="How the calories are worked out" radius={16} onPress={() => setExplained(!explained)} style={styles.burned}>
      <View style={styles.pair}>
        <View>
          <Text style={styles.moving}>{number(moving)}<Text style={styles.small}> kcal</Text></Text>
          <Text style={[styles.small, { color: color.red }]}>Moving</Text>
        </View>
        {resting !== null && part('Body at rest, estimate', `≈${number(resting)}`, color.dim)}
      </View>
      {eaten > 0 && (
        <View style={styles.pair}>
          {part('Eaten', number(eaten), color.orange)}
          {left !== null && part(left <= 0 ? 'Burned more than eaten' : 'Eaten more than burned', number(Math.abs(left)), left <= 0 ? color.green : color.dim)}
        </View>
      )}
      {resting === null && <Text style={styles.small}>Fill in About you in Goals to see what your body burns at rest.</Text>}
      {explained && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.steps}>
          <Text style={styles.small}>Moving: {number(moving)} kcal, counted by your watch from your steps and heart rate.</Text>
          {resting !== null && (
            <Text style={styles.small}>
              At rest: a body with your age, height and weight burns about {number(aDay)} kcal in 24 hours. It is {clock(new Date())} now, so about {number(resting)} so far.
            </Text>
          )}
          {eaten > 0 && left !== null && <Text style={styles.small}>{number(eaten)} eaten − {number(burned)} burned = {number(left).replace('-', '−')}.</Text>}
        </Animated.View>
      )}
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
  const part = (name: string, value: string, under: string, tint: string) => (
    <View style={styles.half}>
      <Text style={styles.big}>{value}</Text>
      <Text style={[styles.small, { color: tint }]}>{name}</Text>
      <Text style={styles.small}>{under}</Text>
    </View>
  );
  return (
    <Touch name="Target weight" radius={22} onPress={() => open('goals')} style={styles.target}>
      <CardTitle shape="flame" tint={color.green}>Target weight, {data.settings.target.weight} kg</CardTitle>
      <View style={styles.pair}>
        {part(left > 0 ? 'Still to burn by moving' : 'Burned enough by moving', left > 0 ? number(left) : '✓', `of ${number(plan.move)} kcal`, left > 0 ? color.red : color.green)}
        {part(eaten <= plan.eat ? 'Left to eat' : 'Eaten too much', number(Math.abs(plan.eat - eaten)), `of ${number(plan.eat)} kcal`, color.orange)}
      </View>
      <Text style={styles.small}>
        ≈{number(plan.burn)} kcal to burn in the whole day, at rest and by moving.
        {plan.change ? ` ${Math.abs(plan.change)} kg to ${plan.change < 0 ? 'lose' : 'gain'}, about ${plan.weeks} ${plan.weeks === 1 ? 'week' : 'weeks'}.` : ''}
      </Text>
    </Touch>
  );
}

export const STRESS = { Relaxed: color.cyan, Normal: color.green, Medium: color.orange, High: color.red };

const LEVELS = { good: color.green, fair: color.orange, low: color.red };
const hours = (minutes: number) => (minutes < 30 ? '0' : String(Math.round(minutes / 60)));

/** How rested the body is this morning. A tap shows how it is worked out. */
function ReadinessCard() {
  const data = useData();
  const ready = useMemo(() => readinessOf(data), [data]);
  const [explained, setExplained] = useState(false);
  if (ready.is !== 'ready') {
    return (
      <Card>
        <CardTitle shape="bolt" tint={color.green}>Readiness</CardTitle>
        <Text style={styles.small}>
          {ready.is === 'no night'
            ? 'Needs last night’s sleep from the watch.'
            : `Needs ${ready.missing} more ${ready.missing === 1 ? 'night' : 'nights'} to know what is usual for you.`}
        </Text>
      </Card>
    );
  }
  const { score, word, level, parts, nights } = ready;
  return (
    <Touch name={`Readiness ${score} of 100. ${word}. How it is worked out`} radius={22} onPress={() => setExplained(!explained)} style={styles.target}>
      <CardTitle shape="bolt" tint={LEVELS[level]}>Readiness</CardTitle>
      <View style={styles.ready}>
        <Text style={[styles.score, { color: LEVELS[level] }]}>{score}</Text>
        <Text style={[styles.part, styles.word]}>{word}</Text>
      </View>
      <View style={styles.pair}>
        {parts.map(({ name, value, unit, usual }) => (
          <View key={name}>
            <Text style={styles.part}>{unit === 'min' ? hours(value) : value}<Text style={styles.small}> {unit === 'min' ? 'h' : unit || 'points'}</Text></Text>
            <Text style={styles.small}>{name}</Text>
            <Text style={styles.small}>{usual !== null ? `usually ${usual}` : unit === 'min' ? 'at waking up' : 'last night'}</Text>
          </View>
        ))}
      </View>
      {explained && (
        <Animated.View entering={FadeIn.duration(200)} style={styles.steps}>
          {parts.map(({ name, points, share }) => (
            <View key={name} style={styles.sum}>
              <Text style={styles.small}>{name}, counts for {share}%</Text>
              <Text style={styles.small}>{points} of 100</Text>
            </View>
          ))}
          <Text style={styles.small}>HRV and heart rate are from your sleep, against your last {nights} nights. As usual gives 75. A higher HRV and a lower heart rate give more.</Text>
          <Text style={styles.small}>Rest left is what your watch said your workouts still needed when you woke up. None gives 100, and every hour takes off 2.5.</Text>
          <Text style={styles.small}>An estimate made by our app, not by Huawei, and not medical advice.</Text>
        </Animated.View>
      )}
      {nights < SETTLED && <Text style={styles.small}>Still learning what is usual for you: {nights} of {SETTLED} nights.</Text>}
    </Touch>
  );
}

/** The newest score of the watch, and what the day was like. A tap turns the measuring on. */
function StressCard({ open }: { open: Open }) {
  const data = useData();
  const { rest } = useWatch();
  const scores = data.days[data.today]?.stress ?? [];
  const last = scores.at(-1);
  const all = scores.map(([, score]) => score);
  const word = last && stressWord(last[1]);
  return (
    <Touch name="Stress" radius={22} onPress={() => open('stress')} style={[styles.target, styles.tile]}>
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
      <Text style={styles.nowNumber}>{duration(seconds)}{outdoor ? `  ·  ${(session.status.metres / 1000).toFixed(2)} km` : ''}</Text>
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
            <>
              <View style={styles.hero}>
                <Rings signs size={284} parts={rings.map(({ value, goal }) => fraction(value, goal))} />
                <View style={styles.middle}>
                  {[...rings].reverse().map(({ name, tint, value }) => (
                    <Text key={name} style={[styles.middleNumber, { color: tint }]}>{number(value)}</Text>
                  ))}
                </View>
              </View>
              <View style={styles.legend}>
                {rings.map(({ name, tint, value, goal, unit, about }) => (
                  <View key={name}>
                    <View style={styles.legendName}>
                      <View style={[styles.dot, { backgroundColor: tint }]} />
                      <Text style={styles.legendText}>{name}</Text>
                    </View>
                    <Text style={styles.legendNumber}>
                      {value == null ? '' : about}{number(value)}
                      <Text style={styles.small}>{goal ? `/${number(goal)}` : ''} {unit}</Text>
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ),
          readiness: <ReadinessCard />,
          stress: <StressCard open={open} />,
          training: <TrainingCard />,
          streaks: <StreakCard open={open} />,
          calories: (
            <Card>
              <View style={styles.between}>
                <CardTitle shape="food" tint={color.orange}>Calories</CardTitle>
                <Button strong small title="+ Log food" onPress={() => open('food')} />
              </View>
              <Burned />
            </Card>
          ),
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
            <Card style={styles.tile}>
              <CardTitle shape="water" tint={color.blue}>Water</CardTitle>
              <View>
                <Text style={styles.big}>{number(drunk.reduce((total, glass) => total + glass.ml, 0))}</Text>
                <Text style={styles.small}>{water ? `of ${number(water)} ml` : 'ml'}</Text>
              </View>
              <View style={styles.between}>
                <Touch name="Take the last water back" disabled={!last} onPress={() => last && remove('water', last.id)} style={styles.minus}>
                  <Text style={styles.minusText}>−</Text>
                </Touch>
                <Button strong small title={`+ ${bottle}`} onPress={() => addWater(bottle)} style={styles.plus} />
              </View>
            </Card>
          ),
          sleep: (
            <Touch radius={22} onPress={() => open('stats', 'Sleep')} style={styles.opens}>
              <CardTitle shape="sleep" tint={color.purple}>Sleep</CardTitle>
              <View>
                <Text style={styles.big}>{longest ? span(asleep) : '–'}</Text>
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
              </View>
            </Touch>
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
  hero: { alignItems: 'center', height: 252 },
  middle: { position: 'absolute', top: 168, alignItems: 'center' },
  middleNumber: { fontSize: 28, lineHeight: 31, fontWeight: '800' },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: 4 },
  legendName: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { color: color.soft, fontSize: 14 },
  legendNumber: { color: color.text, fontSize: 19, fontWeight: '700' },
  small: { color: color.dim, fontSize: 13, fontWeight: '400' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  score: { fontSize: 52, lineHeight: 58, fontWeight: '800' },
  word: { flexShrink: 1 },
  sum: { flexDirection: 'row', justifyContent: 'space-between' },
  tile: { flexGrow: 1, minHeight: 142, justifyContent: 'space-between' },
  opens: { flexGrow: 1, minHeight: 142, justifyContent: 'space-between', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  big: { color: color.text, fontSize: 29, fontWeight: '700' },
  minus: { width: 40, height: 32, alignItems: 'center', justifyContent: 'center' },
  minusText: { color: color.text, fontSize: 23, lineHeight: 27, fontWeight: '600' },
  plus: { width: 92 },
  now: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: color.card, borderRadius: 22, padding: 16 },
  nowNumber: { color: color.text, fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  target: { backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 12 },
  burned: { gap: 12 },
  pair: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  half: { width: '50%' },
  moving: { color: color.text, fontSize: 40, fontWeight: '700' },
  part: { color: color.soft, fontSize: 21, fontWeight: '700' },
  steps: { gap: 6 },
});
