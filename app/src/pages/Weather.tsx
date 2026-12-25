import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { search, type Place } from '../places';
import { skyWord } from '../sky';
import { color } from '../theme';
import { Button, Fact, Field, Grid, Head, Note, Section, Status, Touch } from '../ui';
import { sendWeather, useWatch } from '../watch';
import { chooseArea, useWeather, weatherNow, type Area } from '../weather';
import { clock } from './Today';

/** The weather for the watch, of here or of any place in the world */
export function Weather({ close }: { close: () => void }) {
  const { area, weather, at } = useWeather();
  const { phase, message, sky, syncedAt } = useWatch();
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const round = useRef(0);
  const free = phase === 'off';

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

  const load = async () => {
    setProblem('');
    try {
      const fresh = await weatherNow(true);
      if (fresh && syncedAt !== null) sendWeather(fresh);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'There is no weather right now.');
    }
  };
  const choose = (next: Area) => {
    chooseArea(next);
    setTyped('');
    if (next) void load();
  };

  return (
    <>
      <Head title="Weather"><Button small title="Done" onPress={close} /></Head>
      {(sky.going || sky.message !== '') && <Status failed={sky.failed && !sky.going}>{sky.going ? message : sky.message}</Status>}
      {problem !== '' && <Status failed>{problem}</Status>}
      {weather && (
        <>
          <Section>{weather.place.toUpperCase()}</Section>
          <Grid>
            <Fact name={skyWord(weather.code)} value={String(Math.round(weather.temperature))} unit="°C" under={`feels like ${Math.round(weather.feels)}°`} />
            <Fact name="Today" value={`${Math.round(weather.days[0].low)} – ${Math.round(weather.days[0].high)}`} unit="°C" under={skyWord(weather.days[0].code)} />
            <Fact name="Wind" value={String(Math.round(weather.wind))} unit="km/h" />
            <Fact name="Rain, next hours" value={String(Math.max(...weather.hours.slice(0, 6).map((hour) => hour.rain)))} unit="%" />
          </Grid>
          <Note>{`From ${clock(at)}. It goes to your watch with every sync, and when the watch asks for it.`}</Note>
        </>
      )}
      <Section>WHERE</Section>
      <View style={styles.search}>
        <Field value={typed} onChangeText={setTyped} placeholder="Search a town or an area…" autoCorrect={false} autoCapitalize="words" returnKeyType="search" />
        {busy && <ActivityIndicator color={color.dim} />}
      </View>
      <Grid>
        {found?.map((place, index) => (
          <Touch key={`${place.name}${index}`} radius={22} onPress={() => choose({ name: place.name, lat: place.lat, lon: place.lon })} style={styles.place}>
            <Text style={styles.name} numberOfLines={2}>{place.name}</Text>
            <Text style={styles.dim} numberOfLines={2}>{place.area}</Text>
          </Touch>
        ))}
      </Grid>
      {found?.length === 0 && !busy && <Note>Nothing found. Check the spelling or your internet.</Note>}
      <Button title={area && 'here' in area ? 'Showing where you are' : 'Use where I am'} onPress={() => choose({ here: true })} />
      {area && <Button strong title={syncedAt === null ? 'Load it again' : 'Send it to the watch now'} disabled={!free} onPress={() => void load()} />}
      {area && <Button title="Turn the weather off" tint={color.red} onPress={() => choose(null)} />}
      <Note>
        The weather is from Open-Meteo.com. It only learns the place to about five kilometres, never where you live, and nothing
        about you. Without a place chosen, nothing is sent at all.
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
