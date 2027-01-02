// The fields of Goals and Settings, which someone new also gets one after the other
import { Fragment, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { dayStart, type Profile, type RingGoals } from '../calc';
import { useData, type Settings } from '../data';
import { Text } from '../Text';
import { color } from '../theme';
import { Card, Choice, Fact, Grid, Label, Note, NumberField, Touch } from '../ui';
import { byPhone } from '../trio';
import { aimAt, aimOf, follow, MONTHS, monthsOf, planOf, whyNot, type DayPlan, type Plan } from '../weight';
import { number } from './Today';

export type Edit = { settings: Settings; change: (change: Partial<Settings>) => void };

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BOTTLES = ['250', '500', '750', '1000'] as const;
const LONG = MONTHS.map(String);
const WAYS = ['Lose', 'Gain'] as const;
const SEXES = ['Female', 'Male'] as const;

const RING_GOALS: { key: keyof RingGoals; name: string; unit: string; step: number; most: number; tint: string }[] = [
  { key: 'move', name: 'Move', unit: 'kcal', step: 10, most: 5000, tint: color.red },
  { key: 'exercise', name: 'Exercise', unit: 'min', step: 5, most: 600, tint: color.leaf },
  { key: 'stand', name: 'Stand', unit: 'h', step: 1, most: 24, tint: color.blue },
  { key: 'steps', name: 'Steps', unit: '', step: 500, most: 99_999, tint: color.green },
];
/** The rings of someone without a watch. The third one, water, is the same every day, and stands with those. */
const PHONE_GOALS = (['steps', 'exercise'] as const).map((name) => ({ ...RING_GOALS.find(({ key }) => key === name)!, ...(name === 'steps' && { tint: color.red }) }));
const OTHER_GOALS = [
  { key: 'water', name: 'Water', unit: 'ml', step: 250, most: 10_000, tint: color.cyan },
  { key: 'sleep', name: 'Sleep', unit: 'h', step: 1, most: 24, tint: color.purple },
  { key: 'food', name: 'Food', unit: 'kcal', step: 50, most: 10_000, tint: color.orange },
] as const;

export function Goal({ name, unit, step, most, tint, value, onChange }: {
  name: string; unit: string; step: number; most: number; tint: string; value: number; onChange: (value: number) => void;
}) {
  // On a narrow phone the number needs the room
  const narrow = useWindowDimensions().width < 375;
  const press = (sign: string, next: number) => (
    <Touch name={`${name} ${sign}`} onPress={() => onChange(Math.min(most, Math.max(0, next)))} style={[styles.step, narrow && styles.slim]}>
      <Text style={styles.sign}>{sign}</Text>
    </Touch>
  );
  return (
    <Card style={styles.goal}>
      <View style={styles.goalName}>
        <View style={[styles.dot, { backgroundColor: tint }]} />
        <Label>{name}</Label>
      </View>
      <View style={styles.stepper}>
        {press('−', value - step)}
        <View style={styles.value}>
          <NumberField value={value} most={most} onDone={onChange} style={styles.number} />
          {unit !== '' && <Text style={styles.unit}>{unit}</Text>}
        </View>
        {press('+', value + step)}
      </View>
    </Card>
  );
}

export function Rings({ settings: { goals, watch }, change, which }: Edit & { which: 'normal' | 'gym' }) {
  return (
    <Grid>
      {(byPhone({ watch }) ? PHONE_GOALS : RING_GOALS).map(({ key, ...rest }) => (
        <Goal
          key={which + key}
          {...rest}
          value={goals[which][key]}
          onChange={(value) => change({ goals: { ...goals, [which]: { ...goals[which], [key]: value } } })}
        />
      ))}
    </Grid>
  );
}

export function Weekdays({ chosen, onChange, tint = color.red }: { chosen: number[]; onChange: (days: number[]) => void; tint?: string }) {
  return (
    <View style={styles.days}>
      {DAYS.map((day) => {
        const on = chosen.includes(day);
        return (
          <Touch key={day} onPress={() => onChange(on ? chosen.filter((other) => other !== day) : [...chosen, day])} style={styles.day}>
            <Text style={[styles.dayText, on && { color: tint }]}>{NAMES[day]}</Text>
          </Touch>
        );
      })}
    </View>
  );
}

export const GymDays = ({ settings: { gymDays }, change }: Edit) => <Weekdays chosen={gymDays} onChange={(gymDays) => change({ gymDays })} />;

export const EveryDay = ({ settings, change, only, children }: Edit & { only?: ('water' | 'sleep' | 'food')[]; children?: ReactNode }) => (
  <Grid>
    {OTHER_GOALS.filter(({ key }) => !only || only.includes(key)).map(({ key, ...rest }) => (
      <Goal key={key} {...rest} value={settings[key]} onChange={(value) => change({ [key]: value })} />
    ))}
    {children}
  </Grid>
);

export const BottleSize = ({ settings: { bottle }, change }: Edit) => (
  <Choice options={BOTTLES} chosen={String(bottle) as '750'} onChoose={(size) => change({ bottle: Number(size) })} />
);

/** `weighed`: also the weight, which only somebody new is asked here. After that it is on the Weight page. */
export function AboutYou({ settings: { profile }, change, weighed = false }: Edit & { weighed?: boolean }) {
  const about = (part: Partial<Profile>) => change({ profile: { ...profile, ...part } });
  return (
    <Grid>
      <Card>
        <Label>Sex</Label>
        <Choice options={SEXES} chosen={profile.sex === 'male' ? 'Male' : profile.sex === 'female' ? 'Female' : ('' as 'Male')} onChoose={(sex) => about({ sex: sex === 'Male' ? 'male' : 'female' })} />
      </Card>
      {([['born', 'Year of birth', 2100], ['height', 'Height, cm', 250], ['weight', 'Weight, kg', 400]] as const).filter(([key]) => weighed || key !== 'weight').map(([key, name, most]) => (
        <Card key={key}>
          <Label>{name}</Label>
          {key === 'born' ? <Year value={profile.born} onDone={(born) => about({ born })} /> : (
            <NumberField decimal value={profile[key]} most={most} onDone={(value) => about({ [key]: value })} />
          )}
        </Card>
      ))}
    </Grid>
  );
}

/** `short`: on a page that says elsewhere what to eat and what is burned */
export function TargetWeight({ settings, change, short = false }: Edit & { short?: boolean }) {
  const data = useData();
  const plan = planOf({ ...data, settings });
  const { target } = settings;
  const { kilos, gain } = aimOf(settings);
  // Without kilos nothing says which way
  const [way, setWay] = useState(gain);
  const up = kilos ? gain : way;
  /** Of a target that is under way, what is left of it */
  const apart = target.weight - settings.profile.weight;
  const toGo = target.weight ? Math.max(0, Math.round((gain ? apart : -apart) * 100) / 100) : 0;
  // The months count from here on
  const set = (kilos: number, months: number, gain = up) => change(follow(aimAt(settings, data.today, kilos, gain, months)));
  if (!settings.profile.weight) return <Note>Type your weight on the Weight page first.</Note>;
  return (
    <>
      <Grid>
        <Card>
          <Choice
            options={WAYS}
            chosen={up ? 'Gain' : 'Lose'}
            onChoose={(to) => {
              setWay(to === 'Gain');
              if (kilos && (to === 'Gain') !== up) set(kilos, monthsOf(target), to === 'Gain');
            }}
          />
          <View style={styles.amount}>
            <NumberField decimal value={kilos} most={100} onDone={(kilos) => set(kilos, monthsOf(target))} style={styles.many} />
            <Text style={styles.unit}>kg</Text>
          </View>
        </Card>
        <Card>
          <Label>In how many months</Label>
          <Choice options={LONG} chosen={String(monthsOf(target))} onChoose={(months) => set(toGo, Number(months))} />
        </Card>
        {!short && plan && typeof plan !== 'string' && (
          <>
            {([['Normal day', plan.normal], ['Gym day', plan.gym]] as const).map(([name, day]) => day && (
              <Fragment key={name}>
                <Fact name={`${name}, you burn`} tint={color.red} value={`≈${number(day.burn)}`} unit="kcal" under="your maintenance" />
                <Fact name={`${name}, eat`} tint={color.orange} value={`≈${number(day.eat)}`} unit="kcal" />
              </Fragment>
            ))}
          </>
        )}
      </Grid>
      {kilos > 0 && <Note>{`From ${target.from ?? settings.profile.weight} kg to ${target.weight} kg.`}</Note>}
      {!short && plan && typeof plan !== 'string' && (
        <Note>
          An estimate for your age, height and weight, with moving as your watch measured it in the last four weeks.
          {!plan.gym && settings.gymDays.length ? ' Your gym days count like the others until three whole ones are measured.' : ''}
        </Note>
      )}
      {plan && <Note>{typeof plan === 'string' ? plan : inWords(plan, settings)}</Note>}
    </>
  );
}

const inMonths = (months: number) => `${months} ${months === 1 ? 'month' : 'months'}`;
/** What the kilos and months that were chosen come to. Our app never changes them. */
export function inWords(plan: Plan, settings: Settings) {
  const { change, months, fast, low, until, normal, gym } = plan;
  if (!change) return 'You are at your target. This keeps you there.';
  const kilos = `${Math.abs(change)} kg to ${change < 0 ? 'lose' : 'gain'}`;
  if (!months || !until) return `${kilos}. With your own food goal your weight will not go there. Tap the months to follow them instead.`;
  const day = ({ count }: DayPlan) => `${number(count)} kcal`;
  const eat = `${kilos} in ${inMonths(monthsOf(settings.target))}: eat about ${day(normal)} a day${gym && gym.count !== normal.count ? `, ${day(gym)} on gym days` : ''}.`;
  const not = whyNot(plan, monthsOf(settings.target));
  if (not) return `${eat} This goal is wrong for your body, so you cannot use it. ${not}`;
  return `${eat}${low ? ' Your own food goal is too little to keep up for months, so your goal is more than that.' : fast ? ' That is fast. If you feel weak or dizzy, take more months.' : ''}`;
}

const Year = ({ value, onDone }: { value: number; onDone: (value: number) => void }) => (
  <NumberField value={value} most={2100} plain onDone={(year) => onDone(year >= 1900 ? year : 0)} />
);

const styles = StyleSheet.create({
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
  dayText: { color: color.off, fontSize: 14, fontWeight: '600' },
  goal: { paddingBottom: 6, gap: 2 },
  goalName: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 32, height: 38, alignItems: 'center', justifyContent: 'center' },
  slim: { width: 24 },
  sign: { color: color.text, fontSize: 24, lineHeight: 28, fontWeight: '600' },
  value: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  number: { width: 56, flexShrink: 1, fontSize: 19, fontWeight: '700', textAlign: 'center' },
  unit: { color: color.dim, fontSize: 13 },
  amount: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  many: { minWidth: 44, fontSize: 24, fontWeight: '700', paddingVertical: 0 },
});
