//! Health data stored on the watch (service 0x07): today's totals and per-minute samples.

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x07;
pub const PERSON: u8 = 0x02;
pub const TOTALS: u8 = 0x03;
pub const SAMPLE_COUNT: u8 = 0x0A;
pub const SAMPLES: u8 = 0x0B;

#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct Totals {
    pub steps: u64,
    pub calories: u64,
    /// Metres
    pub distance: u64,
}

/// One minute of data. A field the watch did not record stays `None`: missing is not zero.
#[derive(Debug, Default, Clone, Copy, PartialEq, Eq)]
pub struct Sample {
    /// Unix time in seconds
    pub time: u64,
    pub steps: Option<u16>,
    pub calories: Option<u16>,
    pub distance: Option<u16>,
    pub heart_rate: Option<u8>,
    pub spo2: Option<u8>,
    pub resting_heart_rate: Option<u8>,
}

/// Who wears the watch. It works out metres from steps with the height, and calories with all of it.
/// Without this it goes on with values of its own.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Person {
    /// Centimetres
    pub height: u8,
    /// Kilos
    pub weight: u8,
    pub age: u8,
    /// The year. The day is not asked for, so the watch gets the first of January.
    pub born: u16,
    pub female: bool,
}

/// 06 and 07 are the lengths of a step, walking and running, as Gadgetbridge works them out
pub fn person_request(person: Person) -> Tlv {
    let step = |part: f32| (part * f32::from(person.height)).round() as u8;
    Tlv::new()
        .with(0x01, [person.height])
        .with(0x02, [person.weight])
        .with(0x03, [person.age])
        .with(0x04, (u32::from(person.born) << 16 | 0x0101).to_be_bytes())
        .with(0x05, [if person.female { 2 } else { 1 }])
        .with(0x06, [step(0.42)])
        .with(0x07, [step(0.83)])
}

pub fn totals_request() -> Tlv {
    Tlv::new().with(0x01, [])
}

pub fn count_request(start: u32, end: u32) -> Tlv {
    Tlv::new().with(0x81, []).with(0x03, start.to_be_bytes()).with(0x04, end.to_be_bytes())
}

pub fn samples_request(index: u16) -> Tlv {
    Tlv::new().with(0x81, Tlv::new().with(0x02, index.to_be_bytes()).serialize())
}

/// `81 { 83 { 05 steps, 06 calories, 07 distance } ... }`
pub fn totals(reply: &Tlv) -> Totals {
    let mut totals = Totals::default();
    let Some(container) = reply.nested(0x81) else { return totals };
    for (_, value) in container.items.iter().filter(|item| item.0 == 0x83) {
        let Ok(part) = Tlv::parse(value) else { continue };
        totals.steps += part.int(0x05).unwrap_or(0);
        totals.calories += part.int(0x06).unwrap_or(0);
        totals.distance += part.int(0x07).unwrap_or(0);
    }
    totals
}

pub fn count(reply: &Tlv) -> u64 {
    reply.nested(0x81).and_then(|container| container.int(0x02)).unwrap_or(0)
}

/// `81 { 02 index, 03 start time, 84 { 05 minute offset, 06 data } ... }`
pub fn samples(reply: &Tlv) -> Vec<Sample> {
    let Some(container) = reply.nested(0x81) else { return Vec::new() };
    let Some(start) = container.int(0x03) else { return Vec::new() };
    container
        .items
        .iter()
        .filter(|item| item.0 == 0x84)
        .filter_map(|(_, value)| {
            let entry = Tlv::parse(value).ok()?;
            let minute = entry.int(0x05).unwrap_or(0);
            sample(entry.value(0x06)?, start.checked_add(minute.checked_mul(60)?)?)
        })
        .collect()
}

/// A bitmap says which fields follow. Bits 0x20 and 0x40 are one byte, the other bits two.
/// Bit 0x80 announces a second bitmap of one-byte fields.
fn sample(data: &[u8], time: u64) -> Option<Sample> {
    let mut bytes = data.iter().copied();
    let first = bytes.next()?;
    let second = if first & 0x80 != 0 { bytes.next()? } else { 0 };
    let mut sample = Sample { time, ..Sample::default() };

    for bit in (0..7).map(|shift| 1u8 << shift).filter(|bit| first & bit != 0) {
        if bit == 0x20 || bit == 0x40 {
            let value = bytes.next()?;
            if bit == 0x40 {
                sample.heart_rate = Some(value);
            }
        } else {
            let value = u16::from_be_bytes([bytes.next()?, bytes.next()?]);
            match bit {
                0x02 => sample.steps = Some(value),
                0x04 => sample.calories = Some(value),
                0x08 => sample.distance = Some(value),
                _ => {}
            }
        }
    }
    for bit in (0..8).map(|shift| 1u8 << shift).filter(|bit| second & bit != 0) {
        let Some(value) = bytes.next() else { break };
        match bit {
            0x01 => sample.spo2 = Some(value),
            0x02 => sample.resting_heart_rate = Some(value),
            _ => {}
        }
    }
    Some(sample)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn says_who_wears_the_watch() {
        let person = Person { height: 180, weight: 80, age: 40, born: 1986, female: false };
        assert_eq!(person_request(person).serialize(), [1, 1, 180, 2, 1, 80, 3, 1, 40, 4, 4, 0x07, 0xC2, 1, 1, 5, 1, 1, 6, 1, 76, 7, 1, 149]);
    }

    #[test]
    fn adds_up_the_totals() {
        let part = |steps: u16| Tlv::new().with(0x05, steps.to_be_bytes()).with(0x07, [100]).serialize();
        let reply = Tlv::new().with(0x81, Tlv::new().with(0x83, part(4000)).with(0x83, part(110)).serialize());
        assert_eq!(totals(&reply), Totals { steps: 4110, calories: 0, distance: 200 });
    }

    #[test]
    fn reads_a_minute_with_both_bitmaps() {
        let data = [0x80 | 0x02 | 0x40, 0x01, 0x00, 0x65, 72, 98];
        let entry = Tlv::new().with(0x05, [2]).with(0x06, data).serialize();
        let reply = Tlv::new().with(0x81, Tlv::new().with(0x03, 1000u32.to_be_bytes()).with(0x84, entry).serialize());
        let expected = Sample { time: 1120, steps: Some(101), heart_rate: Some(72), spo2: Some(98), ..Sample::default() };
        assert_eq!(samples(&reply), vec![expected]);
    }

    #[test]
    fn a_cut_off_minute_is_dropped() {
        assert_eq!(sample(&[0x02, 0x00], 0), None);
    }
}
