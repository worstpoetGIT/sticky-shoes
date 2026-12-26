//! Nights of sleep, from the watch's "sequence data" file.

use crate::{dictionary::Entry, tlv::Tlv};

/// The kind of file to ask for
pub const DETAILS: u32 = 700_013;

const FELL_ASLEEP: u64 = 700_013_686;
const WENT_TO_BED: u64 = 700_013_298;
const WOKE_UP: u64 = 700_013_156;
const VALID: u64 = 700_013_786;
const SCORE: u64 = 700_013_245;
const HEART: u64 = 700_013_580;
const OXYGEN: u64 = 700_013_468;
const BREATHS: u64 = 700_013_886;
const HRV: u64 = 700_013_878;
/// From where to where a value usually is for the wearer, as the watch learned it
const HEART_RANGE: (u64, u64) = (700_013_722, 700_013_841);
const OXYGEN_RANGE: (u64, u64) = (700_013_633, 700_013_227);
const BREATHS_RANGE: (u64, u64) = (700_013_839, 700_013_225);
const HRV_RANGE: (u64, u64) = (700_013_305, 700_013_355);

/// Interruptions in the breathing, from the watch's dictionary
pub const BREATHING: u64 = 500_002_847;

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Night {
    /// Unix times in seconds
    pub start: u64,
    pub end: u64,
    /// Kind and minutes: 1 light, 2 REM, 3 deep, 4 awake, 5 nap
    pub stages: Vec<(u8, u32)>,
    pub score: Option<u64>,
    pub heart: Option<u64>,
    pub oxygen: Option<u64>,
    pub breaths: Option<u64>,
    pub hrv: Option<u64>,
    pub heart_range: Option<(u64, u64)>,
    pub oxygen_range: Option<(u64, u64)>,
    pub breaths_range: Option<(u64, u64)>,
    pub hrv_range: Option<(u64, u64)>,
}

/// Unix times in seconds, and the watch's level, 1 to 4. What each of them means is not known for certain.
pub fn breathing(entries: &[Entry]) -> Vec<(u64, u8)> {
    let level = |entry: &Entry| entry.number(BREATHING).filter(|level| [1.0, 2.0, 3.0, 4.0].contains(level));
    entries.iter().filter_map(|entry| Some((entry.time, level(entry)? as u8))).collect()
}

struct Reader<'a>(&'a [u8]);

impl<'a> Reader<'a> {
    fn take(&mut self, count: usize) -> Option<&'a [u8]> {
        let (taken, rest) = self.0.split_at_checked(count)?;
        self.0 = rest;
        Some(taken)
    }

    fn number(&mut self, bytes: usize) -> Option<u64> {
        Some(self.take(bytes)?.iter().fold(0, |sum, &byte| sum << 8 | u64::from(byte)))
    }
}

/// Every night in the file. What comes after a damaged part is dropped.
pub fn nights(file: &[u8]) -> Vec<Night> {
    let mut rest = Reader(file);
    // Size, kind, type and version, then 20 unknown bytes
    if rest.take(32).is_none() {
        return Vec::new();
    }
    std::iter::from_fn(|| night(&mut rest)).flatten().collect()
}

/// The outer `None` ends the file, the inner one is a night without anything usable.
fn night(rest: &mut Reader) -> Option<Option<Night>> {
    let (start, end) = (rest.number(4)?, rest.number(4)?);
    let (version, summary_kind) = (rest.number(1)?, rest.number(1)?);
    let (summary, details) = (rest.number(2)? as usize, rest.number(4)? as usize);
    rest.take(16)?;
    let summary = if version == 1 { rest.take(summary)? } else { &[] };
    let stages = stages(rest.take(details)?);

    let values = if summary_kind == 2 { values(summary) } else { Vec::new() };
    let value = |id: u64| values.iter().find(|item| item.0 == id).map(|item| item.1);
    let within = |id: u64, most: u64| value(id).filter(|number| (1..=most).contains(number));
    let range = |(low, high): (u64, u64), most: u64| {
        Some((within(low, most)?, within(high, most)?)).filter(|(low, high)| low < high)
    };
    // Without this mark the time in bed and the score are leftovers
    let valid = value(VALID).is_some_and(|number| number <= i32::MAX as u64);
    let moment = |id: u64| value(id).filter(|&time| time > 1_000_000_000);

    let start = moment(WENT_TO_BED).filter(|_| valid).or_else(|| moment(FELL_ASLEEP)).unwrap_or(start) / 60 * 60;
    let minutes: u64 = stages.iter().map(|stage| u64::from(stage.1)).sum();
    let end = if minutes > 0 { start + minutes * 60 } else { moment(WOKE_UP).unwrap_or(end) };
    let night = Night {
        start,
        end,
        stages,
        score: within(SCORE, 100).filter(|_| valid),
        heart: within(HEART, 254),
        oxygen: within(OXYGEN, 100),
        breaths: within(BREATHS, 80),
        hrv: within(HRV, 200),
        heart_range: range(HEART_RANGE, 254),
        oxygen_range: range(OXYGEN_RANGE, 100),
        breaths_range: range(BREATHS_RANGE, 80),
        hrv_range: range(HRV_RANGE, 300),
    };
    Some((night.start > 1_000_000_000 && night.end > night.start).then_some(night))
}

/// `{ { 03 id, 04 type, 05 value } ... }`, two containers deep. Texts are left out.
fn values(summary: &[u8]) -> Vec<(u64, u64)> {
    let containers = |bytes: &[u8]| -> Vec<Tlv> {
        let list = Tlv::parse(bytes).unwrap_or_default();
        list.items.iter().filter(|item| item.0 & 0x80 != 0).filter_map(|item| Tlv::parse(&item.1).ok()).collect()
    };
    containers(summary)
        .iter()
        .flat_map(|outer| containers(&outer.serialize()))
        .filter_map(|entry| {
            let value = entry.int(0x05)?;
            let value = match entry.int(0x04)? {
                1..=4 => value,
                6 => f64::from_bits(value) as u64,
                _ => return None,
            };
            Some((entry.int(0x03)?, value))
        })
        .collect()
}

/// Eight bytes each: seconds (little-endian, unlike the rest of the file), kind, three unknown
fn stages(details: &[u8]) -> Vec<(u8, u32)> {
    let (parts, _) = details.as_chunks::<8>();
    parts
        .iter()
        .filter_map(|part| {
            let minutes = u32::from_le_bytes([part[0], part[1], part[2], part[3]]) / 60;
            ((1..=1440).contains(&minutes) && part[4] != 0).then_some((part[4], minutes))
        })
        .collect()
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use crate::dictionary::{List, read, tests::answer};

    pub const BED: u32 = 1_798_000_020;

    fn entry(id: u64, kind: u8, value: &[u8]) -> Vec<u8> {
        Tlv::new().with(0x03, (id as u32).to_be_bytes()).with(0x04, [kind]).with(0x05, value).serialize()
    }

    /// A file with one night: 30 minutes light, 90 deep, 10 awake
    pub fn file() -> Vec<u8> {
        let list = Tlv::new()
            .with(0x82, entry(WENT_TO_BED, 1, &BED.to_be_bytes()))
            .with(0x82, entry(FELL_ASLEEP, 1, &(BED + 600).to_be_bytes()))
            .with(0x82, entry(VALID, 1, &[1]))
            .with(0x82, entry(SCORE, 1, &[82]))
            .with(0x82, entry(OXYGEN, 6, &96.5f64.to_be_bytes()))
            .with(0x82, entry(HRV_RANGE.0, 2, &[38]))
            .with(0x82, entry(HRV_RANGE.1, 2, &[70]))
            // Only one end of it, and one the wrong way round
            .with(0x82, entry(HEART_RANGE.0, 2, &[55]))
            .with(0x82, entry(BREATHS_RANGE.0, 6, &17f64.to_be_bytes()))
            .with(0x82, entry(BREATHS_RANGE.1, 6, &12f64.to_be_bytes()))
            .with(0x82, entry(HEART, 5, b"60"));
        let summary = Tlv::new().with(0x81, list.serialize()).serialize();
        let details: Vec<u8> = [(1800u32, 1u8), (5400, 3), (600, 4), (0, 1)]
            .iter()
            .flat_map(|(seconds, kind)| [&seconds.to_le_bytes()[..], &[*kind, 0, 0, 0]].concat())
            .collect();
        [
            &[0; 32][..],
            &BED.to_be_bytes(),
            &(BED + 7800).to_be_bytes(),
            &[1, 2],
            &(summary.len() as u16).to_be_bytes(),
            &(details.len() as u32).to_be_bytes(),
            &[0; 16],
            &summary,
            &details,
        ]
        .concat()
    }

    #[test]
    fn reads_a_night() {
        let start = u64::from(BED) / 60 * 60;
        let expected = Night {
            start,
            end: start + 130 * 60,
            stages: vec![(1, 30), (3, 90), (4, 10)],
            score: Some(82),
            oxygen: Some(96),
            hrv_range: Some((38, 70)),
            ..Night::default()
        };
        assert_eq!(nights(&file()), [expected]);
    }

    #[test]
    fn only_known_levels_of_breathing() {
        let day = 1_798_000_000_000;
        let entries = [
            (day, &[(BREATHING, 1.0)][..]),
            (day + 1000, &[(BREATHING, 0.0)]),
            (day + 2000, &[(BREATHING, 9.0)]),
            (day + 3000, &[(5, 2.0)]),
        ];
        let message = answer(List::Breathing, &entries);
        assert_eq!(breathing(&read(List::Breathing, &message).unwrap().0), [(1_798_000_000, 1)]);
    }

    #[test]
    fn a_cut_off_file_never_panics() {
        let file = file();
        for length in 0..file.len() {
            assert!(nights(&file[..length]).is_empty());
        }
    }
}
