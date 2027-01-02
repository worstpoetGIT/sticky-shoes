import { useState } from 'react';
import { saveSettings, useData, watchless } from '../data';
import { Choice, Head, Note, Section } from '../ui';
import type { Open } from '../../App';
import { byPhone } from '../trio';
import { AboutYou, EveryDay, GymDays, Rings } from './forms';
import { GymPlans } from './Gym';

const SETS = ['Normal days', 'Gym days'] as const;

/** What to reach, and what that is worked out from */
export function Goals({ open }: { open: Open }) {
  const { settings } = useData();
  const watched = !watchless(settings);
  const [set, setSet] = useState<(typeof SETS)[number]>('Normal days');
  const which = set === 'Gym days' ? 'gym' : 'normal';
  const edit = { settings, change: saveSettings };
  const { sex, born, height } = settings.profile;
  // Once it is filled in it is on Today, and only to be read. It does not go away while somebody is typing.
  const [asked] = useState(!sex || !born || !height);

  return (
    <>
      <Head title="Goals" />
      <Section>{byPhone(settings) ? 'RINGS' : 'RINGS AND STEPS'}</Section>
      <Choice options={SETS} chosen={set} onChoose={setSet} />
      {which === 'gym' && <GymDays {...edit} />}
      {which === 'gym' && <GymPlans open={open} />}
      <Rings {...edit} which={which} />
      <Note>
        Your goals follow what you really do, and are new every Monday{settings.keepMove && !byPhone(settings) ? ', but Move stays as you chose it' : ''}.{' '}
        {which === 'gym' && !settings.gymDays.length
          ? 'Tap the days you go to the gym. The other days use your normal goals.'
          : watched
            ? 'Tap a number to type it. The goals of the day go to your watch at the next sync. A goal of 0 is not sent.'
            : 'Tap a number to type it. A goal of 0 is none.'}
      </Note>
      {which === 'normal' && (
        <>
          <Section>EVERY DAY</Section>
          <EveryDay {...edit} only={watched ? ['water', 'sleep'] : ['water']} />
          {asked && (
            <>
              <Section>ABOUT YOU</Section>
              <AboutYou {...edit} />
              <Note>Used to estimate what you burn at rest and your exercise minutes.</Note>
            </>
          )}
          <Note>Your target weight and food goal are in Food, under What you want.</Note>
        </>
      )}
    </>
  );
}
