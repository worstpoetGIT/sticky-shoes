// The fields of Goals and Settings, which someone new also gets one after the other
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Profile, RingGoals } from '../calc';
import { useData, type Settings } from '../data';
import { color } from '../theme';
import { Card, Choice, Fact, Grid, Label, Note, NumberField, Touch } from '../ui';
import { PACES, planOf } from '../weight';
import { number } from './Today';

export type Edit = { settings: Settings; change: (change: Partial<Settings>) => void };

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BOTTLES = ['250', '500', '750', '1000'] as const;
const SPEEDS = PACES.map(String);
const SEXES = ['Female', 'Male'] as const;

const RING_GOALS: { key: keyof RingGoals; name: string; unit: string; step: number; most: number; tint: string }[] = [
  { key: 'move', name: 'Move', unit: 'kcal', step: 10, most: 5000, tint: color.red },
  { key: 'exercise', name: 'Exercise', unit: 'min', step: 5, most: 600, tint: color.leaf },
  { key: 'stand', name: 'Stand', unit: 'h', step: 1, most: 24, tint: color.blue },
  { key: 'steps', name: 'Steps', unit: '', step: 500, most: 99_999, tint: color.green },
];
const OTHER_GOALS = [
  { key: 'water', name: 'Water', unit: 'ml', step: 250, most: 10_000, tint: color.cyan },
  { key: 'sleep', name: 'Sleep', unit: 'h', step: 1, most: 24, tint: color.purple },
  { key: 'food', name: 'Food', unit: 'kcal', step: 50, most: 10_000, tint: color.orange },
] as const;

function Goal({ name, unit, step, most, tint, value, onChange }: {
  name: string; unit: string; step: number; most: number; tint: string; value: number; onChange: (value: number) => void;
}) {
  const press = (sign: string, next: number) => (
    <Touch name={`${name} ${sign}`} onPress={() => onChange(Math.min(most, Math.max(0, next)))} style={styles.step}>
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

export function Rings({ settings: { goals }, change, which }: Edit & { which: 'normal' | 'gym' }) {
  return (
    <Grid>
      {RING_GOALS.map(({ key, ...rest }) => (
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

export function GymDays({ settings: { gymDays }, change }: Edit) {
  return (
    <View style={styles.days}>
      {DAYS.map((day) => {
        const on = gymDays.includes(day);
        return (
          <Touch key={day} onPress={() => change({ gymDays: on ? gymDays.filter((other) => other !== day) : [...gymDays, day] })} style={styles.day}>
            <Text style={[styles.dayText, on && styles.dayOn]}>{NAMES[day]}</Text>
          </Touch>
        );
      })}
    </View>
  );
}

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

export function AboutYou({ settings: { profile }, change }: Edit) {
  const about = (part: Partial<Profile>) => change({ profile: { ...profile, ...part } });
  return (
    <Grid>
      <Card>
        <Label>Sex</Label>
        <Choice options={SEXES} chosen={profile.sex === 'male' ? 'Male' : profile.sex === 'female' ? 'Female' : ('' as 'Male')} onChoose={(sex) => about({ sex: sex === 'Male' ? 'male' : 'female' })} />
      </Card>
      {([['born', 'Year of birth', 2100], ['height', 'Height, cm', 250], ['weight', 'Weight, kg', 400]] as const).map(([key, name, most]) => (
        <Card key={key}>
          <Label>{name}</Label>
          {key === 'born' ? <Year value={profile.born} onDone={(born) => about({ born })} /> : (
            <NumberField decimal={key === 'weight'} value={profile[key]} most={most} onDone={(value) => about({ [key]: value })} />
          )}
        </Card>
      ))}
    </Grid>
  );
}

export function TargetWeight({ settings, change }: Edit) {
  const plan = planOf({ ...useData(), settings });
  const { target } = settings;
  return (
    <>
      <Grid>
        <Card>
          <Label>Target, kg</Label>
          <NumberField decimal value={target.weight} most={400} onDone={(weight) => change({ target: { ...target, weight } })} />
        </Card>
        <Card>
          <Label>Kilos a week</Label>
          <Choice options={SPEEDS} chosen={String(target.pace)} onChoose={(pace) => change({ target: { ...target, pace: Number(pace) } })} />
        </Card>
        {plan && typeof plan !== 'string' && (
          <>
            <Fact name="Burn a day" tint={color.red} value={number(plan.burn)} unit="kcal" />
            <Fact name="Of that, moving" tint={color.red} value={number(plan.move)} unit="kcal" />
            <Fact name="Eat a day" tint={color.orange} value={number(plan.eat)} unit="kcal" />
          </>
        )}
      </Grid>
      {plan && (
        <Note>
          {typeof plan === 'string'
            ? plan
            : plan.change
              ? `${Math.abs(plan.change)} kg to ${plan.change < 0 ? 'lose' : 'gain'}, about ${plan.weeks} ${plan.weeks === 1 ? 'week' : 'weeks'} at ${Number(plan.pace.toFixed(2))} kg a week.`
              : 'You are at your target. This keeps you there.'}
        </Note>
      )}
    </>
  );
}

const Year = ({ value, onDone }: { value: number; onDone: (value: number) => void }) => (
  <NumberField value={value} most={2100} plain onDone={(year) => onDone(year >= 1900 ? year : 0)} />
);

const styles = StyleSheet.create({
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, height: 38, alignItems: 'center', justifyContent: 'center' },
  dayText: { color: color.off, fontSize: 14, fontWeight: '600' },
  dayOn: { color: color.red },
  goal: { paddingBottom: 6, gap: 2 },
  goalName: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 32, height: 38, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 24, lineHeight: 28, fontWeight: '600' },
  value: { flexDirection: 'row', alignItems: 'center' },
  number: { width: 56, fontSize: 19, fontWeight: '700', textAlign: 'center' },
  unit: { color: color.dim, fontSize: 13 },
});
