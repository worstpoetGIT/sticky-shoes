import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { note } from '../db';
import { feel } from '../haptics';
import { clearLog, log, useLog } from '../log';
import { accountId, forgetWatchKey, isAccountId, saveAccountId } from '../store';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Field, Grid, Head, Label, Note, Section } from '../ui';
import { release, syncWatch, useWatch } from '../watch';

/** Pairing, and what to look at when something does not work */
export function Watch({ close }: { close: () => void }) {
  const { phase, message } = useWatch();
  const lines = useLog();
  const [saved, setSaved] = useState('');
  const [typed, setTyped] = useState('');
  const [changing, setChanging] = useState(false);
  useEffect(() => void accountId().then(setSaved, (error) => log(`✗ Could not read the account ID: ${error.message}`)), []);

  const save = async () => {
    try {
      await saveAccountId(typed);
      setSaved(typed);
      setTyped('');
      setChanging(false);
      feel.done();
    } catch {
      feel.failed();
      Alert.alert('Not saved', 'The iPhone Keychain refused it.');
    }
  };
  const forget = () =>
    Alert.alert('Forget the pairing?', 'You will have to pair again.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Forget',
        style: 'destructive',
        onPress: () => {
          if (phase !== 'off') release();
          note('sent_goals', '{}');
          note('silent_goals', '{}');
          forgetWatchKey().then(() => log('Pairing forgotten'), () => feel.failed());
        },
      },
    ]);
  const copy = async () => {
    await Clipboard.setStringAsync(lines.join('\n'));
    feel.done();
  };

  return (
    <>
      <Head title="Watch"><Button small title="Done" onPress={close} /></Head>
      <Grid>
        <Card style={styles.card}>
          <Label>Connection</Label>
          <Text style={styles.status}>{message}</Text>
          {phase === 'off' ? (
            <Button strong small title="Sync now" onPress={syncWatch} disabled={!saved} />
          ) : (
            <Button small title="Stop" onPress={release} />
          )}
        </Card>
        <Card style={styles.card}>
          <Label>Huawei account ID</Label>
          {saved && !changing ? (
            <>
              <Text style={styles.status}>Saved ✓</Text>
              <Button small title="Change" onPress={() => setChanging(true)} />
            </>
          ) : (
            <>
              <Field value={typed} onChangeText={(text) => setTyped(text.trim())} keyboardType="number-pad" secureTextEntry placeholder="Numbers only" />
              <Button strong small title="Save" onPress={save} disabled={!isAccountId(typed)} />
            </>
          )}
        </Card>
      </Grid>
      <Note>The phone stays connected to the watch, so that opening the water app there brings your drinks together. For this, Bluetooth has to be off for Huawei Health.</Note>
      <Note>The ID must be the account your watch is set up with. A wrong one can make the watch reset itself. It stays in this iPhone's Keychain and goes only to the watch, never to our server.</Note>
      <Section>LOG</Section>
      <View style={styles.between}>
        <Button strong small title="Copy log" onPress={copy} disabled={!lines.length} />
        <Button small title="Clear" onPress={clearLog} disabled={!lines.length} />
        <Button small title="Forget the pairing" onPress={forget} />
      </View>
      <Label>{lines.length ? 'It contains health data. Do not post it in public.' : 'Empty'}</Label>
      {lines.length > 0 && <Text selectable style={styles.log}>{lines.slice(-200).join('\n')}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  card: { justifyContent: 'space-between' },
  status: { color: color.text, fontSize: 17, fontWeight: '700' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  log: { color: color.soft, fontSize: 11, lineHeight: 16, marginHorizontal: 4 },
});
