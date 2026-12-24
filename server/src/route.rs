//! Finds places and the way between them. The way comes from our own Valhalla, the places from a file with the
//! names in OpenStreetMap. Neither is written down anywhere: where someone starts is often where they live.

use crate::{App, Problem, auth::User};
use axum::{
    Json,
    extract::{Query, State},
    http::StatusCode,
};
use rusqlite::{Connection, OpenFlags, params};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{env, time::Duration};

/// Latitude, longitude
type Spot = [f64; 2];

/// No walk in a day is longer, and a longer one keeps the server busy
const FURTHEST_KM: f64 = 150.0;
/// Two ways are different when less than this part of one runs over the other
const SAME: f64 = 0.6;

#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Foot,
    Hike,
    Bike,
}

#[derive(Clone, Copy, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Way {
    /// Only there
    One,
    /// There and back the same way
    Back,
    /// There, and back another way when there is one
    Loop,
}

#[derive(Deserialize)]
pub struct Request {
    from: Spot,
    to: Spot,
    kind: Kind,
    way: Way,
}

#[derive(Serialize)]
pub struct Answer {
    km: f64,
    /// Metres up, null when the heights are not known
    climb: Option<f64>,
    line: Vec<Spot>,
    /// How far along in metres, and how high there. Empty when the heights are not known.
    heights: Vec<[f64; 2]>,
    /// Asked for a loop, but the only way back is the way there
    same_way_back: bool,
}

struct Leg {
    km: f64,
    line: Vec<Spot>,
}

pub fn between(a: Spot, b: Spot) -> f64 {
    let north = (b[0] - a[0]) * 111.32;
    let east = (b[1] - a[1]) * 111.32 * a[0].to_radians().cos();
    north.hypot(east)
}

/// Valhalla's lines: the differences in millionths, five bits a letter
fn decode(text: &str) -> Vec<Spot> {
    let mut letters = text.bytes();
    let mut next = || {
        let (mut value, mut shift) = (0i64, 0);
        loop {
            let bits = i64::from(letters.next()?.checked_sub(63)?);
            value |= (bits & 31) << shift;
            shift += 5;
            if bits < 32 {
                return Some(if value & 1 == 1 { !(value >> 1) } else { value >> 1 });
            }
            if shift > 40 {
                return None;
            }
        }
    };
    let (mut latitude, mut longitude, mut line) = (0, 0, Vec::new());
    while let (Some(north), Some(east)) = (next(), next()) {
        latitude += north;
        longitude += east;
        line.push([latitude as f64 / 1e6, longitude as f64 / 1e6]);
    }
    line
}

/// Which part of `a` has a corner of `b` within about 25 metres
fn shared(a: &[Spot], b: &[Spot]) -> f64 {
    let near = a.iter().filter(|spot| b.iter().any(|other| between(**spot, *other) < 0.025)).count();
    near as f64 / a.len().max(1) as f64
}

async fn valhalla(path: &str, body: Value) -> Result<Value, Problem> {
    const AWAY: Problem = Problem(StatusCode::BAD_GATEWAY, "Finding a route does not work right now. Try again later.");
    let Ok(server) = env::var("VALHALLA") else { return Err(AWAY) };
    let client = reqwest::Client::builder().timeout(Duration::from_secs(25)).build().map_err(|_| AWAY)?;
    let answer = client.post(format!("{server}/{path}")).json(&body).send().await.map_err(|_| AWAY)?;
    if answer.status().is_client_error() {
        return Err(Problem(StatusCode::NOT_FOUND, "No path was found between these two places."));
    }
    answer.error_for_status().map_err(|_| AWAY)?.json().await.map_err(|_| AWAY)
}

async fn legs(from: Spot, to: Spot, kind: Kind, others: u8) -> Result<Vec<Leg>, Problem> {
    let place = |spot: Spot| json!({ "lat": spot[0], "lon": spot[1] });
    let (costing, options) = match kind {
        Kind::Foot => ("pedestrian", json!({ "pedestrian": { "max_hiking_difficulty": 2 } })),
        Kind::Hike => ("pedestrian", json!({ "pedestrian": { "max_hiking_difficulty": 5, "use_trails": 1, "walkway_factor": 0.9 } })),
        Kind::Bike => ("bicycle", json!({ "bicycle": { "bicycle_type": "Hybrid", "use_roads": 0.3 } })),
    };
    let body = json!({
        "locations": [place(from), place(to)], "costing": costing, "costing_options": options,
        "alternates": others, "directions_type": "none",
    });
    let answer = valhalla("route", body).await?;
    let trips = std::iter::once(&answer["trip"]).chain(answer["alternates"].as_array().into_iter().flatten().map(|other| &other["trip"]));
    let found: Vec<Leg> = trips
        .filter_map(|trip| Some(Leg { km: trip["summary"]["length"].as_f64()?, line: decode(trip["legs"][0]["shape"].as_str()?) }))
        .filter(|leg| leg.line.len() > 1)
        .collect();
    if found.is_empty() { Err(Problem(StatusCode::NOT_FOUND, "No path was found between these two places.")) } else { Ok(found) }
}

/// Small bumps are faults in the map of heights, so a climb only counts from 4 metres
fn climbed(heights: &[f64]) -> f64 {
    let Some(&first) = heights.first() else { return 0.0 };
    let (mut low, mut high, mut total) = (first, first, 0.0);
    for &height in heights {
        if height > high {
            high = height;
        } else if height < high - 4.0 {
            total += if high - low >= 4.0 { high - low } else { 0.0 };
            (low, high) = (height, height);
        } else if height < low {
            (low, high) = (height, height);
        }
    }
    total + if high - low >= 4.0 { high - low } else { 0.0 }
}

/// Every 30 metres along the way
async fn heights(line: &[Spot]) -> Vec<[f64; 2]> {
    let shape: Vec<Value> = line.iter().map(|spot| json!({ "lat": spot[0], "lon": spot[1] })).collect();
    let Ok(answer) = valhalla("height", json!({ "shape": shape, "resample_distance": 30, "range": true })).await else { return Vec::new() };
    let pair = |pair: &Value| Some([pair[0].as_f64()?, pair[1].as_f64()?]);
    answer["range_height"].as_array().and_then(|all| all.iter().map(pair).collect()).unwrap_or_default()
}

pub async fn route(_: User, Json(body): Json<Request>) -> Result<Json<Answer>, Problem> {
    find(body).await
}

async fn find(body: Request) -> Result<Json<Answer>, Problem> {
    let Request { from, to, kind, way } = body;
    if ![from, to].iter().all(|spot| spot[0].abs() <= 85.0 && spot[1].abs() <= 180.0) {
        return Err(Problem(StatusCode::BAD_REQUEST, "These are not places on the map."));
    }
    if between(from, to) > FURTHEST_KM {
        return Err(Problem(StatusCode::BAD_REQUEST, "These places are too far apart."));
    }
    let there = legs(from, to, kind, 0).await?.swap_remove(0);
    let (mut km, mut line) = (there.km, there.line);
    let mut same_way_back = false;
    if way != Way::One {
        let mut back = None;
        if way == Way::Loop {
            back = legs(to, from, kind, 2).await?.into_iter().map(|leg| (shared(&leg.line, &line), leg)).min_by(|a, b| a.0.total_cmp(&b.0));
            same_way_back = back.as_ref().is_none_or(|(part, _)| *part > SAME);
        }
        let back = match back {
            Some((_, leg)) if !same_way_back => leg,
            _ => Leg { km, line: line.iter().rev().copied().collect() },
        };
        km += back.km;
        line.extend(back.line.into_iter().skip(1));
    }
    let heights = heights(&line).await;
    let climb = (!heights.is_empty()).then(|| climbed(&heights.iter().map(|pair| pair[1]).collect::<Vec<_>>()).round());
    Ok(Json(Answer { km, climb, line, heights, same_way_back }))
}

#[derive(Deserialize)]
pub struct Search {
    q: String,
    lat: Option<f64>,
    lon: Option<f64>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Place {
    name: String,
    /// "peak", or "street" and so on
    what: String,
    /// The town or county it is in, may be empty
    area: String,
    lat: f64,
    lon: f64,
}

/// Letters and digits only, each word may still be half typed
fn words(typed: &str) -> String {
    let clean: String = typed.chars().take(80).map(|letter| if letter.is_alphanumeric() { letter } else { ' ' }).collect();
    clean.split_whitespace().map(|word| format!("\"{word}\"*")).collect::<Vec<_>>().join(" ")
}

pub fn search(places: &Connection, typed: &str, near: Option<Spot>) -> rusqlite::Result<Vec<Place>> {
    let words = words(typed);
    if words.is_empty() {
        return Ok(Vec::new());
    }
    let mut query = places.prepare_cached(
        "SELECT places.name, what, places.area, lat, lon, weight FROM places JOIN names ON names.rowid = places.id
         WHERE names MATCH ?1 ORDER BY weight DESC LIMIT 400",
    )?;
    let start = typed.trim().to_lowercase();
    let mut found: Vec<(f64, Place)> = query
        .query_map(params![words], |row| {
            let place = Place { name: row.get(0)?, what: row.get(1)?, area: row.get(2)?, lat: row.get(3)?, lon: row.get(4)? };
            let name = place.name.to_lowercase();
            let whole = start.split_whitespace().all(|word| name.contains(word));
            let fits = if name == start { 6.0 } else if name.starts_with(&start) { 4.0 } else if whole { 2.5 } else { 0.0 };
            // Ten times as far away counts as two steps less important
            let far = near.map_or(0.0, |near| 2.0 * (1.0 + between(near, [place.lat, place.lon])).log10());
            Ok((row.get::<_, f64>(5)? + fits - far, place))
        })?
        .collect::<Result<_, _>>()?;
    found.sort_by(|a, b| b.0.total_cmp(&a.0));
    Ok(found.into_iter().map(|(_, place)| place).take(12).collect())
}

pub async fn places(State(_): State<App>, _: User, Query(asked): Query<Search>) -> Result<Json<Vec<Place>>, Problem> {
    let Ok(file) = env::var("PLACES") else { return Ok(Json(Vec::new())) };
    let places = Connection::open_with_flags(format!("file:{file}?immutable=1"), OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_URI)?;
    Ok(Json(search(&places, &asked.q, asked.lat.zip(asked.lon).map(|(lat, lon)| [lat, lon]))?))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// With a real Valhalla: `VALHALLA=http://localhost:8002 cargo test real -- --ignored --nocapture`
    #[tokio::test]
    #[ignore]
    async fn real_routes() {
        for (name, from, to, kind) in [
            ("Killiney Hill", [53.2780, -6.1050], [53.2656, -6.1120], Kind::Foot),
            ("Spinc", [53.0113, -6.3240], [53.0017, -6.3584], Kind::Hike),
            ("Bray to Greystones by bike", [53.2043, -6.1006], [53.1440, -6.0610], Kind::Bike),
        ] {
            for way in [Way::One, Way::Back, Way::Loop] {
                let Ok(Json(found)) = find(Request { from, to, kind, way }).await else { panic!("{name}") };
                println!("{name}: {:.2} km, {:?} m up, {} points, same way back {}", found.km, found.climb, found.line.len(), found.same_way_back);
                assert!(found.km > 1.5 && found.climb.is_some());
                let measured = found.heights.last().unwrap()[0] / 1000.0;
                assert!((measured / found.km - 1.0).abs() < 0.05 && found.heights.windows(2).all(|pair| pair[0][0] < pair[1][0]), "{measured}");
            }
        }
    }

    #[test]
    fn lines_are_unpacked() {
        // Two spots, from the documentation of the format with six decimals
        assert_eq!(decode("_izlhA~rlgdF_{geC~ywl@"), [[38.5, -120.2], [40.7, -120.95]]);
        assert_eq!(decode("\u{1}broken"), Vec::<Spot>::new());
    }

    #[test]
    fn only_real_climbs_count() {
        assert_eq!(climbed(&[10.0, 12.0, 10.0, 12.0, 10.0]), 0.0);
        assert_eq!(climbed(&[10.0, 60.0, 58.0, 110.0, 20.0, 40.0]), 120.0);
        assert_eq!(climbed(&[]), 0.0);
    }

    #[test]
    fn the_way_back_is_told_apart() {
        let there: Vec<Spot> = (0..50).map(|step| [53.0 + f64::from(step) * 1e-4, -6.0]).collect();
        let back: Vec<Spot> = there.iter().rev().copied().collect();
        let other: Vec<Spot> = back.iter().map(|spot| [spot[0], spot[1] + 0.002]).collect();
        assert_eq!((shared(&back, &there), shared(&other, &there)), (1.0, 0.0));
    }

    #[test]
    fn a_place_is_found_while_typing_and_the_near_one_comes_first() {
        let db = Connection::open_in_memory().unwrap();
        db.execute_batch(
            "CREATE TABLE places (id INTEGER PRIMARY KEY, name, what, area, lat REAL, lon REAL, weight REAL);
             CREATE VIRTUAL TABLE names USING fts5(name, area, content='', tokenize='unicode61 remove_diacritics 2');
             INSERT INTO places VALUES (1,'Killiney Hill','peak','Dublin',53.2656,-6.112,5),(2,'Killiney Hill Road','street','Dublin',53.2626,-6.115,2),
               (3,'Main Street','street','Cork',51.9,-8.5,2),(4,'Main Street','street','Bray',53.2,-6.1,2);
             INSERT INTO names (rowid, name, area) SELECT id, name, area FROM places;",
        )
        .unwrap();
        let names = |typed: &str| search(&db, typed, Some([53.27, -6.12])).unwrap().into_iter().map(|place| place.name + " " + &place.area).collect::<Vec<_>>();
        assert_eq!(names("killin hil"), ["Killiney Hill Dublin", "Killiney Hill Road Dublin"]);
        assert_eq!(names("main street"), ["Main Street Bray", "Main Street Cork"]);
        assert_eq!(names("\" OR * --"), Vec::<String>::new());
    }
}
