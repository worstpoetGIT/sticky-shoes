// The fields of Goals and Settings, which someone new also gets one after the other
import { StyleSheet, Text, View } from 'react-native';
import type { Profile, RingGoals } from '../calc';
import { useData, type Settings } from '../data';
import { color } from '../theme';
import { Card, Choice, Grid, Label, NumberField, Touch } from '../ui';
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

export const EveryDay = ({ settings, change, only }: Edit & { only?: ('water' | 'sleep' | 'food')[] }) => (
  <Grid>
    {OTHER_GOALS.filter(({ key }) => !only || only.includes(key)).map(({ key, ...rest }) => (
      <Goal key={key} {...rest} value={settings[key]} onChange={(value) => change({ [key]: value })} />
    ))}
  </Grid>
);

export const BottleSize = ({ settings: { bottle }, change }: Edit) => (
  <Choice options={BOTTLES} chosen={String(bottle) as '750'} onChoose={(size) => change({ bottle: Number(size) })} />
);

export function AboutYou({ settings: { profile }, change }: Edit) {
  const about = (part: Partial<Profile>) => change({ profile: { ...profile, ...part } });
  return (
    <Card>
      <Choice options={SEXES} chosen={profile.sex === 'male' ? 'Male' : profile.sex === 'female' ? 'Female' : ('' as 'Male')} onChoose={(sex) => about({ sex: sex === 'Male' ? 'male' : 'female' })} />
      <View style={styles.about}>
        {([['born', 'Year of birth', 2100], ['height', 'Height, cm', 250], ['weight', 'Weight, kg', 400]] as const).map(([key, name, most]) => (
          <View key={key} style={styles.aboutItem}>
            <Text style={styles.unit}>{name}</Text>
            {key === 'born' ? <Year value={profile.born} onDone={(born) => about({ born })} /> : <NumberField value={profile[key]} most={most} onDone={(value) => about({ [key]: value })} />}
          </View>
        ))}
      </View>
    </Card>
  );
}

export function TargetWeight({ settings, change }: Edit) {
  const plan = planOf({ ...useData(), settings });
  const { target } = settings;
  return (
    <Card>
      <View style={styles.about}>
        <View style={styles.aboutItem}>
          <Text style={styles.unit}>Target, kg</Text>
          <NumberField value={target.weight} most={400} onDone={(weight) => change({ target: { ...target, weight } })} />
        </View>
        <View style={styles.pace}>
          <Text style={styles.unit}>Kilos a week</Text>
          <Choice options={SPEEDS} chosen={String(target.pace)} onChoose={(pace) => change({ target: { ...target, pace: Number(pace) } })} />
        </View>
      </View>
      {typeof plan === 'string' && <Text style={styles.unit}>{plan}</Text>}
      {plan && typeof plan !== 'string' && (
        <>
          <View style={styles.about}>
            {([['Burn a day', plan.burn, color.red], ['Of that, moving', plan.move, color.red], ['Eat a day', plan.eat, color.orange]] as const).map(([name, value, tint]) => (
              <View key={name} style={styles.aboutItem}>
                <Text style={styles.planNumber}>{number(value)}</Text>
                <Text style={[styles.unit, { color: tint }]}>{name}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.unit}>
            {plan.change
              ? `${Math.abs(plan.change)} kg to ${plan.change < 0 ? 'lose' : 'gain'}, about ${plan.weeks} ${plan.weeks === 1 ? 'week' : 'weeks'} at ${Number(plan.pace.toFixed(2))} kg a week.`
              : 'You are at your target. This keeps you there.'}
          </Text>
        </>
      )}
    </Card>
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
  goal: { flexGrow: 1, flexBasis: '45%', paddingBottom: 6, gap: 2 },
  goalName: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 24, lineHeight: 28, fontWeight: '600' },
  value: { flexDirection: 'row', alignItems: 'center' },
  number: { width: 64, fontSize: 19, fontWeight: '700', textAlign: 'center' },
  unit: { color: color.dim, fontSize: 13 },
  about: { flexDirection: 'row', gap: 12 },
  aboutItem: { flex: 1, minWidth: 0 },
  pace: { flex: 2.4, minWidth: 0 },
  planNumber: { color: color.text, fontSize: 21, fontWeight: '700' },
});
