//! Workouts started on the watch (service 0x17): what they add up to, the heart rate, and the route.

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x17;
pub const LIST: u8 = 0x07;
pub const TOTALS: u8 = 0x08;
pub const RECORDS: u8 = 0x0A;

/// Metres, of the ellipsoid the watch works with
const EARTH: f64 = 6_378_245.0;

#[derive(Debug, Default, Clone, PartialEq)]
pub struct Workout {
    pub start: u64,
    pub end: u64,
    /// The watch's own number for the kind of sport
    pub kind: Option<u64>,
    pub seconds: Option<u64>,
    pub calories: Option<u64>,
    /// Metres
    pub distance: Option<u64>,
    pub steps: Option<u64>,
    pub heart: Option<Heart>,
    /// Beats a minute, evenly over the time it lasted. Empty when the watch does not give them.
    pub beats: Vec<u8>,
    /// How hard it was for the body, the watch's own number
    pub load: Option<u64>,
    /// Minutes until the body has recovered from it
    pub recovery: Option<u64>,
    pub route: Vec<Point>,
    /// The watch has a route that could not be read this time
    pub route_missing: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Heart {
    pub low: u8,
    pub high: u8,
    /// Not known when the watch only gives the range
    pub average: Option<u8>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Point {
    pub time: i64,
    pub latitude: f64,
    pub longitude: f64,
    /// Metres. Some watches leave it out, some send nonsense.
    pub altitude: Option<i16>,
}

/// An entry of the list
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Entry {
    pub number: u16,
    pub records: u16,
    pub route: bool,
}

pub fn list_request(from: u32, to: u32) -> Tlv {
    let window = Tlv::new().with(0x03, from.to_be_bytes()).with(0x04, to.to_be_bytes());
    Tlv::new().with(0x81, window.serialize())
}

/// `81 { 02 count, 85 { 06 number, 07 records, 0E has a route } ... }`. Some watches end with an empty entry.
pub fn list(reply: &Tlv) -> Vec<Entry> {
    let Some(container) = reply.nested(0x81) else { return Vec::new() };
    container
        .items
        .iter()
        .filter(|item| item.0 == 0x85)
        .filter_map(|(_, value)| {
            let entry = Tlv::parse(value).ok()?;
            let (number, records) = (entry.int(0x06)? as u16, entry.int(0x07).unwrap_or(0) as u16);
            (number != 0 || records != 0).then(|| Entry { number, records, route: entry.int(0x0E) == Some(1) })
        })
        .collect()
}

pub fn totals_request(number: u16) -> Tlv {
    Tlv::new().with(0x81, Tlv::new().with(0x02, number.to_be_bytes()).serialize())
}

pub fn totals(reply: &Tlv) -> Option<Workout> {
    let all = reply.nested(0x81)?;
    let known = |tag| all.int(tag).filter(|&value| value < u64::from(u32::MAX));
    let (start, end) = (known(0x04)?, known(0x05)?);
    let heart = match all.value(0x0C) {
        Some(&[low, high]) if low > 0 && high >= low => Some(Heart { low, high, average: None }),
        _ => None,
    };
    (start > 0 && end >= start).then(|| Workout {
        start,
        end,
        kind: known(0x14),
        seconds: known(0x12),
        calories: known(0x06),
        distance: known(0x07),
        steps: known(0x08).filter(|steps| (1..200_000).contains(steps)),
        heart,
        load: known(0x0D).filter(|load| (1..=5000).contains(load)),
        recovery: known(0x11).filter(|minutes| (1..=7 * 24 * 60).contains(minutes)),
        ..Workout::default()
    })
}

pub fn records_request(number: u16, index: u16) -> Tlv {
    let record = Tlv::new().with(0x02, number.to_be_bytes()).with(0x03, index.to_be_bytes()).with(0x07, []);
    Tlv::new().with(0x81, record.serialize())
}

/// The heart rates of one record: `04` says how the rows of `05` look, and the heart rate comes first in a row.
pub fn beats(reply: &Tlv) -> Vec<u8> {
    let rows = || {
        let container = reply.nested(0x81)?;
        let header = container.value(0x04).filter(|header| header.len() == 14)?;
        let (length, has_heart) = (usize::from(header[11]), header[13] & 1 != 0);
        (length > 0 && has_heart)
            .then(|| container.value(0x05).unwrap_or_default().chunks_exact(length).map(|row| row[0]).collect())
    };
    let all: Vec<u8> = rows().unwrap_or_default();
    all.into_iter().filter(|beat| (30..=240).contains(beat)).collect()
}

pub fn heart(beats: &[u8]) -> Option<Heart> {
    let (low, high) = (*beats.iter().min()?, *beats.iter().max()?);
    let average = beats.iter().map(|&beat| usize::from(beat)).sum::<usize>() / beats.len();
    Some(Heart { low, high, average: Some(average as u8) })
}

/// The file with the route: where it starts, then a step for every point. Little-endian, unlike the rest.
pub fn route(file: &[u8]) -> Vec<Point> {
    read_route(file).unwrap_or_default()
}

fn read_route(file: &[u8]) -> Option<Vec<Point>> {
    let double = |at: usize| Some(f64::from_le_bytes(file.get(at..at + 8)?.try_into().ok()?));
    let has_altitude = file.get(32)? & 3 == 3;
    let mut time = i64::from(i32::from_le_bytes(file.get(33..37)?.try_into().ok()?));
    let (longitude, latitude) = (double(37)?.to_radians(), double(45)?.to_radians());
    let (steps, size) = if has_altitude { (file.get(70..)?, 19) } else { (file.get(62..)?, 15) };

    let (mut east, mut north) = (0.0, 0.0);
    let mut points = Vec::with_capacity(steps.len() / size);
    // What follows the last point is not a whole one
    for step in steps.chunks_exact(size) {
        let float = |at: usize| f64::from(f32::from_le_bytes([step[at], step[at + 1], step[at + 2], step[at + 3]]));
        time += i64::from(i16::from_le_bytes([step[0], step[1]]));
        east += float(4);
        north += float(8);
        let point = Point {
            time,
            // The first step is counted from the start, which is in radians here
            latitude: (north / EARTH + latitude).to_degrees(),
            longitude: (east / EARTH / latitude.cos() + longitude).to_degrees(),
            altitude: has_altitude.then(|| i16::from_le_bytes([step[15], step[16]])),
        };
        if !(point.latitude.abs() <= 90.0 && point.longitude.abs() <= 180.0) {
            return None;
        }
        points.push(point);
    }
    Some(points)
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// Two points: 100 m north, then 100 m east
    pub fn file() -> Vec<u8> {
        let mut file = vec![0; 32];
        file.push(3);
        file.extend(6000i32.to_le_bytes());
        for start in [-6.25f64, 53.35, 20.0] {
            file.extend(start.to_le_bytes());
        }
        file.resize(70, 0);
        for (east, north, altitude) in [(0f32, 100f32, 21i16), (100.0, 0.0, 24)] {
            file.extend(5i16.to_le_bytes());
            file.extend([0; 2]);
            file.extend(east.to_le_bytes());
            file.extend(north.to_le_bytes());
            file.extend([0; 3]);
            file.extend(altitude.to_le_bytes());
            file.extend([0; 2]);
        }
        file.extend([0; 3]);
        file
    }

    #[test]
    fn a_route_has_the_right_place_and_size() {
        let points = route(&file());
        assert_eq!(points.len(), 2);
        assert_eq!((points[0].time, points[1].time, points[1].altitude), (6005, 6010, Some(24)));
        assert!((points[0].latitude - 53.350_898).abs() < 1e-5, "{points:?}");
        assert!((points[1].longitude + 6.248_495).abs() < 1e-5, "{points:?}");
    }

    #[test]
    fn a_broken_route_is_no_route() {
        assert_eq!(route(&[]), []);
        assert_eq!(route(&file()[..60]), []);
        let mut nonsense = file();
        nonsense[37..45].copy_from_slice(&f64::NAN.to_le_bytes());
        assert_eq!(route(&nonsense), []);
    }

    /// Rows of heart rate and speed
    pub fn record(beats: &[u8]) -> Tlv {
        let rows: Vec<u8> = beats.iter().flat_map(|&beat| [beat, 0, 30]).collect();
        let header = [0, 2, 0, 0, 0, 0, 0x17, 0x70, 5, 0, beats.len() as u8, 3, 0, 3];
        Tlv::new().with(0x81, Tlv::new().with(0x04, header).with(0x05, rows).serialize())
    }

    #[test]
    fn the_range_leaves_out_moments_without_a_pulse() {
        let found = beats(&record(&[0, 96, 171, 255, 120]));
        assert_eq!(heart(&found), Some(Heart { low: 96, high: 171, average: Some(129) }));
        assert_eq!(heart(&beats(&Tlv::new())), None);
    }
}
