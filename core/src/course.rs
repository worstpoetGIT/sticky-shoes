//! A planned way for the watch, which it shows and follows during a workout ("Routes" on the watch).
//!
//! The watch's fitness app is told the name first (service 0x34) and says how many points it takes. Then comes the
//! file over the same road as an app (service 0x28), and at the end it says whether it has the route.
//! Messages and file are ported from Gadgetbridge (AGPL-3.0), which is known to work with a Watch Fit 4.
//! `thin` and `profile` have to stay as they are there: the watch may count on it.

use base64::{Engine, prelude::BASE64_STANDARD as BASE64};

use crate::{crypto::sha256, tlv::Tlv, water_app};

const PHONE_SIDE: &[u8] = b"hw.unitedevice.fitness";
const PHONE_PRINT: &[u8] = b"UniteDeviceManagement";
const WATCH_SIDE: &[u8] = b"in.huawei.fitness";
const WATCH_PRINT: &[u8] = b"SystemApp";

const OFFER: u32 = 5;
const FILE: u32 = 6;
const HEADER: usize = 36;
const FILE_TYPE: u8 = 7;

/// The file has room for this many bytes of the name, and one to end it
const NAME: usize = 127;
/// Also when the watch asks for less, as Gadgetbridge does
const FEWEST: usize = 200;
/// Of the heights along the way
const STEPS: usize = 83;

/// In tenths of a metre, as all of `thin`
const PER_DEGREE: f64 = 1_111_949.375;
const EARTH: f64 = 6_371_393.0;
const GAP_POINTS: i32 = 30;
const NEAR: i32 = 50;
const FAR: i32 = 200;

/// Metres between two points at most: `thin` cuts a corner by as much
const DENSE: f64 = 10.0;
/// The watch says that you have arrived within 30 metres of the end. A way that comes back to its start would be over
/// at once, so it ends this many metres before.
const OPEN: f64 = 60.0;
/// What goes up and down by less is a fault in the map of heights. The server counts the same way.
const CLIMB: f64 = 4.0;

#[derive(Debug, Clone, Copy, PartialEq)]
struct Spot {
    lat: f64,
    lon: f64,
    high: f64,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Course {
    name: String,
    spots: Vec<Spot>,
    /// Up to each spot: metres over the ground, along the slope, up and down
    flat: Vec<f64>,
    slope: Vec<f64>,
    up: Vec<f64>,
    down: Vec<f64>,
}

#[derive(Debug, Clone, Copy, Default)]
struct Point {
    lon: f64,
    lat: f64,
    x: i32,
    y: i32,
    index: i32,
    kind: u8,
}

fn between(a: &Spot, b: &Spot) -> f64 {
    let half = |a: f64, b: f64| ((a.to_radians() - b.to_radians()) / 2.0).sin();
    let (north, east) = (half(a.lat, b.lat), half(a.lon, b.lon));
    let chord = north * north + a.lat.to_radians().cos() * b.lat.to_radians().cos() * east * east;
    2.0 * chord.sqrt().atan2((1.0 - chord).sqrt()) * EARTH
}

/// Java's
fn round(value: f64) -> i32 {
    (value + 0.5).floor() as i32
}

/// The value at `at` between those of the pairs around it
fn along(pairs: &[[f64; 2]], at: f64) -> f64 {
    let next = pairs.partition_point(|pair| pair[0] < at);
    match (next.checked_sub(1).and_then(|before| pairs.get(before)), pairs.get(next)) {
        (Some(a), Some(b)) => a[1] + (b[1] - a[1]) * (at - a[0]) / (b[0] - a[0]),
        (Some(only), None) | (None, Some(only)) => only[1],
        (None, None) => 0.0,
    }
}

/// How far it has gone up until each spot
fn climbed(heights: impl Iterator<Item = f64>) -> Vec<f64> {
    let (mut low, mut high, mut total) = (f64::NAN, f64::NAN, 0.0);
    let counted = |low: f64, high: f64| if high - low >= CLIMB { high - low } else { 0.0 };
    heights
        .map(|height| {
            if low.is_nan() {
                (low, high) = (height, height);
            } else if height > high {
                high = height;
            } else if height < high - CLIMB {
                total += counted(low, high);
                (low, high) = (height, height);
            } else if height < low {
                (low, high) = (height, height);
            }
            total + counted(low, high)
        })
        .collect()
}

impl Course {
    /// `line` is latitude and longitude, `heights` how far along and how high, both in metres. `None`: no way at all.
    pub fn new(name: &str, line: &[[f64; 2]], heights: &[[f64; 2]]) -> Option<Self> {
        let real = |[lat, lon]: &[f64; 2]| lat.abs() <= 85.0 && lon.abs() <= 180.0 && *lat != 0.0;
        if !line.iter().all(real) {
            return None;
        }
        let mut spots: Vec<Spot> = Vec::new();
        for &[lat, lon] in line {
            let next = Spot { lat, lon, high: 0.0 };
            let Some(&last) = spots.last() else {
                spots.push(next);
                continue;
            };
            let parts = (between(&last, &next) / DENSE).ceil() as usize;
            for part in 1..=parts {
                let share = part as f64 / parts as f64;
                spots.push(if part == parts { next } else {
                    Spot { lat: last.lat + (lat - last.lat) * share, lon: last.lon + (lon - last.lon) * share, high: 0.0 }
                });
            }
        }
        let flat = Self::lengths(&spots);
        // Whoever measured the heights may have found another length
        let whole = flat.last().copied().filter(|&metres| metres > 0.0)?;
        let scale = heights.last().map_or(1.0, |last| last[0] / whole);
        for (spot, at) in spots.iter_mut().zip(&flat) {
            spot.high = along(heights, at * scale);
        }
        let start = spots[0];
        if between(&start, spots.last()?) < OPEN {
            let end = spots.iter().rposition(|spot| between(&start, spot) >= OPEN)?;
            spots.truncate(end + 1);
        }
        let mut name = name.trim().to_string();
        while name.len() > NAME {
            name.pop();
        }
        Some(Self::of(name, spots))
    }

    fn of(name: String, spots: Vec<Spot>) -> Self {
        let flat = Self::lengths(&spots);
        let mut slope = vec![0.0; spots.len()];
        for at in 1..spots.len() {
            slope[at] = slope[at - 1] + (flat[at] - flat[at - 1]).hypot(spots[at].high - spots[at - 1].high);
        }
        let up = climbed(spots.iter().map(|spot| spot.high));
        let down = climbed(spots.iter().map(|spot| -spot.high));
        Course { name, spots, flat, slope, up, down }
    }

    fn lengths(spots: &[Spot]) -> Vec<f64> {
        let mut total = 0.0;
        let steps = spots.windows(2).map(|pair| between(&pair[0], &pair[1]));
        std::iter::once(0.0).chain(steps).map(|step| { total += step; total }).collect()
    }

    /// The same name with another way is another route
    fn id(&self) -> String {
        let places = self.spots.iter().flat_map(|spot| [spot.lat, spot.lon]).flat_map(f64::to_le_bytes);
        BASE64.encode(sha256(&self.name.bytes().chain(places).collect::<Vec<_>>()))
    }

    /// Whole metres, as the watch will have it
    pub fn metres(&self) -> u32 {
        self.flat.last().map_or(0, |metres| metres.round() as u32)
    }

    pub fn offer(&self, sequence: u16) -> Tlv {
        message(sequence, OFFER, &Tlv::new().with(0x05, self.name.as_bytes()).serialize())
    }

    /// What is uploaded. `most`: points, as the watch wants it.
    pub fn upload(&self, sequence: u16, most: u32) -> Vec<u8> {
        packed(FILE, sequence, &self.file((most as usize).max(FEWEST), &self.id()))
    }

    fn file(&self, most: usize, id: &str) -> Vec<u8> {
        let points = self.thin(most);
        let end = self.spots.len() - 1;
        let fixed = |text: &str, size: usize| {
            let mut bytes = text.as_bytes().to_vec();
            bytes.resize(size, 0);
            bytes
        };
        let mut file = Vec::with_capacity(0x108 + points.len() * 0x38 + 0xD38);
        file.extend((-1i32).to_le_bytes());
        file.extend(2u32.to_le_bytes()); // the version with heights
        file.extend(0u32.to_le_bytes()); // seconds it should take: not known
        file.extend((self.flat[end] as f32).to_le_bytes());
        file.extend((points.len() as u32).to_le_bytes());
        file.extend(fixed(id, 0x24));
        file.extend(fixed(&self.name, 0x80));
        file.extend((self.slope[end] as f32).to_le_bytes());
        file.extend(1u32.to_le_bytes()); // with heights
        file.resize(0x108, 0);
        for point in &points {
            let at = point.index as usize;
            file.extend(point.lon.to_le_bytes());
            file.extend(point.lat.to_le_bytes());
            for number in [point.x, point.y, point.index, round(self.flat[at])] {
                file.extend(number.to_le_bytes());
            }
            file.extend([0, 0, point.kind, 0]);
            for number in [self.spots[at].high, self.slope[at], self.up[at], self.down[at], 0.0] {
                file.extend(round(number).to_le_bytes());
            }
        }
        file.extend(self.profile());
        file
    }

    /// The corners and what else is needed to draw it
    fn thin(&self, most: usize) -> Vec<Point> {
        let first = &self.spots[0];
        let base = Point { lon: first.lon, lat: first.lat, ..Point::default() };
        let mut thin = Thin { most, kept: Vec::new(), from: base, furthest: base, reach: 0, slope: 0.0, offset: 0.0 };
        let (mut now, mut begun) = (base, false);
        for (index, spot) in self.spots.iter().enumerate().skip(1) {
            let last = now;
            let x = (spot.lon - base.lon) * PER_DEGREE * base.lat.to_radians().cos();
            let y = (spot.lat - base.lat) * PER_DEGREE;
            now = Point { lon: spot.lon, lat: spot.lat, x: x as i32, y: y as i32, index: index as i32, kind: 0 };
            if !begun {
                let close = f64::from(0.0001f32);
                if (base.lon - now.lon).abs() <= close / now.lat.to_radians().cos() {
                    if (base.lat - now.lat).abs() <= close {
                        continue;
                    }
                    thin.slope = UPRIGHT;
                } else {
                    thin.slope = ((base.lat - now.lat) / (base.lon - now.lon)) as f32;
                }
                thin.keep(base, 1);
                begun = true;
            }
            thin.next(last, now);
        }
        if now.index != 0 {
            thin.keep(now, 4);
        }
        thin.kept
    }

    /// How high it is at 84 places, evenly along the way, in tenths of a metre
    fn profile(&self) -> Vec<u8> {
        let end = self.spots.len() - 1;
        let tenths = |at: usize| {
            [self.flat[at], self.slope[at], self.up[at], self.down[at]].map(|metres| (metres * 10.0) as i32)
        };
        let mut file = Vec::with_capacity(0xD38);
        file.extend(0i32.to_le_bytes());
        tenths(end).iter().for_each(|number| file.extend(number.to_le_bytes()));
        file.extend(0i32.to_le_bytes());
        let mut row = |high: i32, lat: f64, lon: f64, numbers: [i32; 4]| {
            file.extend(high.to_le_bytes());
            file.extend(0i32.to_le_bytes());
            file.extend(lon.to_le_bytes());
            file.extend(lat.to_le_bytes());
            numbers.iter().for_each(|number| file.extend(number.to_le_bytes()));
        };
        let Spot { mut lat, mut lon, high } = self.spots[0];
        let (mut high, mut numbers) = (round(high * 10.0), tenths(0));
        row(high, lat, lon, numbers);
        let whole = self.flat[end];
        let slack = whole / STEPS as f64 / 10.0;
        let (mut from, mut at) = (1, self.flat[0]);
        for step in 1..STEPS {
            let wanted = whole / STEPS as f64 * step as f64;
            let (mut closest, mut next) = (from, end);
            if from <= end {
                let mut least = f64::MAX;
                for (index, metres) in self.flat.iter().enumerate().skip(from) {
                    if (metres - wanted).abs() < least {
                        (closest, least) = (index, (metres - wanted).abs());
                    }
                    if *metres > wanted {
                        next = index;
                        break;
                    }
                }
                at = self.flat[closest];
            }
            if wanted - slack > at || slack + wanted < at {
                let ahead = &self.spots[next];
                let left = self.flat[next] * 10.0 - f64::from(numbers[0]);
                let share = (wanted * 10.0 - f64::from(numbers[0])) / left;
                lat += (ahead.lat - lat) * share;
                lon += (ahead.lon - lon) * share;
                high += ((ahead.high * 10.0 - f64::from(high)) * share) as i32;
                let there = [self.flat[next], self.slope[next], self.up[next], self.down[next]];
                numbers[0] += (left * share) as i32;
                for (number, metres) in numbers.iter_mut().zip(there).skip(1) {
                    *number += (share * (metres * 10.0 - f64::from(*number))) as i32;
                }
            } else {
                (lat, lon) = (self.spots[closest].lat, self.spots[closest].lon);
                from = closest + 1;
                (high, numbers) = (round(self.spots[closest].high * 10.0), tenths(closest));
            }
            row(high, lat, lon, numbers);
            at = self.flat[closest];
        }
        let last = &self.spots[end];
        row(round(last.high * 10.0), last.lat, last.lon, tenths(end));
        file
    }
}

/// tan(90°) as Java works it out
const UPRIGHT: f32 = 1.633_124e16;

struct Thin {
    most: usize,
    kept: Vec<Point>,
    /// The line that is followed now begins here
    from: Point,
    /// The furthest from there so far, and how far that is
    furthest: Point,
    reach: i32,
    slope: f32,
    offset: f32,
}

fn apart(a: &Point, b: &Point) -> i32 {
    let (x, y) = (f64::from(a.x - b.x), f64::from(a.y - b.y));
    (x * x + y * y).sqrt() as i32
}

impl Thin {
    fn line(&mut self, a: Point, b: Point) {
        let across = a.x - b.x;
        self.slope = if across == 0 { UPRIGHT } else { (a.y - b.y) as f32 / across as f32 };
        self.offset = a.y as f32 - self.slope * a.x as f32;
    }

    fn off(&self, point: &Point) -> i64 {
        let above = f64::from((-self.slope * point.x as f32 + point.y as f32 - self.offset).abs());
        (above / (f64::from(self.slope * self.slope) + 1.0).sqrt() + 0.5).floor() as i64
    }

    /// When there are too many, the two closest to each other become one
    fn keep(&mut self, point: Point, kind: u8) {
        self.kept.push(Point { kind, ..point });
        let size = self.kept.len();
        if size <= self.most || size <= 3 {
            return;
        }
        let Some(at) = (1..size - 2).min_by_key(|&at| apart(&self.kept[at], &self.kept[at + 1])) else { return };
        let b = self.kept.remove(at + 1);
        let a = &mut self.kept[at];
        *a = Point {
            lon: (a.lon + b.lon) / 2.0,
            lat: (a.lat + b.lat) / 2.0,
            x: (a.x + b.x) / 2,
            y: (a.y + b.y) / 2,
            index: (a.index + b.index) / 2,
            kind: if a.kind == 1 { 1 } else { b.kind },
        };
    }

    fn start(&mut self, at: Point) {
        self.from = at;
        self.furthest = at;
        self.reach = 0;
    }

    fn next(&mut self, last: Point, now: Point) {
        if now.index - last.index > GAP_POINTS && apart(&last, &now) > NEAR {
            if apart(&self.furthest, &last) > FAR && apart(&self.from, &self.furthest) > FAR {
                self.keep(self.furthest, 3);
            }
            self.keep(last, 8);
            self.line(last, now);
            self.keep(now, 9);
            return self.start(now);
        }
        let distance = apart(&now, &self.from);
        if self.reach - distance > FAR {
            // It turns back
            let turn = self.furthest;
            self.from = turn;
            self.keep(turn, 4);
            self.line(turn, now);
            self.reach = apart(&turn, &now);
            self.furthest = now;
            return;
        }
        if self.reach < distance {
            self.furthest = now;
            self.reach = distance;
        }
        if self.off(&now) <= i64::from(NEAR) {
            return;
        }
        if apart(&now, &self.furthest) > NEAR {
            self.from = self.furthest;
            self.keep(self.furthest, 3);
        }
        self.line(self.from, now);
        self.keep(now, 2);
        self.start(now);
    }
}

fn packed(kind: u32, sequence: u16, data: &[u8]) -> Vec<u8> {
    let length = (HEADER + data.len()) as u32;
    let mut bytes: Vec<u8> = [kind, 1, length, 0, u32::from(sequence)].iter().flat_map(|number| number.to_le_bytes()).collect();
    bytes.resize(HEADER, 0);
    bytes.extend(data);
    bytes
}

fn message(sequence: u16, kind: u32, data: &[u8]) -> Tlv {
    Tlv::new()
        .with(0x01, [water_app::DATA])
        .with(0x02, sequence.to_be_bytes())
        .with(0x03, PHONE_SIDE)
        .with(0x04, WATCH_SIDE)
        .with(0x05, PHONE_PRINT)
        .with(0x06, WATCH_PRINT)
        .with(0x07, packed(kind, sequence, data))
}

pub fn file_request(size: usize) -> Tlv {
    Tlv::new()
        .with(0x01, *b"byte.bin")
        .with(0x02, (size as u32).to_be_bytes())
        .with(0x03, [FILE_TYPE])
        .with(0x08, PHONE_SIDE)
        .with(0x09, WATCH_SIDE)
        .with(0x0A, [])
        .with(0x0B, PHONE_PRINT)
        .with(0x0C, WATCH_PRINT)
}

#[derive(Debug, PartialEq)]
pub enum Answer {
    /// It wants the route, with this many points at most
    Wanted { points: u32 },
    /// It has it now
    Stored,
    /// `offered`: before anything was uploaded
    Refused { offered: bool },
}

/// `None`: it is about something else
pub fn read(message: &Tlv) -> Option<Answer> {
    if message.value(0x03) != Some(WATCH_SIDE) || message.int(0x01) != Some(u64::from(water_app::DATA)) {
        return None;
    }
    let data = message.value(0x07)?;
    let number = |at: usize| Some(u32::from_le_bytes(data.get(at..at + 4)?.try_into().ok()?));
    let agreed = number(HEADER)? == 1;
    match number(0)? {
        OFFER if agreed => Some(Answer::Wanted { points: number(HEADER + 4).unwrap_or(0) }),
        FILE if agreed => Some(Answer::Stored),
        kind @ (OFFER | FILE) => Some(Answer::Refused { offered: kind == OFFER }),
        _ => None,
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// The watch's word on an offer (5) or a file (6)
    pub fn answer(kind: u32, numbers: &[u32]) -> Tlv {
        let data: Vec<u8> = numbers.iter().flat_map(|number| number.to_le_bytes()).collect();
        Tlv::new()
            .with(0x01, [water_app::DATA])
            .with(0x02, [0, 9])
            .with(0x03, WATCH_SIDE)
            .with(0x04, PHONE_SIDE)
            .with(0x07, packed(kind, 4, &data))
    }

    /// A square of a kilometre, over a hill of 40 metres, and back to the start
    pub fn square() -> Course {
        let line = [[53.0, -6.0], [53.01, -6.0], [53.01, -5.985], [53.0, -5.985], [53.0, -6.0]];
        Course::new("Hill", &line, &[[0.0, 10.0], [2000.0, 50.0], [2100.0, 48.0], [4240.0, 10.0]]).unwrap()
    }

    #[test]
    fn a_way_back_to_the_start_stays_open() {
        let course = square();
        let (first, last) = (course.spots[0], *course.spots.last().unwrap());
        assert!((60.0..75.0).contains(&between(&first, &last)), "{}", between(&first, &last));
        assert!((4120..4200).contains(&course.metres()), "{}", course.metres());
        assert_eq!((course.up.last().unwrap().round(), course.spots.iter().map(|spot| spot.high.round() as i32).max()), (40.0, Some(50)));
        // The corners are there to 10 metres or so, and little else
        let points = course.thin(200);
        for corner in [[53.01, -6.0], [53.01, -5.985], [53.0, -5.985]] {
            assert!(points.iter().any(|point| (point.lat - corner[0]).hypot(point.lon - corner[1]) < 1.6e-4), "{corner:?} {points:?}");
        }
        assert!(points.len() < 12);
        // One that does not come back is not cut
        let one = Course::new("Hill", &[[53.0, -6.0], [53.01, -6.0]], &[]).unwrap();
        assert_eq!((one.metres(), one.spots.last().unwrap().lat), (1112, 53.01));
    }

    #[test]
    fn no_way_no_course() {
        assert_eq!(Course::new("", &[], &[]), None);
        assert_eq!(Course::new("", &[[53.0, -6.0]], &[]), None);
        assert_eq!(Course::new("", &[[53.0, -6.0], [53.0, -6.0]], &[]), None);
        assert_eq!(Course::new("", &[[53.0, -6.0], [f64::NAN, -6.0]], &[]), None);
        let long = Course::new(&"é".repeat(90), &[[53.0, -6.0], [53.01, -6.0]], &[]).unwrap();
        assert_eq!(long.name.len(), 126);
    }

    #[test]
    fn the_answers_of_the_watch() {
        assert_eq!(read(&answer(5, &[1, 300])), Some(Answer::Wanted { points: 300 }));
        assert_eq!(read(&answer(5, &[1])), Some(Answer::Wanted { points: 0 }));
        assert_eq!(read(&answer(5, &[0])), Some(Answer::Refused { offered: true }));
        assert_eq!(read(&answer(6, &[1])), Some(Answer::Stored));
        assert_eq!(read(&answer(6, &[0])), Some(Answer::Refused { offered: false }));
        assert_eq!((read(&answer(9, &[1])), read(&answer(5, &[])), read(&square().offer(1))), (None, None, None));
    }

    /// Against files of Gadgetbridge: a folder with `*.txt` (latitude, longitude, height) and `*.bin`.
    /// `COURSES=folder cargo test course -- --ignored`
    #[test]
    #[ignore = "needs files of the reference"]
    fn the_same_as_the_reference() {
        let mut seen = 0;
        for entry in std::fs::read_dir(std::env::var("COURSES").unwrap()).unwrap() {
            let path = entry.unwrap().path();
            if path.extension().is_none_or(|kind| kind != "txt") {
                continue;
            }
            let text = std::fs::read_to_string(&path).unwrap();
            let spots: Vec<Spot> = text
                .lines()
                .map(|line| line.split(' ').map(|word| word.parse().unwrap()).collect::<Vec<f64>>())
                .map(|numbers| Spot { lat: numbers[0], lon: numbers[1], high: numbers[2] })
                .collect();
            let mut course = Course::of("Hill".into(), spots);
            // The reference counts every bump, and by mistake begins anew after every step the other way
            let sum = |sign: f64| {
                let mut total = 0.0;
                let steps = course.spots.windows(2).map(|pair| (pair[1].high - pair[0].high) * sign);
                let up = |step: f64| step > 0.0 || sign < 0.0 && step == 0.0;
                std::iter::once(0.0).chain(steps).map(|step| { total = if up(step) { total + step } else { 0.0 }; total }).collect::<Vec<_>>()
            };
            (course.up, course.down) = (sum(1.0), sum(-1.0));
            let (ours, theirs) = (course.file(200, "0123456789"), std::fs::read(path.with_extension("bin")).unwrap());
            let wrong: Vec<usize> = (0..ours.len().min(theirs.len())).filter(|&at| ours[at] != theirs[at]).collect();
            println!("{path:?}: {} and {} bytes, {} points, {} differ {:?}", ours.len(), theirs.len(), course.thin(200).len(), wrong.len(), &wrong[..wrong.len().min(12)]);
            assert!(ours.len() == theirs.len() && wrong.is_empty());
            seen += 1;
        }
        assert!(seen > 0);
    }
}
