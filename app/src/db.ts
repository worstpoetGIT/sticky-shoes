// The copy on the phone. The server has the main one; `dirty` marks what it has not got yet.
import { openDatabaseSync } from 'expo-sqlite';

/** A route shows where someone lives, so it stays on this phone and never goes to the server */
export type Kind = 'route' | 'day' | 'minutes' | 'sleep' | 'water' | 'food' | 'activity' | 'settings';
export type Stored = { kind: Kind; id: string; data: string | null; updated: number };

const db = openDatabaseSync('stickyshoes.db');
db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS records (
    kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT, updated INTEGER NOT NULL, dirty INTEGER NOT NULL,
    PRIMARY KEY (kind, id)
  );
  CREATE INDEX IF NOT EXISTS records_dirty ON records (dirty) WHERE dirty = 1;
  CREATE TABLE IF NOT EXISTS notes (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`);

export const readAll = () =>
  db.getAllSync<Stored>("SELECT kind, id, data, updated FROM records WHERE kind NOT IN ('minutes', 'route') AND data IS NOT NULL");

export const readOne = (kind: Kind, id: string) =>
  db.getFirstSync<{ data: string | null }>('SELECT data FROM records WHERE kind = ? AND id = ?', [kind, id])?.data ?? null;

/** Also true for what was deleted: that must not come back from the watch */
export const has = (kind: Kind, id: string) =>
  db.getFirstSync('SELECT 1 FROM records WHERE kind = ? AND id = ?', [kind, id]) !== null;

/** A change made on this phone */
export const write = (kind: Kind, id: string, data: string | null) =>
  db.runSync(
    `INSERT INTO records VALUES (?, ?, ?, ?, 1) ON CONFLICT (kind, id)
     DO UPDATE SET data = excluded.data, updated = max(excluded.updated, records.updated + 1), dirty = 1`,
    [kind, id, data, Date.now()],
  );

/** Only for this phone */
export const writeHere = (kind: 'route', id: string, data: string) =>
  db.runSync('INSERT OR REPLACE INTO records VALUES (?, ?, ?, ?, 0)', [kind, id, data, Date.now()]);
export const dropHere = (kind: 'route', id: string) => db.runSync('DELETE FROM records WHERE kind = ? AND id = ?', [kind, id]);

export const idsHere = (kind: 'route', start: string) =>
  db.getAllSync<{ id: string }>('SELECT id FROM records WHERE kind = ? AND id LIKE ? ORDER BY id', [kind, `${start}%`]).map(({ id }) => id);

/** Workouts of the watch, deleted ones too: those must not come back */
export const watchActivities = () =>
  db.getAllSync<{ id: string }>("SELECT id FROM records WHERE kind = 'activity' AND id LIKE 'watch-%'").map(({ id }) => id);

export const unsent = (limit: number) =>
  db.getAllSync<Stored>('SELECT kind, id, data, updated FROM records WHERE dirty = 1 LIMIT ?', [limit]);

/** The server has these now, and sent those */
export function settle(sent: Stored[], received: Stored[], seq: number) {
  db.withTransactionSync(() => {
    for (const { kind, id, updated } of sent)
      db.runSync('UPDATE records SET dirty = 0 WHERE kind = ? AND id = ? AND updated = ?', [kind, id, updated]);
    for (const { kind, id, data, updated } of received)
      db.runSync(
        `INSERT INTO records VALUES (?, ?, ?, ?, 0) ON CONFLICT (kind, id)
         DO UPDATE SET data = excluded.data, updated = excluded.updated WHERE dirty = 0`,
        [kind, id, data, updated],
      );
    note('seq', String(seq));
  });
}

export const noted = (key: string) =>
  db.getFirstSync<{ value: string }>('SELECT value FROM notes WHERE key = ?', [key])?.value ?? null;
export const note = (key: string, value: string) =>
  db.runSync('INSERT OR REPLACE INTO notes VALUES (?, ?)', [key, value]);

export const wipe = () => db.execSync('DELETE FROM records; DELETE FROM notes;');
