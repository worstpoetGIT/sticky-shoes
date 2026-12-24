import { useMemo, useState } from 'react';
import { saveSettings, useData } from '../data';
import { Choice, Grid, Head, Note, Section, Tile } from '../ui';
import { dayStart } from '../calc';
import { DAYS, learned } from '../learn';
import { color } from '../theme';
import { AboutYou, EveryDay, GymDays, Rings, TargetWeight } from './forms';

const SETS = ['Normal days', 'Gym days'] as const;

const short = (id: string) => dayStart(id).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** What to reach, and what that is worked out from */
export function Goals() {
  const data = useData();
  const { settings } = data;
  const { learn } = settings;
  const found = useMemo(() => learned(data), [data]);
  const [set, setSet] = useState<(typeof SETS)[number]>('Normal days');
  const which = set === 'Gym days' ? 'gym' : 'normal';
  const edit = { settings, change: saveSettings };

  return (
    <>
      <Head title="Goals" />
      <Section>RINGS AND STEPS</Section>
      <Choice options={SETS} chosen={set} onChoose={setSet} />
      {which === 'gym' && <GymDays {...edit} />}
      <Rings {...edit} which={which} />
      <Grid>
        <Tile
          title="Learned by our app"
          value={learn?.off ? 'Off' : found.is === 'learning' ? `${found.days} of ${DAYS} days, ready ${short(found.ready)}` : 'On, new ones every Monday'}
          tint={learn?.off ? color.dim : color.green}
          onPress={() => saveSettings({ learn: learn?.off ? { week: learn.week } : { ...learn, off: true } })}
        />
      </Grid>
      <Note>
        {!learn?.off && 'After two weeks with the watch on, these and your sleep goal come from your own days: a bit above what is usual for you. What you change yourself stays until Monday. '}
        {which === 'gym' && !settings.gymDays.length
          ? 'Tap the days you go to the gym. The other days use your normal goals.'
          : 'Tap a number to type it. The goals of the day go to your watch at the next sync. A goal of 0 is not sent.'}
      </Note>
      <Section>EVERY DAY</Section>
      <EveryDay {...edit} />
      <Section>ABOUT YOU</Section>
      <AboutYou {...edit} />
      <Note>Used to estimate what you burn at rest and your exercise minutes.</Note>
      <Section>TARGET WEIGHT</Section>
      <TargetWeight {...edit} />
      <Note>An estimate, in kcal. Change your weight above when it changes, and the numbers follow. With a food goal, moving is worked out from that.</Note>
    </>
  );
}
