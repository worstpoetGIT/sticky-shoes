import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { AppState, Keyboard, StyleSheet } from 'react-native';
import { askAll } from '../asking';
import { getData, saveSettings, useData, watchless, type Settings } from '../data';
import { feel } from '../haptics';
import type { Shape } from '../icons';
import { openPhoneSettings, PERMISSIONS, type Allowed } from '../permissions';
import { readPhone } from '../phone';
import { sync } from '../server';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Grid, Head, Label, Note, Section } from '../ui';
import { Looks, YourDay } from './Body';
import { AboutYou, BottleSize, EveryDay, GymDays, Rings, TargetWeight, type Edit } from './forms';

const SIGNS: Record<(typeof PERMISSIONS)[number]['id'], { shape: Shape; tint: string }> = {
  battery: { shape: 'flame', tint: color.red },
  gps: { shape: 'distance', tint: color.orange },
  steps: { shape: 'steps', tint: color.green },
  live: { shape: 'flame', tint: color.red },
  notices: { shape: 'bell', tint: color.blue },
};

/** A no is fine too: the app works without, only with less */
function Permissions() {
  const [allowed, setAllowed] = useState<Partial<Record<string, Allowed>>>({});
  const put = (id: string, state: Allowed) => setAllowed((all) => ({ ...all, [id]: state }));
  const look = useCallback(() => PERMISSIONS.forEach(({ id, look }) => look().then((state) => put(id, state), () => put(id, 'no'))), []);
  useEffect(() => {
    look();
    // Back from the settings of the phone
    const watching = AppState.addEventListener('change', (now) => now === 'active' && look());
    return () => watching.remove();
  }, []);
  return (
    <Grid>
      {PERMISSIONS.map(({ id, name, why, ask }) => (
        <Card key={id} style={styles.permission}>
          <CardTitle {...SIGNS[id]}>{name}</CardTitle>
          <Text style={styles.why}>{why}</Text>
          {allowed[id] === 'yes' && <Text style={styles.yes}>Allowed</Text>}
          {allowed[id] === 'ask' && <Button strong small title="Allow" onPress={() => ask().then((state) => put(id, state), () => put(id, 'no'))} />}
          {allowed[id] === 'no' && <Button small title="Open settings" onPress={openPhoneSettings} />}
        </Card>
      ))}
    </Grid>
  );
}

const STEPS: { title: string; about: string; Fields: ComponentType<Edit> }[] = [
  { title: 'Permissions', about: 'What Sticky Shoes may use on your phone. You can say no, and change it later.', Fields: Permissions },
  { title: 'About you', about: 'To work out what your body burns. Check them well: only the weight can be changed later.', Fields: (edit) => <AboutYou {...edit} weighed /> },
  { title: 'Target weight', about: 'How much you want to lose or gain, and in how many months. It gives the calories to eat each day. Leave it at 0 for none.', Fields: TargetWeight },
  { title: 'Your body', about: 'How do you want your body to be? You are only asked once.', Fields: Looks },
  { title: 'Your day', about: 'So that the numbers know what you do all day, and the meals are ones you like. Leave empty what you do not want to say.', Fields: YourDay },
  { title: 'Daily goals', about: 'What your rings and steps count towards on a normal day.', Fields: (edit) => <Rings {...edit} which="normal" /> },
  {
    title: 'Gym days',
    about: 'Tap the days you train. Those days can have higher goals.',
    Fields: (edit) => (
      <>
        <GymDays {...edit} />
        {edit.settings.gymDays.length > 0 && <Rings {...edit} which="gym" />}
      </>
    ),
  },
  {
    title: 'Water',
    about: 'How much you want to drink in a day, and the size of your bottle.',
    Fields: (edit) => (
      <EveryDay {...edit} only={['water']}>
        <Card>
          <Label>Bottle size, ml</Label>
          <BottleSize {...edit} />
        </Card>
      </EveryDay>
    ),
  },
  { title: 'Sleep and food', about: 'Hours of sleep and calories to eat. Leave food at 0 to follow your target weight.', Fields: (edit) => <EveryDay {...edit} only={watchless(edit.settings) ? ['food'] : ['sleep', 'food']} /> },
];

/** After the first sign-in: the permissions, then every kind of goal. Saved at the end, all at once. */
export function SetUp({ waiting, frame: Frame }: { waiting: boolean; frame: ComponentType<{ children: ReactNode }> }) {
  // Nobody is asked: whoever has one connects it in Settings
  const [settings, setSettings] = useState<Settings>({ watch: 'none', ...useData().settings });
  const latest = useRef(settings);
  latest.current = settings;
  const [step, setStep] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlow(true), 6000);
    return () => clearTimeout(timer);
  }, [waiting]);

  if (waiting)
    return (
      <Frame>
        <Head title="Sticky Shoes" />
        <Note>Getting your data…</Note>
        {slow && <Button title="Try again" onPress={() => void sync()} />}
      </Frame>
    );

  const { title, about, Fields } = STEPS[step];
  const last = step === STEPS.length - 1;
  const change = (part: Partial<Settings>) => setSettings((all) => ({ ...all, ...part }));
  /** A number that is still being typed is only kept when its field lets go */
  const go = (what: () => void) => {
    if (!Keyboard.isVisible()) return what();
    Keyboard.dismiss();
    setTimeout(what, 120);
  };
  const next = () => {
    // What was not tapped is asked now, so that nobody goes on without having seen the questions
    if (Fields === Permissions) return void askAll(watchless(latest.current)).finally(() => setStep(step + 1));
    if (!last) return setStep(step + 1);
    const { profile: { weight }, weights } = latest.current;
    // The first weighing, and from then on they are on the Weight page
    saveSettings({ ...latest.current, ...(weight > 0 && !Object.keys(weights ?? {}).length && { weights: { [getData().today]: weight } }), coach: { life: {}, ...(latest.current.coach ?? { look: '' }) } });
    void readPhone('now');
    feel.done();
  };
  return (
    // A new page starts at the top
    <Frame key={step}>
      <Section>{`STEP ${step + 1} OF ${STEPS.length}`}</Section>
      <Head title={title} />
      <Note>{about}</Note>
      <Fields settings={settings} change={change} />
      <Button strong title={last ? 'Start' : 'Next'} onPress={() => go(next)} />
      {step > 0 && <Button title="Back" onPress={() => go(() => setStep(step - 1))} />}
      <Note>{title === 'About you' ? 'Your weight is on the Weight page later, the others at the end of Today.' : 'You can change all of this later in Goals, Food and Settings.'}</Note>
    </Frame>
  );
}

const styles = StyleSheet.create({
  permission: { justifyContent: 'space-between' },
  why: { color: color.dim, fontSize: 14, lineHeight: 19 },
  yes: { color: color.green, fontSize: 14, lineHeight: 32, fontWeight: '600', textAlign: 'center' },
});
