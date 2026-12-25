import { useEffect, useState } from 'react';
import { notices } from '../core';
import { Button, Head, Note, Section, Status } from '../ui';
import { phoneFound, ringWatch, useWatch } from '../watch';

/** The watch rings, and what the phone does when the watch looks for it */
export function Find({ close }: { close: () => void }) {
  const { phase, message, find, wanted } = useWatch();
  const [allowed, setAllowed] = useState(true);
  const free = phase === 'off';
  useEffect(() => void notices.allowed().then((state) => setAllowed(state === 'yes'), () => {}), []);

  return (
    <>
      <Head title="Find"><Button small title="Done" onPress={close} /></Head>
      <Section>YOUR WATCH</Section>
      {(find.going || find.message !== '') && <Status failed={find.failed && !find.going}>{find.going ? message : find.message}</Status>}
      {!free && !find.going && <Status>Syncing first, one moment…</Status>}
      <Button strong title="Let the watch ring" disabled={!free} onPress={() => ringWatch(true)} />
      {find.ringing && <Button title="Found it" disabled={!free} onPress={() => ringWatch(false)} />}
      <Note>It has to be within reach of Bluetooth: about ten metres indoors, more outside.</Note>
      <Section>YOUR PHONE</Section>
      {wanted && <Button strong title="Found" onPress={phoneFound} />}
      <Note>
        On the watch, swipe down and tap the picture of a phone. This iPhone then rings loudly, also in silent mode, until you open
        the app and tap Found, and at most for a minute. It works while the watch is connected, but not after you swiped the app away.
      </Note>
      {!allowed && <Button title="Also show a notification" onPress={() => void notices.allow().then(setAllowed, () => {})} />}
    </>
  );
}
