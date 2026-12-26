import { File } from 'expo-file-system';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { ACTIVITIES } from '../activities';
import { dayStart } from '../calc';
import { dropRoute, getData, keepRoute, myRoutes, routeOf } from '../data';
import { feel } from '../haptics';
import { findWay, search, whereIAm, type Place, type Plan as Planned, type Way } from '../places';
import { areaOf } from '../area';
import { planOf, readGpx } from '../own';
import { saveMap, useMaps } from '../offline';
import { RouteMap } from '../RouteMap';
import { begin } from '../session';
import { Text } from '../Text';
import { color } from '../theme';
import { Button, Card, Choice, Fact, Field, Grid, Head, Label, Note, Section, Touch } from '../ui';
import { betterTurned, isRound, turned, windHome } from '../air/wind';
import { useWatch } from '../watch';
import { forecastNow } from '../weather';
import type { Open } from '../../App';

const WAYS = ['One way', 'There and back', 'Loop'] as const;
const CODE: Record<(typeof WAYS)[number], Way> = { 'One way': 'one', 'There and back': 'back', Loop: 'loop' };

/** Naismith: an hour for 5 km and an hour for 600 metres up. Runners and bikes by their usual speed. */
const usual = (type: string, { km, climb }: Planned) => {
  const speed = ACTIVITIES[type].tempo === 'speed' ? 18 : type.endsWith('run') ? 9.5 : 5;
  return Math.round((km / speed) * 60 + (climb ?? 0) / (speed > 6 ? 25 : 10));
};

const clockOf = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

function PlaceField({ label, chosen, near, onChoose, hint }: {
  label: string;
  chosen?: Place;
  near?: Place;
  onChoose: (place?: Place) => void;
  hint: string;
}) {
  const [typed, setTyped] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const round = useRef(0);

  useEffect(() => {
    const own = ++round.current;
    if (typed.trim().length < 3) {
      setFound(null);
      return setBusy(false);
    }
    setBusy(true);
    const wait = setTimeout(async () => {
      const places = await search(typed, near);
      if (own !== round.current) return;
      setFound(places);
      setBusy(false);
    }, 350);
    return () => clearTimeout(wait);
  }, [typed]);

  return (
    <Card>
      <View style={styles.between}>
        <Label>{label}</Label>
        {busy && <ActivityIndicator color={color.dim} />}
      </View>
      {chosen ? (
        <>
          <View>
            <Text style={styles.chosen} numberOfLines={2}>{chosen.name}</Text>
            {chosen.area !== '' && <Text style={styles.dim} numberOfLines={2}>{chosen.area}</Text>}
          </View>
          <Button small title="Change" onPress={() => { onChoose(undefined); setTyped(''); }} />
        </>
      ) : (
        <Field value={typed} onChangeText={setTyped} placeholder={hint} autoCorrect={false} autoCapitalize="words" returnKeyType="search" />
      )}
      {!chosen && found?.map((place, index) => (
        <Touch key={`${place.name}${index}`} radius={14} onPress={() => { onChoose(place); setFound(null); }} style={styles.place}>
          <Text style={styles.placeName} numberOfLines={2}>{place.name}</Text>
          <Text style={styles.dim} numberOfLines={2}>{[place.what, place.area].filter(Boolean).join(' · ')}</Text>
        </Touch>
      ))}
      {!chosen && found?.length === 0 && !busy && <Text style={styles.dim}>Nothing found. Check the spelling or your internet.</Text>}
    </Card>
  );
}

const titleOf = ({ to, way, own }: Planned) => own ? to : `${to}${{ one: '', back: ' and back', loop: ' loop' }[way]}`;

/** The path of an earlier workout */
function earlier(id: string): Planned | null {
  const day = getData().activity.find((item) => item.id === id);
  const when = day ? dayStart(day.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
  return planOf(`${day ? ACTIVITIES[day.type].name : 'Route'} ${when}`, routeOf(id).map(([lat, lon, high]) => [lat, lon, high]));
}

/** Where from, where to, and which way back, before an outdoor session. `again`: the workout of which the path is wanted. */
export function Plan({ type, again, open, close }: { type: string; again?: string; open: Open; close: () => void }) {
  // Instead of the places: from a workout or a file
  const [own, setOwn] = useState<Planned | null>(() => (again ? earlier(again) : null));
  const [mine, setMine] = useState(myRoutes);
  const keep = (route: Planned) => {
    keepRoute(route);
    setMine(myRoutes());
  };
  const [from, setFrom] = useState<Place>();
  const [to, setTo] = useState<Place>();
  const [way, setWay] = useState<(typeof WAYS)[number]>('There and back');
  const [found, setPlan] = useState<Planned>();
  const plan = own ?? found;
  // Of the chosen place, when that is where the clock of the phone is
  const [wind] = useState(() => {
    const forecast = forecastNow();
    return forecast && !forecast.shift ? { from: forecast.hours[0].from, speed: forecast.hours[0].wind } : null;
  });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const { name } = ACTIVITIES[type];
  const paired = useWatch().syncedAt !== null;
  const { kept, going } = useMaps();
  const area = useMemo(() => plan && areaOf(plan.line).join(), [plan]);

  const locate = () => whereIAm().then(setFrom, (error: Error) => setProblem(error.message));
  useEffect(() => void (own ? saveMap(own.line) : locate()), []);
  const choose = async () => {
    try {
      const { result } = await File.pickFileAsync();
      if (!result) return;
      const read = readGpx(await result.text(), result.name);
      if (!read) throw new Error('no route');
      setProblem('');
      setOwn(read);
      keep(read);
      feel.done();
      void saveMap(read.line);
    } catch {
      feel.failed();
      setProblem('There is no route in that file. It has to be a GPX file, for example from Komoot or Wikiloc.');
    }
  };

  useEffect(() => {
    setPlan(undefined);
    setProblem('');
    if (!from || !to) return;
    let current = true;
    setBusy(true);
    findWay(type, from, to, CODE[way])
      .then((found) => {
        if (!current) return;
        // Round the way that ends with the wind behind
        setPlan(wind && found.way === 'loop' && betterTurned(found.line, wind) ? turned(found) : found);
        feel.tick();
        void saveMap(found.line);
      }, (error: Error) => current && setProblem(error.message))
      .finally(() => current && setBusy(false));
    return () => void (current = false);
  }, [from, to, way]);

  const home = plan && wind && plan.way !== 'one' ? windHome(plan.line, wind) : null;
  const round = plan && !plan.same_way_back && isRound(plan.line) && plan.way !== 'back';
  const line = useMemo(() => (plan?.line ?? []).map(([lat, lon]) => [lon, lat] as [number, number]), [plan]);
  const here = useMemo(() => (from && !plan ? ([from.lon, from.lat] as [number, number]) : undefined), [from, plan]);
  const start = (chosen?: Planned) => {
    if (chosen) keep(chosen);
    begin(type, chosen && { ...chosen, heights: undefined });
    close();
    open('running');
  };

  return (
    <>
      <Head over={name} title={own ? own.to : 'Where to?'}><Button small title="Cancel" onPress={close} /></Head>
      {!own && <Grid>
        <PlaceField label="Start" chosen={from} near={to} onChoose={setFrom} hint="Place or address" />
        <PlaceField label="Destination" chosen={to} near={from} onChoose={setTo} hint="Killiney Hill…" />
      </Grid>}
      {!own && !from && <Button small title="Use where I am now" onPress={locate} />}
      {!own && <Choice options={WAYS} chosen={way} onChoose={setWay} />}
      <RouteMap planned={line} here={here} height={330} />
      {!own && busy && <Note>Finding the way…</Note>}
      {problem !== '' && <Text style={styles.problem}>{problem}</Text>}
      {plan && (
        <Grid>
          <Fact name="Distance" value={plan.km.toFixed(1)} unit="km" />
          <Fact name="Climb" value={plan.climb === null ? '–' : String(Math.round(plan.climb))} unit="m" />
          <Fact name="Usual time" value={`≈${clockOf(usual(type, plan))}`} unit="h" />
        </Grid>
      )}
      {home && <Note>{home === 'behind' ? `The wind is behind you on the way home, ${Math.round(wind!.speed)} km/h.` : `The wind is against you on the way home, ${Math.round(wind!.speed)} km/h. Keep something for the end.`}</Note>}
      {round && <Button small title="The other way round" onPress={() => { feel.press(); (own ? setOwn : setPlan)(turned(plan)); }} />}
      {plan?.way === 'loop' && plan.same_way_back && <Note>There is no other good way back, so it goes back the same way.</Note>}
      {area && going[area] && (
        <Note>
          {going[area].failed
            ? 'The map could not be saved. Without internet you will see the route, but not the streets.'
            : `Saving the map for offline, ${going[area].percent}%`}
        </Note>
      )}
      {area && !going[area] && kept.some((one) => one.area === area) && <Note>The map of this route is on your phone, also without internet.</Note>}
      {plan && <Button strong title="Show me the way" onPress={() => start(plan)} />}
      {plan && paired && <Note>{`Start ${name} on your watch too: it measures with its own GPS, and its numbers count. This phone only shows the way.`}</Note>}
      <Button title={own ? 'Open another route file' : 'Open a route file (GPX)'} onPress={() => void choose()} />
      {own && <Button title="Choose places instead" onPress={() => { setOwn(null); if (!from) void locate(); }} />}
      <Button title="Start without a route" onPress={() => start()} />
      {mine.length > 0 && <Section>MY ROUTES</Section>}
      <Grid>
        {mine.map(({ id, plan: route }) => (
          <Card key={id} style={styles.spread}>
            <View>
              <Text style={styles.placeName} numberOfLines={2}>{titleOf(route)}</Text>
              <Text style={styles.dim}>{`${route.km.toFixed(1)} km${route.climb ? `, ${Math.round(route.climb)} m up` : ''}`}</Text>
            </View>
            <Button small title="Use" onPress={() => { setOwn({ ...route, to: titleOf(route), own: true }); setProblem(''); void saveMap(route.line); }} />
            <Button small title="Delete" tint={color.red} onPress={() => { dropRoute(id); setMine(myRoutes()); }} />
          </Card>
        ))}
      </Grid>
      {mine.length > 0 && <Note>Routes you started or opened from a file. They stay on this phone.</Note>}
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  chosen: { color: color.text, fontSize: 19, fontWeight: '700' },
  place: { minHeight: 46, justifyContent: 'center', gap: 1 },
  placeName: { color: color.text, fontSize: 16, fontWeight: '600' },
  dim: { color: color.dim, fontSize: 13, fontWeight: '400' },
  spread: { justifyContent: 'space-between' },
  problem: { color: color.red, fontSize: 14, marginHorizontal: 4 },
});
