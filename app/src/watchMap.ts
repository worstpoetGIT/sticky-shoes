// A street map for the watch: its pieces are loaded, the core makes one file of them, and that goes over Bluetooth
import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';
import { edges, mapId, type Area } from './area';
import { keepScreenOn, streets } from './core';
import { note, noted } from './db';
import { feel } from './haptics';
import { log } from './log';
import { freshStyle } from './mapStyle';
import { sendMap } from './watch';

/** Pieces loaded at the same time */
const TOGETHER = 6;

/** While it is loaded and made. After that see `maps` of the watch. */
type Making = { id: string; percent: number; problem: string } | null;
let making: Making = null;
const listeners = new Set<() => void>();
const set = (next: Making) => {
  making = next;
  listeners.forEach((tell) => tell());
};
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};
export const useMaking = () => useSyncExternalStore(subscribe, () => making);

/** The watch only tells numbers */
export const mapNames = (): Record<string, string> => JSON.parse(noted('watch_map_names') ?? '{}');

/** The day it was made, as a number that grows */
const version = (now = new Date()) =>
  Number([now.getFullYear() % 100, now.getMonth() + 1, now.getDate(), now.getHours()].map((part) => String(part).padStart(2, '0')).join(''));

const pathOf = (file: File) => decodeURI(file.uri.replace('file://', ''));

async function load(url: string, to: File) {
  for (let left = 2; ; left--) {
    try {
      return await File.downloadFileAsync(url, to, { idempotent: true });
    } catch (error) {
      if (!left) throw error;
      await new Promise((done) => setTimeout(done, 800));
    }
  }
}

export async function bringMap(bounds: Area, name: string) {
  if (making && !making.problem) return;
  const id = mapId(bounds.join());
  set({ id, percent: 0, problem: '' });
  const folder = new Directory(Paths.cache, 'watch-map');
  void keepScreenOn(true).catch(() => {});
  try {
    const { tiles } = await freshStyle();
    if (folder.exists) folder.delete();
    folder.create();
    const { west, north, east, south } = edges(bounds);
    const wanted: [number, number][] = [];
    for (let y = north; y <= south; y++) for (let x = west; x <= east; x++) wanted.push([x, y]);
    const all = wanted.length;
    streets.start(name, { west, north, east, south });
    let done = 0;
    const worker = async () => {
      for (let next = wanted.shift(); next; next = wanted.shift()) {
        const [x, y] = next;
        const url = tiles.replace('{z}', '14').replace('{x}', String(x)).replace('{y}', String(y));
        const file = await load(url, new File(folder, `${x}-${y}`));
        streets.piece(x, y, pathOf(file));
        file.delete();
        done++;
        set({ id, percent: Math.floor((done / all) * 100), problem: '' });
      }
    };
    await Promise.all(Array.from({ length: TOGETHER }, worker));
    const file = new File(folder, 'map.bin');
    const size = streets.finish(pathOf(file), version());
    log(`✓ Map for the watch: ${all} pieces, ${(size / 1e6).toFixed(1)} MB`);
    note('watch_map_names', JSON.stringify({ ...mapNames(), [id]: name }));
    set(null);
    sendMap(id, pathOf(file), name);
  } catch (error) {
    streets.stop();
    log(`✗ Map for the watch: ${error instanceof Error ? error.message : String(error)}`);
    set({ id, percent: 0, problem: 'The map could not be loaded. Check your internet and try again.' });
    void keepScreenOn(false).catch(() => {});
    feel.failed();
  }
}
