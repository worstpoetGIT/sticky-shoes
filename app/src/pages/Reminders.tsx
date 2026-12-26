import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { notices } from '../core';
import { getData, saveSettings, useData } from '../data';
import { planNotices } from '../notices';
import { openPhoneSettings, type Allowed } from '../permissions';
import { isOn, SWITCHES, timeOf, type Reminder, type Switch } from '../reminders';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Grid, Head, Note, Touch } from '../ui';
import { PHONE } from '../words';

const STEP = 15;
const DAY = 24 * 60;
const clockOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Whether the phone lets our app notify. Looked at again when the app is opened. */
export function useNoticesAllowed() {
  const [allowed, setAllowed] = useState<Allowed>();
  const look = useCallback(() => void notices.allowed().then(setAllowed, () => {}), []);
  useEffect(() => {
    look();
    const watching = AppState.addEventListener('change', (now) => now === 'active' && look());
    return () => watching.remove();
  }, []);
  return { allowed, look };
}

/** Which notifications come, and when */
export function Reminders({ close }: { close: () => void }) {
  const { reminders } = useData().settings;
  const { allowed, look } = useNoticesAllowed();
  const allow = async () => {
    await notices.allow().catch(() => false);
    look();
    planNotices(true);
  };
  const turn = (id: Switch, on: boolean) => {
    const now = getData().settings.reminders;
    saveSettings({ reminders: { ...now, on: { ...now?.on, [id]: on } } });
  };
  const move = (kind: Reminder, by: number) => {
    const now = getData().settings.reminders;
    saveSettings({ reminders: { ...now, at: { ...now?.at, [kind]: (timeOf(now, kind) + by + DAY) % DAY } } });
  };
  return (
    <>
      <Head title="Notifications"><Button small title="Done" onPress={close} /></Head>
      {allowed === 'ask' && <Button strong title="Turn notifications on" onPress={() => void allow()} />}
      {allowed === 'no' && (
        <>
          <Note>{`Notifications are turned off for Sticky Shoes in the settings of your ${PHONE}.`}</Note>
          <Button strong title="Open settings" onPress={openPhoneSettings} />
        </>
      )}
      <Grid>
        {SWITCHES.map(({ id, name, about, times }) => {
          const on = isOn(reminders, id);
          const several = times.length > 1;
          return (
            <Card key={id} style={[styles.card, several && styles.wide]}>
              <Touch name={`${name}, ${on ? 'on' : 'off'}`} radius={14} onPress={() => turn(id, !on)} style={styles.top}>
                <View style={styles.between}>
                  <Text style={styles.name}>{name}</Text>
                  <Text style={[styles.state, on && styles.on]}>{on ? 'On' : 'Off'}</Text>
                </View>
                <Text style={styles.dim}>{about}</Text>
              </Touch>
              {on && times.map((kind: Reminder) => {
                const called = several ? kind[0].toUpperCase() + kind.slice(1) : name;
                const press = (sign: string, by: number) => (
                  <Touch name={`${called}, ${by < 0 ? 'earlier' : 'later'}`} onPress={() => move(kind, by)} style={styles.step}>
                    <Text style={styles.sign}>{sign}</Text>
                  </Touch>
                );
                return (
                  <View key={kind} style={styles.between}>
                    {several && <Text style={styles.meal}>{called}</Text>}
                    <View style={[styles.between, several ? styles.times : styles.whole]}>
                      {press('−', -STEP)}
                      <Text style={styles.time}>{clockOf(timeOf(reminders, kind))}</Text>
                      {press('+', STEP)}
                    </View>
                  </View>
                );
              })}
            </Card>
          );
        })}
      </Grid>
      <Note>Tap a card to turn it on or off. The meals and the gym come from what you planned: without a plan for that meal there is no notification, and once it is done it stays quiet.</Note>
      <Note>{`Your ${PHONE} makes them itself. They do not go over any server.`}</Note>
    </>
  );
}

const styles = StyleSheet.create({
  card: { justifyContent: 'space-between' },
  wide: { width: '100%' },
  whole: { flex: 1 },
  times: { width: 150 },
  meal: { color: color.soft, fontSize: 16, fontWeight: '600' },
  top: { gap: 4 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  name: { color: color.text, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  state: { color: color.off, fontSize: 15, fontWeight: '700' },
  on: { color: color.green },
  dim: { color: color.dim, fontSize: 13 },
  time: { color: color.text, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  step: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 24, lineHeight: 28, fontWeight: '600' },
});
