import { File } from 'expo-file-system';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { readPackage, type WatchApp } from '../core';
import { feel } from '../haptics';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Grid, Head, Label, Note, Section, Status } from '../ui';
import { installApp, listApps, release, removeApp, useWatch } from '../watch';

type Chosen = { file: string; name: string; package: string; version: string };

/** Signed apps from a file to the watch, and off it again */
export function WatchApps({ close }: { close: () => void }) {
  const { phase, message, apps } = useWatch();
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [wrong, setWrong] = useState('');
  const free = phase === 'off';

  const choose = async () => {
    try {
      const { result } = await File.pickFileAsync();
      if (!result) return;
      setWrong('');
      setChosen(null);
      const file = await result.base64();
      setChosen({ ...readPackage(file), file, name: result.name.replace(/\.bin$/i, '') });
      feel.done();
    } catch {
      feel.failed();
      setWrong('That is not a signed watch app. It has to be a .bin file made for your watch.');
    }
  };
  const remove = (app: WatchApp) =>
    Alert.alert(`Remove ${app.name || app.package}?`, 'What it keeps on the watch is lost too.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeApp(app) },
    ]);
  const before = chosen && apps.list?.find((app) => app.package === chosen.package);

  return (
    <>
      <Head title="Watch apps"><Button small title="Done" onPress={close} /></Head>
      {(apps.going || apps.message !== '') && <Status failed={apps.failed && !apps.going}>{apps.going ? message : apps.message}</Status>}
      {apps.going && <Button title="Stop" onPress={release} />}
      {!free && !apps.going && <Status>Syncing first, one moment…</Status>}
      <Section>INSTALL</Section>
      {chosen && (
        <Grid>
          <Card>
            <Text style={styles.big}>{chosen.name}</Text>
            <Label>{`${chosen.package}, version ${chosen.version || 'unknown'}`}</Label>
            {before && <Label>{`On your watch now: version ${before.version}`}</Label>}
          </Card>
        </Grid>
      )}
      {wrong !== '' && <Status failed>{wrong}</Status>}
      {chosen && <Button strong title="Install on the watch" disabled={!free} onPress={() => installApp(chosen.file, chosen.name)} />}
      <Button strong={!chosen} title={chosen ? 'Choose another file' : 'Choose a .bin file'} disabled={apps.going} onPress={choose} />
      <Note>The app must be signed for your own watch. Keep Sticky Shoes open and the watch close by: sending takes a few minutes. Watch faces cannot be installed here.</Note>
      <Section>ON YOUR WATCH</Section>
      <Grid>
        {apps.list?.map((app) => (
          <Card key={app.package} style={styles.app}>
            <View>
              <Text style={styles.big}>{app.name || app.package}</Text>
              <Label>{app.version}</Label>
            </View>
            <Button small title="Remove" tint={color.red} disabled={!free} onPress={() => remove(app)} />
          </Card>
        ))}
      </Grid>
      {apps.list?.length === 0 && <Note>No installed apps</Note>}
      <Button title={apps.list ? 'Look again' : 'See the apps on your watch'} disabled={!free} onPress={listApps} />
    </>
  );
}

const styles = StyleSheet.create({
  big: { color: color.text, fontSize: 18, fontWeight: '700' },
  app: { justifyContent: 'space-between' },
});
