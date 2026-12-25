import { useEffect } from 'react';
import type { WatchFace } from '../core';
import { color } from '../theme';
import { Button, Grid, Head, Note, Section, Status, Tile } from '../ui';
import { listFaces, repairRaise, showFace, useWatch } from '../watch';

/** Not every face tells its name */
const nameOf = (face: WatchFace, at: number) => face.name || `Watch face ${at + 1}`;

/** The faces that are on the watch already, to show another one */
export function WatchFaces({ close }: { close: () => void }) {
  const { phase, message, faces, raise } = useWatch();
  const free = phase === 'off';
  // As they are now: one may have been chosen on the watch itself
  useEffect(() => listFaces(), []);

  return (
    <>
      <Head title="Watch faces"><Button small title="Done" onPress={close} /></Head>
      {(faces.going || faces.message !== '') && <Status failed={faces.failed && !faces.going}>{faces.going ? message : faces.message}</Status>}
      {!free && !faces.going && !raise.going && <Status>Syncing first, one moment…</Status>}
      <Section>ON YOUR WATCH</Section>
      <Grid>
        {faces.list?.map((face, at) => (
          <Tile
            key={face.id}
            title={nameOf(face, at)}
            tint={face.current ? color.leaf : color.text}
            value={[face.current ? 'Showing' : 'Tap to show', face.factory && 'came with the watch'].filter(Boolean).join(', ')}
            onPress={free && !face.current ? () => showFace(face, nameOf(face, at)) : undefined}
          />
        ))}
      </Grid>
      {faces.list?.length === 0 && <Note>No watch faces</Note>}
      <Button title={faces.list ? 'Look again' : 'See the faces on your watch'} disabled={!free} onPress={listFaces} />
      <Note>New faces come from Huawei Health. Once they are on the watch, they show up here.</Note>
      <Section>RAISING YOUR ARM</Section>
      {(raise.going || raise.message !== '') && <Status failed={raise.failed && !raise.going}>{raise.going ? message : raise.message}</Status>}
      <Button title="Turn Raise to wake off and on" disabled={!free} onPress={repairRaise} />
      <Note>For when the watch stays on its always-on display, although it is set to show the watch face.</Note>
    </>
  );
}
