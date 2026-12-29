// The weather now, for the top of every page, and the same for the watch: from Open-Meteo, for the place that was chosen
import * as Location from 'expo-location';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { get } from './ask';
import { note, noted } from './db';
import { mayLocate, whyNoGps } from './gps';
import { log } from './log';
import { mixed } from './mix';
import { shortName, shortOf } from './placeName';
import { addressFor, weatherFrom, type Weather } from './sky';
import { PHONE } from './words';

/** `here`: wherever the phone is. The rough place goes to the service, so nothing is asked until someone chooses a place. */
export type Area = { here: true } | { name: string; lat: number; lon: number };
type Spot = { lat: number; lon: number; time: number };
type Held = { weather: Weather; at: number };
type State = { areas: Area[]; chosen: number; held: Record<string, Held>; loading: boolean; problem: string };

export const MOST_AREAS = 3;
/** Asked for again after this long */
const YOUNG = 15 * 60_000;
export const keyOf = (area: Area) => ('here' in area ? 'here' : `${area.lat.toFixed(2)} ${area.lon.toFixed(2)}`);

const read = <T,>(key: string): T | null => JSON.parse(noted(key) || 'null');
let state: State = { areas: [], chosen: 0, ...read<{ areas: Area[]; chosen: number }>('weather_areas'), held: read<State['held']>('weather_held') ?? {}, loading: false, problem: '' };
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
const chosenArea = (): Area | undefined => state.areas[state.chosen];
export const nameOfArea = (area: Area, held: State['held']) => ('here' in area ? (held.here?.weather.place ?? 'Here') : area.name);
/** For the top of the pages. Undefined: no place was chosen yet, or it is not known. */
export const weatherOf = ({ areas, chosen, held }: State) => (areas[chosen] ? held[keyOf(areas[chosen])]?.weather : undefined);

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

/** Older than this it is no hint any more */
const NEAR = 12 * 3_600_000;
const keepSpot = ({ coords, timestamp }: Location.LocationObject) => note('last_spot', JSON.stringify({ lat: coords.latitude, lon: coords.longitude, time: timestamp } satisfies Spot));
/** Where the phone was last, without asking for anything and without turning GPS on. A closed app may not know: then the last one. */
export async function lastSpot(): Promise<Spot | null> {
  try {
    if (!(await mayLocate(false))) return null;
    const found = await Location.getLastKnownPositionAsync({ maxAge: NEAR });
    if (found) keepSpot(found);
  } catch (error) {
    log(`Position: ${error}`);
  }
  const spot = read<Spot>('last_spot');
  return spot && Date.now() - spot.time < NEAR ? spot : null;
}

async function townAt({ lat, lon }: { lat: number; lon: number }) {
  const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }).catch(() => []);
  return place ? shortName(place) : null;
}
/** A place that was searched for, called "Dublin 2" and not by its street */
export const townOf = async (place: { name: string; area: string; lat: number; lon: number }): Promise<Area> => ({ name: (await townAt(place)) ?? shortOf(place), lat: place.lat, lon: place.lon });

/** `ask`: someone waits for it, so the phone may ask for the permission and look where it is */
async function fetchFor(area: Area, ask: boolean): Promise<Held> {
  let place: { name: string; lat: number; lon: number };
  if ('here' in area) {
    if (ask) {
      if (!(await mayLocate(true))) throw new Error(whyNoGps(', or add a place by its name'));
      keepSpot(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    }
    const spot = await lastSpot();
    if (!spot) throw new Error(`Your ${PHONE} does not know where it is right now.`);
    place = { ...spot, name: (await townAt(spot)) ?? 'Here' };
  } else place = area;
  const weather = weatherFrom(mixed(await get(addressFor(place.lat, place.lon))), place.name);
  if (!weather) throw new Error('The weather service sent something unreadable.');
  return { weather, at: Date.now() };
}

const running = new Map<string, Promise<Held>>();
/** The page and the watch may want it at the same moment: one question is enough */
function load(area: Area, ask: boolean): Promise<Held> {
  const key = keyOf(area);
  const own = running.get(key);
  if (own) return own;
  const asked = fetchFor(area, ask)
    .then((fresh) => {
      // Taken off the list in the meantime
      if (state.areas.some((one) => keyOf(one) === key)) {
        const held = { ...state.held, [key]: fresh };
        set({ held });
        note('weather_held', JSON.stringify(held));
      }
      return fresh;
    })
    .finally(() => running.delete(key));
  running.set(key, asked);
  return asked;
}
const isYoung = (held?: Held) => !!held && Date.now() >= held.at && Date.now() - held.at < YOUNG;

/** For the watch: the weather of the chosen place. Null when there is none. Throws when there is none to be had. */
export async function weatherNow(): Promise<Weather | null> {
  const area = chosenArea();
  if (!area) return null;
  const held = state.held[keyOf(area)];
  if (isYoung(held)) return held.weather;
  const fresh = await load(area, false);
  // Another place was chosen in the meantime
  return chosenArea() && keyOf(chosenArea()!) !== keyOf(area) ? weatherNow() : fresh.weather;
}

/** True when there is new weather */
export async function refresh(ask = false): Promise<boolean> {
  const area = chosenArea();
  if (!area || (!ask && isYoung(state.held[keyOf(area)]))) return false;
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

let opener = () => {};
export const openAreas = () => opener();
/** Kept fresh while someone looks */
export function useLiveWeather(on: boolean, open: () => void) {
  opener = open;
  useEffect(() => {
    if (!on) return;
    const look = () => void (AppState.currentState === 'active' && refresh());
    look();
    const timer = setInterval(look, 60_000);
    const awake = AppState.addEventListener('change', look);
    return () => {
      clearInterval(timer);
      awake.remove();
    };
  }, [on]);
}
