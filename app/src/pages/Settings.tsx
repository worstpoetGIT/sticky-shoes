import { useEffect, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { useBrutal } from '../credits';
import { exportText, saveSettings, useData, watchless } from '../data';
import { feel } from '../haptics';
import { canHealth, HEALTH, turnHealth, useHealth } from '../healthSync';
import { music } from '../core';
import { turnCounting, useCounting } from '../counting';
import { sendFile } from '../send';
import { deleteAccount, signOut, useAccount } from '../server';
import { accountId } from '../store';
import { color } from '../theme';
import { Grid, Head, Section, Status, Tile, Toggle } from '../ui';
import { setAlert, syncWatch, useWatch } from '../watch';
import { useYumYum } from '../yumyum';
import { useNoticesAllowed } from './Reminders';
import type { Open } from '../../App';

const fail = (error: unknown) => {
  feel.failed();
  Alert.alert('That did not work', error instanceof Error ? error.message : String(error));
};

/** What the phone calls it in its own settings */
const ALLOW = Platform.OS === 'ios' ? 'Motion & Fitness' : 'Physical activity, under Permissions';

export function Settings({ open }: { open: Open }) {
  const { email } = useAccount();
  const yum = useYumYum();
  const watch = useWatch();
  const { alert } = watch;
  const { allowed: notified } = useNoticesAllowed();
  const [added, setAdded] = useState(false);
  useEffect(() => void accountId().then((id) => setAdded(id !== ''), () => {}), []);

  const [hears, setHears] = useState(music.allowed);
  const { settings } = useData();
  const brutal = useBrutal(settings.brutal);
  const watched = !watchless(settings);
  const counting = useCounting();
  const health = useHealth();

  // iOS asks only once
  const allowMusic = (yes: boolean) => {
    setHears(yes);
    if (!yes) Alert.alert('Not allowed', 'You can allow it in the iPhone Settings, under Apps, Sticky Shoes, Media & Apple Music.');
  };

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
  const save = async () => {
    try {
      const file = new File(Paths.cache, 'sticky-shoes.json');
      file.create({ overwrite: true });
      await file.write(exportText());
      await sendFile(file.uri);
    } catch (error) {
      fail(error);
    }
  };

  return (
    <>
      <Head title="Settings" />
      <Section>{watched ? 'WATCH' : 'HEALTH AND FITNESS'}</Section>
      {!watched ? (
        <Grid>
          <Toggle
            title="Health and fitness"
            about={
              counting.on ? 'Your phone counts your steps, distance and active minutes.'
              : counting.wanted && counting.allowed === 'no' ? `Your phone does not allow it yet. Tap the switch, then turn on ${ALLOW}.`
              : 'Off: your steps are not counted, only workouts.'
            }
            on={counting.on}
            onChange={(on) => void turnCounting(on).catch(fail)}
          />
          {Platform.OS === 'ios' && <Tile title="Huawei watch" value="None. Tap to add one" onPress={() => saveSettings({ watch: undefined })} />}
        </Grid>
      ) : (
      <>
      <Grid>
        <Tile title="Sync now" value={watch.phase === 'off' ? '' : watch.message} onPress={syncWatch} />
        <Tile title="Find watch or phone" onPress={() => open('find')} />
        <Tile title="Watch faces" value={watch.faces.list?.find((face) => face.current)?.name ?? ''} onPress={() => open('faces')} />
        <Tile title="Watch apps" value={watch.apps.going ? watch.message : ''} onPress={() => open('apps')} />
        <Tile title="Apple Music on the watch" value={hears ? 'Allowed' : 'Allow'} onPress={hears ? undefined : () => void music.allow().then(allowMusic, fail)} />
        <Tile title="Watch and Huawei account ID" value={added ? 'Added' : 'Add'} onPress={() => open('watch')} />
        {!added && <Tile title="I have no watch" value="Count with this phone" onPress={() => saveSettings({ watch: 'none' })} />}
      </Grid>
      <Section>MESSAGES ON YOUR WATCH</Section>
      {(alert.going || alert.message !== '') && <Status failed={alert.failed && !alert.going}>{alert.going ? watch.message : alert.message}</Status>}
      <Grid>
        <Tile
          title="Goal reached"
          value={alert.on === null ? 'Tap to turn off' : alert.on ? 'On' : 'Off'}
          onPress={watch.phase === 'off' ? () => setAlert(alert.on === false) : undefined}
        />
      </Grid>
      </>
      )}
      <Section>APP</Section>
      <Grid>
        <Tile title="Notifications" value={notified === undefined ? '' : notified === 'yes' ? 'On' : 'Off'} onPress={() => open('reminders')} />
        <Tile title="Yum Yum" value={yum.email ? 'Connected' : 'Connect your recipes'} onPress={() => open('yumyum', 'settings')} />
        <Tile title="Export my data" onPress={() => void save()} />
        {canHealth && !watched && (
          <Toggle
            title={HEALTH}
            about={
              health.why ? `Did not work: ${health.why}`
              : health.on ? `Kept up to date by our app${health.last ? `, last at ${new Date(health.last).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}.`
              : `Off. On: your ${Platform.OS === 'ios' ? '' : 'steps, '}workouts, water, food and weight go into ${HEALTH} too.`
            }
            on={health.on}
            onChange={(on) => void turnHealth(on).then((allowed) => {
              if (!allowed) Alert.alert('Nothing was allowed', Platform.OS === 'ios' ? 'You can allow it in the Health app: tap your picture, then Apps, then Sticky Shoes.' : 'You can allow it in Health Connect, under App permissions.');
            }, fail)}
          />
        )}
        <Toggle
          title="Brutal honesty"
          about="When you eat too much, our app says so without mercy, also about your belly. Only while you want to lose weight."
          on={brutal}
          onChange={(brutal) => saveSettings({ brutal })}
        />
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
