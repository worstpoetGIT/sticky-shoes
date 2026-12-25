// Sums for the map that is saved around a route

/** West, south, east, north */
export type Area = [number, number, number, number];

/** The map has no more detail than this: closer up the same pieces are drawn larger */
const CLOSEST = 14;
const FURTHEST = 9;
/** Pieces of map, up to about 100 kB each in a city, and far less outside */
const MOST = 700;
/** The same for a place that was chosen by hand: a city and what is around it */
const MOST_CHOSEN = 2600;
/** Metres around it */
const AROUND = 700;

const rounded = (degrees: number) => Number(degrees.toFixed(4));

/** `line` is latitude, longitude */
export function areaOf(line: [number, number][]): Area {
  let [west, south, east, north] = [180, 90, -180, -90];
  for (const [lat, lon] of line) {
    [west, south, east, north] = [Math.min(west, lon), Math.min(south, lat), Math.max(east, lon), Math.max(north, lat)];
  }
  const up = AROUND / 111_320;
  const across = up / Math.cos((((south + north) / 2) * Math.PI) / 180);
  return [rounded(west - across), rounded(south - up), rounded(east + across), rounded(north + up)];
}

/** `km` to every side of a place */
export function around(lat: number, lon: number, km: number): Area {
  const up = (km * 1000) / 111_320;
  const across = up / Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  return [rounded(Math.max(-180, lon - across)), rounded(Math.max(-85, lat - up)), rounded(Math.min(180, lon + across)), rounded(Math.min(85, lat + up))];
}

/** The middle of it, when it is larger: a watch gets a map of a city in minutes, but not a whole region */
export function forWatch(area: Area, km = 15): Area {
  const [west, south, east, north] = area;
  const middle = around((south + north) / 2, (west + east) / 2, km);
  return north - south > middle[3] - middle[1] + 0.001 ? middle : area;
}

/** Whether all of these lie in the area. Longitude, latitude. */
export const holds = ([west, south, east, north]: Area, points: [number, number][]) =>
  points.length > 0 && points.every(([lon, lat]) => lon >= west && lon <= east && lat >= south && lat <= north);

/** Pieces that cover the area at one zoom */
export function pieces([west, south, east, north]: Area, zoom: number): number {
  const all = 2 ** zoom;
  const across = (lon: number) => Math.floor(((lon + 180) / 360) * all);
  const down = (lat: number) => {
    const angle = (lat * Math.PI) / 180;
    return Math.floor(((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * all);
  };
  return (across(east) - across(west) + 1) * (down(south) - down(north) + 1);
}

/** The pieces at the closest zoom, first and last */
export function edges([west, south, east, north]: Area) {
  const all = 2 ** CLOSEST;
  const inside = (piece: number) => Math.min(all - 1, Math.max(0, Math.floor(piece)));
  const across = (lon: number) => inside(((lon + 180) / 360) * all);
  const down = (lat: number) => inside(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * all);
  return { west: across(west), north: down(north), east: across(east), south: down(south) };
}

/** A number for the watch, always the same for the same area, and above all of Huawei's (2^60). As text: it is too large for JavaScript. */
export function mapId(area: string): string {
  let sum = 0xcbf29ce484222325n;
  for (const letter of area) sum = BigInt.asUintN(64, (sum ^ BigInt(letter.charCodeAt(0))) * 0x100000001b3n);
  return String((1n << 60n) + (sum >> 5n));
}

/** As much detail as fits: a very long ride gets a coarser map, instead of hundreds of megabytes */
export function zoomFor(area: Area, chosen = false): { minZoom: number; maxZoom: number } {
  let maxZoom = CLOSEST;
  const total = (to: number) => Array.from({ length: to - FURTHEST + 1 }, (_, at) => pieces(area, FURTHEST + at)).reduce((sum, one) => sum + one, 0);
  while (maxZoom > FURTHEST && total(maxZoom) > (chosen ? MOST_CHOSEN : MOST)) maxZoom--;
  return { minZoom: FURTHEST, maxZoom };
}
