import { StyleSheet, View } from 'react-native';
import { askIdeas, useAdvising, useEditing } from '../advice';
import { hasLife, hasWish, isTaken, knowsWork, LOOKS, MOST_LIFE, MOST_WORDS, reasonFor, taking } from '../coach';
import { saveSettings, useData } from '../data';
import { HOURS, JOBS, type Life } from '../energy';
import { proteinOf } from '../foods';
import { feel } from '../haptics';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Grid, Head, Label, Note, Section, Status, Tile, Touch, Words } from '../ui';
import { byPhone } from '../trio';
import { aimOf, eatGoal, monthsOf, planOf, whyNot } from '../weight';
import { useMayAsk } from '../workOut';
import type { Open } from '../../App';
import { EveryDay, Goal, inWords, TargetWeight, Weekdays, type Edit } from './forms';
import { number } from './Today';

const GOOGLE = 'Our app works out your goals by itself. Google only thinks of meals that fit them. It gets what you write here and your goals, but never your name, email, age or weight. Leave it empty if you do not want that.';

/** How somebody wants their body to be. A second tap takes it back. */
export function Looks({ settings: { coach }, change }: Edit) {
  const { look = '', words = '' } = coach ?? {};
  return (
    <>
      <Card style={styles.wide}>
        <Label>No embarrassments with fat</Label>
        <Words value={words} onDone={(words) => change({ coach: { ...coach, look, words } })} placeholder="I want my belly gone and nice arms" most={MOST_WORDS} />
      </Card>
      <Section>OR TAP ONE</Section>
      <Grid>
        {LOOKS.map(([name, about]) => (
          <Tile key={name} title={name === look ? `✓ ${name}` : name} value={about} tint={name === look ? color.green : color.text} onPress={() => change({ coach: { ...coach, look: name === look ? '' : name } })} />
        ))}
      </Grid>
    </>
  );
}

const MEALS = [['breakfast', 'Breakfast', 'Toast with eggs, and tea'], ['lunch', 'Lunch', 'Rice with vegetables'], ['dinner', 'Dinner', 'Soup and bread']] as const;

/** What somebody does all day, and what they eat. The work counts for the calories, the rest is for the meals. */
export function YourDay({ settings: { coach }, change }: Edit) {
  const { life = {}, look = '' } = coach ?? {};
  const say = (part: Partial<Life>) => change({ coach: { ...coach, look, life: { ...life, ...part } } });
  const works = !!life.job && life.job !== 'none';
  return (
    <>
      <Card style={styles.wide}>
        <Label>What do you do for a living?</Label>
        <Words value={life.work ?? ''} onDone={(work) => say({ work })} placeholder="Nurse, on the day shift" most={MOST_LIFE} />
      </Card>
      <Section>AT WORK YOU ARE MOSTLY</Section>
      <Grid>
        {JOBS.map(({ id, name }) => (
          <Tile key={id} title={id === life.job ? `✓ ${name}` : name} tint={id === life.job ? color.green : color.text} onPress={() => say({ job: id === life.job ? undefined : id })} />
        ))}
      </Grid>
      {works && (
        <>
          <Weekdays tint={color.green} chosen={life.days ?? [1, 2, 3, 4, 5]} onChange={(days) => say({ days })} />
          <Grid>
            <Goal name="Hours of a work day" unit="h" step={1} most={24} tint={color.green} value={life.hours ?? HOURS} onChange={(hours) => say({ hours })} />
          </Grid>
        </>
      )}
      <Section>A NORMAL DAY</Section>
      <Card style={styles.wide}>
        <Words value={life.day ?? ''} onDone={(day) => say({ day })} placeholder="Up at 7, home by 6, gym in the evening, in bed at 11" most={MOST_LIFE} />
      </Card>
      <Section>WHAT YOU USUALLY EAT</Section>
      {MEALS.map(([key, name, example]) => (
        <Card key={key} style={styles.wide}>
          <Label>{name}</Label>
          <Words value={life[key] ?? ''} onDone={(text) => say({ [key]: text })} placeholder={example} most={MOST_LIFE} />
        </Card>
      ))}
      <Note>{GOOGLE}</Note>
    </>
  );
}

/** Everyone is asked once. Later it is in Food, under Goals. */
export function Body({ close }: { close: () => void }) {
  const { settings } = useData();
  useEditing();
  const edit = { settings, change: saveSettings };
  const { food, foodGym, gymDays } = settings;
  return (
    <>
      <Head title="What you want"><Button small title="Done" onPress={close} /></Head>
      <Note>A few questions, so that the numbers and the meals fit you.</Note>
      <Section big>Your work and your food</Section>
      <YourDay {...edit} />
      <Section big>How do you want your body to be?</Section>
      <Looks {...edit} />
      <Section big>Target weight</Section>
      <TargetWeight short {...edit} />
      <Section big>Change your goals yourself</Section>
      <EveryDay {...edit} only={['food']}>
        {food > 0 && gymDays.length > 0 && <Goal name="Food, gym day" unit="kcal" step={50} most={10_000} tint={color.orange} value={foodGym || food} onChange={(value) => saveSettings({ foodGym: value })} />}
        <Goal name="Protein" unit="g" step={5} most={500} tint={color.blue} value={proteinOf(settings)} onChange={(protein) => saveSettings({ protein })} />
      </EveryDay>
      <Note>With food at 0 it follows your target weight, and with protein at 0 it is 1.6 g for every kilo you weigh.</Note>
      <Button strong title="Done" onPress={close} />
    </>
  );
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** What somebody wants, in one card. A tap changes it. */
export function Wanted({ settings, open }: { settings: Edit['settings']; open: Open }) {
  const { coach, gymDays, target } = settings;
  const { kilos, gain } = aimOf(settings);
  const [look, words] = [coach?.look || '', coach?.words || ''];
  const days = [1, 2, 3, 4, 5, 6, 0].filter((day) => gymDays.includes(day));
  return (
    <>
      <Section big>What you want</Section>
      <Touch name="Change what you want" onPress={() => open('body')} radius={22} style={[styles.card, styles.wanted]}>
        <View style={styles.line}>
          <Text style={styles.look}>{look || (words ? 'In your words' : 'How do you want your body to be?')}</Text>
          <Text style={styles.change}>{look || words ? 'Change' : 'Choose'}</Text>
        </View>
        {words !== '' && <Text style={styles.words}>“{words}”</Text>}
        {!look && !words && <Text style={styles.words}>Then our app works out your goals.</Text>}
        {(kilos > 0 || days.length > 0 || !!coach?.life?.work) && (
          <View style={styles.facts}>
            {kilos > 0 && <Text style={styles.fact}>{gain ? 'Gain' : 'Lose'} {kilos} kg in {monthsOf(target)} months</Text>}
            {days.length > 0 && <Text style={styles.fact}>Gym on {days.map((day) => WEEK[day]).join(', ')}</Text>}
            {coach?.life?.work && <Text style={styles.fact}>{coach.life.work}</Text>}
          </View>
        )}
      </Touch>
    </>
  );
}

/** One suggested goal, next to the one there is now */
const Better = ({ name, tint, unit, to, now, wrong = false }: { name: string; tint: string; unit: string; to: number; now: number; wrong?: boolean }) => (
  <View style={styles.line} accessible>
    <View style={styles.named}>
      <Text style={[styles.name, { color: tint }]}>{name}</Text>
      <Text style={[styles.now, to === now && styles.same]}>{to === now ? '✓ Your goal' : now ? `Your goal ${wrong ? 'stays' : 'is'} ${number(now)}` : 'No goal yet'}</Text>
    </View>
    <Text style={[styles.to, wrong && { color: color.red }]}>{number(to)}<Text style={styles.now}> {unit}</Text></Text>
  </View>
);

/** What our app suggests. It only becomes a goal with a tap. */
export function Suggested({ open }: { open: Open }) {
  const data = useData();
  const { settings } = data;
  const { coach, gymDays, goals } = settings;
  const { advice } = coach ?? {};
  const reason = reasonFor(data);
  const plan = planOf(data);
  if (!hasWish(coach)) return null;
  const wrong = advice?.unsafe && plan && typeof plan !== 'string' ? whyNot(plan, monthsOf(settings.target)) : null;
  const taken = advice && !advice.unsafe && isTaken(settings, advice);
  const normalDay = [1, 2, 3, 4, 5, 6, 0].find((day) => !gymDays.includes(day));
  return (
    <>
      <Section big>Suggested for you</Section>
      {!knowsWork(coach.life) && (
        <Card style={[styles.wide, styles.suggested]}>
          <Text style={styles.look}>Tell us about your day</Text>
          <Text style={styles.words}>What you do for a living, and what you eat. Without that these numbers do not know that you work.</Text>
          <Button strong title="Answer the questions" onPress={() => open('body')} />
        </Card>
      )}
      {!reason && <Note>{typeof plan === 'string' ? plan : 'Tap “What you want” and set how much you want to lose or gain, then our app works out your goals.'}</Note>}
      {reason && advice && (
        <Card style={[styles.wide, styles.suggested]}>
          <Better name={advice.eatGym ? 'Eat, normal day' : 'Eat'} tint={color.orange} unit="kcal" wrong={!!advice.unsafe} to={advice.eat} now={eatGoal(data, normalDay)} />
          {advice.eatGym && <Better name="Eat, gym day" tint={color.orange} unit="kcal" wrong={!!advice.unsafe} to={advice.eatGym} now={eatGoal(data, gymDays[0])} />}
          <Better name="Protein" tint={color.blue} unit="g" to={advice.protein} now={proteinOf(settings)} />
          {!byPhone(settings) && <Better name={advice.moveGym ? 'Move, normal day' : 'Move'} tint={color.red} unit="kcal" to={advice.move} now={goals.normal.move} />}
          {!byPhone(settings) && !!advice.moveGym && <Better name="Move, gym day" tint={color.red} unit="kcal" to={advice.moveGym} now={goals.gym.move} />}
          {wrong && (
            <View style={styles.named} accessible>
              <Text style={styles.wrong}>This goal is wrong for your body</Text>
              <Text style={styles.why}>{wrong}</Text>
            </View>
          )}
          {taken ? (
            <Text style={styles.taken}>✓ These are your goals now</Text>
          ) : (
            <Button
              strong
              title="Use these goals"
              disabled={advice.unsafe}
              onPress={() => {
                saveSettings(taking(settings, advice));
                feel.done();
              }}
            />
          )}
        </Card>
      )}
      {reason && plan && typeof plan !== 'string' && plan.change !== 0 && !wrong && <Note>{inWords(plan, settings)}</Note>}
      {reason && plan && typeof plan !== 'string' && plan.guessed && (
        <Note>An estimate for now, from your height, weight, age and work. After three whole days our app knows how much you really move, and works them out again.</Note>
      )}
      {reason && advice && <Note>Our app looks at them again every Monday, and when you change something.</Note>}
    </>
  );
}

/** Meals close to what somebody eats anyway, from Google. Without an answer nothing else is missing. */
export function MealIdeas() {
  const { settings: { coach } } = useData();
  const { busy, failed } = useAdvising();
  const may = useMayAsk();
  const { advice, life } = coach ?? {};
  if (!may || !advice) return null;
  const { ideas } = advice;
  if (!ideas && !busy && !failed) return null;
  return (
    <>
      <Section big>Meals that fit</Section>
      {ideas && (
        <Card style={[styles.wide, styles.suggested]}>
          {ideas.why !== '' && <Text style={styles.why}>{ideas.why}</Text>}
          {MEALS.map(([key, name]) => ideas[key] !== '' && (
            <View key={key} style={styles.named} accessible>
              <Text style={[styles.name, { color: color.orange }]}>{name}</Text>
              <Text style={styles.why}>{ideas[key]}</Text>
            </View>
          ))}
          {ideas.tip !== '' && (
            <View style={styles.named} accessible>
              <Text style={[styles.name, { color: color.green }]}>For your day</Text>
              <Text style={styles.why}>{ideas.tip}</Text>
            </View>
          )}
        </Card>
      )}
      {busy && <Status>Google thinks of meals…</Status>}
      {!busy && !ideas && failed && (
        <>
          <Note>Google has no meals for you right now. Your goals do not need it.</Note>
          <Button small title="Try again" onPress={() => void askIdeas()} />
        </>
      )}
      {ideas && <Note>{hasLife(life) ? 'Ideas from Google, close to what you eat anyway.' : 'Ideas from Google. They fit better once you say what you usually eat.'} The amounts are only a guide: log what you really eat.</Note>}
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%' },
  card: { width: '100%', backgroundColor: color.card, borderRadius: 22, padding: 16 },
  wanted: { gap: 8 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  look: { color: color.text, fontSize: 22, fontWeight: '700', flexShrink: 1 },
  change: { color: color.blue, fontSize: 15, fontWeight: '600' },
  words: { color: color.soft, fontSize: 15, lineHeight: 21 },
  facts: { gap: 3, marginTop: 2 },
  fact: { color: color.green, fontSize: 15, fontWeight: '600' },
  suggested: { padding: 16, gap: 14 },
  named: { gap: 2, flexShrink: 1 },
  name: { fontSize: 16, fontWeight: '600' },
  now: { color: color.dim, fontSize: 13, fontWeight: '400' },
  same: { color: color.green },
  to: { color: color.text, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  wrong: { color: color.red, fontSize: 16, fontWeight: '700' },
  why: { color: color.soft, fontSize: 15, lineHeight: 21 },
  taken: { color: color.green, fontSize: 16, fontWeight: '700', textAlign: 'center' },
});
