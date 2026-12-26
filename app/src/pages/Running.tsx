import { useEffect, useMemo, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { duration, tempo } from '../route';
import { Arrow } from '../Arrow';
import { RouteMap } from '../RouteMap';
import { pause, resume, stop, useSession } from '../session';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, CardTitle, Choice, Fact, Grid, Head, Note, Touch } from '../ui';
import type { Open } from '../../App';

const NOTHING: [number, number][] = [];
const VIEWS = ['Arrow', 'Map'] as const;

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
  const [view, setView] = useState<(typeof VIEWS)[number]>('Arrow');
  const planned = useMemo(() => session?.plan?.line.map(([lat, lon]) => [lon, lat] as [number, number]) ?? NOTHING, [session?.plan]);
  // It was stopped on the lock screen
  useEffect(() => {
    if (!session) close();
  }, [!session]);
  if (!session) return <Head title="Session" />;

  const { type, status, plan, path, here, problem, lead } = session;
  const { name, shape, tint, outdoor, tempo: kind = 'pace' } = ACTIVITIES[type];
  const km = status.metres / 1000;
  const fast = km > 0.05 ? tempo(kind, km, seconds) : null;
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
      {plan && <Choice options={VIEWS} chosen={view} onChoose={setView} />}
      {plan && view === 'Arrow' && <Arrow lead={lead ?? { planned: true, waiting: true }} />}
      {outdoor && !(plan && view === 'Arrow') && <RouteMap planned={planned} done={path} here={here} follow height={380} />}
      {problem && <Text style={styles.problem}>{problem}</Text>}
      <Grid>
        <Card>
          <CardTitle shape={shape} tint={tint}>{status.paused ? 'Paused' : outdoor && !here ? 'Waiting for GPS…' : 'Running'}</CardTitle>
          <Text style={[styles.clock, status.paused && styles.paused]} adjustsFontSizeToFit numberOfLines={1}>{duration(seconds)}</Text>
        </Card>
        {outdoor && (
          <>
            <Fact name="Distance" value={km.toFixed(2)} unit="km" />
            {status.to_go !== null && <Fact name="To go" value={(status.to_go / 1000).toFixed(2)} unit="km" />}
            <Fact name={fast?.name ?? 'Pace'} value={fast?.value ?? '–'} unit={fast?.unit} />
          </>
        )}
      </Grid>
      {type === 'strength' && <Button strong title="Log your sets" onPress={() => open('lifts')} />}
      <View style={styles.buttons}>
        <Touch radius={30} onPress={() => (status.paused ? resume() : pause())} style={styles.button}>
          <Text style={[styles.buttonText, { color: status.paused ? color.green : color.orange }]}>{status.paused ? 'Resume' : 'Pause'}</Text>
        </Touch>
        <Touch radius={30} onPress={finish} style={styles.button}><Text style={[styles.buttonText, { color: color.red }]}>Stop</Text></Touch>
      </View>
      <Note>{plan ? 'With the phone locked, the next turn is on your lock screen. ' : outdoor ? 'You can lock your phone. ' : ''}Pause and Stop are on the lock screen too. Nothing counts during a pause.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  clock: { color: color.text, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -1 },
  paused: { color: color.orange },
  problem: { color: color.red, fontSize: 14, marginHorizontal: 4 },
  buttons: { flexDirection: 'row', gap: 10 },
  button: { flex: 1, height: 60, borderRadius: 30, backgroundColor: color.card, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 19, fontWeight: '700' },
});
