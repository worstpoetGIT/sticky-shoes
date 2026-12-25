// The weather for the watch: of where the phone is, or of a place chosen by hand
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import { note, noted } from './db';
import { log } from './log';
import { addressFor, weatherFrom, type Weather } from './sky';

/** `here`: wherever the phone is. Null: turned off, as it is until someone turns it on, because the rough place goes to the service. */
export type Area = { here: true } | { name: string; lat: number; lon: number } | null;
type Spot = { lat: number; lon: number; time: number };
type State = { area: Area; weather: Weather | null; at: number };

const read = <T,>(key: string): T | null => JSON.parse(noted(key) ?? 'null');
let state: State = { area: read<Area>('weather_area'), weather: null, at: 0, ...read<{ weather: Weather; at: number }>('weather') };
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useWeather = () => useSyncExternalStore(subscribe, () => state);

const FRESH = 30 * 60_000;
/** Older than this it is no hint any more */
const NEAR = 12 * 3_600_000;

export function chooseArea(area: Area) {
  note('weather_area', JSON.stringify(area));
  note('weather', 'null');
  set({ area, weather: null, at: 0 });
}

/** Where the phone was last, without asking for anything and without turning GPS on. A closed app may not know: then the last one. */
export async function lastSpot(): Promise<Spot | null> {
  try {
    if ((await Location.getForegroundPermissionsAsync()).granted) {
      const found = await Location.getLastKnownPositionAsync({ maxAge: NEAR });
      if (found) note('last_spot', JSON.stringify({ lat: found.coords.latitude, lon: found.coords.longitude, time: found.timestamp } satisfies Spot));
    }
  } catch (error) {
    log(`Position: ${error}`);
  }
  const spot = read<Spot>('last_spot');
  return spot && Date.now() - spot.time < NEAR ? spot : null;
}

async function nameOf({ lat, lon }: Spot) {
  const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }).catch(() => []);
  return place?.city ?? place?.subregion ?? place?.region ?? 'Here';
}

/** Null when it is turned off. Throws when there is none to be had. `now`: someone waits for it. */
export async function weatherNow(now = false): Promise<Weather | null> {
  const { area } = state;
  if (!area) return null;
  if (!now && state.weather && Date.now() - state.at < FRESH) return state.weather;
  let place: { name: string; lat: number; lon: number };
  if ('here' in area) {
    if (now) {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) throw new Error('Location is off for Sticky Shoes. Turn it on in the settings of your iPhone, or search for a place.');
      const { coords, timestamp } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      note('last_spot', JSON.stringify({ lat: coords.latitude, lon: coords.longitude, time: timestamp } satisfies Spot));
    }
    const spot = await lastSpot();
    if (!spot) throw new Error('Your iPhone does not know where it is right now.');
    place = { ...spot, name: await nameOf(spot) };
  } else place = area;
  const stop = new AbortController();
  const late = setTimeout(() => stop.abort(), 8000);
  try {
    const answer = await fetch(addressFor(place.lat, place.lon), { signal: stop.signal });
    if (!answer.ok) throw new Error(`The weather service answered ${answer.status}.`);
    const weather = weatherFrom(await answer.json(), place.name);
    if (!weather) throw new Error('The weather service sent something unreadable.');
    // Another place was chosen in the meantime
    if (state.area !== area) return weatherNow();
    note('weather', JSON.stringify({ weather, at: Date.now() }));
    set({ weather, at: Date.now() });
    return weather;
  } catch (error) {
    throw stop.signal.aborted ? new Error('The weather service did not answer. Is there internet?') : error;
  } finally {
    clearTimeout(late);
  }
}
