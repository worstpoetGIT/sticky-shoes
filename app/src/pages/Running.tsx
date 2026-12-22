import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { Icon } from '../icons';
import { duration, tempo } from '../route';
import { RouteMap } from '../RouteMap';
import { pause, resume, stop, useSession } from '../session';
import { color } from '../theme';
import { Button, Card, Head, Note, Touch } from '../ui';
import type { Open } from '../../App';

const NOTHING: [number, number][] = [];

/** Seconds so far, counted here so that it moves every second without asking the core */
export function useClock(session: ReturnType<typeof useSession>) {
  const [, again] = useState(0);
  const running = !!session && !session.status.paused;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => again((count) => count + 1), 500);
    return () => clearInterval(timer);
  }, [running]);
  if (!session) return 0;
  return session.status.paused ? session.status.seconds : Date.now() / 1000 - session.status.clock_from;
}

/** The session that is going on: the map with where you are, the numbers, Pause and Stop */
export function Running({ open, close }: { open: Open; close: () => void }) {
  const session = useSession();
  const seconds = useClock(session);
  const planned = useMemo(() => session?.plan?.line.map(([lat, lon]) => [lon, lat] as [number, number]) ?? NOTHING, [session?.plan]);
  // It was stopped on the lock screen
  useEffect(() => {
    if (!session) close();
  }, [!session]);
  if (!session) return <Head title="Session" />;

  const { type, status, plan, path, here, problem } = session;
  const { name, shape, tint, outdoor, tempo: kind = 'pace' } = ACTIVITIES[type];
  const km = status.metres / 1000;
  const fast = km > 0.05 ? tempo(kind, km, seconds) : null;
  const fact = (title: string, value: string, unit = '') => (
    <View key={title} style={styles.fact}>
      <Text style={styles.value} adjustsFontSizeToFit numberOfLines={1}>{value}<Text style={styles.dim}>{unit && ` ${unit}`}</Text></Text>
      <Text style={styles.dim}>{title}</Text>
    </View>
  );
  const finish = () =>
    Alert.alert('Stop this session?', undefined, [
      {
        text: 'Stop and save',
        style: 'destructive',
        onPress: () => {
          const id = stop();
          close();
          if (id) open('session', id);
        },
      },
      { text: 'Keep going', style: 'cancel' },
    ]);

  return (
    <>
      <Head over={plan ? `To ${plan.to}` : 'Session'} title={name}><Button small title="Hide" onPress={close} /></Head>
      {outdoor && <RouteMap planned={planned} done={path} here={here} follow height={380} />}
      {problem && <Text style={styles.problem}>{problem}</Text>}
      {status.off_trail && <Text style={styles.warning}>You are off the planned route. Your real way is still being measured.</Text>}
      <Card>
        <View style={styles.title}>
          <Icon shape={shape} tint={tint} />
          <Text style={styles.state}>{status.paused ? 'Paused' : outdoor && !here ? 'Waiting for GPS…' : 'Running'}</Text>
        </View>
        <Text style={[styles.clock, status.paused && styles.paused]}>{duration(seconds)}</Text>
        {outdoor && (
          <View style={styles.facts}>
            {fact('Distance', km.toFixed(2), 'km')}
            {status.to_go !== null ? fact('To go', (status.to_go / 1000).toFixed(2), 'km') : null}
            {fact(fast?.name ?? 'Pace', fast?.value ?? '–', fast?.unit)}
          </View>
        )}
      </Card>
      <View style={styles.buttons}>
        <Touch radius={30} onPress={() => (status.paused ? resume() : pause())} style={styles.button}>
          <Text style={[styles.buttonText, { color: status.paused ? color.green : color.yellow }]}>{status.paused ? 'Resume' : 'Pause'}</Text>
        </Touch>
        <Touch radius={30} onPress={finish} style={styles.button}><Text style={[styles.buttonText, { color: color.red }]}>Stop</Text></Touch>
      </View>
      <Note>{outdoor ? 'You can lock your phone. ' : ''}Pause and Stop are on the lock screen too. Nothing counts during a pause.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  state: { color: color.soft, fontSize: 15, fontWeight: '600' },
  clock: { color: color.text, fontSize: 62, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  paused: { color: color.yellow },
  facts: { flexDirection: 'row' },
  fact: { flex: 1, paddingRight: 6 },
  value: { color: color.text, fontSize: 25, fontWeight: '700', fontVariant: ['tabular-nums'] },
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  problem: { color: color.red, fontSize: 14, marginHorizontal: 4 },
  warning: { color: color.yellow, fontSize: 14, marginHorizontal: 4 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 60, borderRadius: 30, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 19, fontWeight: '700' },
});
