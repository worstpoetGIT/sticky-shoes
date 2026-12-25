//! What our app on the watch draws during a session: the way ahead and the streets around, turned so that ahead is up,
//! in points of its screen. The watch is slow and a message has to stay small, so all sums are done here.

use serde_json::{Value, json};

use crate::streets::{line_in, simple};
use crate::trip::{Spot, Trip};

const WIDE: f64 = 408.0;
const HIGH: f64 = 480.0;
/// Where the wearer is on the screen: below the middle, so that more of the way ahead is seen
const ME: (f64, f64) = (204.0, 300.0);
/// How many points there are for the metres ahead that are shown
const AHEAD: f64 = 240.0;
/// Letters for the way and for all streets together. A message to the watch must stay under 1000 bytes.
const WAY_ROOM: usize = 260;
const STREET_ROOM: usize = 520;
/// A bend is a turn from this many degrees on
const TURN: f64 = 38.0;
const BEFORE: f64 = 14.0;
const LOOK: f64 = 400.0;

/// The more important the lower, latitude and longitude
pub type Street = (u8, Vec<Spot>);

struct Way<'a> {
    plan: &'a [Spot],
    marks: &'a [f64],
}

impl Way<'_> {
    fn long(&self) -> f64 {
        self.marks.last().copied().unwrap_or(0.0)
    }

    /// The place this many metres along
    fn at(&self, along: f64) -> Spot {
        let next = self.marks.partition_point(|&mark| mark < along).clamp(1, self.plan.len() - 1);
        let (from, to) = (self.marks[next - 1], self.marks[next]);
        let share = if to > from { ((along - from) / (to - from)).clamp(0.0, 1.0) } else { 1.0 };
        let (a, b) = (self.plan[next - 1], self.plan[next]);
        [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
    }

    /// Degrees by which it bends here, to the right when positive
    fn bend(&self, along: f64) -> f64 {
        let (before, here, after) = (self.at(along - BEFORE), self.at(along), self.at(along + BEFORE));
        match (heading(before, here), heading(here, after)) {
            (Some(a), Some(b)) => (b - a + 540.0).rem_euclid(360.0) - 180.0,
            _ => 0.0,
        }
    }

    /// Metres to the next turn, and how sharp it is
    fn turn(&self, along: f64) -> Option<(f64, f64)> {
        const STEP: f64 = 4.0;
        let last = (along + LOOK).min(self.long() - BEFORE);
        let places = |from: f64, to: f64| (0..).map(move |step| from + STEP * f64::from(step)).take_while(move |&at| at <= to);
        let first = places((along + STEP).max(BEFORE), last).find(|&at| self.bend(at).abs() >= TURN)?;
        // The corner itself is where it bends most
        let corner = places(first, (first + 2.0 * BEFORE).min(last)).max_by(|&a, &b| self.bend(a).abs().total_cmp(&self.bend(b).abs()))?;
        Some((corner - along, self.bend(corner)))
    }
}

/// In degrees from north, over the east. `None`: the same place.
fn heading(from: Spot, to: Spot) -> Option<f64> {
    let (north, east) = (to[0] - from[0], (to[1] - from[1]) * from[0].to_radians().cos());
    (north.hypot(east) > 1e-6).then(|| east.atan2(north).to_degrees())
}

fn written(line: &[(f64, f64)]) -> Vec<i64> {
    let mut points: Vec<[i64; 2]> = line.iter().map(|(x, y)| [(x * WIDE).round() as i64, (y * HIGH).round() as i64]).collect();
    points.dedup();
    points.concat()
}

/// Letters it takes in a message
fn size(numbers: &[i64]) -> usize {
    numbers.iter().map(|number| number.to_string().len() + 1).sum::<usize>() + 2
}

/// `m`: metres that are shown ahead. Nothing before the first position.
pub fn view(trip: &Trip, streets: &[Street]) -> Value {
    let Some(here) = trip.here() else { return json!({ "waiting": true }) };
    let (plan, marks, along) = trip.way();
    let way = (plan.len() > 1).then_some(Way { plan, marks }).filter(|way| way.long() > 0.0);
    let reach = if trip.is_fast() { 420.0 } else { 190.0 };
    let behind = trip.lately();
    let lost = trip.is_lost();
    let facing = way
        .as_ref()
        .filter(|_| !lost)
        .and_then(|way| heading(way.at(along - 4.0), way.at((along + 16.0).min(way.long()))))
        .or_else(|| behind.iter().rev().find(|&&spot| far(spot, here) > 8.0).and_then(|&spot| heading(spot, here)))
        .unwrap_or(0.0)
        .to_radians();
    let scale = AHEAD / reach;
    // In parts of the screen, so that it is a square of one
    let seen = |spot: &Spot| {
        let (north, east) = ((spot[0] - here[0]) * 111_320.0, (spot[1] - here[1]) * 111_320.0 * here[0].to_radians().cos());
        let (right, up) = (east * facing.cos() - north * facing.sin(), east * facing.sin() + north * facing.cos());
        ((ME.0 + right * scale) / WIDE, (ME.1 - up * scale) / HIGH)
    };
    let on_screen = |line: &[Spot], off: f64| -> Vec<Vec<(f64, f64)>> {
        let line: Vec<_> = line.iter().map(seen).collect();
        line_in(&line, 0.0, 0.0).iter().map(|part| simple(part, off / WIDE)).collect()
    };

    // Only what is still ahead. Without a plan the way that was taken.
    let line: Vec<Spot> = match &way {
        Some(way) => {
            let to = (along + 2.2 * reach).min(way.long());
            let between = marks.iter().zip(plan).filter(|(mark, _)| **mark > along && **mark < to).map(|(_, spot)| *spot);
            std::iter::once(way.at(along)).chain(between).chain([way.at(to)]).collect()
        }
        None => behind.iter().copied().chain([here]).collect(),
    };
    let mut path: Vec<Vec<i64>> = Vec::new();
    let mut off = 2.0;
    while path.is_empty() || path.iter().map(|part| size(part)).sum::<usize>() > WAY_ROOM && off < 60.0 {
        path = on_screen(&line, off).iter().map(|part| written(part)).filter(|part| part.len() > 3).collect();
        off *= 1.6;
        if path.is_empty() {
            break;
        }
    }
    let mut room = STREET_ROOM;
    let mut around: Vec<Vec<i64>> = Vec::new();
    let near = |street: &&Street| street.1.iter().any(|&spot| far(spot, here) < 3.0 * reach);
    let mut shown: Vec<(u8, i64, Vec<i64>)> = streets
        .iter()
        .filter(near)
        .flat_map(|(rank, line)| on_screen(line, 5.0).into_iter().map(|part| (*rank, written(&part))))
        .filter(|(_, part)| part.len() > 3)
        .map(|(rank, part)| {
            let close = part.as_chunks::<2>().0.iter().map(|[x, y]| (x - ME.0 as i64).abs() + (y - ME.1 as i64).abs()).min().unwrap_or(0);
            (rank, close, part)
        })
        .collect();
    // The near ones first, and of those the larger
    shown.sort_by_key(|(rank, close, _)| i64::from(*rank) * 60 + close);
    for (.., part) in shown {
        if let Some(left) = room.checked_sub(size(&part)) {
            room = left;
            around.push(part);
        }
    }
    let turn = way.as_ref().filter(|_| !lost).and_then(|way| way.turn(along)).map(|(metres, bend)| {
        let side = if bend.abs() > 150.0 { "back" } else if bend > 0.0 { "right" } else { "left" };
        json!([metres.round(), side])
    });
    json!({ "way": path, "streets": around, "turn": turn, "planned": way.is_some() })
}

fn far(a: Spot, b: Spot) -> f64 {
    ((b[0] - a[0]) * 111_320.0).hypot((b[1] - a[1]) * 111_320.0 * a[0].to_radians().cos())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::trip::Fix;

    fn spot(north: f64, east: f64) -> Spot {
        [52.0 + north / 111_320.0, -9.0 + east / 111_320.0 / 52f64.to_radians().cos()]
    }

    fn walk(plan: &[(f64, f64)], to: &[(f64, f64)]) -> Trip {
        let mut trip = Trip::start(plan.iter().map(|&(north, east)| spot(north, east)).collect(), 9.0, 0.0);
        for (second, &(north, east)) in to.iter().enumerate() {
            let [lat, lon] = spot(north, east);
            trip.fix(Fix { lat, lon, altitude: None, accuracy: 4.0, time: 1.0 + second as f64 });
        }
        trip
    }

    fn north(to: i32) -> Vec<(f64, f64)> {
        (0..=to / 3).map(|step| (f64::from(step) * 3.0, 0.0)).collect()
    }

    #[test]
    fn the_way_is_ahead_and_what_is_done_is_gone() {
        // 200 metres north, then east
        let plan = [(0.0, 0.0), (200.0, 0.0), (200.0, 500.0)];
        let shown = view(&walk(&plan, &north(100)), &[]);
        let way: Vec<i64> = serde_json::from_value(shown["way"][0].clone()).unwrap();
        // It begins at the wearer and goes straight up, then to the right edge
        assert!((way[0] - 204).abs() <= 3 && (way[1] - 300).abs() <= 12, "{way:?}");
        assert!((way[2] - 204).abs() <= 3 && way[3] < 200 && way[4] > 380 && (way[5] - way[3]).abs() <= 3, "{way:?}");
        assert!((shown["turn"][0].as_f64().unwrap() - 100.0).abs() < 14.0 && shown["turn"][1] == "right", "{shown}");
        // Going east, east is up
        let mut to = north(200);
        to.extend((1..50).map(|step| (200.0, f64::from(step) * 3.0)));
        let shown = view(&walk(&plan, &to), &[(1, vec![spot(200.0, 160.0), spot(100.0, 160.0)])]);
        assert_eq!(shown["turn"], Value::Null, "{shown}");
        let street: Vec<i64> = serde_json::from_value(shown["streets"][0].clone()).unwrap();
        assert!(street[2] > street[0] + 80 && (street[3] - street[1]).abs() < 8, "south is on the right: {street:?}");
    }

    /// `PIECES=folder with x-y files PLAN=file with [[lat, lon]] OUT=file cargo test real_view -- --ignored`
    #[test]
    #[ignore = "needs pieces of a real map"]
    fn a_real_view() {
        let read = |name: &str| std::env::var(name).unwrap();
        let mut streets = Vec::new();
        for entry in std::fs::read_dir(read("PIECES")).unwrap() {
            let path = entry.unwrap().path();
            let (x, y) = path.file_name().unwrap().to_str().unwrap().split_once('-').unwrap();
            streets.extend(crate::streets::streets_of(x.parse().unwrap(), y.parse().unwrap(), &std::fs::read(&path).unwrap()));
        }
        let plan: Vec<Spot> = serde_json::from_str(&std::fs::read_to_string(read("PLAN")).unwrap()).unwrap();
        let mut trip = Trip::start(plan.clone(), 9.0, 0.0);
        let (mut time, mut frames, mut slowest, mut largest) = (1.0, Vec::new(), 0, 0);
        for ends in plan.windows(2) {
            let steps = (far(ends[0], ends[1]) / 3.0).ceil().max(1.0) as i32;
            for step in 0..steps {
                let share = f64::from(step) / f64::from(steps);
                let [lat, lon] = [0, 1].map(|at| ends[0][at] + (ends[1][at] - ends[0][at]) * share);
                trip.fix(Fix { lat, lon, altitude: None, accuracy: 5.0, time });
                time += 1.0;
                let start = std::time::Instant::now();
                let shown = view(&trip, &streets);
                slowest = slowest.max(start.elapsed().as_micros());
                largest = largest.max(shown.to_string().len());
                frames.push(shown);
            }
        }
        println!("{} streets, {} pictures, at most {largest} letters and {slowest} microseconds", streets.len(), frames.len());
        std::fs::write(read("OUT"), serde_json::to_string(&frames).unwrap()).unwrap();
    }

    #[test]
    fn a_message_stays_small() {
        let zigzag: Vec<(f64, f64)> = (0..400).map(|step| (f64::from(step) * 4.0, f64::from(step % 2) * 9.0)).collect();
        let streets: Vec<Street> = (0..400).map(|at| (3, vec![spot(f64::from(at) - 100.0, -300.0), spot(f64::from(at) - 100.0, 300.0)])).collect();
        let shown = view(&walk(&zigzag, &north(60)), &streets);
        let long = shown["way"].to_string().len() + shown["streets"].to_string().len();
        assert!(long < 860 && shown["streets"].as_array().unwrap().len() > 5, "{long} {shown}");
    }

    #[test]
    fn without_a_plan_the_way_behind_is_shown() {
        assert_eq!(view(&walk(&[], &[]), &[])["waiting"], true);
        let shown = view(&walk(&[], &north(90)), &[]);
        let way: Vec<i64> = serde_json::from_value(shown["way"][0].clone()).unwrap();
        assert!(way[1] > 380 && (way[way.len() - 1] - 300).abs() <= 2 && shown["planned"] == false, "{way:?}");
        assert_eq!(shown["turn"], Value::Null);
    }

    #[test]
    fn left_right_and_back() {
        let side = |east: f64, end: f64| view(&walk(&[(0.0, 0.0), (60.0, 0.0), (end, east)], &north(12)), &[])["turn"][1].clone();
        assert_eq!((side(100.0, 60.0), side(-100.0, 60.0), side(1.0, -100.0)), (json!("right"), json!("left"), json!("back")));
        assert_eq!(side(20.0, 200.0), Value::Null, "a gentle bend is no turn");
    }
}
