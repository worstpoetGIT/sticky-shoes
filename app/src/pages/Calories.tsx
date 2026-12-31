// Eating and burning in plain words, on the first page of Food: what is left today, whether it is good food, and what keeps the weight
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { burnOf } from '../burn';
import { dayStart, moveDay } from '../calc';
import { useCredits } from '../credits';
import { sayLogged, tickShake, useData } from '../data';
import { keeps, type Burned, type Kind } from '../energy';
import type { MealName } from '../foods';
import { feel } from '../haptics';
import { mealTimes } from '../reminders';
import { aimOfPlan, deficitOf, deficitsOf, inWords, mealsToday, tallyOf, weekOf, type DayDeficit, type Portion, type Tally } from '../tally';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Note, Section, Touch } from '../ui';
import { verdictOf } from '../verdict';
import { extraToday, planOf } from '../weight';
import { hadShake, scoopOf, wantsShake } from '../shake';
import { number } from './Today';

const KIND: Record<Kind, string> = { normal: 'Normal day', gym: 'Gym day' };
const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** Too little, losing, gaining: what was eaten lights it up from the left */
function Scale({ eaten, goal, hold, burned: { rest } }: Tally) {
  const end = Math.max(hold * 1.2, eaten * 1.02);
  const part = (value: number) => `${Math.min(100, (value / end) * 100)}%` as const;
  const zones = [
    { from: 0, to: rest, tint: color.off, name: `Under ${number(rest)}`, about: 'too little' },
    { from: rest, to: hold, tint: color.green, name: `${number(rest)} to ${number(hold)}`, about: 'you lose weight' },
    { from: hold, to: end, tint: color.orange, name: `Over ${number(hold)}`, about: 'you gain weight' },
  ];
  return (
    <View accessible accessibilityLabel={`Eaten ${eaten} kcal. ${zones.map(({ name, about }) => `${name}: ${about}`).join('. ')}.`} style={styles.scale}>
      <View style={styles.above}>
        {goal > 0 && <Text style={[styles.mark, { right: `${100 - Math.min(100, (goal / end) * 100)}%` }]}>Your goal {number(goal)} ▾</Text>}
      </View>
      <View style={styles.bar}>
        {zones.map(({ from, to, tint }) => <View key={from} style={[styles.zone, { left: part(from), width: part(to - from), backgroundColor: tint, opacity: 0.28 }]} />)}
        {zones.map(({ from, to, tint }) => eaten > from && <View key={`${from} eaten`} style={[styles.zone, { left: part(from), width: part(Math.min(to, eaten) - from), backgroundColor: tint }]} />)}
        {goal > 0 && <View style={[styles.goal, { left: part(goal) }]} />}
      </View>
      <View style={styles.zones}>
        {zones.map(({ name, about, tint }) => (
          <View key={about} style={styles.legend}>
            <Text style={[styles.zoneName, { color: tint === color.off ? color.dim : tint }]}>{name}</Text>
            <Text style={styles.small}>{about}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** One tick for the protein shake of the evening. It is food, so it counts in the calories and the protein. */
export function Shake() {
  const data = useData();
  if (!wantsShake(data)) return null;
  const had = hadShake(data);
  const { calories, protein } = scoopOf(data);
  return (
    <Touch
      name={`Protein shake today, ${had ? 'yes' : 'no'}`}
      disabled={had === 'log'}
      radius={22}
      onPress={() => {
        if (!had) feel.done();
        tickShake();
      }}
      style={styles.shake}
    >
      <View style={[styles.tick, had && styles.ticked]}>{had && <Text style={styles.check}>✓</Text>}</View>
      <View style={styles.named}>
        <Text style={styles.name}>Protein shake</Text>
        <Text style={styles.small}>{had === 'log' ? 'Already in your food log' : `${had ? 'Counted' : 'Had it this evening? Tap'}: ${protein ?? 0} g protein, ${number(calories)} kcal`}</Text>
      </View>
    </Touch>
  );
}

/** What is left today. After the last meal: what the day did to the body. */
export function TodaysCalories() {
  const data = useData();
  const tally = tallyOf(data);
  const { today, food, settings: { logged } } = data;
  if (!tally) {
    const plan = planOf(data);
    return <Note>{typeof plan === 'string' ? plan : 'Fill in About you in Goals, and wear your watch for three whole days. Then our app knows what you burn.'}</Note>;
  }
  const { big, name, text, good } = inWords(tally);
  const deficit = deficitOf(tally);
  const extra = extraToday(data);
  const tint = good ? color.green : good === false ? color.red : color.text;
  const before = moveDay(today, -1);
  const forgotten = !!logged?.length && before > logged[0] && !logged.includes(before) && food.some(({ day }) => day === before);
  return (
    <>
      <Section big>Today</Section>
      <Card style={styles.wide}>
        <Text style={styles.kind}>{KIND[tally.kind]}{tally.done ? ', done' : ''}</Text>
        <View accessible>
          <Text style={[styles.big, { color: tint }]}>{big}</Text>
          <Text style={styles.name}>{name}</Text>
        </View>
        {tally.done ? (
          <View style={styles.rows}>
            <Row name="Eaten" value={number(tally.eaten)} tint={color.orange} />
            <Row name="Burned until midnight" value={`≈ ${number(tally.burned.all)}`} tint={color.red} />
          </View>
        ) : <Scale {...tally} />}
        {deficit && deficit.is !== 'done' && extra > 0 && <Row name="You moved more today" about="so you may eat more" value={`+ ${number(extra)}`} tint={color.orange} />}
        {deficit && deficit.is !== 'done' && <Row name={`${deficit.kcal < 0 ? 'Surplus' : 'Deficit'} ${deficit.is === 'goal' ? 'at your goal' : 'if you stop now'}`} value={`≈ ${number(Math.abs(deficit.kcal))}`} tint={color.green} />}
        <Text style={styles.text}>{text}</Text>
        {tally.done ? (
          <Button small title="I ate something else" onPress={() => sayLogged(today, false)} />
        ) : tally.eaten > 0 && (
          <Button
            strong
            title="That was all for today"
            onPress={() => {
              sayLogged(today, true);
              feel.done();
            }}
          />
        )}
      </Card>
      {!tally.done && tally.eaten > 0 && <Note>Tap it after your last meal. Then you see your real deficit of the day.</Note>}
      {forgotten && (
        <Card style={styles.wide}>
          <Text style={styles.name}>Was all your food of yesterday logged?</Text>
          <Text style={styles.text}>Only whole days count for what you burn.</Text>
          <Button small title="Yes, that was all" onPress={() => { sayLogged(before, true); feel.done(); }} />
        </Card>
      )}
    </>
  );
}

const PLATE: Record<Portion['name'], string> = { Protein: color.blue, Fibre: color.green, Fat: color.orange, Carbs: color.violet };

const MEAL: Record<MealName, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
const TONE = { little: color.orange, good: color.green, much: color.red };
const APART = 12;

/** Is it good food: a card for every meal, to be swiped, with an honest word about it. It begins with the last one that was eaten. */
export function Plate() {
  const data = useData();
  const { mine } = useCredits();
  const [wide, setWide] = useState(0);
  const all = mealsToday(data, mealTimes(data.settings.reminders));
  const last = all.findLastIndex((one) => 'is' in one);
  if (last < 0) return null;
  const losing = aimOfPlan(data) < 0;
  return (
    <>
      <Section big>Is it good food?</Section>
      <View style={styles.row} onLayout={({ nativeEvent }) => setWide(nativeEvent.layout.width)}>
        {wide > 0 && (
          <ScrollView
            key={`${last} ${wide}`}
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            disableIntervalMomentum
            snapToInterval={wide + APART}
            contentOffset={{ x: last * (wide + APART), y: 0 }}
            contentContainerStyle={styles.meals}
          >
            {all.map((one) => (
              <Card key={one.name} style={[styles.wide, styles.roomy, { width: wide }]}>
                <View style={styles.between}>
                  <Text style={styles.mealName}>{MEAL[one.name]}</Text>
                  <Text style={styles.value}>{'is' in one ? number(one.kcal) : '–'}<Text style={styles.small}> of about {number(one.aim)} kcal</Text></Text>
                </View>
                {'is' in one ? (
                  <>
                    <Text style={[styles.verdict, { color: TONE[one.is] }]}>{verdictOf({ is: one.is, meal: one.name, day: data.today, losing, brutal: data.settings.brutal ?? !!mine })}</Text>
                    {one.portions.map((portion) => <Bar key={portion.name} {...portion} />)}
                    {one.portions.some(({ more }) => more) && <Text style={styles.small}>Some of it was logged without every number, so there was more in it than this.</Text>}
                  </>
                ) : <Text style={styles.small}>Nothing logged for {one.name} yet.</Text>}
              </Card>
            ))}
          </ScrollView>
        )}
      </View>
    </>
  );
}

const Bar = ({ name, grams, to, good, text }: Portion) => (
  <View accessible style={styles.portion}>
    <View style={styles.between}>
      <Text style={[styles.name, { color: PLATE[name] }]}>{name}</Text>
      <Text style={styles.value}>{number(grams)}<Text style={styles.small}> of {name === 'Fat' ? 'up to ' : name === 'Carbs' ? 'about ' : ''}{number(to)} g</Text></Text>
    </View>
    <View style={styles.thin}><View style={[styles.full, { width: `${Math.min(100, to ? (grams / to) * 100 : 0)}%`, backgroundColor: PLATE[name] }]} /></View>
    <Text style={[styles.small, good !== null && { color: good ? color.green : color.orange }]}>{good ? '✓ ' : ''}{text}</Text>
  </View>
);

const Row = ({ name, about, value, tint = color.text, strong = false }: { name: string; about?: string; value: string; tint?: string; strong?: boolean }) => (
  <View style={[styles.between, strong && styles.sum]} accessible>
    <View style={styles.named}>
      <Text style={[styles.rowName, { color: tint }]}>{name}</Text>
      {about && <Text style={styles.small}>{about}</Text>}
    </View>
    <Text style={[styles.value, strong && styles.total]}>{value}</Text>
  </View>
);

function Where({ rest, digesting, work, scales, move, counted, all }: Burned) {
  return (
    <View style={styles.rows}>
      <Row name="At rest" about="Your body does this by itself, even in bed" value={number(rest)} />
      <Row name="Digesting food" about="Your body does this by itself" value={number(digesting)} />
      {work > 0 && <Row name="Being at work" about="On your feet, without the steps" value={number(work)} />}
      {scales !== 0 && <Row name="What your scales say" about="A correction, from your weight and your food" value={`${scales > 0 ? '+' : '−'}${number(Math.abs(scales))}`} />}
      <Row
        name="Move"
        tint={color.red}
        about={Math.abs(move - counted) > 5 ? `Your ring, and the only part you do yourself. Your watch says ${number(move)}, but watches count training too high` : 'Your ring, and the only part you do yourself'}
        value={number(counted)}
      />
      <Row strong name="All together" value={`≈ ${number(all)}`} />
    </View>
  );
}

/** The one number behind everything else: eating this much changes nothing */
export function Maintenance() {
  const data = useData();
  const all = keeps(data);
  const [kind, setKind] = useState<Kind>();
  if (!all) return null;
  const chosen = kind ?? (tallyOf(data)?.kind === 'gym' && all.gym ? 'gym' : 'normal');
  const burn = burnOf(data);
  const days = (['normal', 'gym'] as const).flatMap((name) => (all[name] ? [[name, all[name]] as const] : []));
  const shown = (chosen === 'gym' && all.gym) || all.normal;
  return (
    <>
      <Section big>Your maintenance</Section>
      <Card style={[styles.wide, styles.roomy]}>
        <Text style={styles.text}>Eat this much and your weight stays the same. Eat less and you lose, eat more and you gain.</Text>
        <View style={styles.pair}>
          {days.map(([name, { all }]) => (
            <Touch key={name} name={`${KIND[name]}, ${all} kcal. Where it comes from`} disabled={days.length < 2} onPress={() => setKind(name)} radius={16} style={styles.one}>
              <Text style={[styles.kind, name === chosen && days.length > 1 && { color: color.text }]}>{KIND[name]}</Text>
              <Text style={[styles.hold, name !== chosen && { color: color.dim }]}>≈ {number(all)}</Text>
              <Text style={styles.small}>kcal a day</Text>
            </Touch>
          ))}
        </View>
        <Where {...shown} />
      </Card>
      <Note>
        {`Give or take ${all.give} kcal. `}
        {all.part > 0
          ? `Your scales and your food log already count for ${Math.round(all.part * 100)}%. The longer you do both, the surer it gets.`
          : burn.is === 'odd'
            ? 'What you ate and how your weight changed do not fit together. Most often some food was not logged.'
            : `This is an estimate by the formula of Mifflin and St Jeor. Weigh yourself most mornings and log all your food, and after ten days your scales begin to correct it${burn.is === 'learning' && burn.ready ? `. On ${short(burn.ready)} it is measured` : ''}.`}
      </Note>
    </>
  );
}

const JUDGED = { good: color.green, little: color.red, over: color.orange };
const named = (kcal: number) => (kcal < 0 ? 'surplus' : 'deficit');
const TALL = 92;

/** One day: up from the line is a deficit, down from it a surplus */
function DayBar({ one, most, up, chosen, onPress }: { one: DayDeficit; most: number; up: number; chosen: boolean; onPress: () => void }) {
  const { day, is, kcal, judged } = one;
  const name = dayStart(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const high = Math.max(3, (Math.abs(kcal) / most) * TALL);
  return (
    <Touch
      name={`${name}. ${is === 'whole' ? `${number(Math.abs(kcal))} kcal ${named(kcal)}` : is === 'today' ? 'not over yet' : is === 'part' ? 'not all food logged' : 'no food logged'}`}
      radius={12}
      onPress={onPress}
      style={styles.day}
    >
      <View style={{ height: up + (is === 'whole' && kcal < 0 ? high : 0), width: '100%', alignItems: 'center' }}>
        {is === 'whole' ? (
          <>
            <Text style={[styles.over, { bottom: undefined, top: kcal < 0 ? up - 18 : up - high - 18 }]}>{number(Math.abs(kcal))}</Text>
            <View style={[styles.column, { top: kcal < 0 ? up : up - high, height: high, backgroundColor: JUDGED[judged!], opacity: chosen ? 1 : 0.75 }]} />
          </>
        ) : <Text style={[styles.over, { top: up - 20 }]}>{is === 'today' ? '…' : is === 'part' ? '?' : '–'}</Text>}
      </View>
      <View style={{ flex: 1 }} />
      <Text style={[styles.small, chosen && { color: color.text, fontWeight: '700' }]}>{dayStart(day).toLocaleDateString('en-GB', { weekday: 'short' })}</Text>
    </Touch>
  );
}

/** Burned minus eaten: of every one of the last seven days, and all of them together */
export function YourDeficit() {
  const data = useData();
  const tally = tallyOf(data);
  const week = deficitsOf(data);
  const [picked, setPicked] = useState<string | null>(null);
  if (!tally || !week) return null;
  const most = Math.max(500, ...week.days.map(({ kcal }) => Math.abs(kcal)));
  const up = 20 + Math.max(24, ...week.days.map(({ kcal }) => (Math.max(0, kcal) / most) * TALL));
  const down = Math.max(0, ...week.days.map(({ kcal }) => (Math.max(0, -kcal) / most) * TALL));
  const one = week.days.find(({ day }) => day === picked);
  return (
    <>
      <Section big>Your deficit</Section>
      <Card style={styles.wide}>
        <Text style={styles.kind}>Last 7 days</Text>
        <View style={[styles.days, { height: up + down + 26 }]}>
          <View style={[styles.line, { top: up }]} />
          {week.days.map((day) => <DayBar key={day.day} one={day} most={most} up={up} chosen={day.day === picked} onPress={() => setPicked(day.day === picked ? null : day.day)} />)}
        </View>
        <View style={styles.signs}>
          {([[color.green, tally.aim > 0 ? 'as planned' : 'deficit'], [color.orange, 'surplus'], [color.red, 'too little food']] as const)
            .filter(([tint]) => week.days.some(({ judged }) => judged && JUDGED[judged] === tint))
            .map(([tint, said]) => <View key={said} style={styles.sign}><View style={[styles.spot, { backgroundColor: tint }]} /><Text style={styles.small}>{said}</Text></View>)}
        </View>
        {one && (
          <View style={styles.picked}>
            <Text style={styles.name}>{dayStart(one.day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
            <Text style={styles.text}>
              {one.is === 'whole' ? `You ate ${number(one.eaten)} and burned about ${number(one.burned)}: ≈ ${number(Math.abs(one.kcal))} kcal ${named(one.kcal)}.${one.judged === 'little' ? ' That was too little food.' : ''}`
                : one.is === 'today' ? 'Not over yet. Tap “That was all for today” in Food, under Goals, after your last meal.'
                : one.is === 'part' ? `${number(one.eaten)} kcal logged. Was that all you ate?`
                : 'No food logged, so nobody knows.'}
            </Text>
            {one.is === 'part' && <Button small title="Yes, that was all" onPress={() => { sayLogged(one.day, true); feel.done(); }} />}
          </View>
        )}
        <Text style={styles.text}>
          {week.count === 0 ? 'No day is closed yet. Tap one with a “?” if all of its food is logged.'
            : `${week.count === 1 ? 'One day' : `${week.count} days`} together: ≈ ${number(Math.abs(week.kcal))} kcal ${named(week.kcal)}. ${week.kilos < 0.05 ? 'That changes your weight hardly at all.' : `That is roughly ${week.kilos.toFixed(week.kilos < 0.1 ? 2 : 1)} kg of body fat ${week.kcal < 0 ? 'more' : 'less'}.`}`}
        </Text>
      </Card>
      {week.days.some(({ is }) => is === 'part') && <Note>“?” means that not all food of that day is logged. Such a day has no number, because it would be wrong.</Note>}
    </>
  );
}

/** What decides whether the weight goes the right way */
export function ThisWeek() {
  const data = useData();
  const week = weekOf(data);
  if (!tallyOf(data)) return null;
  return (
    <>
      <Section big>This week</Section>
      {week ? (
        <Card style={styles.wide}>
          <View accessible>
            <Text style={[styles.big, { color: week.judged === 'good' ? color.green : color.text }]}>{number(Math.abs(week.apart))}</Text>
            <Text style={styles.name}>kcal a day {week.apart <= 0 ? 'less' : 'more'} than you burned</Text>
          </View>
          <View style={styles.rows}>
            <Row name="Eaten, a day" value={number(week.eaten)} tint={color.orange} />
            <Row name="Burned, a day" value={`≈ ${number(week.burned)}`} tint={color.red} />
          </View>
          <Text style={styles.text}>
            {week.kilos === 0 ? 'At this pace your weight stays about the same.' : `At this pace you ${week.kilos < 0 ? 'lose' : 'gain'} about ${Math.abs(week.kilos)} kg a week.`}{week.room > 0 ? ` That is faster than your plan: you can eat about ${number(week.room)} more a day.` : ''} From {week.days} whole {week.days === 1 ? 'day' : 'days'} so far.
          </Text>
        </Card>
      ) : (
        <Note>Finish a day with “That was all for today” in Food, under Goals, and your week begins to count.</Note>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  wide: { width: '100%', padding: 16, gap: 12 },
  roomy: { gap: 16 },
  row: { width: '100%' },
  meals: { gap: APART },
  mealName: { color: color.text, fontSize: 22, fontWeight: '800' },
  verdict: { fontSize: 17, lineHeight: 23, fontWeight: '700' },
  kind: { color: color.dim, fontSize: 14, fontWeight: '600' },
  big: { color: color.text, fontSize: 44, lineHeight: 52, fontWeight: '700', fontVariant: ['tabular-nums'] },
  name: { color: color.text, fontSize: 17, fontWeight: '600' },
  text: { color: color.soft, fontSize: 15, lineHeight: 21 },
  small: { color: color.dim, fontSize: 13, fontWeight: '400', lineHeight: 18 },
  scale: { gap: 6 },
  above: { height: 18 },
  mark: { position: 'absolute', color: color.text, fontSize: 13, fontWeight: '600', marginRight: -5 },
  bar: { height: 18, borderRadius: 9, overflow: 'hidden' },
  zone: { position: 'absolute', top: 0, bottom: 0 },
  goal: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: color.text },
  zones: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  legend: { flexShrink: 1 },
  zoneName: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  rows: { gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 14 },
  named: { flexShrink: 1, gap: 1 },
  rowName: { color: color.text, fontSize: 15, fontWeight: '600' },
  value: { color: color.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  sum: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.off, paddingTop: 12 },
  total: { fontSize: 20 },
  days: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: color.off },
  column: { position: 'absolute', width: '62%', borderRadius: 6 },
  over: { position: 'absolute', color: color.text, fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  signs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  sign: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  spot: { width: 9, height: 9, borderRadius: 5 },
  picked: { gap: 8, alignItems: 'flex-start' },
  shake: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: color.card, borderRadius: 22, padding: 16 },
  tick: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: color.off, alignItems: 'center', justifyContent: 'center' },
  ticked: { backgroundColor: color.green, borderColor: color.green },
  check: { color: '#000000', fontSize: 17, lineHeight: 21, fontWeight: '700' },
  portion: { gap: 5 },
  thin: { height: 6, borderRadius: 3, backgroundColor: '#1c1c1e', overflow: 'hidden' },
  full: { height: 6, borderRadius: 3 },
  pair: { flexDirection: 'row', gap: 12 },
  one: { flex: 1, gap: 1 },
  hold: { color: color.text, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
