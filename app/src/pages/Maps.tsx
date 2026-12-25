import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { around, forWatch, mapId, type Area } from '../area';
import { removeMap, saveArea, useMaps } from '../offline';
import { search, type Place } from '../places';
import { color } from '../theme';
import { Button, Card, Choice, Field, Grid, Head, Label, Note, Section, Status, Touch } from '../ui';
import { listMaps, release, removeWatchMap, useWatch } from '../watch';
import { bringMap, mapNames, useMaking } from '../watchMap';

const SIZES = ['Town', 'City', 'Region'] as const;
/** Kilometres to every side */
const KM: Record<(typeof SIZES)[number], number> = { Town: 6, City: 15, Region: 28 };

const watchArea = (area: string) => forWatch(area.split(',').map(Number) as Area);

/** Any place in the world on the phone, to be there without internet */
export function Maps({ close }: { close: () => void }) {
  const { kept, going } = useMaps();
  const { phase, message, maps, syncedAt } = useWatch();
  const making = useMaking();
  const free = phase === 'off' && !(making && !making.problem);
  const names = mapNames();
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [size, setSize] = useState<(typeof SIZES)[number]>('City');
  const round = useRef(0);

  useEffect(() => {
    const own = ++round.current;
    if (typed.trim().length < 3) {
      setFound(null);
      return setBusy(false);
    }
    setBusy(true);
    const wait = setTimeout(async () => {
      const places = await search(typed);
      if (own !== round.current) return;
      setFound(places);
      setBusy(false);
    }, 350);
    return () => clearTimeout(wait);
  }, [typed]);

  const save = ({ name, lat, lon }: Place) => {
    void saveArea(around(lat, lon, KM[size]), name);
    setTyped('');
  };
  const remove = (area: string, name: string) =>
    Alert.alert(`Remove the map of ${name}?`, undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => void removeMap(area) },
    ]);
  const chosen = kept.filter((one) => one.name);
  const now = Object.entries(going).filter(([, one]) => one.name);

  return (
    <>
      <Head title="Offline maps"><Button small title="Done" onPress={close} /></Head>
      <View style={styles.search}>
        <Field value={typed} onChangeText={setTyped} placeholder="Dublin, Hyderabad, Tokyo…" autoCorrect={false} autoCapitalize="words" returnKeyType="search" />
        {busy && <ActivityIndicator color={color.dim} />}
      </View>
      <Choice options={SIZES} chosen={size} onChoose={setSize} />
      <Note>{`${KM[size]} km to every side of the place you choose. Best on Wi-Fi: a big city can be more than 100 MB.`}</Note>
      <Grid>
        {found?.map((place, index) => (
          <Touch key={`${place.name}${index}`} radius={22} onPress={() => save(place)} style={styles.place}>
            <Text style={styles.name} numberOfLines={2}>{place.name}</Text>
            <Text style={styles.dim} numberOfLines={2}>{place.area}</Text>
            <Text style={styles.save}>Save this map</Text>
          </Touch>
        ))}
      </Grid>
      {found?.length === 0 && !busy && <Note>Nothing found. Check the spelling or your internet.</Note>}
      <Section>ON THIS PHONE</Section>
      <Grid>
        {now.map(([area, one]) => (
          <Card key={area} style={styles.map}>
            <View>
              <Text style={styles.name}>{one.name}</Text>
              <Label>{one.failed ? 'Not saved. No internet?' : `Saving, ${one.percent}%`}</Label>
            </View>
            {one.failed && <Button small title="Try again" onPress={() => void saveArea(area.split(',').map(Number) as Area, one.name)} />}
          </Card>
        ))}
        {chosen.filter((one) => !going[one.area]).map((one) => (
          <Card key={one.area} style={styles.map}>
            <View>
              <Text style={styles.name}>{one.name}</Text>
              <Label>{one.bytes ? `${Math.max(1, Math.round(one.bytes / 1e6))} MB` : 'Saved'}</Label>
            </View>
            {syncedAt !== null && !maps.list?.includes(mapId(watchArea(one.area).join())) && (
              <Button small title="To the watch" disabled={!free} onPress={() => void bringMap(watchArea(one.area), one.name!)} />
            )}
            <Button small title="Remove" tint={color.red} onPress={() => remove(one.area, one.name!)} />
          </Card>
        ))}
      </Grid>
      {!chosen.length && !now.length && <Note>No maps yet. The map around a route you plan is saved by itself.</Note>}
      {syncedAt !== null && (
        <>
          <Section>ON YOUR WATCH</Section>
          {making ? (
            <Status failed={making.problem !== ''}>{making.problem || `Making the map for your watch, ${making.percent}%`}</Status>
          ) : (maps.going || maps.message !== '') && (
            <Status failed={maps.failed && !maps.going}>{maps.going ? message : maps.message}</Status>
          )}
          {maps.going && <Button title="Stop" onPress={release} />}
          <Grid>
            {maps.list?.map((id) => (
              <Card key={id} style={styles.map}>
                <Text style={styles.name}>{names[id] ?? 'Another map'}</Text>
                <Button small title="Remove" tint={color.red} disabled={!free} onPress={() => removeWatchMap(id, names[id] ?? 'the map')} />
              </Card>
            ))}
          </Grid>
          {maps.list?.length === 0 && <Note>No maps on your watch</Note>}
          <Button title={maps.list ? 'Look again' : 'See the maps on your watch'} disabled={!free} onPress={listMaps} />
          <Note>A city takes a few minutes. Keep Sticky Shoes open and the watch close by. The watch gets up to 15 km around the middle.</Note>
        </>
      )}
      <Note>Maps © OpenMapTiles, data from OpenStreetMap.</Note>
    </>
  );
}

const styles = StyleSheet.create({
  search: { gap: 8 },
  place: { width: '48.5%', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 3 },
  map: { justifyContent: 'space-between' },
  name: { color: color.text, fontSize: 17, fontWeight: '700' },
  dim: { color: color.dim, fontSize: 13 },
  save: { color: color.blue, fontSize: 14, fontWeight: '600', marginTop: 4 },
});
