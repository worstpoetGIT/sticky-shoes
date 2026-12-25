//! A session that the phone itself records: time without the pauses, distance from GPS, and how far along a planned trail.

use serde::{Deserialize, Serialize};

/// Latitude, longitude
pub type Spot = [f64; 2];

/// Latitude, longitude, height, time
pub type Part = Vec<(f64, f64, Option<f64>, f64)>;

/// A position that may be further off than this says nothing
const WORST: f64 = 35.0;
/// Metres to either side that still count as on the trail: paths on maps are not exact either
const TRAIL: f64 = 22.0;
/// After so many positions next to the trail, someone has left it
const LEFT_AFTER: u32 = 8;

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Fix {
    pub lat: f64,
    pub lon: f64,
    pub altitude: Option<f64>,
    /// Metres it may be off
    pub accuracy: f64,
    /// Seconds since 1970, with a fraction
    pub time: f64,
}

/// What it takes to keep the session, also when the app is closed in the middle of it
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Trip {
    plan: Vec<Spot>,
    /// Metres from the start of the plan to each of its corners
    marks: Vec<f64>,
    /// Metres a second that this sport cannot reach
    fastest: f64,
    /// When it ran, without the pauses. The last one is open while it runs.
    spans: Vec<(f64, Option<f64>)>,
    metres: f64,
    /// Smoothed position and how sure it is, in square metres
    now: Option<(Fix, f64)>,
    /// The place up to which the distance is counted
    counted: Option<(Fix, Option<f64>)>,
    /// Metres along the plan
    along: f64,
    beside: u32,
    /// The path that was taken. A new part begins after every pause.
    parts: Vec<Part>,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct Status {
    pub seconds: f64,
    pub metres: f64,
    pub paused: bool,
    /// When the clock would have started had there been no pause: a clock that runs by itself needs it
    pub clock_from: f64,
    pub along: Option<f64>,
    pub to_go: Option<f64>,
    pub off_trail: bool,
}

pub(crate) fn metres(a: Spot, b: Spot) -> f64 {
    let north = (b[0] - a[0]) * 111_320.0;
    let east = (b[1] - a[1]) * 111_320.0 * a[0].to_radians().cos();
    north.hypot(east)
}

/// The nearest place on a straight piece, and which part of it lies before that place
fn foot(ends: [Spot; 2], here: Spot) -> (Spot, f64) {
    let flat = here[0].to_radians().cos();
    let line = [(ends[1][0] - ends[0][0]), (ends[1][1] - ends[0][1]) * flat];
    let me = [(here[0] - ends[0][0]), (here[1] - ends[0][1]) * flat];
    let long = line[0] * line[0] + line[1] * line[1];
    let part = if long > 0.0 { ((me[0] * line[0] + me[1] * line[1]) / long).clamp(0.0, 1.0) } else { 0.0 };
    ([ends[0][0] + part * (ends[1][0] - ends[0][0]), ends[0][1] + part * (ends[1][1] - ends[0][1])], part)
}

impl Trip {
    pub fn start(plan: Vec<Spot>, fastest: f64, now: f64) -> Self {
        let mut marks = Vec::with_capacity(plan.len());
        let mut total = 0.0;
        for (index, &spot) in plan.iter().enumerate() {
            total += if index == 0 { 0.0 } else { metres(plan[index - 1], spot) };
            marks.push(total);
        }
        Self {
            plan,
            marks,
            fastest,
            spans: vec![(now, None)],
            metres: 0.0,
            now: None,
            counted: None,
            along: 0.0,
            beside: 0,
            parts: vec![Vec::new()],
        }
    }

    fn running(&self) -> bool {
        self.spans.last().is_some_and(|span| span.1.is_none())
    }

    /// Also for stopping. What is on its way from GPS still belongs to the time before.
    pub fn pause(&mut self, now: f64) {
        if let Some((from, end @ None)) = self.spans.last_mut() {
            *end = Some(now.max(*from));
        }
        self.count(0.0);
    }

    pub fn resume(&mut self, now: f64) {
        if !self.running() {
            self.spans.push((now, None));
            // What was walked during the pause does not count: begin again from the next position
            (self.now, self.counted) = (None, None);
            self.parts.push(Vec::new());
        }
    }

    pub fn status(&self, now: f64) -> Status {
        let seconds = self.spans.iter().map(|&(from, end)| (end.unwrap_or(now) - from).max(0.0)).sum();
        let planned = self.marks.last().copied().filter(|&total| total > 0.0);
        Status {
            seconds,
            metres: self.metres,
            paused: !self.running(),
            clock_from: now - seconds,
            along: planned.map(|_| self.along),
            to_go: planned.map(|total| (total - self.along).max(0.0)),
            off_trail: self.beside >= LEFT_AFTER,
        }
    }

    pub fn spans(&self) -> &[(f64, Option<f64>)] {
        &self.spans
    }

    pub fn parts(&self) -> &[Part] {
        &self.parts
    }

    /// The plan, and how far along each of its corners is
    pub fn plan(&self) -> (&[Spot], &[f64]) {
        (&self.plan, &self.marks)
    }

    /// Where the wearer is now, how far along the plan the nearest place of it is, and the metres to there.
    /// Newer than `along`, which waits until enough was walked to be counted.
    pub fn place(&self) -> Option<(Spot, f64, f64)> {
        let (fix, _) = self.now?;
        let here = [fix.lat, fix.lon];
        if let Some(along) = self.on_trail(fix) {
            return Some((here, along, 0.0));
        }
        let feet = self.plan.windows(2).zip(self.marks.windows(2)).map(|(ends, marks)| {
            let (foot, part) = foot([ends[0], ends[1]], here);
            (marks[0] + part * (marks[1] - marks[0]), metres(foot, here))
        });
        let (along, off) = feet.min_by(|a, b| a.1.total_cmp(&b.1))?;
        Some((here, along, off))
    }

    pub fn is_lost(&self) -> bool {
        self.beside >= LEFT_AFTER
    }

    pub fn fix(&mut self, fix: Fix) {
        let started = self.spans.last().map_or(f64::MAX, |span| span.0);
        let good = (0.0..=WORST).contains(&fix.accuracy) && fix.lat.is_finite() && fix.lon.is_finite();
        // The phone first hands over an old position that it still had
        if !self.running() || !good || fix.time < started {
            return;
        }
        let spread = fix.accuracy.max(3.0).powi(2);
        let Some((last, sure)) = self.now else {
            self.now = Some((fix, spread));
            self.counted = Some((fix, self.on_trail(fix)));
            self.keep(fix);
            return;
        };
        let passed = fix.time - last.time;
        if passed <= 0.0 {
            return;
        }
        let jump = metres([last.lat, last.lon], [fix.lat, fix.lon]);
        if jump > self.fastest * passed + 2.0 * fix.accuracy {
            return;
        }
        // The longer ago the last one was, and the faster you move, the less it says about where you are now
        let sure = sure + passed * (self.fastest / 2.0).powi(2);
        let share = sure / (sure + spread);
        let mix = |old: f64, new: f64| old + share * (new - old);
        let smooth = Fix { lat: mix(last.lat, fix.lat), lon: mix(last.lon, fix.lon), ..fix };
        self.now = Some((smooth, (1.0 - share) * sure));
        self.count((fix.accuracy * 1.1).clamp(5.0, 20.0));
    }

    /// Adds what was walked since the last time, once it is more than GPS wanders while you stand still
    fn count(&mut self, least: f64) {
        let (Some((now, _)), Some((from, was_along))) = (self.now, self.counted) else { return };
        let straight = metres([from.lat, from.lon], [now.lat, now.lon]);
        if straight < least || straight == 0.0 {
            return;
        }
        let along = self.on_trail(now);
        // On the trail its own length is better than GPS: no wandering, and corners are not cut
        self.metres += match (was_along, along) {
            (Some(before), Some(after)) if (after - before).abs() <= 1.8 * straight + 15.0 && (after - before).abs() >= 0.4 * straight => {
                (after - before).abs()
            }
            _ => straight,
        };
        self.beside = if along.is_some() || self.plan.is_empty() { 0 } else { self.beside + 1 };
        self.along = along.unwrap_or(self.along);
        self.counted = Some((now, along));
        self.keep(now);
    }

    fn keep(&mut self, fix: Fix) {
        if let Some(part) = self.parts.last_mut() {
            part.push((fix.lat, fix.lon, fix.altitude, fix.time));
        }
    }

    /// Metres along the plan of the nearest place on it. A trail there and back passes everywhere twice,
    /// so a place not far from the last one is preferred.
    fn on_trail(&self, fix: Fix) -> Option<f64> {
        let here = [fix.lat, fix.lon];
        let near = |window: std::ops::RangeInclusive<f64>| {
            let mut best: Option<(f64, f64)> = None;
            for (index, ends) in self.plan.windows(2).enumerate() {
                let (from, to) = (self.marks[index], self.marks[index + 1]);
                if to < *window.start() || from > *window.end() {
                    continue;
                }
                let (foot, part) = foot([ends[0], ends[1]], here);
                let off = metres(foot, here);
                let along = from + part * (to - from);
                // After the turning point the way there and the way back are equally near: onwards is likelier
                let cost = off + 0.4 * (self.along - along).max(0.0);
                if off <= TRAIL.max(fix.accuracy) && best.is_none_or(|(least, _)| cost < least) {
                    best = Some((cost, along));
                }
            }
            best.map(|(_, along)| along)
        };
        near(self.along - 60.0..=self.along + 150.0).or_else(|| near(0.0..=f64::MAX))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const HOME: Spot = [53.27, -6.12];

    fn spot(north: f64, east: f64) -> Spot {
        [HOME[0] + north / 111_320.0, HOME[1] + east / 111_320.0 / HOME[0].to_radians().cos()]
    }

    /// Noise that drifts, as that of a real receiver does, always the same for a test
    struct Noise(u64, [f64; 2]);

    impl Noise {
        fn random(&mut self) -> f64 {
            // Twelve even numbers make nearly a bell curve
            (0..12)
                .map(|_| {
                    self.0 = self.0.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
                    (self.0 >> 33) as f64 / (1u64 << 31) as f64
                })
                .sum::<f64>()
                - 6.0
        }

        fn next(&mut self, size: f64) -> [f64; 2] {
            for axis in 0..2 {
                let new = self.random();
                self.1[axis] = 0.95 * self.1[axis] + 0.31 * new;
            }
            [self.1[0] * size + 0.25 * size * self.random(), self.1[1] * size + 0.25 * size * self.random()]
        }
    }

    /// Runs over the corners at a speed, a position a second. Gives back the real length.
    fn run(trip: &mut Trip, corners: &[(f64, f64)], speed: f64, noise: f64, seed: u64, from: f64) -> f64 {
        let mut shake = Noise(seed, [0.0; 2]);
        let (mut time, mut total, mut left) = (from, 0.0, 0.0);
        for ends in corners.windows(2) {
            let (north, east) = (ends[1].0 - ends[0].0, ends[1].1 - ends[0].1);
            let long = north.hypot(east);
            total += long;
            let mut at = left;
            while at < long {
                let off = shake.next(noise);
                let [lat, lon] = spot(ends[0].0 + north * at / long + off[0], ends[0].1 + east * at / long + off[1]);
                trip.fix(Fix { lat, lon, altitude: None, accuracy: (noise * 1.5).max(4.0), time });
                time += 1.0;
                at += speed;
            }
            left = at - long;
        }
        total
    }

    /// Streets: a bend about every 120 metres, 6 km in all
    fn streets() -> Vec<(f64, f64)> {
        let mut at = (0.0, 0.0);
        let mut corners = vec![at];
        for turn in 0..50 {
            let angle = 0.7 * f64::from(turn * 7 % 5) - 1.0 + if turn > 25 { 3.0 } else { 0.0 };
            at = (at.0 + 120.0 * angle.cos(), at.1 + 120.0 * angle.sin());
            corners.push(at);
        }
        corners
    }

    fn error(plan: bool, speed: f64, noise: f64) -> f64 {
        let corners = streets();
        let worst = (1..=12).map(|seed| {
            let line = if plan { corners.iter().map(|&(north, east)| spot(north, east)).collect() } else { Vec::new() };
            let mut trip = Trip::start(line, 9.0, 0.0);
            let real = run(&mut trip, &corners, speed, noise, seed, 1.0);
            trip.pause(1e5);
            (trip.metres / real - 1.0) * 100.0
        });
        worst.fold(0.0, |most: f64, next| if next.abs() > most.abs() { next } else { most })
    }

    #[test]
    fn the_distance_is_right() {
        for (plan, speed, noise, most) in [
            (false, 2.8, 2.0, 2.0),
            (false, 1.4, 2.0, 2.0),
            (true, 2.8, 2.0, 1.0),
            (true, 1.4, 2.0, 1.0),
            // As under trees
            (true, 2.8, 5.0, 3.0),
            (true, 1.4, 5.0, 3.0),
        ] {
            let off = error(plan, speed, noise);
            println!("trail {plan}, {speed} m/s, GPS off by about {noise} m: at most {off:.2} % wrong");
            assert!(off.abs() <= most, "{plan} {speed} {noise}: {off:.2} %");
        }
    }

    #[test]
    fn standing_still_is_not_walking() {
        let mut trip = Trip::start(Vec::new(), 9.0, 0.0);
        let mut shake = Noise(5, [0.0; 2]);
        for second in 1..600 {
            let off = shake.next(1.5);
            let [lat, lon] = spot(off[0], off[1]);
            trip.fix(Fix { lat, lon, altitude: None, accuracy: 5.0, time: f64::from(second) });
        }
        assert!(trip.metres < 60.0, "{}", trip.metres);
    }

    #[test]
    fn a_pause_counts_nothing() {
        let mut trip = Trip::start(Vec::new(), 9.0, 0.0);
        run(&mut trip, &[(0.0, 0.0), (300.0, 0.0)], 3.0, 0.0, 1, 0.0);
        trip.pause(100.0);
        let before = trip.metres;
        assert!((before - 297.0).abs() < 4.0, "{before}");
        run(&mut trip, &[(300.0, 0.0), (300.0, 200.0)], 2.0, 0.0, 1, 100.0);
        assert_eq!(trip.metres, before);
        assert_eq!(trip.status(180.0), Status { seconds: 100.0, paused: true, clock_from: 80.0, ..trip.status(180.0) });
        trip.resume(200.0);
        trip.resume(201.0);
        run(&mut trip, &[(300.0, 200.0), (300.0, 500.0)], 3.0, 0.0, 1, 200.0);
        trip.pause(300.0);
        assert!((trip.metres - before - 297.0).abs() < 4.0, "{}", trip.metres);
        assert_eq!((trip.status(400.0).seconds, trip.parts.len()), (200.0, 2));
    }

    #[test]
    fn there_and_back_knows_which_half_it_is_in() {
        let plan = [spot(0.0, 0.0), spot(500.0, 0.0), spot(0.0, 0.0)].to_vec();
        let mut trip = Trip::start(plan, 9.0, 0.0);
        run(&mut trip, &[(0.0, 3.0), (400.0, 3.0)], 2.5, 0.0, 1, 0.0);
        assert!((trip.status(0.0).to_go.unwrap() - 600.0).abs() < 8.0);
        run(&mut trip, &[(400.0, 3.0), (500.0, 3.0), (100.0, 3.0)], 2.5, 0.0, 1, 160.0);
        let status = trip.status(0.0);
        assert!((status.to_go.unwrap() - 100.0).abs() < 8.0 && !status.off_trail, "{status:?}");
        // Off the trail the distance still counts
        let before = trip.metres;
        run(&mut trip, &[(100.0, 3.0), (100.0, 200.0)], 2.5, 0.0, 1, 360.0);
        assert!(trip.status(0.0).off_trail && (trip.metres - before - 197.0).abs() < 10.0, "{}", trip.metres - before);
    }

    #[test]
    fn nonsense_from_gps_is_left_out() {
        let mut trip = Trip::start(Vec::new(), 9.0, 100.0);
        let at = |north: f64, accuracy: f64, time: f64| {
            let [lat, lon] = spot(north, 0.0);
            Fix { lat, lon, altitude: None, accuracy, time }
        };
        trip.fix(at(-900.0, 5.0, 20.0)); // from before the start
        trip.fix(at(0.0, 5.0, 101.0));
        trip.fix(at(500.0, 5.0, 102.0)); // too fast
        trip.fix(at(20.0, 90.0, 103.0)); // too vague
        trip.fix(at(0.0, -1.0, 104.0)); // iOS for "unknown"
        trip.fix(at(1.0, 5.0, 101.0)); // back in time
        assert_eq!((trip.metres, trip.parts[0].len()), (0.0, 1));
    }

    #[test]
    fn it_survives_a_restart() {
        let mut trip = Trip::start(vec![spot(0.0, 0.0), spot(900.0, 0.0)], 9.0, 0.0);
        run(&mut trip, &[(0.0, 0.0), (300.0, 0.0)], 3.0, 2.0, 1, 0.0);
        let mut again: Trip = serde_json::from_str(&serde_json::to_string(&trip).unwrap()).unwrap();
        for one in [&mut trip, &mut again] {
            run(one, &[(300.0, 0.0), (600.0, 0.0)], 3.0, 2.0, 2, 100.0);
        }
        assert_eq!(trip.status(200.0), again.status(200.0));
    }
}
