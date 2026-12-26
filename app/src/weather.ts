// The weather of all places on the page. The chosen one is also that of the watch, out of the same answer.
import * as Location from 'expo-location';
import { useSyncExternalStore } from 'react';
import { forecastFrom, isOld } from './air/forecast';
import type { Forecast } from './air/sky';
import { countyOf } from './air/met';
import type { Provider, Source } from './air/turns';
import { note, noted } from './db';
import { log } from './log';
import { shortName, shortOf } from './placeName';
import { get } from './ask';
import { airAddressFor, weatherFrom, type Weather } from './sky';
import { askMet, askWeather, chosenProvider, keepProvider, type Met } from './weatherFrom';
import { PHONE } from './words';

/** `here`: wherever the phone is. The rough place goes to the service, so nothing is asked until someone adds a place. */
export type Area = { here: true } | { name: string; lat: number; lon: number; /** Its name is a town, not a whole address */ town?: true; /** In Ireland, as the warnings call it: EI07 */ county?: string | null };
type Spot = { lat: number; lon: number; time: number };
/** `weather` for the watch, `forecast` for the page: out of the same answer. `why`: it is not from the source that was chosen. */
type Held = { weather: Weather; forecast: Forecast; at: number; source?: Source; why?: string; met?: Met | null };
type State = { areas: Area[]; chosen: number; held: Record<string, Held>; loading: boolean; problem: string };

export const MOST_AREAS = 3;
export const keyOf = (area: Area) => ('here' in area ? 'here' : `${area.lat.toFixed(2)} ${area.lon.toFixed(2)}`);

const read = <T,>(key: string): T | null => JSON.parse(noted(key) ?? 'null');
/** Before there were several */
const before = read<Area>('weather_area');
let state: State = { areas: before ? [before] : [], chosen: 0, ...read<{ areas: Area[]; chosen: number }>('weather_areas'), held: read<State['held']>('weather_held') ?? {}, loading: false, problem: '' };
const listeners = new Set<() => void>();
const set = (change: Partial<State>) => {
  state = { ...state, ...change };
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const onWeather = subscribe;
/** Of the place that is shown. The clock in it is that of the place. */
export const forecastNow = (): Forecast | undefined => {
  const area = chosenArea();
  return area && state.held[keyOf(area)]?.forecast;
};
export const useWeather = () => useSyncExternalStore(subscribe, () => state);
export const chosenArea = (): Area | undefined => state.areas[state.chosen];
export const nameOfArea = (area: Area, held = state.held) => ('here' in area ? (held.here?.weather.place ?? 'Here') : area.name);

/** Older than this it is no hint any more */
const NEAR = 12 * 3_600_000;

function keep(areas: Area[], chosen: number) {
  const own = new Set(areas.map(keyOf));
  const held = Object.fromEntries(Object.entries(state.held).filter(([key]) => own.has(key)));
  chosen = Math.max(0, Math.min(chosen, areas.length - 1));
  note('weather_areas', JSON.stringify({ areas, chosen }));
  note('weather_held', JSON.stringify(held));
  set({ areas, chosen, held, problem: '' });
}
export const chooseArea = (index: number) => keep(state.areas, index);
/** At the end, and chosen. One that is there already is only chosen. */
export function addArea(area: Area) {
  const known = state.areas.findIndex((one) => keyOf(one) === keyOf(area));
  if (known >= 0) return chooseArea(known);
  if (state.areas.length < MOST_AREAS) keep([...state.areas, area], state.areas.length);
}
export function removeArea(index: number) {
  keep(state.areas.filter((_, other) => other !== index), index < state.chosen || state.chosen === state.areas.length - 1 ? state.chosen - 1 : state.chosen);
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

async function townAt({ lat, lon }: { lat: number; lon: number }) {
  const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }).catch(() => []);
  return { name: place ? shortName(place) : null, county: countyOf([place?.region, place?.subregion, place?.city]) };
}
/** A place that was searched for, called "Dublin 2" and not by its street */
export async function townOf(place: { name: string; area: string; lat: number; lon: number }): Promise<Area> {
  const { name, county } = await townAt(place);
  return { name: name ?? shortOf(place), lat: place.lat, lon: place.lon, town: true, county };
}

/** Places from before were kept with their whole address */
export async function shorten() {
  for (const old of state.areas) {
    if ('here' in old || (old.town && old.county !== undefined)) continue;
    const next = await townOf({ ...old, area: '' });
    if ('here' in next) continue;
    const key = keyOf(old);
    const held = state.held[key];
    if (held) state = { ...state, held: { ...state.held, [key]: { ...held, weather: { ...held.weather, place: next.name }, forecast: { ...held.forecast, place: next.name } } } };
    keep(state.areas.map((area) => (area === old ? next : area)), state.chosen);
  }
}

async function fetchFor(area: Area, ask: boolean): Promise<Held> {
  let place: { name: string; lat: number; lon: number; county?: string | null };
  if ('here' in area) {
    if (ask) {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) throw new Error(`Location is off for Sticky Shoes. Turn it on in the settings of your ${PHONE}, or add a place by its name.`);
      const { coords, timestamp } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      note('last_spot', JSON.stringify({ lat: coords.latitude, lon: coords.longitude, time: timestamp } satisfies Spot));
    }
    const spot = await lastSpot();
    if (!spot) throw new Error(`Your ${PHONE} does not know where it is right now.`);
    const { name, county } = await townAt(spot);
    place = { ...spot, name: name ?? 'Here', county };
  } else place = area;
  // The air is an extra: without it the rest is still there
  const [{ table: answer, source, why }, air, met] = await Promise.all([
    askWeather(place.lat, place.lon),
    get(airAddressFor(place.lat, place.lon)).catch(() => null),
    askMet(place.lat, place.lon, place.county ?? null).catch((error) => void log(`Met Éireann: ${error}`)),
  ]);
  const weather = weatherFrom(answer, place.name);
  const forecast = forecastFrom(answer, air, place.name, place);
  if (!weather || !forecast) throw new Error('The weather service sent something unreadable.');
  return { weather, forecast, at: Date.now(), source, why, met: met ?? null };
}

const running = new Map<string, Promise<Held>>();
/** The page and the watch may want it at the same moment: one question is enough */
function load(area: Area, ask: boolean): Promise<Held> {
  const key = keyOf(area);
  const own = running.get(key);
  if (own) return own;
  const asked = fetchFor(area, ask)
    .then((fresh) => {
      // Taken off the page in the meantime
      if (state.areas.some((one) => keyOf(one) === key)) {
        const held = { ...state.held, [key]: fresh };
        note('weather_held', JSON.stringify(held));
        set({ held });
      }
      return fresh;
    })
    .finally(() => running.delete(key));
  running.set(key, asked);
  return asked;
}

/** For the watch: the weather of the chosen place. Null when there is none. Throws when there is none to be had. `now`: someone waits for it. */
export async function weatherNow(now = false): Promise<Weather | null> {
  const area = chosenArea();
  if (!area) return null;
  const held = state.held[keyOf(area)];
  if (!now && held && !isOld(held.at, Date.now())) return held.weather;
  const fresh = await load(area, now);
  // Another place was chosen in the meantime
  return chosenArea() && keyOf(chosenArea()!) !== keyOf(area) ? weatherNow() : fresh.weather;
}

/** For the page. True when it is another weather than before, so that the watch should hear of it. */
export async function refresh(ask = false): Promise<boolean> {
  const area = chosenArea();
  if (!area) return false;
  const held = state.held[keyOf(area)];
  if (held && !ask && !isOld(held.at, Date.now())) return false;
  set({ loading: true, problem: '' });
  try {
    await load(area, ask);
    set({ loading: false });
    return true;
  } catch (error) {
    log(`✗ Weather: ${error}`);
    set({ loading: false, problem: error instanceof Error ? error.message : 'There is no weather right now.' });
    return false;
  }
}

/** Another source: what is there is from the old one, so all of it is asked for again */
export async function chooseProvider(provider: Provider) {
  if (provider === chosenProvider()) return;
  keepProvider(provider);
  note('weather_held', '{}');
  set({ held: {}, problem: '' });
  await refresh(true);
}
export const heldNow = () => {
  const area = chosenArea();
  return area && state.held[keyOf(area)];
};
