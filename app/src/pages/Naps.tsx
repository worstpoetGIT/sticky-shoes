import { Fragment, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { span } from '../activities';
import { dayStart } from '../calc';
import { heartIn, napsOf, saveNap, useData } from '../data';
import { feel } from '../haptics';
import { asleepIn, upIn, type Nap } from '../naps';
import { color } from '../theme';
import { Button, Card, Fact, Grid, Label, Note, Section } from '../ui';
import { Wheel } from '../Wheel';
import { atMinute, clock } from './Today';

/** The last minute of a day */
const LAST = 1439;

/** Naps of one day, apart from the night, and a way to say when they really were */
export function Naps({ day, night }: { day: string; night: boolean }) {
  const data = useData();
  const naps = napsOf(data, day);
  // By the clock, also on a day of 23 or 25 hours
  const timeAt = (value: number) => dayStart(day).setHours(0, value) / 1000;
  const [editing, setEditing] = useState<{ old?: Nap; from: number; to: number }>();
  const minute = (time: number) => {
    const date = new Date(time * 1000);
    return time < timeAt(0) ? 0 : date.getHours() * 60 + date.getMinutes();
  };
  const now = day === data.today ? minute(Date.now() / 1000) : LAST;
  const start = () => {
    const to = Math.min(now, 15 * 60);
    setEditing({ from: Math.max(0, to - 30), to });
  };

  if (editing) {
    const { old, from, to } = editing;
    const pick = (name: string, value: number, change: (value: number) => void) => (
      <Card>
        <Label>{name}</Label>
        <Text style={styles.time}>{atMinute(value)}</Text>
        <Wheel value={value} step={1} tint={color.purple} onChange={(next) => change(Math.min(now, next))} />
      </Card>
    );
    return (
      <>
        <Section>{old ? 'WHEN DID YOU REALLY NAP?' : 'WHEN DID YOU NAP?'}</Section>
        <Grid>
          {pick('Asleep from', from, (value) => setEditing({ ...editing, from: value }))}
          {pick('Until', to, (value) => setEditing({ ...editing, to: value }))}
        </Grid>
        <Button
          strong
          title={to > from ? `Save ${span(to - from)}` : 'It ends before it begins'}
          disabled={to <= from}
          onPress={() => {
            saveNap(timeAt(from), timeAt(to), old);
            feel.done();
            setEditing(undefined);
          }}
        />
        <Button small title="Cancel" onPress={() => setEditing(undefined)} />
        {old && old.gaps.length > 0 && <Note>The {span(upIn(old))} you were awake in between are taken off.</Note>}
      </>
    );
  }
  return (
    <>
      {naps.map((nap) => {
        const heart = heartIn(day, nap.start, nap.end);
        const { length: woke } = nap.gaps;
        return (
          <Fragment key={nap.start}>
            <Section>NAP</Section>
            <Grid>
              <Fact name="Asleep" tint={color.purple} value={span(asleepIn(nap))} under={`${clock(nap.start * 1000)} – ${clock(nap.end * 1000)}${nap.corrected ? '\nyour own times' : ''}`} />
              <Fact name="Woke up" tint={color.orange} value={`${woke} ${woke === 1 ? 'time' : 'times'}`} under={woke ? span(upIn(nap)) : 'slept through'} />
              {heart !== null && <Fact name="Heart rate" tint={color.red} value={String(heart)} unit="bpm" under="average" />}
            </Grid>
            <Button small title="Correct the times" onPress={() => setEditing({ old: nap, from: minute(nap.start), to: minute(nap.end) })} />
          </Fragment>
        );
      })}
      {naps.length > 0 && <Note>Your watch gives no deep, light or REM sleep for a nap. It does not count towards your night, its goal or your averages.</Note>}
      {!naps.length && <Button small title="+ Add a nap" onPress={start} />}
      {naps.length > 0 && night && <Section>NIGHT</Section>}
    </>
  );
}

const styles = StyleSheet.create({
  time: { color: color.text, fontSize: 29, fontWeight: '700', textAlign: 'center', fontVariant: ['tabular-nums'] },
});
