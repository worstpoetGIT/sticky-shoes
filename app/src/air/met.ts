// Met Éireann, the Irish weather service: its warnings, the report its meteorologists write, and its forecast, which is what
// we fall back on in Ireland. Open data. Whoever shows the forecast has to show the warnings too, and may not change their words.
import { sunAt } from './moon.ts';
import type { DaySpell, Sky, Spell, Told } from './spells.ts';

export const REPORT = 'https://www.met.ie/Open_Data/json/National.json';
export const WARNINGS = 'https://www.met.ie/Open_Data/json/warning_IRELAND.json';
export const forecastAt = (lat: number, lon: number) => `https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast?lat=${lat.toFixed(2)};long=${lon.toFixed(2)}`;

/** The island and a little sea around it */
export const inIreland = (lat: number, lon: number) => lat > 51.2 && lat < 55.6 && lon > -11 && lon < -5.3;

export type Level = 'yellow' | 'orange' | 'red';
export type Warning = { id: string; level: Level; type: string; headline: string; text: string; from: number; to: number; here: boolean };
export type Report = { issued: number; parts: { name: string; text: string }[] };

/** Counties as the warnings call them */
const COUNTIES: Record<string, string> = {
  carlow: 'EI01', cavan: 'EI02', clare: 'EI03', cork: 'EI04', donegal: 'EI06', dublin: 'EI07', galway: 'EI10', kerry: 'EI11', kildare: 'EI12', kilkenny: 'EI13', leitrim: 'EI14', laois: 'EI15', limerick: 'EI16',
  longford: 'EI18', louth: 'EI19', mayo: 'EI20', meath: 'EI21', monaghan: 'EI22', offaly: 'EI23', roscommon: 'EI24', sligo: 'EI25', tipperary: 'EI26', waterford: 'EI27', westmeath: 'EI29', wexford: 'EI30', wicklow: 'EI31',
};
/** Out of "County Dublin" or "Dublin". Null: not known, and then every warning on land is shown. */
export const countyOf = (names: (string | null | undefined)[]) => {
  for (const name of names) {
    const found = name && COUNTIES[name.toLowerCase().replace(/^(county|co\.?|contae)\s+/, '').trim()];
    if (found) return found;
  }
  return null;
};
/** Sea areas begin with EI8 */
const onLand = (region: string) => /^EI[0-3]\d$/.test(region);

/** Those that are not over yet, the worst first. `county`: which ones are about where someone is. */
export function warningsFrom(answer: unknown, county: string | null, now: number): Warning[] {
  if (!Array.isArray(answer)) return [];
  const rank: Record<Level, number> = { red: 0, orange: 1, yellow: 2 };
  return answer
    .flatMap((one): Warning[] => {
      const { capId, id, level, type, headline, description, onset, expiry, regions } = (one ?? {}) as Record<string, unknown>;
      const color = String(level).toLowerCase();
      const own = Array.isArray(regions) ? regions.map(String).filter(onLand) : [];
      const [from, to] = [Date.parse(String(onset)), Date.parse(String(expiry))];
      if (!own.length || !(color in rank) || typeof headline !== 'string' || !(to > now)) return [];
      return [{ id: String(capId ?? id), level: color as Level, type: String(type ?? ''), headline, text: typeof description === 'string' ? plain(description) : '', from: Number.isNaN(from) ? now : from, to, here: !county || own.includes(county) }];
    })
    .sort((a, b) => Number(b.here) - Number(a.here) || rank[a.level] - rank[b.level] || a.from - b.from);
}
/** Without the marks of a web page, and otherwise word for word */
const plain = (text: string) => text.replace(/<br\s*\/?>|<\/p>\s*<p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

export function reportFrom(answer: unknown): Report | null {
  const regions = (answer as { forecasts?: { regions?: Record<string, string>[] }[] } | null)?.forecasts?.[0]?.regions;
  if (!Array.isArray(regions)) return null;
  const all = Object.assign({}, ...regions) as Record<string, string>;
  const parts = ['today', 'tonight', 'tomorrow', 'outlook'].flatMap((name) => (typeof all[name] === 'string' && all[name].trim() ? [{ name, text: plain(all[name]) }] : []));
  const issued = Date.parse(all.issued);
  return parts.length && !Number.isNaN(issued) ? { issued, parts } : null;
}

// MARK: The forecast

/** Seconds the clock in Dublin is ahead of Greenwich. Summer time: from the last Sunday in March to the last in October, at one o'clock in Greenwich */
export function dublinAhead(seconds: number): number {
  const year = new Date(seconds * 1000).getUTCFullYear();
  const last = (month: number) => {
    const end = new Date(Date.UTC(year, month + 1, 0, 1));
    return (end.getTime() - end.getUTCDay() * 86_400_000) / 1000;
  };
  return seconds >= last(2) && seconds < last(9) ? 3600 : 0;
}

/** What a symbol means. In the night they begin with Dark_. */
function skyOf(symbol: string): Sky {
  const word = symbol.replace(/^Dark_/, '');
  if (/Thunder/.test(word)) return { code: 95 };
  const heavy = /^Heavy/.test(word);
  const light = /^(Light|Drizzle)/.test(word);
  const sun = /Sun$/.test(word);
  if (/Snow|Sleet/.test(word)) return { code: sun ? 85 : heavy ? 75 : light || /Sleet/.test(word) ? 71 : 73 };
  if (/Rain|Drizzle/.test(word)) return { code: sun ? (heavy ? 82 : 80) : heavy ? 65 : light ? 61 : 63 };
  if (word === 'Fog') return { code: 45 };
  return { code: word === 'Sun' ? 0 : word === 'LightCloud' ? 1 : word === 'PartlyCloud' ? 2 : word === 'Cloud' ? 3 : null };
}
/** How it feels, from warmth, damp and wind (Steadman's formula, as the other services work it out) */
const feltAt = (degrees: number, damp: number, metres: number) => degrees + 0.33 * (damp / 100) * 6.105 * Math.exp((17.27 * degrees) / (237.7 + degrees)) - 0.7 * metres - 4;

/** `offset`: seconds that the clock there is ahead of Greenwich */
export function fromMet(xml: string, time: number, offset: number, lat: number, lon: number): Told | null {
  const at = new Map<number, Record<string, number>>();
  const falls = new Map<number, { mm: number; chance: number | null; sky: Sky; long: number }>();
  for (const [, from, to, inner] of xml.matchAll(/<time [^>]*from="([^"]+)" to="([^"]+)"[^>]*>([\s\S]*?)<\/time>/g)) {
    const [start, end] = [Date.parse(from) / 1000, Date.parse(to) / 1000];
    const value = (name: string, field: string) => {
      const found = new RegExp(`<${name}\\b[^>]*\\b${field}="([^"]+)"`).exec(inner);
      const number = found ? Number(found[1]) : NaN;
      return Number.isNaN(number) ? null : number;
    };
    if (start === end) {
      const all = { temperature: value('temperature', 'value'), from: value('windDirection', 'deg'), wind: value('windSpeed', 'mps'), gust: value('windGust', 'mps'), humidity: value('humidity', 'value'), pressure: value('pressure', 'value'), cover: value('cloudiness', 'percent'), dew: value('dewpointTemperature', 'value') };
      at.set(start, Object.fromEntries(Object.entries(all).filter((one): one is [string, number] => one[1] !== null)));
    } else falls.set(start, { mm: value('precipitation', 'value') ?? 0, chance: value('precipitation', 'probability'), sky: skyOf(/<symbol [^>]*id="([^"]+)"/.exec(inner)?.[1] ?? ''), long: end - start });
  }
  const hours: Spell[] = [];
  const first = Math.floor(time / 3600) * 3600;
  for (const [start, now] of [...at].sort(([a], [b]) => a - b)) {
    if (now.temperature === undefined) continue;
    // Later there is only one for every three or six hours: it holds until the next
    const falling = falls.get(start) ?? [...falls].find(([from, { long }]) => from <= start && start < from + long)?.[1];
    const hour = (value: number | undefined) => value ?? null;
    hours.push({
      time: start, sky: falling?.sky ?? { code: null }, day: sunAt(start * 1000 + 1_800_000, lat, lon) > -0.8,
      temperature: now.temperature,
      feels: now.humidity === undefined || now.wind === undefined ? null : feltAt(now.temperature, now.humidity, now.wind),
      humidity: hour(now.humidity), dew: hour(now.dew), cover: hour(now.cover), uv: null,
      wind: now.wind === undefined ? null : now.wind * 3.6, gust: now.gust === undefined ? null : now.gust * 3.6, from: hour(now.from), pressure: hour(now.pressure), visibility: null,
      mm: falling ? (falling.mm * 3600) / falling.long : 0, chance: falling?.chance == null ? null : Math.round(falling.chance),
    });
  }
  if (!hours.length) return null;
  // It begins with the next full hour: what is said about that also stands for this one
  if (hours[0].time > first) hours.unshift({ ...hours[0], time: first });

  const byDay = new Map<number, Spell[]>();
  for (const hour of hours) {
    const midnight = Math.floor((hour.time + offset) / 86_400) * 86_400 - offset;
    byDay.set(midnight, [...(byDay.get(midnight) ?? []), hour]);
  }
  const most = (values: (number | null)[]) => values.reduce<number | null>((top, value) => (value !== null && (top === null || value > top) ? value : top), null);
  const mean = (values: (number | null)[]) => {
    const known = values.filter((value): value is number => value !== null);
    return known.length ? known.reduce((sum, value) => sum + value, 0) / known.length : null;
  };
  const days = [...byDay].map(([midnight, own]): DaySpell => {
    const wet = own.reduce((top, hour) => ((hour.chance ?? 0) > (top.chance ?? 0) ? hour : top));
    const noon = own.reduce((best, hour) => (Math.abs(hour.time - midnight - 46_800) < Math.abs(best.time - midnight - 46_800) ? hour : best));
    const { rise, set } = sunTimes(midnight, lat, lon);
    return {
      time: midnight, sky: (wet.sky.code ?? 0) > 48 ? wet.sky : noon.sky,
      high: Math.max(...own.map(({ temperature }) => temperature)), low: Math.min(...own.map(({ temperature }) => temperature)),
      feels: mean(own.map(({ feels }) => feels)), sunrise: rise, sunset: set, humidity: mean(own.map(({ humidity }) => humidity)),
      mm: own.reduce((sum, { mm }) => sum + mm, 0), chance: most(own.map(({ chance }) => chance)), cover: mean(own.map(({ cover }) => cover)),
      wind: most(own.map(({ wind }) => wind)), gust: most(own.map(({ gust }) => gust)), from: noon.from, uv: null,
    };
  });
  return { source: 'Met Éireann', at: time, offset, now: null, hours, days, pieces: [] };
}

/** When the sun comes up and goes down on the day that begins at `midnight`. In seconds. */
function sunTimes(midnight: number, lat: number, lon: number) {
  let [rise, set]: (number | null)[] = [null, null];
  const high = (seconds: number) => sunAt(seconds * 1000, lat, lon) + 0.833;
  for (let time = midnight; time < midnight + 86_400; time += 600) {
    const [before, after] = [high(time), high(time + 600)];
    if (before < 0 === after < 0) continue;
    const crossed = Math.round(time + (600 * before) / (before - after));
    if (after > 0) rise ??= crossed;
    else set ??= crossed;
  }
  return { rise, set };
}
