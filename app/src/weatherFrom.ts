// Asks for the weather: the source someone chose, then the others when it does not answer. Whoever answers, out comes the same
// table (see air/spells.ts), and the radar says whether it rains right now.
import { AlphaType, ColorType, Skia } from '@shopify/react-native-skia';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';
import { fromApple } from './air/apple';
import { fromGoogle } from './air/google';
import { dublinAhead, forecastAt, fromMet, inIreland, REPORT, reportFrom, WARNINGS, warningsFrom, type Report, type Warning } from './air/met';
import { mixed } from './air/mix';
import { AROUND, isRain, LIST, newest, spotOn } from './air/radar';
import { tableOf, withRadar } from './air/spells';
import { isOver, isStale, NAMES, oneMore, partsNeeded, providersOn, turnsOf, type Calls, type Part, type Provider, type Source } from './air/turns';
import { get, getBytes, getText } from './ask';
import { appleWeather } from './core';
import { note, noted } from './db';
import { log } from './log';
import { addressFor, coarse } from './sky';
import { keep } from './store';

const KEY = 'google_weather_key';
export const PROVIDERS = providersOn(Platform.OS);
export const chosenProvider = (): Provider => PROVIDERS.find((one) => one === noted('weather_from')) ?? PROVIDERS[0];
export const keepProvider = (provider: Provider) => note('weather_from', provider);

/** Only in the Keychain of this phone: our app and its code are public, a key in them would be too */
export const googleKey = () => SecureStore.getItemAsync(KEY).catch(() => null);
export const forgetGoogleKey = () => SecureStore.deleteItemAsync(KEY);
/** Kept only when Google accepts it */
export async function saveGoogleKey(typed: string) {
  const key = typed.replace(/\s/g, '');
  if (key.length < 20) throw new Error('That is too short for a key of Google.');
  await askGoogle('now', key, 53.35, -6.25);
  await keep(KEY, key);
}

// MARK: Google

const PATHS: Record<Part, string> = {
  now: 'currentConditions:lookup?',
  hours: 'forecast/hours:lookup?hours=24&pageSize=24&',
  days: 'forecast/days:lookup?days=8&pageSize=8&',
  minutes: 'forecast/minutes:lookup?pageSize=60&',
};
async function askGoogle(part: Part, key: string, lat: number, lon: number): Promise<unknown> {
  const calls = oneMore(JSON.parse(noted('google_calls') ?? 'null') as Calls | null, Date.now());
  if (!calls) throw new Error('The free questions to Google are used up for now.');
  note('google_calls', JSON.stringify(calls));
  return get(`https://weather.googleapis.com/v1/${PATHS[part]}location.latitude=${lat}&location.longitude=${lon}`, { 'X-Goog-Api-Key': key }, 'Google');
}
/** How many questions this phone asked Google this month */
export const googleCalls = () => (JSON.parse(noted('google_calls') ?? 'null') as Calls | null)?.inMonth ?? 0;

type Had = Partial<Record<Part, { at: number; answer: unknown }>>;
/** By place: every part has its own age, so that nothing is asked twice */
let had: Record<string, Had> = {};
async function google(lat: number, lon: number, at: number) {
  const key = await googleKey();
  if (!key) throw new Error('Google needs your key. You can add it in Settings.');
  const place = `${lat} ${lon}`;
  const own = (had = { [place]: had[place] ?? {} })[place];
  const open = AppState.currentState === 'active';
  for (const part of partsNeeded(open)) {
    if (own[part] && !isStale(part, Date.now() - own[part].at, open)) continue;
    try {
      own[part] = { at: Date.now(), answer: await askGoogle(part, key, lat, lon) };
    } catch (error) {
      // Without the next hours or days there is no weather, and without the rest there is
      if ((part === 'hours' || part === 'days') && (!own[part] || isOver(part, Date.now() - own[part].at))) throw error;
      log(`Google, ${part}: ${error}`);
    }
  }
  const young = (part: Part) => (own[part] && !isOver(part, Date.now() - own[part].at) ? own[part].answer : undefined);
  return fromGoogle({ now: young('now'), hours: young('hours'), days: young('days'), minutes: young('minutes') }, at);
}

// MARK: The radar

let seen: { address: string; dots: Uint8Array } | null = null;
/** Null: nobody knows. The picture shows half a country, so nobody learns where someone is. */
async function rainsAt(lat: number, lon: number, at: number): Promise<boolean | null> {
  try {
    const last = newest(await get(LIST, {}, 'The radar'), at);
    if (!last) return null;
    const address = last.address(lat, lon);
    const { left, top } = spotOn(lat, lon);
    const place = `${address} ${left} ${top}`;
    if (seen?.address !== place) {
      const picture = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(await getBytes(address, 'The radar')));
      const wide = 2 * AROUND + 1;
      const dots = picture?.readPixels(left, top, { width: wide, height: wide, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
      if (!(dots instanceof Uint8Array)) return null;
      seen = { address: place, dots };
    }
    return isRain(seen.dots);
  } catch (error) {
    log(`Radar: ${error}`);
    return null;
  }
}

// MARK: All of them

async function askOne(source: Source, lat: number, lon: number, rains: boolean | null): Promise<unknown> {
  const at = Math.floor(Date.now() / 1000);
  if (source === 'meteo') return withRadar(mixed(await get(addressFor(lat, lon))), rains);
  if (source === 'apple') {
    const told = await appleWeather(lat, lon);
    note('apple_legal', told.legal);
    return tableOf(fromApple(told, at), rains);
  }
  if (source === 'google') return tableOf(await google(lat, lon, at), rains);
  const told = fromMet(await getText(forecastAt(lat, lon), 'Met Éireann'), at, dublinAhead(at), lat, lon);
  return told && tableOf(told, rains);
}
/** `why`: the chosen one did not answer, and this is from another */
export type Answer = { table: unknown; source: Source; why?: string };
export async function askWeather(exactLat: number, exactLon: number): Promise<Answer> {
  const [lat, lon] = [coarse(exactLat), coarse(exactLon)];
  const chosen = chosenProvider();
  const rains = await rainsAt(exactLat, exactLon, Math.floor(Date.now() / 1000));
  let first: unknown;
  for (const source of turnsOf(chosen, inIreland(lat, lon))) {
    try {
      const table = await askOne(source, lat, lon, rains);
      if (!table) throw new Error('The weather service sent something unreadable.');
      return { table, source, ...(source !== chosen && { why: `${NAMES[chosen]} did not answer: ${first instanceof Error ? first.message : first}` }) };
    } catch (error) {
      log(`✗ Weather from ${source}: ${error}`);
      first ??= error;
    }
  }
  throw first;
}

/** What Met Éireann warns of, and what its meteorologists write. Null outside Ireland, or when it does not answer. */
export type Met = { warnings: Warning[]; report: Report | null; at: number };
export async function askMet(lat: number, lon: number, county: string | null): Promise<Met | null> {
  if (!inIreland(lat, lon)) return null;
  const [warnings, report] = await Promise.all([get(WARNINGS, {}, 'Met Éireann'), get(REPORT, {}, 'Met Éireann').catch(() => null)]);
  return { warnings: warningsFrom(warnings, county, Date.now()), report: reportFrom(report), at: Date.now() };
}
