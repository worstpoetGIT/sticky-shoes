use rusqlite::Connection;

pub fn open(path: &str) -> rusqlite::Result<Connection> {
    let db = Connection::open(path)?;
    db.execute_batch(
        "PRAGMA journal_mode = WAL;
         PRAGMA foreign_keys = ON;
         PRAGMA secure_delete = ON;
         CREATE TABLE IF NOT EXISTS users (
             id INTEGER PRIMARY KEY AUTOINCREMENT,
             email TEXT NOT NULL UNIQUE,
             created INTEGER NOT NULL,
             seq INTEGER NOT NULL DEFAULT 0
         );
         CREATE TABLE IF NOT EXISTS sessions (
             token_hash TEXT PRIMARY KEY,
             user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
             used INTEGER NOT NULL
         );
         CREATE TABLE IF NOT EXISTS codes (
             email TEXT PRIMARY KEY,
             hash TEXT NOT NULL,
             expires INTEGER NOT NULL,
             tries INTEGER NOT NULL DEFAULT 0
         );
         CREATE TABLE IF NOT EXISTS requests (key TEXT NOT NULL, at INTEGER NOT NULL);
         CREATE INDEX IF NOT EXISTS requests_key ON requests (key, at);
         CREATE TABLE IF NOT EXISTS records (
             user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
             kind TEXT NOT NULL,
             id TEXT NOT NULL,
             data TEXT,
             updated INTEGER NOT NULL,
             seq INTEGER NOT NULL,
             PRIMARY KEY (user, kind, id)
         );
         CREATE INDEX IF NOT EXISTS records_seq ON records (user, seq);
         -- How often Google was asked on a day. Not by whom, and not about where.
         CREATE TABLE IF NOT EXISTS google_calls (day INTEGER PRIMARY KEY, calls INTEGER NOT NULL);",
    )?;
    Ok(db)
}
