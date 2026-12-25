//! The weather for the watch (service 0x0F), and where it is (service 0x18).
//!
//! The watch is asked what it can show, and gets only that: something wrong makes it show no weather at all.
//! Known from Gadgetbridge (AGPL-3.0).

use serde::Deserialize;

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x0F;
pub const NOW: u8 = 0x01;
pub const ABILITIES: u8 = 0x02;
/// The watch asks for it
pub const ASK: u8 = 0x04;
pub const UNIT: u8 = 0x05;
pub const MORE_ABILITIES: u8 = 0x06;
pub const FORECAST: u8 = 0x08;
pub const START: u8 = 0x09;
pub const SUN_ABILITIES: u8 = 0x0A;
/// Its other way to ask, as a code
pub const WANTED: u64 = 100_010;
/// The start is answered with "yes" or with this
pub const ALSO_YES: u64 = 100_003;

pub const POSITION_SERVICE: u8 = 0x18;
pub const POSITION: u8 = 0x07;

const DAY: i64 = 86_400;
const MOST_HOURS: usize = 24;
const MOST_DAYS: usize = 8;

/// Temperatures in degrees Celsius, times in seconds since 1970, `code` as the weather services of the world number it
#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct Weather {
    pub place: String,
    pub source: String,
    pub time: u32,
    pub code: u8,
    pub temperature: f64,
    pub feels: f64,
    /// Percent
    pub humidity: f64,
    /// Where it comes from, in degrees, and km/h
    pub wind_from: f64,
    pub wind: f64,
    pub uv: f64,
    pub hours: Vec<Hour>,
    /// Today first
    pub days: Vec<Day>,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct Hour {
    pub time: u32,
    pub code: u8,
    pub temperature: f64,
    /// Percent
    pub rain: f64,
    pub uv: f64,
}

#[derive(Debug, Clone, Deserialize, PartialEq)]
pub struct Day {
    pub code: u8,
    pub high: f64,
    pub low: f64,
    pub sunrise: i64,
    pub sunset: i64,
}

/// What the watch can show
#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub struct Abilities {
    pub first: u8,
    pub more: u16,
    pub sun: u32,
    pub uv: bool,
    pub hourly: bool,
}

impl Abilities {
    fn wind(self) -> bool {
        self.first & 0x02 != 0
    }
    fn range(self) -> bool {
        self.first & 0x08 != 0
    }
    fn place(self) -> bool {
        self.first & 0x10 != 0
    }
    fn temperature(self) -> bool {
        self.first & 0x20 != 0
    }
    fn unit(self) -> bool {
        self.first & 0x40 != 0
    }
    fn time(self) -> bool {
        self.more & 0x01 != 0
    }
    fn source(self) -> bool {
        self.more & 0x02 != 0
    }
    fn icon(self) -> bool {
        self.more & 0x04 != 0
    }
    fn sunrise(self) -> bool {
        self.sun & 0x01 != 0
    }
}

/// The watch's picture for a number of the World Meteorological Organization
fn icon(code: u8) -> u8 {
    match code {
        0 | 1 => 0x00,
        2 => 0x01,
        3 => 0x02,
        45 | 48 => 0x12,
        51 | 53 | 61 => 0x07,
        55 | 63 => 0x08,
        56 | 57 | 66 | 67 => 0x13,
        65 => 0x09,
        71 | 85 => 0x0E,
        73 => 0x0F,
        75 | 86 => 0x10,
        77 => 0x0D,
        80 | 81 => 0x03,
        82 => 0x0A,
        95 => 0x04,
        96 | 99 => 0x05,
        _ => 0x63,
    }
}

fn degrees(value: f64) -> [u8; 1] {
    (value.round().clamp(-100.0, 100.0) as i8).to_be_bytes()
}

fn percent(value: f64) -> [u8; 1] {
    [value.round().clamp(0.0, 100.0) as u8]
}

fn beaufort(kmh: f64) -> u8 {
    [1.0, 6.0, 12.0, 20.0, 29.0, 39.0, 50.0, 62.0, 75.0, 89.0, 103.0, 118.0].iter().filter(|&&from| kmh >= from).count() as u8
}

/// 1 north-east, 2 east, and so on to 8, north
fn direction(from: f64) -> u8 {
    match (from.rem_euclid(360.0) / 45.0).round() as u8 % 8 {
        0 => 8,
        other => other,
    }
}

pub fn start() -> Tlv {
    Tlv::new().with(0x01, [3])
}

pub fn unit() -> Tlv {
    Tlv::new().with(0x01, [0]) // Celsius
}

pub fn ask_abilities() -> Tlv {
    Tlv::new().with(0x01, [])
}

pub fn now(weather: &Weather, able: Abilities) -> Tlv {
    let mut look = Tlv::new();
    if able.icon() {
        look = look.with(0x02, [icon(weather.code)]);
    }
    if able.wind() {
        look = look.with(0x03, [direction(weather.wind_from), beaufort(weather.wind)]);
    }
    let mut all = Tlv::new();
    if !look.items.is_empty() {
        all = all.with(0x81, look.serialize());
    }
    if let Some(today) = weather.days.first().filter(|_| able.range()) {
        all = all.with(0x85, Tlv::new().with(0x06, degrees(today.low)).with(0x07, degrees(today.high)).serialize());
    }
    if able.place() {
        all = all.with(0x08, weather.place.as_bytes());
    }
    if able.temperature() {
        all = all.with(0x09, degrees(weather.temperature));
    }
    if able.unit() {
        all = all.with(0x0A, [0]);
    }
    if able.time() {
        all = all.with(0x0C, weather.time.to_be_bytes());
    }
    if able.source() {
        all = all.with(0x0E, weather.source.as_bytes());
    }
    if able.uv {
        all = all.with(0x0F, percent(weather.uv));
    }
    if able.hourly {
        all = all
            .with(0x10, percent(weather.humidity))
            .with(0x11, (weather.wind.round() as i32).to_be_bytes())
            .with(0x12, (weather.feels.round() as i32).to_be_bytes());
    }
    all
}

pub fn forecast(weather: &Weather, able: Abilities) -> Tlv {
    let hours = weather.hours.iter().take(MOST_HOURS).fold(Tlv::new(), |list, hour| {
        let mut one = Tlv::new().with(0x03, hour.time.to_be_bytes());
        if able.icon() {
            one = one.with(0x04, [icon(hour.code)]);
        }
        if able.range() || able.temperature() {
            one = one.with(0x05, degrees(hour.temperature));
        }
        if able.hourly {
            one = one.with(0x06, percent(hour.rain)).with(0x07, percent(hour.uv));
        }
        list.with(0x82, one.serialize())
    });
    let midnight = i64::from(weather.time) / DAY * DAY;
    let days = weather.days.iter().take(MOST_DAYS).enumerate().fold(Tlv::new(), |list, (at, day)| {
        let mut one = Tlv::new().with(0x12, (weather.time + at as u32 * DAY as u32).to_be_bytes());
        if able.icon() {
            one = one.with(0x13, [icon(day.code)]);
        }
        if able.range() {
            one = one.with(0x14, degrees(day.high)).with(0x15, degrees(day.low));
        }
        if able.sunrise() {
            // With a time outside of its day the watch shows nothing at all. It counts days in universal time.
            let from = midnight + at as i64 * DAY;
            for (tag, time) in [(0x16, day.sunrise), (0x17, day.sunset)] {
                if time > from && time <= from + DAY {
                    one = one.with(tag, (time as u32).to_be_bytes());
                }
            }
        }
        list.with(0x91, one.serialize())
    });
    let mut all = Tlv::new();
    for (tag, list) in [(0x81, hours), (0x90, days)] {
        if !list.items.is_empty() {
            all = all.with(tag, list.serialize());
        }
    }
    all
}

/// Roughly where it is, so that it finds the satellites sooner. Told as a day old: what the watch measured itself since
/// then counts for more.
pub fn position(latitude: f64, longitude: f64, now: u32) -> Option<Tlv> {
    let real = latitude.abs() <= 90.0 && longitude.abs() <= 180.0 && (latitude != 0.0 || longitude != 0.0);
    real.then(|| {
        Tlv::new()
            .with(0x01, now.saturating_sub(DAY as u32).to_be_bytes())
            .with(0x02, latitude.to_be_bytes())
            .with(0x03, longitude.to_be_bytes())
    })
}

#[cfg(test)]
pub mod tests {
    use super::*;

    pub const ALL: Abilities = Abilities { first: 0xFF, more: 7, sun: 3, uv: true, hourly: true };

    pub fn sample() -> Weather {
        let day = |at: i64| Day { code: 61, high: 14.6, low: -2.4, sunrise: 1_798_187_983 + at * DAY, sunset: 1_798_215_027 + at * DAY };
        Weather {
            place: "Dublin".into(),
            source: "Open-Meteo".into(),
            time: 1_798_200_000,
            code: 3,
            temperature: 13.7,
            feels: -1.4,
            humidity: 82.0,
            wind_from: 208.0,
            wind: 17.3,
            uv: 0.05,
            hours: (0..30).map(|at| Hour { time: 1_798_200_000 + at * 3600, code: 0, temperature: 9.0, rain: 20.0, uv: 1.0 }).collect(),
            days: (0..10).map(day).collect(),
        }
    }

    #[test]
    fn the_weather_now() {
        let now = now(&sample(), ALL);
        let look = now.nested(0x81).unwrap();
        // Overcast, from the south-west (5), Beaufort 3
        assert_eq!((look.value(0x02), look.value(0x03)), (Some(&[2][..]), Some(&[5, 3][..])));
        let range = now.nested(0x85).unwrap();
        assert_eq!((range.value(0x06), range.value(0x07), now.value(0x09)), (Some(&[0xFE][..]), Some(&[15][..]), Some(&[14][..])));
        assert_eq!((now.value(0x08), now.int(0x10), now.value(0x12)), (Some(&b"Dublin"[..]), Some(82), Some(&[255, 255, 255, 255][..])));
    }

    #[test]
    fn only_what_the_watch_can_show() {
        assert_eq!(super::now(&sample(), Abilities::default()), Tlv::new());
        let plain = forecast(&sample(), Abilities { first: 0x08, ..Abilities::default() }).nested(0x90).unwrap();
        assert_eq!(Tlv::parse(&plain.items[0].1).unwrap().items.iter().map(|item| item.0).collect::<Vec<_>>(), [0x12, 0x14, 0x15]);
    }

    #[test]
    fn the_sun_only_on_its_own_day() {
        let mut weather = sample();
        weather.days[1].sunrise -= DAY;
        let all = forecast(&weather, ALL);
        assert_eq!((all.nested(0x81).unwrap().items.len(), all.nested(0x90).unwrap().items.len()), (24, 8));
        let day = |at: usize| Tlv::parse(&all.nested(0x90).unwrap().items[at].1).unwrap();
        assert_eq!((day(0).int(0x16), day(0).int(0x17)), (Some(1_798_187_983), Some(1_798_215_027)));
        assert_eq!((day(1).int(0x16), day(1).int(0x17), day(1).int(0x12)), (None, Some(1_798_301_427), Some(1_798_286_400)));
    }

    #[test]
    fn wind_and_places() {
        assert_eq!([0.0, 22.0, 45.0, 180.0, 350.0, 360.0].map(direction), [8, 8, 1, 4, 8, 8]);
        assert_eq!([0.0, 5.9, 6.0, 118.0, 200.0].map(beaufort), [0, 1, 2, 12, 12]);
        assert!(position(0.0, 0.0, 9).is_none() && position(91.0, 0.0, 9).is_none());
        let place = position(53.35, -6.25, 1_798_200_000).unwrap();
        assert_eq!((place.int(0x01), place.value(0x02)), (Some(1_798_113_600), Some(&53.35f64.to_be_bytes()[..])));
    }
}
