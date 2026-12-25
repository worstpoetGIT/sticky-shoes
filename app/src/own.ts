// A route that is there already: the path of an earlier workout, or a file from another app
import type { Plan } from './places';
import { heights as smooth, type RoutePoint } from './route.ts';

const METRES = 111_320;
/** Up and down by less is a fault of the measuring. The core and the server count the same way. */
const CLIMB = 4;
/** Closer together than this, start and end are the same place. The core leaves the way open there. */
const SAME = 60;
const MOST = 6000;

type Point = [number, number, number | null];

const apart = (a: Point, b: Point) => Math.hypot((b[0] - a[0]) * METRES, (b[1] - a[1]) * METRES * Math.cos((a[0] * Math.PI) / 180));

function climbed(all: number[]) {
  let [low, high, total] = [all[0], all[0], 0];
  const run = () => (high - low >= CLIMB ? high - low : 0);
  for (const height of all) {
    if (height > high) high = height;
    else if (height < high - CLIMB) {
      total += run();
      low = high = height;
    } else if (height < low) low = high = height;
  }
  return Math.round(total + run());
}

/** Null when it is no way at all */
export function planOf(name: string, points: Point[]): Plan | null {
  const step = Math.max(1, (points.length - 1) / (MOST - 1));
  const some = points.length <= MOST ? points : Array.from({ length: MOST }, (_, at) => points[Math.round(at * step)]);
  const along = [0];
  for (let at = 1; at < some.length; at++) along.push(along[at - 1] + apart(some[at - 1], some[at]));
  const metres = along.at(-1) ?? 0;
  if (some.length < 2 || metres < 50) return null;
  const high = smooth(some.map(([lat, lon, height]): RoutePoint => [lat, lon, height, 0]));
  return {
    to: name.trim() || 'Route',
    way: apart(some[0], some.at(-1)!) < SAME ? 'loop' : 'one',
    km: metres / 1000,
    climb: high && climbed(high),
    line: some.map(([lat, lon]) => [lat, lon]),
    heights: high?.map((height, at) => [along[at], height]) ?? [],
    same_way_back: false,
    own: true,
  };
}

const plain = (text: string) =>
  text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(x?)([\da-f]+);/gi, (_, hex, code) => String.fromCodePoint(Math.min(0x10ffff, parseInt(code, hex ? 16 : 10) || 32)))
    .replace(/&amp;/g, '&')
    .trim();

/** From a GPX file, as Komoot, Wikiloc and Strava make them. `file`: its name, for one without a name inside. */
export function readGpx(text: string, file: string): Plan | null {
  // The path itself, else the route, else the places on it
  for (const kind of ['trkpt', 'rtept', 'wpt']) {
    const points: Point[] = [];
    for (const [, tag, , inside = ''] of text.matchAll(new RegExp(`<(?:\\w+:)?${kind}\\b([^>]*?)(/>|>([\\s\\S]*?)</(?:\\w+:)?${kind}>)`, 'g'))) {
      const at = (name: string) => Number(new RegExp(`\\b${name}\\s*=\\s*["']\\s*([-+.\\deE]+)`).exec(tag)?.[1] ?? NaN);
      const [lat, lon] = [at('lat'), at('lon')];
      const height = /<(?:\w+:)?ele>\s*([-+.\deE]+)/.exec(inside)?.[1];
      if (Math.abs(lat) <= 85 && Math.abs(lon) <= 180) points.push([lat, lon, height === undefined || !Number.isFinite(Number(height)) ? null : Number(height)]);
    }
    if (points.length < 2) continue;
    // Not the name of one of the points
    const head = text.replace(/<(?:\w+:)?(trkpt|rtept|wpt)\b[\s\S]*?(\/>|<\/(?:\w+:)?\1>)/g, '');
    const name = /<(?:\w+:)?name>([\s\S]*?)<\/(?:\w+:)?name>/.exec(head)?.[1];
    return planOf(plain(name ?? '') || file.replace(/\.\w+$/, ''), points);
  }
  return null;
}
