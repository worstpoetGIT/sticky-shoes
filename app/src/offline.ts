// Maps kept on the phone, so that they are there without internet: any place in the world by hand, and around every
// planned route by itself
import { OfflineManager } from '@maplibre/maplibre-react-native';
import { useSyncExternalStore } from 'react';
import { areaOf, zoomFor, type Area } from './area';
import { note, noted } from './db';
import { log } from './log';
import { DARK, freshStyle } from './mapStyle';

/** Around routes: the oldest beyond these make room. What was saved by hand stays until it is removed by hand. */
const ROUTES = 5;

/** `tiles`: the address of its pieces. The map is renewed every week under a new one. `name`: saved by hand. */
export type Kept = { area: string; tiles: string; at: number; name?: string; bytes?: number };
/** In percent, by area */
type Going = Record<string, { name?: string; percent: number; failed: boolean }>;
type Maps = { kept: Kept[]; going: Going };

let maps: Maps = { kept: JSON.parse(noted('maps') ?? '[]'), going: {} };
const listeners = new Set<() => void>();
const set = (change: Partial<Maps>) => {
  maps = { ...maps, ...change };
  if (change.kept) note('maps', JSON.stringify(change.kept));
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useMaps = () => useSyncExternalStore(subscribe, () => maps);

const without = (area: string): Going => Object.fromEntries(Object.entries(maps.going).filter(([other]) => other !== area));

type About = { area?: string; tiles?: string };
async function drop(which: (about: About) => boolean) {
  for (const pack of await OfflineManager.getPacks()) if (which(pack.metadata as About)) await OfflineManager.deletePack(pack.id);
}

export async function saveArea(bounds: Area, name?: string) {
  const area = bounds.join();
  if (maps.going[area] && !maps.going[area].failed) return;
  const tell = (percent: number, failed = false) => set({ going: { ...maps.going, [area]: { name, percent, failed } } });
  tell(0);
  try {
    const { style, tiles } = await freshStyle();
    const before = maps.kept.find((one) => one.area === area);
    if (before?.tiles === tiles) {
      set({ going: without(area), kept: [{ ...before, at: Date.now(), name: name ?? before.name }, ...maps.kept.filter((one) => one !== before)] });
      return;
    }
    // Half of one from before, for example when the app was closed
    await drop((about) => about.area === area && about.tiles === tiles);
    const done = async (bytes: number) => {
      note('map_style', JSON.stringify(style));
      const one: Kept = { area, tiles, at: Date.now(), name: name ?? before?.name, bytes };
      const all = [one, ...maps.kept.filter((other) => other.area !== area)];
      const old = all.filter((other) => !other.name).slice(ROUTES);
      const kept = all.filter((other) => !old.includes(other));
      set({ kept, going: without(area) });
      await drop((about) => !kept.some((other) => other.area === about.area && other.tiles === about.tiles) && !maps.going[about.area ?? '']);
    };
    await OfflineManager.createPack(
      { mapStyle: DARK, bounds, ...zoomFor(bounds, name !== undefined), metadata: { area, tiles } satisfies About },
      (_, status) => {
        if (status.state !== 'complete') return tell(Math.min(99, Math.floor(status.percentage)));
        log(`✓ Map for offline: ${status.completedTileCount} pieces, ${(status.completedResourceSize / 1e6).toFixed(1)} MB`);
        void done(status.completedResourceSize).catch((error) => log(`✗ Old maps: ${error}`));
      },
      // One piece that did not come. It is tried again by itself.
      (_, error) => log(`✗ Map for offline: ${error.message}`),
    );
  } catch (error) {
    log(`✗ Map for offline: ${error instanceof Error ? error.message : String(error)}`);
    tell(0, true);
  }
}

/** By itself, as soon as there is a route */
export const saveMap = (line: [number, number][]) => saveArea(areaOf(line));

export async function removeMap(area: string) {
  set({ kept: maps.kept.filter((one) => one.area !== area), going: without(area) });
  await drop((about) => about.area === area).catch((error) => log(`✗ Removing a map: ${error}`));
}
