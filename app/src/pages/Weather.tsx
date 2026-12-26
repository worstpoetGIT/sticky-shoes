import { hasWatch } from '../data';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { search, type Place } from '../places';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Field, Grid, Head, Note, Section, Status, Tile, Touch } from '../ui';
import { addArea, chooseArea, heldNow, keyOf, MOST_AREAS, nameOfArea, refresh, removeArea, townOf, useWeather, type Area } from '../weather';

/** The places of the weather page: here, or anywhere in the world */
export function Weather({ close }: { close: () => void }) {
  const { areas, chosen, held, loading, problem } = useWeather();
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const why = heldNow()?.why;
  const round = useRef(0);
  const full = areas.length >= MOST_AREAS;
  const here = areas.some((area) => 'here' in area);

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

  const add = async (area: Area) => {
    addArea(area);
    setTyped('');
    if (await refresh(true)) close();
  };
  const about = (index: number) =>
    Alert.alert(nameOfArea(areas[index], held), undefined, [
      ...(index === chosen ? [] : [{ text: 'Show it', onPress: () => { chooseArea(index); close(); } }]),
      { text: 'Remove', style: 'destructive' as const, onPress: () => removeArea(index) },
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  return (
    <>
      <Head over="Weather" title="Places"><Button small title="Done" onPress={close} /></Head>
      {problem !== '' && <Status failed>{problem}</Status>}
      {why && <Note>{why}</Note>}
      {loading && <Status>Getting the weather…</Status>}
      {areas.length > 0 && (
        <>
          <Section>YOUR PLACES</Section>
          <Grid>
            {areas.map((area, index) => (
              <Tile key={keyOf(area)} title={nameOfArea(area, held)} value={[index === chosen && (hasWatch() ? 'On your watch' : 'On the weather page'), 'here' in area && 'Where you are'].filter(Boolean).join(' · ')} tint={index === chosen ? color.green : undefined} onPress={() => about(index)} />
            ))}
          </Grid>
        </>
      )}
      <Section>ADD A PLACE</Section>
      {full ? <Note>{`${MOST_AREAS} places fit. Remove one to add another.`}</Note> : (
        <>
          <View style={styles.search}>
            <Field value={typed} onChangeText={setTyped} placeholder="Search a town or an area…" autoCorrect={false} autoCapitalize="words" returnKeyType="search" />
            {busy && <ActivityIndicator color={color.dim} />}
          </View>
          <Grid>
            {found?.map((place, index) => (
              <Touch key={`${place.name}${index}`} radius={22} onPress={async () => add(await townOf(place))} style={styles.place}>
                <Text style={styles.name} numberOfLines={2}>{place.name}</Text>
                <Text style={styles.dim} numberOfLines={2}>{place.area}</Text>
              </Touch>
            ))}
          </Grid>
          {found?.length === 0 && !busy && <Note>Nothing found. Check the spelling or your internet.</Note>}
          {!here && <Button strong title="Where I am" onPress={() => void add({ here: true })} />}
        </>
      )}
      <Note>The place you see on the weather page is also the one on your {hasWatch() ? 'watch' : 'widgets'}.</Note>
      <Note>
        On the weather page you choose where the weather comes from. Google is asked by our server, which also gets it for the others. Air quality and pollen are from Copernicus, by Open-Meteo.com. All of them only
        learn the place to about five kilometres, never where you live, and nothing about you. Without a place, nothing is sent at all.
      </Note>
    </>
  );
}

const styles = StyleSheet.create({
  search: { gap: 8 },
  place: { width: '48.5%', backgroundColor: color.card, borderRadius: 22, padding: 14, gap: 3 },
  name: { color: color.text, fontSize: 17, fontWeight: '700' },
  dim: { color: color.dim, fontSize: 13 },
});
