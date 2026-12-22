import { useEffect, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { exportText, saveSettings, useData } from '../data';
import type { Profile, RingGoals } from '../calc';
import { feel } from '../haptics';
import { deleteAccount, signOut, sync, useAccount } from '../server';
import { accountId } from '../store';
import { color } from '../theme';
import { Card, Choice, Grid, Head, Label, Note, NumberField, Row, Section, Touch } from '../ui';
import { syncWatch, useWatch } from '../watch';
import type { Open } from '../../App';

const DAYS = [1, 2, 3, 4, 5, 6, 0];
const NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SETS = ['Normal days', 'Gym days'] as const;
const BOTTLES = ['250', '500', '750', '1000'] as const;
const SEXES = ['Female', 'Male'] as const;

const RING_GOALS: { key: keyof RingGoals; name: string; unit: string; step: number; most: number; tint: string }[] = [
  { key: 'move', name: 'Move', unit: 'kcal', step: 10, most: 5000, tint: color.red },
  { key: 'exercise', name: 'Exercise', unit: 'min', step: 5, most: 600, tint: color.yellow },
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

const fail = (error: unknown) => {
  feel.failed();
  Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
};

export function Settings({ open }: { open: Open }) {
  const { settings } = useData();
  const { email, status } = useAccount();
  const watch = useWatch();
  const [set, setSet] = useState<(typeof SETS)[number]>('Normal days');
  const [added, setAdded] = useState(false);
  useEffect(() => void accountId().then((id) => setAdded(id !== ''), () => {}), []);

  const which = set === 'Gym days' ? 'gym' : 'normal';
  const { goals, gymDays, profile, bottle } = settings;
  const about = (change: Partial<Profile>) => saveSettings({ profile: { ...profile, ...change } });

  const leave = () =>
    Alert.alert('Sign out?', 'Your data stays on the server. The copy on this phone is removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          if (await signOut().catch(() => false)) return;
          Alert.alert('Not everything is on the server yet', 'If you sign out now, the newest changes are lost.', [
            { text: 'Stay signed in', style: 'cancel' },
            { text: 'Sign out anyway', style: 'destructive', onPress: () => void signOut(true).catch(fail) },
          ]);
        },
      },
    ]);
  const destroy = () =>
    Alert.alert('Delete your account?', 'This removes all your data from the server and from this phone. It cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: () => void deleteAccount().catch(fail) },
    ]);
  const save = () => {
    try {
      const file = new File(Paths.cache, 'sticky-shoes.json');
      file.create({ overwrite: true });
      file.write(exportText());
      Share.share({ url: file.uri }).catch(fail);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <>
      <Head title="Settings" />
      <Section>GOALS</Section>
      <Choice options={SETS} chosen={set} onChoose={setSet} />
      {which === 'gym' && (
        <View style={styles.days}>
          {DAYS.map((day) => {
            const on = gymDays.includes(day);
            return (
              <Touch key={day} onPress={() => saveSettings({ gymDays: on ? gymDays.filter((other) => other !== day) : [...gymDays, day] })} style={styles.day}>
                <Text style={[styles.dayText, on && styles.dayOn]}>{NAMES[day]}</Text>
              </Touch>
            );
          })}
        </View>
      )}
      <Grid>
        {RING_GOALS.map(({ key, ...rest }) => (
          <Goal
            key={which + key}
            {...rest}
            value={goals[which][key]}
            onChange={(value) => saveSettings({ goals: { ...goals, [which]: { ...goals[which], [key]: value } } })}
          />
        ))}
      </Grid>
      <Note>
        {which === 'gym' && !gymDays.length
          ? 'Tap the days you go to the gym. The other days use your normal goals.'
          : 'Tap a number to type it. The goals of the day go to your watch at the next sync. A goal of 0 is not sent.'}
      </Note>
      <Section>EVERY DAY</Section>
      <Grid>
        {OTHER_GOALS.map(({ key, ...rest }) => (
          <Goal key={key} {...rest} value={settings[key]} onChange={(value) => saveSettings({ [key]: value })} />
        ))}
      </Grid>
      <Section>ABOUT YOU</Section>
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
      <Note>Used to estimate what you burn at rest and your exercise minutes.</Note>
      <Section>WATCH</Section>
      <Card>
        <Row title="Sync now" value={watch.phase === 'off' ? (watch.battery === null ? '' : `${watch.battery}% battery`) : watch.message} onPress={syncWatch} />
        <Row title="Watch and Huawei account ID" value={added ? 'Added' : 'Add'} onPress={() => open('watch')} />
      </Card>
      <Section>APP</Section>
      <Card>
        <Label>Bottle size, ml</Label>
        <Choice options={BOTTLES} chosen={String(bottle) as '750'} onChoose={(size) => saveSettings({ bottle: Number(size) })} />
        <Row title="Export my data" onPress={save} />
      </Card>
      <Section>ACCOUNT</Section>
      <Card>
        <Row title="Signed in" value={email ?? ''} />
        <Row title="Server" value={{ saved: 'Everything saved', saving: 'Saving…', waiting: 'Waiting for internet' }[status]} onPress={() => void sync()} />
        <Row title="Sign out" onPress={leave} />
        <Row title="Delete my account" tint={color.red} onPress={destroy} />
      </Card>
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
});
