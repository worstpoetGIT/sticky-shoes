// The map around a planned route, kept on the phone, so that it is there without internet on the way
import { OfflineManager } from '@maplibre/maplibre-react-native';
import { useSyncExternalStore } from 'react';
import { areaOf, zoomFor, type Area } from './area';
import { note } from './db';
import { log } from './log';
import { DARK, freshStyle } from './mapStyle';

/** The oldest beyond these make room */
const MOST = 5;

/** `area`: the one it is about. In percent, 100 is all of it. */
type Saved = { area: string; percent: number; failed: boolean };
let saved: Saved | null = null;
const listeners = new Set<() => void>();
const set = (next: Saved) => {
  saved = next;
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useSavedMap = () => useSyncExternalStore(subscribe, () => saved);

type About = { area?: string; tiles?: string; at?: number };

/** By itself, as soon as there is a route */
export async function saveMap(line: [number, number][]) {
  const bounds: Area = areaOf(line);
  const area = bounds.join();
  if (saved?.area === area && !saved.failed) return;
  set({ area, percent: 0, failed: false });
  const tell = (percent: number, failed = false) => saved?.area === area && set({ area, percent, failed });
  const fail = (error: unknown) => {
    log(`✗ Map for offline: ${error instanceof Error ? error.message : String(error)}`);
    tell(0, true);
  };
  try {
    const { style, tiles } = await freshStyle();
    const about = (pack: { metadata: Record<string, unknown> }) => pack.metadata as About;
    // The map is renewed every week, and then what was saved no longer fits
    const packs = (await OfflineManager.getPacks()).sort((a, b) => (about(b).at ?? 0) - (about(a).at ?? 0));
    const done = async () => {
      note('map_style', JSON.stringify(style));
      tell(100);
      const kept = packs.filter((pack) => about(pack).tiles === tiles && about(pack).area !== area).slice(0, MOST - 1);
      const old = packs.filter((pack) => !kept.includes(pack) && !(about(pack).area === area && about(pack).tiles === tiles));
      for (const pack of old) await OfflineManager.deletePack(pack.id);
    };
    const there = packs.find((pack) => about(pack).area === area && about(pack).tiles === tiles);
    if (there && (await there.status()).state === 'complete') return await done();
    if (there) await OfflineManager.deletePack(there.id);
    await OfflineManager.createPack(
      { mapStyle: DARK, bounds, ...zoomFor(bounds), metadata: { area, tiles, at: Date.now() } satisfies About },
      (_, status) => {
        if (status.state !== 'complete') return tell(Math.min(99, Math.floor(status.percentage)));
        log(`✓ Map for offline: ${status.completedTileCount} tiles, ${(status.completedResourceSize / 1e6).toFixed(1)} MB`);
        void done().catch((error) => log(`✗ Old maps: ${error}`));
      },
      // One piece that did not come. It is tried again by itself.
      (_, error) => log(`✗ Map for offline: ${error.message}`),
    );
  } catch (error) {
    fail(error);
  }
}
