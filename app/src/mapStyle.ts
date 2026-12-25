import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { holds, type Area } from './area';
import { noted } from './db';
import type { Kept } from './offline';

/** Free, without a key or a limit: openfreemap.org. The data is from OpenStreetMap, which has to be named on the map. */
export const DARK = 'https://tiles.openfreemap.org/styles/dark';

/** The dark map is nearly black, with paths that cannot be seen. These are what matters on a walk. */
const BRIGHTER: Record<string, Record<string, string | number>> = {
  background: { 'background-color': '#0a0a0b' },
  water: { 'fill-color': '#12304a' },
  waterway: { 'line-color': '#1b4668' },
  landcover_wood: { 'fill-color': '#12261a' },
  landuse_park: { 'fill-color': '#142a1b' },
  building: { 'fill-color': '#17171a', 'fill-outline-color': '#2a2a2e' },
  highway_path: { 'line-color': '#a98f55', 'line-opacity': 1 },
  highway_minor: { 'line-color': '#4a4a50', 'line-opacity': 1 },
  highway_major_inner: { 'line-color': '#5c5c64' },
  highway_major_subtle: { 'line-color': '#4a4a50' },
  highway_motorway_inner: { 'line-color': '#6a6a72' },
  highway_name_other: { 'text-color': '#b0b0b6' },
  water_name: { 'text-color': '#7fb4dc', 'text-halo-color': '#0a0a0b' },
  ...Object.fromEntries(['other', 'suburb', 'village', 'town', 'city', 'city_large'].map((place) => [`place_${place}`, { 'text-color': '#d1d1d6' }])),
};

let ready: StyleSpecification | null = null;

const get = async <T,>(address: string): Promise<T> => {
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`The map server answered ${answer.status}`);
  return answer.json();
};

/** The style of today, and where its pieces of map are. They move every week, so that address is written into the style. */
export async function freshStyle(): Promise<{ style: StyleSpecification; tiles: string }> {
  const plain = await get<StyleSpecification>(DARK);
  const layers = plain.layers.map((layer) => ({ ...layer, paint: { ...layer.paint, ...BRIGHTER[layer.id] } }) as typeof layer);
  const sources = { ...plain.sources };
  let tiles = '';
  for (const [name, source] of Object.entries(sources)) {
    if (source.type !== 'vector' || !source.url) continue;
    const { tiles: where, minzoom, maxzoom, attribution } = await get<{ tiles: string[]; minzoom?: number; maxzoom?: number; attribution?: string }>(source.url);
    tiles = where[0];
    sources[name] = { type: 'vector', tiles: where, minzoom: minzoom ?? 0, maxzoom: maxzoom ?? 14, ...(attribution && { attribution }) };
  }
  ready = { ...plain, sources, layers };
  return { style: ready, tiles };
}

/** Without internet: the one that came with the last map that was saved */
const stored = (): StyleSpecification | null => {
  try {
    return JSON.parse(noted('map_style') ?? 'null');
  } catch {
    return null;
  }
};

/** When all of these are on a map that is on the phone, that map: it is the same with and without internet */
function saved(points: [number, number][]): StyleSpecification | null {
  const all: Kept[] = JSON.parse(noted('maps') ?? '[]');
  const one = all.find(({ area }) => holds(area.split(',').map(Number) as Area, points));
  const style = one && stored();
  if (!style) return null;
  const sources = Object.entries(style.sources).map(([name, source]) => [name, source.type === 'vector' ? { ...source, tiles: [one.tiles] } : source]);
  return { ...style, sources: Object.fromEntries(sources) };
}

/** `points`: longitude and latitude of what is shown first */
export function useMapStyle(points: [number, number][]): StyleSpecification | string | null {
  const [style, setStyle] = useState<StyleSpecification | string | null>(() => saved(points) ?? ready);
  useEffect(() => {
    if (style) return;
    let current = true;
    // On a hill with one bar the answer may take minutes
    const late = setTimeout(() => current && setStyle((now) => now ?? stored()), 4000);
    freshStyle()
      .then(({ style: fresh }) => current && setStyle(fresh))
      .catch(() => current && setStyle(stored() ?? DARK))
      .finally(() => clearTimeout(late));
    return () => {
      current = false;
      clearTimeout(late);
    };
  }, []);
  return style;
}
