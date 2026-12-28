import { useState } from 'react';
import { AirPage, InFilm } from '../air/AirPage';
import { creditOf, lineOf } from '../air/credit';
import { Button, Head, Note } from '../ui';
import { chosenArea, heldNow, nameOfArea } from '../weather';
import { DRAWN, Recorder } from './Recorder';

/** Long enough for four suggestions, and short enough for every place where one shares it */
const SECONDS = 20;
/** Sentences and signs are where they belong by then */
const FIRST = 500;
const nothing = () => {};

/** The weather of the place that is shown, as a film of 9:16. No other place is in it, not even its name. */
export function Film({ close }: { close: () => void }) {
  // What is on the page may change while it is filmed: the film stays with what was there
  const [held] = useState(heldNow);
  const [area] = useState(chosenArea);
  return (
    <>
      <Head title="Share"><Button small title="Done" onPress={close} /></Head>
      {!held || !area ? (
        <Note>There is no weather to share yet.</Note>
      ) : (
        <Recorder name="sticky-shoes-weather" seconds={SECONDS} first={FIRST} note={`A video of ${SECONDS} seconds, with this place only.`}>
          {(began) => (
            <InFilm value={DRAWN}>
              <AirPage
                key={began}
                on
                forecast={held.forecast}
                message={{ strong: '', soft: '' }}
                places={[nameOfArea(area)]}
                place={0}
                onPlace={nothing}
                onAdd={nothing}
                met={held.met ? lineOf(held.met, nothing) : undefined}
                source={held.provider}
                credit={{ text: creditOf(held.source, false).text, onPress: nothing }}
                below={44}
              />
            </InFilm>
          )}
        </Recorder>
      )}
    </>
  );
}
