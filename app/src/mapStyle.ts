import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';

/** Free, without a key or a limit: openfreemap.org. The data is from OpenStreetMap, which has to be named on the map. */
const DARK = 'https://tiles.openfreemap.org/styles/dark';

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

export function useMapStyle(): StyleSpecification | string | null {
  const [style, setStyle] = useState<StyleSpecification | string | null>(ready);
  useEffect(() => {
    if (ready) return;
    let current = true;
    fetch(DARK)
      .then((answer) => answer.json())
      .then((plain: StyleSpecification) => {
        const layers = plain.layers.map((layer) => ({ ...layer, paint: { ...layer.paint, ...BRIGHTER[layer.id] } }) as typeof layer);
        ready = { ...plain, layers };
        if (current) setStyle(ready);
      })
      // The map may still have it from last time
      .catch(() => current && setStyle(DARK));
    return () => void (current = false);
  }, []);
  return style;
}
