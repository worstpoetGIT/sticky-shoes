import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import type { GoalName } from './core';
import { feel } from './haptics';
import { clearLog, log, useLog } from './log';
import { accountId, forgetWatchKey, isAccountId, saveAccountId } from './store';
import { color } from './theme';
import { Button, Card, Figure, Label, Note, Title } from './ui';
import { connect, release, sendGoals, sync, useWatch } from './watch';

export function Today() {
  const watch = useWatch();
  return (
    <>
      <Title>Today</Title>
      <Card>
        <Label>Watch</Label>
        <Text style={styles.status}>{watch.message}</Text>
        {watch.syncedAt && <Note>Last synced {watch.syncedAt.toTimeString().slice(0, 5)}</Note>}
        {watch.phase === 'off' ? (
          <Button strong title="Connect" onPress={connect} />
        ) : (
          <>
            <Button strong title="Sync today" onPress={sync} disabled={watch.phase !== 'ready'} />
            <Button title="Release the watch" onPress={release} />
          </>
        )}
      </Card>
      <View style={styles.grid}>
        <Figure name="Steps" value={watch.steps} unit="today" />
        <Figure name="Calories" value={watch.calories} unit="kcal" />
        <Figure name="Distance" value={watch.distance} unit="metres" />
        <Figure name="Minutes stored" value={watch.minutes} unit="on the watch today" />
      </View>
      <Note>Test version. Release the watch when you are done, so Huawei Health can use it again.</Note>
    </>
  );
}

export function LogScreen() {
  const lines = useLog();
  const copy = async () => {
    await Clipboard.setStringAsync(lines.join('\n'));
    feel.done();
  };
  return (
    <>
      <Title>Log</Title>
      <View style={styles.row}>
        <Button strong title="Copy log" onPress={copy} disabled={lines.length === 0} />
        <Button title="Clear" onPress={clearLog} disabled={lines.length === 0} />
      </View>
      <Card>
        <Text selectable style={styles.log}>
          {lines.length ? lines.join('\n') : 'Nothing yet. Connect the watch first.'}
        </Text>
      </Card>
    </>
  );
}

const GOALS: { name: GoalName; title: string; unit: string }[] = [
  { name: 'move', title: 'Move', unit: 'kcal' },
  { name: 'exercise', title: 'Exercise', unit: 'min' },
  { name: 'stand', title: 'Stand', unit: 'h' },
  { name: 'steps', title: 'Steps', unit: '' },
];

export function Settings() {
  const { phase } = useWatch();
  const [account, setAccount] = useState('');
  const [saved, setSaved] = useState('');
  const [goals, setGoals] = useState<Partial<Record<GoalName, number>>>({});

  useEffect(() => {
    accountId().then((id) => {
      setAccount(id);
      setSaved(id);
    }, (error) => log(`✗ Could not read the account ID: ${error.message}`));
  }, []);

  const save = async () => {
    try {
      await saveAccountId(account);
      setSaved(account);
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
          forgetWatchKey().then(() => log('Pairing forgotten'), () => feel.failed());
        },
      },
    ]);
  const wanted = Object.fromEntries(Object.entries(goals).filter(([, value]) => value > 0));

  return (
    <>
      <Title>Settings</Title>
      <Card>
        <Label>Huawei account ID</Label>
        <TextInput
          value={account}
          onChangeText={(text) => setAccount(text.trim())}
          keyboardType="number-pad"
          secureTextEntry
          placeholder="Numbers only"
          placeholderTextColor={color.dim}
          style={styles.input}
        />
        <Note>
          It must be the account your watch is set up with. A wrong ID can make the watch reset itself. It stays in
          this iPhone's Keychain and goes only to the watch.
        </Note>
        <Button strong title="Save" onPress={save} disabled={!isAccountId(account) || account === saved} />
      </Card>
      <Card>
        <Label>Goals to send</Label>
        {GOALS.map(({ name, title, unit }) => (
          <View key={name} style={styles.goal}>
            <Text style={styles.goalName}>{title}</Text>
            <TextInput
              value={goals[name] ? String(goals[name]) : ''}
              onChangeText={(text) => setGoals({ ...goals, [name]: Number(text.replace(/\D/g, '')) })}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="0"
              placeholderTextColor={color.dim}
              style={[styles.input, styles.goalInput]}
            />
            <Text style={styles.unit}>{unit}</Text>
          </View>
        ))}
        <Note>A goal left at 0 is not sent.</Note>
        <Button
          strong
          title="Send to watch"
          onPress={() => sendGoals(wanted)}
          disabled={phase !== 'ready' || Object.keys(wanted).length === 0}
        />
      </Card>
      <Button title="Forget the pairing" onPress={forget} />
    </>
  );
}

const styles = StyleSheet.create({
  status: { color: color.text, fontSize: 20, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  log: { color: '#d1d1d6', fontFamily: 'Menlo', fontSize: 11, lineHeight: 16 },
  input: { color: color.text, fontSize: 18, fontWeight: '600', paddingVertical: 8 },
  goal: { flexDirection: 'row', alignItems: 'center', height: 44 },
  goalName: { flex: 1, color: color.text, fontSize: 17, fontWeight: '600' },
  goalInput: { width: 90, textAlign: 'right' },
  unit: { width: 44, paddingLeft: 8, color: color.dim, fontSize: 14 },
});
