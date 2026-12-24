import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WatchFace } from '../core';
import { color } from '../theme';
import { Button, Card, Head, Label, Note, Section } from '../ui';
import { listFaces, showFace, useWatch } from '../watch';

/** Not every face tells its name */
const nameOf = (face: WatchFace, at: number) => face.name || `Watch face ${at + 1}`;

/** The faces that are on the watch already, to show another one */
export function WatchFaces({ close }: { close: () => void }) {
  const { phase, message, faces } = useWatch();
  const free = phase === 'off';
  // As they are now: one may have been chosen on the watch itself
  useEffect(() => listFaces(), []);

  return (
    <>
      <Head title="Watch faces"><Button small title="Done" onPress={close} /></Head>
      {(faces.going || faces.message !== '') && (
        <Card>
          <Text style={[styles.big, faces.failed && { color: color.red }]}>{faces.going ? message : faces.message}</Text>
        </Card>
      )}
      {!free && !faces.going && <Card><Text style={styles.big}>Syncing first, one moment…</Text></Card>}
      <Section>ON YOUR WATCH</Section>
      <Card>
        {faces.list?.map((face, at) => (
          <View key={face.id} style={styles.face}>
            <View style={styles.name}>
              <Text style={styles.big}>{nameOf(face, at)}</Text>
              {face.factory && <Label>Came with the watch</Label>}
            </View>
            {face.current ? <Text style={styles.now}>Showing</Text> : <Button small title="Show" disabled={!free} onPress={() => showFace(face, nameOf(face, at))} />}
          </View>
        ))}
        {faces.list?.length === 0 && <Label>No watch faces</Label>}
        <Button title={faces.list ? 'Look again' : 'See the faces on your watch'} disabled={!free} onPress={listFaces} />
      </Card>
      <Note>New faces come from Huawei Health. Once they are on the watch, they show up here.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  big: { color: color.text, fontSize: 18, fontWeight: '700' },
  face: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  name: { flex: 1 },
  now: { color: color.leaf, fontSize: 16, fontWeight: '700' },
});
