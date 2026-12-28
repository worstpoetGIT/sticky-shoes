//! The weather of Google, for everyone who is signed in. Our app and its code are public, so the key stays here. One answer
//! serves all who are in the same area, every question is counted, and before the free ones are used up this stops asking:
//! then the app takes the weather from its next source. Nobody's place is written down: areas are about five kilometres
//! wide, and only in memory.

use crate::{App, Problem, auth::User, now};
use axum::{
    extract::{Path, Query, State},
    http::{StatusCode, header},
    response::IntoResponse,
};
use rusqlite::{Connection, params};
use serde::Deserialize;
use std::{collections::HashMap, env, time::Duration};
use tokio::sync::Mutex;

const MINUTE: i64 = 60_000;
/// Nobody asks for an area any more
const FORGET: i64 = 12 * 60 * MINUTE;

/// What there is to ask, where, and how old an answer may be. The same ages as in app/src/air/turns.ts.
const PARTS: [(&str, &str, i64); 4] = [
    ("now", "currentConditions:lookup?", 9 * MINUTE / 2),
    ("minutes", "forecast/minutes:lookup?pageSize=60&", 19 * MINUTE / 2),
    ("hours", "forecast/hours:lookup?hours=24&pageSize=24&", 30 * MINUTE),
    ("days", "forecast/days:lookup?days=8&pageSize=8&", 6 * 60 * MINUTE),
];

/// Part, and latitude and longitude in twentieths of a degree
type Asked = (usize, i32, i32);

pub struct Google {
    key: Option<String>,
    server: String,
    pub a_day: i64,
    a_month: i64,
    /// One at a time: two phones that ask the same at once cost one question
    had: Mutex<HashMap<Asked, (i64, String)>>,
}

impl Google {
    pub fn new(key: Option<String>, server: &str, a_day: i64, a_month: i64) -> Self {
        Self { key: key.filter(|key| !key.is_empty()), server: server.into(), a_day, a_month, had: Mutex::default() }
    }

    pub fn from_env() -> Self {
        let number = |name: &str, other| env::var(name).ok().and_then(|value| value.parse().ok()).unwrap_or(other);
        Self::new(env::var("GOOGLE_WEATHER_KEY").ok(), "https://weather.googleapis.com/v1", number("GOOGLE_A_DAY", 95), number("GOOGLE_A_MONTH", 9500))
    }
}

/// Google's day begins at midnight in California
fn day_of(now: i64) -> i64 {
    (now - 8 * 60 * MINUTE) / (24 * 60 * MINUTE)
}

pub fn asked_today(db: &Connection, now: i64) -> rusqlite::Result<i64> {
    db.query_row("SELECT COALESCE(SUM(calls), 0) FROM google_calls WHERE day = ?1", [day_of(now)], |row| row.get(0))
}

/// Counts one more question. False when there are none left.
fn count(db: &Connection, a_day: i64, a_month: i64, now: i64) -> rusqlite::Result<bool> {
    let day = day_of(now);
    let (today, month): (i64, i64) = db.query_row(
        "SELECT COALESCE(SUM(calls) FILTER (WHERE day = ?1), 0), COALESCE(SUM(calls), 0) FROM google_calls WHERE day > ?1 - 31",
        [day],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    if today >= a_day || month >= a_month {
        return Ok(false);
    }
    db.execute("INSERT INTO google_calls (day, calls) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET calls = calls + 1", params![day])?;
    Ok(true)
}

#[derive(Deserialize)]
pub struct Spot {
    lat: f64,
    lon: f64,
}

pub async fn google(State(app): State<App>, _: User, Path(part): Path<String>, Query(Spot { lat, lon }): Query<Spot>) -> Result<impl IntoResponse, Problem> {
    const SILENT: Problem = Problem(StatusCode::BAD_GATEWAY, "Google did not answer.");
    let Some(which) = PARTS.iter().position(|(name, ..)| *name == part) else { return Err(Problem(StatusCode::NOT_FOUND, "There is no such weather.")) };
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err(Problem(StatusCode::BAD_REQUEST, "That is not a place."));
    }
    let google = &app.google;
    let Some(key) = &google.key else { return Err(Problem(StatusCode::SERVICE_UNAVAILABLE, "Google is not set up on our server.")) };
    let (north, east) = ((lat * 20.0).round() as i32, (lon * 20.0).round() as i32);
    let (_, path, lasts) = PARTS[which];

    let mut had = google.had.lock().await;
    let now = now();
    had.retain(|_, (at, _)| now - *at < FORGET);
    let answer = match had.get(&(which, north, east)) {
        Some((at, answer)) if now - at < lasts => answer.clone(),
        _ => {
            if !count(&app.db(), google.a_day, google.a_month, now)? {
                return Err(Problem(StatusCode::TOO_MANY_REQUESTS, "The free questions to Google are used up for now."));
            }
            let address = format!("{}/{path}location.latitude={:.2}&location.longitude={:.2}", google.server, f64::from(north) / 20.0, f64::from(east) / 20.0);
            // The address stays out of the log: it says where someone is
            let failed = |error: reqwest::Error| {
                eprintln!("google, {part}: {}", error.without_url());
                SILENT
            };
            let client = reqwest::Client::builder().timeout(Duration::from_secs(12)).build().map_err(failed)?;
            let answer = client.get(address).header("X-Goog-Api-Key", key).send().await.and_then(|answer| answer.error_for_status()).map_err(failed)?;
            let answer = answer.text().await.map_err(failed)?;
            had.insert((which, north, east), (now, answer.clone()));
            answer
        }
    };
    Ok(([(header::CONTENT_TYPE, "application/json")], answer))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stops_before_the_free_questions_are_used_up() {
        let db = crate::db::open(":memory:").unwrap();
        let day = 24 * 60 * MINUTE;
        let noon = 20_000 * day + day / 2;
        assert!((0..3).all(|_| count(&db, 3, 5, noon).unwrap()));
        assert!(!count(&db, 3, 5, noon).unwrap(), "three a day");
        assert!((0..2).all(|_| count(&db, 3, 5, noon + day).unwrap()));
        assert!(!count(&db, 3, 5, noon + day).unwrap(), "five in a month");
        assert!(count(&db, 3, 5, noon + 40 * day).unwrap(), "a new month");
    }
}
