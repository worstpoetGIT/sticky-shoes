import { File } from 'expo-file-system';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { readPackage, type WatchApp } from '../core';
import { feel } from '../haptics';
import { color } from '../theme';
import { Button, Card, Head, Label, Note, Section } from '../ui';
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
      {(apps.going || apps.message !== '') && (
        <Card>
          <Text style={[styles.big, apps.failed && { color: color.red }]}>{apps.going ? message : apps.message}</Text>
          {apps.going && <Button title="Stop" onPress={release} />}
        </Card>
      )}
      {!free && !apps.going && <Card><Text style={styles.big}>Syncing first, one moment…</Text></Card>}
      <Section>INSTALL</Section>
      <Card>
        {chosen && (
          <View>
            <Text style={styles.big}>{chosen.name}</Text>
            <Label>{`${chosen.package}, version ${chosen.version || 'unknown'}`}</Label>
            {before && <Label>{`On your watch now: version ${before.version}`}</Label>}
          </View>
        )}
        {wrong !== '' && <Text style={[styles.big, { color: color.red }]}>{wrong}</Text>}
        {chosen && <Button strong title="Install on the watch" disabled={!free} onPress={() => installApp(chosen.file, chosen.name)} />}
        <Button strong={!chosen} title={chosen ? 'Choose another file' : 'Choose a .bin file'} disabled={apps.going} onPress={choose} />
      </Card>
      <Note>The app must be signed for your own watch. Keep Sticky Shoes open and the watch close by: sending takes a few minutes. Watch faces cannot be installed here.</Note>
      <Section>ON YOUR WATCH</Section>
      <Card>
        {apps.list?.map((app) => (
          <View key={app.package} style={styles.app}>
            <View style={styles.name}>
              <Text style={styles.big}>{app.name || app.package}</Text>
              <Label>{app.version}</Label>
            </View>
            <Button small title="Remove" tint={color.red} disabled={!free} onPress={() => remove(app)} />
          </View>
        ))}
        {apps.list?.length === 0 && <Label>No installed apps</Label>}
        <Button title={apps.list ? 'Look again' : 'See the apps on your watch'} disabled={!free} onPress={listApps} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  big: { color: color.text, fontSize: 18, fontWeight: '700' },
  app: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1 },
});
