//! Leads along a planned route: which way to go now, and what comes next. The phone draws an arrow from it.

use serde_json::{Value, json};

use crate::trip::{Spot, Trip, metres};

/// A bend is a turn from this many degrees on
const TURN: f64 = 38.0;
/// Metres before and after a place that say how much it bends there
const BEFORE: f64 = 14.0;
const STEP: f64 = 4.0;
/// The arrow points to the way this far ahead
const AHEAD: f64 = 20.0;
/// So close to a corner it already points into the next street
const CLOSE: f64 = 12.0;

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
        let sharp = |at: f64| self.bend(at).abs();
        let last = self.long() - BEFORE;
        let mut at = along.max(BEFORE);
        // A corner that was just passed still bends here, but less with every step. It must not be told again.
        while at <= last && sharp(at) >= TURN && sharp(at + 1.0) < sharp(at) {
            at += STEP;
        }
        while at <= last && sharp(at) < TURN {
            at += STEP;
        }
        if at > last {
            return None;
        }
        // The corner itself is where it bends most
        let corner = (0..=(2.0 * BEFORE) as u32).map(|step| at + f64::from(step)).take_while(|&at| at <= last).max_by(|&a, &b| sharp(a).total_cmp(&sharp(b)))?;
        Some((corner - along, self.bend(corner)))
    }
}

/// In degrees from north, over the east. `None`: the same place.
fn heading(from: Spot, to: Spot) -> Option<f64> {
    let (north, east) = (to[0] - from[0], (to[1] - from[1]) * from[0].to_radians().cos());
    (north.hypot(east) > 1e-6).then(|| east.atan2(north).to_degrees().rem_euclid(360.0))
}

/// `bearing` is where to go now, in degrees from north. `turn`: metres to it and its side. `lost`: metres back to the route.
pub fn lead(trip: &Trip) -> Value {
    let (plan, marks) = trip.plan();
    let way = Way { plan, marks };
    if plan.len() < 2 || way.long() <= 0.0 {
        return json!({ "planned": false });
    }
    let Some((here, along, off)) = trip.place() else { return json!({ "planned": true, "waiting": true }) };
    let left = (way.long() - along).round();
    if trip.is_lost() {
        return json!({ "planned": true, "left": left, "lost": off.round(), "bearing": heading(here, way.at(along)) });
    }
    let turn = way.turn(along);
    let ahead = match turn {
        Some((far, _)) if far <= CLOSE => far.max(0.0) + BEFORE,
        Some((far, _)) => far.min(AHEAD),
        None => AHEAD,
    };
    let turn = turn.map(|(far, bend)| {
        let side = if bend.abs() > 150.0 { "back" } else if bend > 0.0 { "right" } else { "left" };
        json!([far.round().max(0.0), side])
    });
    // From the route, not from the phone: a position is some metres off, and the arrow would swing with it
    let to = way.at((along + ahead).min(way.long()));
    json!({ "planned": true, "left": left, "turn": turn, "bearing": heading(way.at(along), to).or_else(|| heading(here, to)) })
}

/// Metres between two places
pub fn far(a: Spot, b: Spot) -> f64 {
    metres(a, b)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::trip::Fix;

    fn spot(north: f64, east: f64) -> Spot {
        [52.0 + north / 111_320.0, -9.0 + east / 111_320.0 / 52f64.to_radians().cos()]
    }

    fn start(plan: &[(f64, f64)]) -> Trip {
        Trip::start(plan.iter().map(|&(north, east)| spot(north, east)).collect(), 9.0, 0.0)
    }

    fn walk(plan: &[(f64, f64)], to: &[(f64, f64)]) -> Vec<Value> {
        let mut trip = start(plan);
        let step = |(second, &(north, east)): (usize, &(f64, f64))| {
            let [lat, lon] = spot(north, east);
            trip.fix(Fix { lat, lon, altitude: None, accuracy: 4.0, time: 1.0 + second as f64 });
            lead(&trip)
        };
        to.iter().enumerate().map(step).collect()
    }

    fn line(from: (f64, f64), to: (f64, f64)) -> Vec<(f64, f64)> {
        let steps = ((to.0 - from.0).hypot(to.1 - from.1) / 3.0).round();
        (0..=steps as u32).map(|step| f64::from(step) / steps).map(|share| (from.0 + (to.0 - from.0) * share, from.1 + (to.1 - from.1) * share)).collect()
    }

    fn off(bearing: &Value, right: f64) -> f64 {
        ((bearing.as_f64().unwrap() - right + 540.0).rem_euclid(360.0) - 180.0).abs()
    }

    #[test]
    fn counts_down_to_the_turn_and_then_to_the_next_one() {
        // 200 metres north, 150 east, and north again: right, then left
        let plan = [(0.0, 0.0), (200.0, 0.0), (200.0, 150.0), (400.0, 150.0)];
        let mut to = line((0.0, 0.0), (200.0, 0.0));
        let corner = to.len() - 1;
        to.extend(line((200.0, 0.0), (200.0, 150.0)).into_iter().skip(1));
        let told = walk(&plan, &to);
        assert!((told[0]["turn"][0].as_f64().unwrap() - 200.0).abs() < 3.0 && told[0]["turn"][1] == "right", "{}", told[0]);
        assert!(off(&told[10]["bearing"], 0.0) < 1.0, "straight on: {}", told[10]);
        assert!(told[corner - 2]["bearing"].as_f64().unwrap() > 25.0, "points into the next street: {}", told[corner - 2]);
        for (at, one) in told[..corner - 6].iter().enumerate() {
            let far = one["turn"][0].as_f64().unwrap();
            assert!((far - (200.0 - 3.0 * at as f64)).abs() < 8.0 && one["turn"][1] == "right", "{at}: {one}");
        }
        for one in &told[corner + 4..] {
            assert!(one["turn"][1] == "left", "the corner behind is not told again: {one}");
            assert!(one["turn"][0].as_f64().unwrap() <= CLOSE || off(&one["bearing"], 90.0) < 50.0, "{one}");
        }
    }

    #[test]
    fn left_right_back_and_gentle() {
        let side = |east: f64, end: f64| walk(&[(0.0, 0.0), (60.0, 0.0), (end, east)], &line((0.0, 0.0), (12.0, 0.0))).pop().unwrap()["turn"][1].clone();
        assert_eq!((side(100.0, 60.0), side(-100.0, 60.0), side(1.0, -100.0)), (json!("right"), json!("left"), json!("back")));
        assert_eq!(side(20.0, 200.0), Value::Null, "a gentle bend is no turn");
    }

    #[test]
    fn off_the_route_it_points_back() {
        let mut to = line((0.0, 0.0), (60.0, 0.0));
        to.extend(line((60.0, 0.0), (60.0, 120.0)));
        let told = walk(&[(0.0, 0.0), (400.0, 0.0)], &to).pop().unwrap();
        assert!((told["lost"].as_f64().unwrap() - 120.0).abs() < 8.0 && off(&told["bearing"], 270.0) < 8.0, "{told}");
    }

    #[test]
    fn nothing_to_say_without_a_plan_or_a_position() {
        assert_eq!(lead(&start(&[])), json!({ "planned": false }));
        assert_eq!(lead(&start(&[(0.0, 0.0), (90.0, 0.0)])), json!({ "planned": true, "waiting": true }));
    }

    #[test]
    fn a_way_there_and_back_goes_on() {
        let plan = [(0.0, 0.0), (150.0, 0.0), (0.0, 0.0)];
        let mut to = line((0.0, 0.0), (150.0, 0.0));
        to.extend(line((150.0, 0.0), (60.0, 0.0)));
        let told = walk(&plan, &to);
        assert_eq!(told[20]["turn"][1], "back");
        let last = told.last().unwrap();
        assert!(off(&last["bearing"], 180.0) < 1.0 && last["turn"].is_null() && (last["left"].as_f64().unwrap() - 60.0).abs() < 10.0, "{last}");
    }

    /// `PLAN=file with [[lat, lon]] cargo test a_real_way -- --ignored --nocapture`
    #[test]
    #[ignore = "needs a real route"]
    fn a_real_way() {
        let plan: Vec<Spot> = serde_json::from_str(&std::fs::read_to_string(std::env::var("PLAN").unwrap()).unwrap()).unwrap();
        let mut trip = Trip::start(plan.clone(), 9.0, 0.0);
        let (mut time, mut before) = (1.0f64, String::new());
        for ends in plan.windows(2) {
            let steps = (far(ends[0], ends[1]) / 3.0).ceil().max(1.0) as i32;
            for step in 0..steps {
                let share = f64::from(step) / f64::from(steps);
                let [lat, lon] = [0, 1].map(|at| ends[0][at] + (ends[1][at] - ends[0][at]) * share);
                // Some metres off, as in real life
                let shake = (time * 0.7).sin() * 4.0 / 111_320.0;
                trip.fix(Fix { lat: lat + shake, lon: lon - shake, altitude: None, accuracy: 6.0, time });
                time += 1.0;
                let told = lead(&trip);
                assert!(told["bearing"].is_number(), "{told}");
                let side = told["turn"][1].to_string();
                if side != before || told.get("lost").is_some() {
                    println!("{time} {told}");
                }
                before = side;
            }
        }
    }
}
