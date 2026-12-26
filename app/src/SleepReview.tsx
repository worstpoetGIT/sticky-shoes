import { useMemo } from 'react';
import { span } from './activities';
import { sleepOf, useData } from './data';
import { STAGES } from './Night';
import { placeIn, reviewOf } from './sleep';
import { color } from './theme';
import { Fact, Grid, Section } from './ui';

const times = (count: number) => `${count} ${count === 1 ? 'time' : 'times'}`;

/** Everything the watch knows about the sleep of these days: one night as it was, or the average of more */
export function SleepReview({ days }: { days: string[] }) {
  const data = useData();
  const review = useMemo(() => reviewOf(days.map((day) => sleepOf(data, day))), [data.sleep, days.join()]);
  if (!review) return null;
  const { nights, asleep, minutes, woke, body, ranges, breathing } = review;
  return (
    <>
      <Section>{nights === 1 ? 'YOUR NIGHT' : `A NIGHT, AVERAGE OF ${nights}`}</Section>
      <Grid>
        {body.score !== null && <Fact name="Score" value={String(body.score)} unit="points" />}
        {STAGES.filter(({ name }) => name !== 'Awake').reverse().map(({ name, kinds, tint }) => (
          <Fact key={name} name={`${name} sleep`} tint={tint} value={span(minutes(kinds))} under={`${Math.round((100 * minutes(kinds)) / Math.max(1, asleep))}% of your sleep`} />
        ))}
        <Fact name="Woke up" tint={color.orange} value={times(woke.count)} under={span(woke.minutes)} />
        {body.heart !== null && <Fact name="Heart rate" tint={color.red} value={String(body.heart)} unit="bpm" under={placeIn(body.heart, ranges.heart)} />}
        {body.hrv !== null && <Fact name="Heart rate variability" value={String(body.hrv)} unit="ms" under={placeIn(body.hrv, ranges.hrv)} />}
        {body.oxygen !== null && <Fact name="Blood oxygen" tint={color.cyan} value={`${body.oxygen}%`} under={placeIn(body.oxygen, ranges.oxygen)} />}
        {body.breaths !== null && <Fact name="Breaths" value={String(body.breaths)} unit="a minute" under={placeIn(body.breaths, ranges.breaths)} />}
        {/* What its levels mean is not known for certain, so no words for them */}
        {breathing !== null && <Fact name="Sleep breathing" value={`Level ${breathing}`} under="of 4, as your watch recorded it" />}
      </Grid>
    </>
  );
}
