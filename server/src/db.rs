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
         CREATE TABLE IF NOT EXISTS google_calls (day INTEGER PRIMARY KEY, calls INTEGER NOT NULL);
         -- Meals that were worked out, under a fingerprint of their words. Not whose they are.
         CREATE TABLE IF NOT EXISTS food_known (mark TEXT PRIMARY KEY, meal TEXT NOT NULL, at INTEGER NOT NULL);
         CREATE TABLE IF NOT EXISTS food_asked (user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, asked INTEGER NOT NULL, PRIMARY KEY (user, day));
         CREATE TABLE IF NOT EXISTS food_shown (user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, shown INTEGER NOT NULL, PRIMARY KEY (user, day));
         CREATE TABLE IF NOT EXISTS goals_asked (user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day INTEGER NOT NULL, asked INTEGER NOT NULL, PRIMARY KEY (user, day));
         -- In millionths of a dollar
         CREATE TABLE IF NOT EXISTS talk_asked (user INTEGER NOT NULL, day INTEGER NOT NULL, asked INTEGER NOT NULL, PRIMARY KEY (user, day));
         CREATE TABLE IF NOT EXISTS food_spent (day INTEGER NOT NULL, model TEXT NOT NULL, asked INTEGER NOT NULL, late INTEGER NOT NULL, cost REAL NOT NULL, PRIMARY KEY (day, model));
         CREATE TABLE IF NOT EXISTS food_paid (one INTEGER PRIMARY KEY, paid REAL NOT NULL, since INTEGER NOT NULL);",
    )?;
    Ok(db)
}
