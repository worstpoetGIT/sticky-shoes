import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { notices, type Waiting } from '../core';
import { feel } from '../haptics';
import { getData, hasWatch, saveSettings, useData } from '../data';
import { planNotices } from '../notices';
import { openPhoneSettings, type Allowed } from '../permissions';
import { isOn, SWITCHES, timeOf, whenOf, type Reminder, type Switch } from '../reminders';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Grid, Head, Label, Note, Touch } from '../ui';
import { PHONE } from '../words';

const STEP = 15;
/** Seconds, long enough to lock the phone */
const TEST = 5;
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

/** What the phone has planned, as the phone itself says it */
function Next({ changed }: { changed: unknown }) {
  const [waiting, setWaiting] = useState<Waiting>();
  const [sent, setSent] = useState(false);
  useEffect(() => {
    // A moment after a change they are planned anew
    const look = () => void notices.waiting().then(setWaiting, () => {});
    look();
    const timer = setTimeout(look, 1200);
    return () => clearTimeout(timer);
  }, [changed]);
  const test = async () => {
    await notices.test('Sticky Shoes', 'Your notifications work.', TEST).then(feel.done, feel.failed);
    setSent(true);
  };
  if (!waiting) return null;
  const list = [...waiting.list].sort((a, b) => a.time - b.time).slice(0, 4);
  return (
    <>
      <Card style={styles.wide}>
        <Label>Coming next</Label>
        {!list.length && <Text style={styles.dim}>Nothing is planned. Turn something on below.</Text>}
        {list.map(({ title, time }) => (
          <View key={`${title}${time}`} style={styles.between}>
            <Text style={styles.meal}>{title}</Text>
            <Text style={styles.soon}>{whenOf(time, Date.now())}</Text>
          </View>
        ))}
      </Card>
      {waiting.quiet && <Note>{`Your ${PHONE} takes them, but shows them only silently. Turn on Lock Screen and Banners for Sticky Shoes in its settings.`}</Note>}
      <Button title="Send me one now" onPress={() => void test()} />
      {sent && <Note>{`It comes in ${TEST} seconds. Nothing there? Then your ${PHONE} holds it back: look at Focus, and at Notifications for Sticky Shoes in its settings.`}</Note>}
      {hasWatch() && <Note>They come to your watch too: in Huawei Health, under Notifications of your watch, turn on Other. And in the iPhone settings, under Bluetooth and the i next to your watch, Share System Notifications.</Note>}
    </>
  );
}

/** Which notifications come, and when */
export function Reminders({ close }: { close: () => void }) {
  const data = useData();
  const { reminders } = data.settings;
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
      {allowed === 'yes' && <Next changed={data} />}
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
              {on && id !== 'water' && times.map((kind: Reminder) => {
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
      <Note>Tap a card to turn it on or off. Meals come every day and tell you what you planned, if you did. The gym comes on your gym days. What is done stays quiet.</Note>
      <Note>{`Your ${PHONE} makes them itself. They do not go over any server. Only the jokes in the stress report are written by Google: it hears whether a day was calm or hard, and nothing else.`}</Note>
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
  soon: { color: color.dim, fontSize: 15, fontVariant: ['tabular-nums'] },
  time: { color: color.text, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  step: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  sign: { color: color.text, fontSize: 24, lineHeight: 28, fontWeight: '600' },
});
