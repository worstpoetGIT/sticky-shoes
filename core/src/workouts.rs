//! Workouts started on the watch (service 0x17): what they add up to, not the route.

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x17;
pub const LIST: u8 = 0x07;
pub const TOTALS: u8 = 0x08;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Workout {
    pub start: u64,
    pub end: u64,
    /// The watch's own number for the kind of sport
    pub kind: Option<u64>,
    pub seconds: Option<u64>,
    pub calories: Option<u64>,
    /// Metres
    pub distance: Option<u64>,
}

pub fn list_request(from: u32, to: u32) -> Tlv {
    let window = Tlv::new().with(0x03, from.to_be_bytes()).with(0x04, to.to_be_bytes());
    Tlv::new().with(0x81, window.serialize())
}

/// `81 { 02 count, 85 { 06 number, 07 records } ... }`. Some watches end with an empty entry.
pub fn list(reply: &Tlv) -> Vec<u16> {
    let Some(container) = reply.nested(0x81) else { return Vec::new() };
    container
        .items
        .iter()
        .filter(|item| item.0 == 0x85)
        .filter_map(|(_, value)| {
            let entry = Tlv::parse(value).ok()?;
            let (number, records) = (entry.int(0x06)?, entry.int(0x07).unwrap_or(0));
            (number != 0 || records != 0).then_some(number as u16)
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
    (start > 0 && end >= start).then(|| Workout {
        start,
        end,
        kind: known(0x14),
        seconds: known(0x12),
        calories: known(0x06),
        distance: known(0x07),
    })
}
