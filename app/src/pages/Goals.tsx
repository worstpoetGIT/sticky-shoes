import { useState } from 'react';
import { saveSettings, useData } from '../data';
import { Choice, Grid, Head, Note, Section } from '../ui';
import type { Open } from '../../App';
import { AboutYou, EveryDay, GymDays, Rings, TargetWeight } from './forms';
import { GymPlans } from './Gym';
import { MenuTile } from './Menu';

const SETS = ['Normal days', 'Gym days'] as const;

/** What to reach, and what that is worked out from */
export function Goals({ open }: { open: Open }) {
  const { settings } = useData();
  const [set, setSet] = useState<(typeof SETS)[number]>('Normal days');
  const which = set === 'Gym days' ? 'gym' : 'normal';
  const edit = { settings, change: saveSettings };

  return (
    <>
      <Head title="Goals" />
      <Section>RINGS AND STEPS</Section>
      <Choice options={SETS} chosen={set} onChoose={setSet} />
      {which === 'gym' && <GymDays {...edit} />}
      {which === 'gym' && <GymPlans open={open} />}
      <Rings {...edit} which={which} />
      <Note>
        Your goals follow what you really do, and are new every Monday.{' '}
        {which === 'gym' && !settings.gymDays.length
          ? 'Tap the days you go to the gym. The other days use your normal goals.'
          : 'Tap a number to type it. The goals of the day go to your watch at the next sync. A goal of 0 is not sent.'}
      </Note>
      <Section>EVERY DAY</Section>
      <EveryDay {...edit} />
      <Section>FOOD PLAN</Section>
      <Grid><MenuTile open={open} /></Grid>
      <Section>ABOUT YOU</Section>
      <AboutYou {...edit} />
      <Note>Used to estimate what you burn at rest and your exercise minutes.</Note>
      <Section>TARGET WEIGHT</Section>
      <TargetWeight {...edit} />
      <Note>An estimate, in kcal. Change your weight above when it changes, and the numbers follow. With a food goal, moving is worked out from that.</Note>
    </>
  );
}
