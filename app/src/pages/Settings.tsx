import { useEffect, useState } from 'react';
import { Alert, Share } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { exportText, saveSettings, useData } from '../data';
import { feel } from '../haptics';
import { music } from '../core';
import { deleteAccount, signOut, useAccount } from '../server';
import { accountId } from '../store';
import { color } from '../theme';
import { Card, Grid, Head, Label, Section, Tile } from '../ui';
import { syncWatch, useWatch } from '../watch';
import type { Open } from '../../App';
import { BottleSize } from './forms';

const fail = (error: unknown) => {
  feel.failed();
  Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
};

export function Settings({ open }: { open: Open }) {
  const { settings } = useData();
  const { email } = useAccount();
  const watch = useWatch();
  const [added, setAdded] = useState(false);
  useEffect(() => void accountId().then((id) => setAdded(id !== ''), () => {}), []);

  const [hears, setHears] = useState(music.allowed);

  // iOS asks only once
  const allowMusic = (yes: boolean) => {
    setHears(yes);
    if (!yes) Alert.alert('Not allowed', 'You can allow it in the iPhone Settings, under Apps, Sticky Shoes, Media & Apple Music.');
  };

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
      <Section>WATCH</Section>
      <Grid>
        <Tile title="Sync now" value={watch.phase === 'off' ? '' : watch.message} onPress={syncWatch} />
        <Tile title="Watch battery" value={watch.battery === null ? 'after the next sync' : `${watch.battery}%`} />
        <Tile title="Watch faces" value={watch.faces.list?.find((face) => face.current)?.name ?? ''} onPress={() => open('faces')} />
        <Tile title="Stress" value={watch.rest.on ? 'On' : 'Off'} onPress={() => open('stress')} />
        <Tile title="Watch apps" value={watch.apps.going ? watch.message : ''} onPress={() => open('apps')} />
        <Tile title="Apple Music on the watch" value={hears ? 'Allowed' : 'Allow'} onPress={hears ? undefined : () => void music.allow().then(allowMusic, fail)} />
        <Tile title="Watch and Huawei account ID" value={added ? 'Added' : 'Add'} onPress={() => open('watch')} />
      </Grid>
      <Section>APP</Section>
      <Grid>
        <Card>
          <Label>Bottle size, ml</Label>
          <BottleSize {...edit} />
        </Card>
        <Tile title="Export my data" onPress={save} />
      </Grid>
      <Section>ACCOUNT</Section>
      <Grid>
        <Tile title="Signed in" value={email ?? ''} />
        <Tile title="Sign out" onPress={leave} />
        <Tile title="Delete my account" tint={color.red} onPress={destroy} />
      </Grid>
    </>
  );
}
