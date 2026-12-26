// Asks for the weather: the source someone chose, then the others when it does not answer. Whoever answers, out comes the same
// table (see air/spells.ts), and the radar says whether it rains right now.
import { AlphaType, ColorType, Skia } from '@shopify/react-native-skia';
import { AppState, Platform } from 'react-native';
import { fromApple } from './air/apple';
import { fromGoogle } from './air/google';
import { dublinAhead, forecastAt, fromMet, inIreland, REPORT, reportFrom, WARNINGS, warningsFrom, type Report, type Warning } from './air/met';
import { mixed } from './air/mix';
import { AROUND, isRain, LIST, newest, spotOn } from './air/radar';
import { tableOf, withRadar } from './air/spells';
import { isOver, isStale, NAMES, partsNeeded, providersOn, turnsOf, type Part, type Provider, type Source } from './air/turns';
import { get, getBytes, getText } from './ask';
import { appleWeather } from './core';
import { note, noted } from './db';
import { log } from './log';
import { addressFor, coarse } from './sky';
import { askServer } from './server';

export const PROVIDERS = providersOn(Platform.OS);
export const chosenProvider = (): Provider => PROVIDERS.find((one) => one === noted('weather_from')) ?? PROVIDERS[0];
export const keepProvider = (provider: Provider) => note('weather_from', provider);

// MARK: Google

/** Our server has the key and asks: our app and its code are public, a key in them would be too. One answer serves all of us. */
const askGoogle = (part: Part, lat: number, lon: number) => askServer<unknown>(`/google/${part}?lat=${lat}&lon=${lon}`);

type Had = Partial<Record<Part, { at: number; answer: unknown }>>;
/** By place: every part has its own age, so that nothing is asked twice */
let had: Record<string, Had> = {};
async function google(lat: number, lon: number, at: number) {
  const place = `${lat} ${lon}`;
  const own = (had = { [place]: had[place] ?? {} })[place];
  const open = AppState.currentState === 'active';
  for (const part of partsNeeded(open)) {
    if (own[part] && !isStale(part, Date.now() - own[part].at, open)) continue;
    try {
      own[part] = { at: Date.now(), answer: await askGoogle(part, lat, lon) };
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
    const told = await appleWeather(lat, lon).catch((error) => {
      log(`Apple: ${error}`);
      throw /authentication token/i.test(String(error)) ? new Error('our app is signed with another app ID than the one Apple knows.') : error;
    });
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
