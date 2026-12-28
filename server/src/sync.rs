//! One request does both ways: the phone sends what changed and gets what it does not have yet.
//! The newest version of a record wins. A deleted record stays as an empty one, so other phones hear of it.

use crate::{App, Problem, auth::User, now};
use axum::{Json, extract::State, http::StatusCode};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use serde_json::value::RawValue;

const KINDS: [&str; 8] = ["day", "minutes", "sleep", "water", "food", "activity", "settings", "route"];
const PAGE: usize = 200;
const LARGEST: usize = 256 * 1024;
const MOST_BYTES: i64 = 300 * 1024 * 1024;
const CLOCK_DRIFT: i64 = 5 * 60_000;

#[derive(Serialize, Deserialize)]
pub struct Record {
    kind: String,
    id: String,
    /// `null` means deleted
    data: Option<Box<RawValue>>,
    /// When the phone changed it, in milliseconds
    updated: i64,
}

#[derive(Deserialize)]
pub struct Request {
    /// The `seq` of the last answer, or 0
    since: i64,
    records: Vec<Record>,
}

#[derive(Serialize)]
pub struct Answer {
    records: Vec<Record>,
    seq: i64,
    more: bool,
}

pub async fn sync(State(app): State<App>, user: User, Json(body): Json<Request>) -> Result<Json<Answer>, Problem> {
    let good = |record: &Record| {
        KINDS.contains(&record.kind.as_str())
            && (1..=64).contains(&record.id.len())
            && record.data.as_ref().is_none_or(|data| data.get().len() <= LARGEST)
    };
    if body.records.len() > PAGE || !body.records.iter().all(good) {
        return Err(Problem(StatusCode::BAD_REQUEST, "The server does not understand this data. Update the app."));
    }
    let mut db = app.db();
    let step = db.transaction()?;
    if !body.records.is_empty() {
        let used: i64 =
            step.query_row("SELECT coalesce(sum(length(data)), 0) FROM records WHERE user = ?1", [user.id], |row| row.get(0))?;
        if used > MOST_BYTES {
            return Err(Problem(StatusCode::INSUFFICIENT_STORAGE, "Your storage on the server is full."));
        }
    }
    for record in &body.records {
        let seq: i64 = step.query_row("UPDATE users SET seq = seq + 1 WHERE id = ?1 RETURNING seq", [user.id], |row| row.get(0))?;
        step.execute(
            "INSERT INTO records (user, kind, id, data, updated, seq) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT (user, kind, id) DO UPDATE SET data = excluded.data, updated = excluded.updated, seq = excluded.seq
             WHERE excluded.updated > records.updated",
            params![
                user.id,
                record.kind,
                record.id,
                record.data.as_ref().map(|data| data.get()),
                record.updated.min(now() + CLOCK_DRIFT),
                seq
            ],
        )?;
    }
    let mut records = Vec::new();
    let mut seq = body.since;
    {
        let mut query =
            step.prepare("SELECT kind, id, data, updated, seq FROM records WHERE user = ?1 AND seq > ?2 ORDER BY seq LIMIT ?3")?;
        let mut rows = query.query(params![user.id, body.since, PAGE as i64])?;
        while let Some(row) = rows.next()? {
            let data = row.get::<_, Option<String>>(2)?.map(RawValue::from_string).transpose().map_err(|_| Problem::BROKEN)?;
            records.push(Record { kind: row.get(0)?, id: row.get(1)?, data, updated: row.get(3)? });
            seq = row.get(4)?;
        }
    }
    step.commit()?;
    let more = records.len() == PAGE;
    Ok(Json(Answer { records, seq, more }))
}
