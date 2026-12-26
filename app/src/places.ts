// Finding places and the way between them
import * as Location from 'expo-location';
import { findAddresses } from './core';
import { log } from './log';
import { askServer } from './server';
import { PHONE } from './words';

export type Place = { name: string; what?: string; area: string; lat: number; lon: number };
export type Way = 'one' | 'back' | 'loop';
export type Plan = {
  to: string;
  way: Way;
  km: number;
  /** Metres up */
  climb: number | null;
  /** Latitude, longitude */
  line: [number, number][];
  /** Metres along it, and metres high there. The watch draws the hills with it. */
  heights?: [number, number][];
  same_way_back: boolean;
  /** From an earlier workout or a file, see own.ts */
  own?: true;
};

/** Seven letters and numbers, such as D02 X285 */
export const isEircode = (typed: string) => /^\s*[ac-fhknprtv-y]\d[\dw]\s*[\dac-fhknprtv-y]{4}\s*$/i.test(typed);

export async function search(typed: string, near?: Place): Promise<Place[]> {
  const spot: [number, number] | null = near ? [near.lat, near.lon] : null;
  const query = new URLSearchParams({ q: typed.trim(), ...(near && { lat: String(near.lat), lon: String(near.lon) }) });
  const quietly = (error: unknown): Place[] => {
    log(`✗ Search: ${error}`);
    return [];
  };
  // Hills and trails are in our own list, houses and Eircodes in that of the phone
  const [ours, phone] = await Promise.all([
    isEircode(typed) ? [] : askServer<Place[]>(`/places?${query}`).catch(quietly),
    findAddresses(typed, spot).catch(quietly),
  ]);
  const all = [...ours.slice(0, 6), ...phone];
  const same = (a: Place, b: Place) => a.name.toLowerCase() === b.name.toLowerCase() && Math.hypot(a.lat - b.lat, a.lon - b.lon) < 0.004;
  return all.filter((place, index) => all.findIndex((other) => same(place, other)) === index).slice(0, 8);
}

export async function whereIAm(): Promise<Place> {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) throw new Error(`Location is off for Sticky Shoes. Turn it on in the settings of your ${PHONE}, or type where you start.`);
  const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { name: 'Where I am now', area: '', lat: coords.latitude, lon: coords.longitude };
}

const KINDS: Record<string, 'foot' | 'hike' | 'bike'> = { outdoor_cycle: 'bike', mountain_hike: 'hike', trail: 'hike', trail_run: 'hike' };

export async function findWay(type: string, from: Place, to: Place, way: Way): Promise<Plan> {
  const kind = KINDS[type] ?? 'foot';
  const found = await askServer<Omit<Plan, 'to' | 'way'>>('/route', { from: [from.lat, from.lon], to: [to.lat, to.lon], kind, way });
  return { ...found, to: to.name, way };
}

/** On the water there are no paths */
export const canPlan = (type: string) => type !== 'open_swim' && type !== 'track_run';
