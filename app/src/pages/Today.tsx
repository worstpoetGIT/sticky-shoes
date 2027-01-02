import { useContext, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { ACTIVITIES, span } from '../activities';
import { isGymDay, average, dayId } from '../calc';
import { turnCounting, useCounting } from '../counting';
import { minutesOf, napsOf, sleepOf, todaysGoals, useData, watchless } from '../data';
import { proteinOf, together } from '../foods';
import { Battery } from '../icons';
import { wrapNow } from '../insights';
import { Rings } from '../Rings';
import { duration } from '../route';
import { useSession } from '../session';
import { Text } from '../Text';
import { color } from '../theme';
import { Cards, homeOf, TODAY } from '../cards';
import { asleepIn } from '../naps';
import { moodWord, stressWord, trainingOf } from '../training';
import { Button, Card, CardTitle, HALF, Head, InPhoto, Note, ShareButton, Touch } from '../ui';
import { giveUpListening, measureStress, syncWatch, useWatch } from '../watch';
import { deficitOf, inWords, tallyOf } from '../tally';
import { byPhone, partsOf, trioOf } from '../trio';
import { dayOf, planOf } from '../weight';
import type { Open } from '../../App';
import { ReadinessCard } from './Readiness';
import { useClock } from './Running';
import { InsightsCard, WrapCard } from './Insights';
import { LiftsCard } from './Lifts';
import { WaterCard } from './Water';
import { ForecastCard, WeightCard } from './Weight';

export const number = (value: number | null | undefined) => (value == null ? '–' : value.toLocaleString('en'));
export const longDate = (date: Date) => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
export const clock = (time: number | Date) => new Date(time).toTimeString().slice(0, 5);
export const atMinute = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
export const bpm = ({ low, high }: { low: number; high: number }) => (low === high ? `${low} bpm` : `${low}–${high} bpm`);

const RINGS = 284;

function SyncChip({ open }: { open: Open }) {
  const { phase, silent, message, syncedAt, battery } = useWatch();
  const busy = phase !== 'off' && !silent;
  const failed = phase === 'off' && !['Synced', 'Not connected'].includes(message);
  const synced = syncedAt && syncedAt.toDateString() === new Date().toDateString() ? `Synced ${clock(syncedAt)}` : 'Sync watch';
  return (
    <Touch name="Sync the watch" onPress={() => (busy ? open('watch') : syncWatch())} radius={16} style={styles.chip}>
      <View style={styles.chipRow}>
        <View style={[styles.dot, { backgroundColor: failed ? color.red : busy ? color.orange : syncedAt ? color.green : color.off }]} />
        <Text numberOfLines={1} style={[styles.chipText, busy && styles.long]}>{busy ? message : failed ? 'Not synced' : synced}</Text>
        {battery !== null && (
          <View style={styles.battery} accessible accessibilityLabel={`Watch battery ${battery}%`}>
            <Battery level={battery} tint={battery <= 20 ? color.red : '#fff'} />
            <Text style={[styles.chipText, { color: battery <= 20 ? color.red : color.green }]}>{battery}%</Text>
          </View>
        )}
      </View>
    </Touch>
  );
}

/** What is left to eat, and after the last meal what the day did. The same numbers as in Food. */
export function CaloriesCard({ open }: { open: Open }) {
  const data = useData();
  const tally = tallyOf(data);
  const { calories, protein } = together(data.food.filter((item) => item.day === data.today));
  const wanted = proteinOf(data.settings);
  const line = (name: string, value: string, tint: string = color.dim) => (
    <View style={styles.between}>
      <Text style={[styles.small, styles.shrink, { color: tint }]}>{name}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
  const said = tally && inWords(tally);
  const deficit = tally && deficitOf(tally);
  return (
    <Touch name={said ? `Calories. ${said.big} ${said.name}` : 'Calories'} radius={22} onPress={() => open('food', 'Goals')} style={styles.opens}>
      <CardTitle shape="food" tint={color.orange}>Calories</CardTitle>
      <View>
        <Text style={[styles.big, said?.good === true && { color: color.green }]} adjustsFontSizeToFit numberOfLines={1}>{said ? said.big : number(calories)}</Text>
        <Text style={styles.small}>{said ? said.name : 'kcal eaten'}</Text>
      </View>
      <View>
        {said && line('Eaten', number(tally.eaten), color.orange)}
        {tally && line(tally.done ? 'Burned' : 'You burn', `≈${number(tally.done ? tally.burned.all : tally.hold)}`, color.red)}
        {deficit && deficit.is !== 'done' && line(`${deficit.kcal < 0 ? 'Surplus' : 'Deficit'}${deficit.is === 'goal' ? ' at goal' : ''}`, `≈${number(Math.abs(deficit.kcal))}`, color.green)}
        {protein !== undefined && line('Protein', `${protein}${wanted ? `/${wanted}` : ''} g`, color.blue)}
      </View>
      <Button strong small title="+ Log food" onPress={() => open('food')} />
    </Touch>
  );
}

/** How far it still is. What to eat for it is on the card with the calories. */
function TargetCard({ open }: { open: Open }) {
  const data = useData();
  const plan = planOf(data);
  if (!plan || typeof plan === 'string') return null;
  const { burn, eat } = dayOf(plan, data);
  const gym = plan.gym && isGymDay(data.today, data.settings);
  return (
    <Touch name="Target weight" radius={22} onPress={() => open('food', 'Goals')} style={styles.opens}>
      <CardTitle shape="flame" tint={color.green}>Target {data.settings.target.weight} kg</CardTitle>
      <View>
        <Text style={styles.part}>{plan.change === 0 ? 'You are there' : <>{Math.abs(plan.change)}<Text style={styles.small}> kg to {plan.change < 0 ? 'lose' : 'gain'}</Text></>}</Text>
        {plan.change !== 0 && <Text style={styles.small}>{!plan.safe ? 'too fast for your body' : plan.months ? `about ${plan.months} ${plan.months === 1 ? 'month' : 'months'}` : 'not with your food goal'}</Text>}
      </View>
      <Text style={styles.small}>{gym ? 'Gym day' : 'Normal day'}: eat {number(eat)}, and at {number(burn)} your weight stays the same</Text>
    </Touch>
  );
}

export const STRESS = { Relaxed: color.cyan, Normal: color.green, Medium: color.orange, High: color.red };

export const MOOD = { Unpleasant: color.orange, Neutral: color.blue, Pleasant: color.green };

/** The newest score, of the watch or measured here, and what the day was like. Newer watches give a mood too. A tap shows all of them. */
function StressCard({ open }: { open: Open }) {
  const data = useData();
  const { phase, message, rest } = useWatch();
  const photo = useContext(InPhoto);
  const scores = data.days[data.today]?.stress ?? [];
  const last = scores.at(-1);
  const all = scores.map(([, score]) => score);
  const word = last && stressWord(last[1]);
  const felt = data.days[data.today]?.moods?.at(-1);
  const mood = felt ? moodWord(felt[1]) : null;
  if (rest.going && !photo)
    return (
      <Card style={styles.tile}>
        <CardTitle shape="pulse" tint={color.cyan}>Stress</CardTitle>
        <View>
          <Text style={styles.big}>{rest.left ?? '…'}{rest.left !== null && <Text style={styles.small}> s</Text>}</Text>
          <Text style={styles.small}>{rest.left === null ? message : `Keep still${rest.rate === null ? '' : ` · ${rest.rate} bpm`}`}</Text>
        </View>
        <Button small title="Stop" onPress={giveUpListening} />
      </Card>
    );
  return (
    <Touch name="Stress" radius={22} onPress={() => open('stress')} style={styles.opens}>
      <CardTitle shape="pulse" tint={color.cyan}>{!word && mood ? 'Mood' : 'Stress'}</CardTitle>
      {last && word ? (
        <View>
          <Text style={styles.big}>{last[1]}</Text>
          <Text style={[styles.small, { color: STRESS[word] }]}>{word}<Text style={styles.small}> at {atMinute(last[0])}</Text></Text>
          <Text style={styles.small}>average {average(all)} · {Math.min(...all)}–{Math.max(...all)}</Text>
          {felt && mood && <Text style={[styles.small, { color: MOOD[mood] }]}>{mood}<Text style={styles.small}> at {atMinute(felt[0])}</Text></Text>}
        </View>
      ) : felt && mood ? (
        <View>
          <Text style={[styles.big, { color: MOOD[mood] }]} adjustsFontSizeToFit numberOfLines={1}>{mood}</Text>
          <Text style={styles.small}>at {atMinute(felt[0])}, by your watch</Text>
        </View>
      ) : (
        <View>
          <Text style={styles.big}>–</Text>
          <Text style={styles.small}>not measured today</Text>
        </View>
      )}
      {!photo && rest.failed && rest.message !== '' && <Text style={[styles.small, { color: color.red }]}>{rest.message}</Text>}
      <Button strong small title="Measure" disabled={phase !== 'off'} onPress={measureStress} />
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
  const photo = useContext(InPhoto);
  const watched = !watchless(data.settings);
  const counting = useCounting();
  const day = data.days[data.today];
  const goals = todaysGoals();
  const { sleep, profile: { sex, born, height } } = data.settings;
  const nights = sleepOf(data, data.today);
  const napped = napsOf(data, data.today).reduce((total, nap) => total + asleepIn(nap), 0);
  const asleep = nights.reduce((total, night) => total + night.asleep, 0);
  const longest = [...nights].sort((a, b) => b.asleep - a.asleep)[0];
  const latest = useMemo(() => {
    const minutes = minutesOf(data.today);
    return { heart: minutes.findLast((minute) => minute[4]), oxygen: minutes.findLast((minute) => minute[5]) };
  }, [data]);
  const rings = trioOf(data, data.today, goals).map((ring, index) => ({ ...ring, tint: [color.red, color.leaf, color.blue][index], about: ring.name === 'Exercise' || ring.name === 'Stand' ? '≈' : '' }));
  const problem = phase === 'off' && !['Synced', 'Not connected'].includes(message);

  return (
    <>
      <Head over={longDate(new Date())} title="Today">
        {!photo && (
          <View style={styles.right}>
            {watched && <SyncChip open={open} />}
            <ShareButton onPress={() => open('photo')} />
          </View>
        )}
      </Head>
      {!photo && watched && problem && <Touch onPress={() => open('watch')} style={styles.problem}><Text style={styles.problemText}>{message}</Text></Touch>}
      {!photo && !watched && counting.wanted && counting.allowed !== undefined && !counting.on && (
        <Touch onPress={() => void turnCounting(true).catch(() => {})} style={styles.problem}><Text style={styles.problemText}>Your steps are not counted. Tap to allow Health and fitness.</Text></Touch>
      )}
      {!photo && <Now open={open} />}
      <Cards order={homeOf(data)} of={TODAY}>
        {{
          rings: (
            <Card style={styles.whole}>
              <View style={styles.hero}>
                <Rings signs={byPhone(data.settings) ? 'phone' : 'watch'} size={RINGS} parts={partsOf(rings)} />
                <View style={styles.middle}>
                  {[...rings].reverse().map(({ name, tint, value }) => (
                    // In litres, or it would not fit between the ends of the ring
                    <Text key={name} style={[styles.middleNumber, { color: tint }]}>{name === 'Water' && value !== null ? Math.round(value / 10) / 100 : number(value)}</Text>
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
          forecast: <ForecastCard open={open} />,
          insights: <InsightsCard open={open} />,
          target: <TargetCard open={open} />,
          steps: (
            <Card style={styles.tile}>
              <CardTitle shape="steps" tint={color.green}>Steps</CardTitle>
              <View>
                <Text style={styles.big}>{number(day?.steps)}</Text>
                <Text style={styles.small}>{goals.steps ? `of ${number(goals.steps)}` : day ? 'today' : 'no data yet'}</Text>
              </View>
            </Card>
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
          water: <WaterCard />,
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
            <Card style={styles.tile}>
              <CardTitle shape="stand" tint={color.blue}>Stand</CardTitle>
              <View>
                <Text style={styles.big}>{day?.stand == null ? '–' : `${day.stand} h`}</Text>
                <Text style={styles.small}>{goals.stand ? `of ${goals.stand} h` : day ? 'today' : 'no data yet'}</Text>
              </View>
            </Card>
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
          about: (
            <Card style={styles.whole}>
              <Text style={styles.small}>About you</Text>
              <View style={styles.legend}>
                {([['Sex', sex && (sex === 'male' ? 'Male' : 'Female')], ['Year of birth', born || ''], ['Height', height ? `${height} cm` : '']] as const).map(([name, value]) => (
                  <View key={name} style={styles.ring} accessible>
                    <Text style={styles.small}>{name}</Text>
                    <Text style={styles.ringNumber} adjustsFontSizeToFit numberOfLines={1}>{value || '–'}</Text>
                  </View>
                ))}
              </View>
            </Card>
          ),
        }}
      </Cards>
      <Button title="Edit cards" onPress={() => open('arrange', 'today')} />
      {!photo && waterProblem !== '' && <Note>{waterProblem}</Note>}
      <Note>
        {watched
          ? '≈ Exercise and Stand are worked out from your steps and heart rate, so they can differ from the watch.'
          : `Your phone counts your steps, so carry it with you. ≈ Exercise is brisk walking and your workouts.${data.settings.profile.weight ? '' : ' For your calories, type your weight on the Weight page.'}`}
      </Note>
    </>
  );
}

const styles = StyleSheet.create({
  right: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  chip: { alignItems: 'flex-end', justifyContent: 'center', minHeight: 32, paddingHorizontal: 10, flexShrink: 1, marginLeft: 8 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 7, maxWidth: '100%' },
  battery: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 3 },
  chipText: { color: color.text, fontSize: 13, fontWeight: '600', flexShrink: 0 },
  /** Only this one may be cut off */
  long: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  problem: { padding: 6 },
  problemText: { color: color.red, fontSize: 14, lineHeight: 19 },
  whole: { width: '100%', gap: 14, justifyContent: 'center' },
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
  now: { ...HALF, backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 8 },
  nowNumber: { color: color.text, fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
