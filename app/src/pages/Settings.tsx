import { useEffect, useState } from 'react';
import { Alert, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { exportText, saveSettings, useData } from '../data';
import { feel } from '../haptics';
import { deleteAccount, signOut, useAccount } from '../server';
import { accountId } from '../store';
import { color } from '../theme';
import { Card, Choice, Head, Label, Note, Row, Section } from '../ui';
import { syncWatch, useWatch } from '../watch';
import type { Open } from '../../App';
import { AboutYou, BottleSize, EveryDay, GymDays, Rings, TargetWeight } from './forms';

const SETS = ['Normal days', 'Gym days'] as const;

const fail = (error: unknown) => {
  feel.failed();
  Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
};

export function Settings({ open }: { open: Open }) {
  const { settings } = useData();
  const { email } = useAccount();
  const watch = useWatch();
  const [set, setSet] = useState<(typeof SETS)[number]>('Normal days');
  const [added, setAdded] = useState(false);
  useEffect(() => void accountId().then((id) => setAdded(id !== ''), () => {}), []);

  const which = set === 'Gym days' ? 'gym' : 'normal';
  const edit = { settings, change: saveSettings };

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
      {which === 'gym' && <GymDays {...edit} />}
      <Rings {...edit} which={which} />
      <Note>
        {which === 'gym' && !settings.gymDays.length
          ? 'Tap the days you go to the gym. The other days use your normal goals.'
          : 'Tap a number to type it. The goals of the day go to your watch at the next sync. A goal of 0 is not sent.'}
      </Note>
      <Section>EVERY DAY</Section>
      <EveryDay {...edit} />
      <Section>ABOUT YOU</Section>
      <AboutYou {...edit} />
      <Note>Used to estimate what you burn at rest and your exercise minutes.</Note>
      <Section>TARGET WEIGHT</Section>
      <TargetWeight {...edit} />
      <Note>An estimate, in kcal. Change your weight above when it changes, and the numbers follow. With a food goal, moving is worked out from that.</Note>
      <Section>WATCH</Section>
      <Card>
        <Row title="Sync now" value={watch.phase === 'off' ? '' : watch.message} onPress={syncWatch} />
        <Row title="Watch battery" value={watch.battery === null ? 'after the next sync' : `${watch.battery}%`} />
        <Row title="Watch apps" value={watch.apps.going ? watch.message : ''} onPress={() => open('apps')} />
        <Row title="Watch and Huawei account ID" value={added ? 'Added' : 'Add'} onPress={() => open('watch')} />
      </Card>
      <Section>APP</Section>
      <Card>
        <Label>Bottle size, ml</Label>
        <BottleSize {...edit} />
        <Row title="Export my data" onPress={save} />
      </Card>
      <Section>ACCOUNT</Section>
      <Card>
        <Row title="Signed in" value={email ?? ''} />
        <Row title="Sign out" onPress={leave} />
        <Row title="Delete my account" tint={color.red} onPress={destroy} />
      </Card>
    </>
  );
}
