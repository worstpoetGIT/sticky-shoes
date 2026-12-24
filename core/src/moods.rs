//! What the watch thinks of the wearer's mood. Newer watches measure it by themselves, and keep it in a "dictionary"
//! of their own. It is asked for like our watch app is spoken to (service 0x34), from the watch's file sync service.
//! The names and numbers are known from Gadgetbridge (AGPL-3.0), the meaning of the states from OpenWatch (AGPL-3.0).

use crate::{tlv::Tlv, water_app};

const PHONE_SIDE: &[u8] = b"hw.unitedevice.datadictionarysync";
const PHONE_PRINT: &[u8] = b"UniteDeviceManagement";
const WATCH_SIDE: &[u8] = b"hw.watch.health.filesync";
const WATCH_PRINT: &[u8] = b"SystemApp";

const MOODS: u32 = 500_031;
const STATE: u64 = 500_031_195;
const PLEASANT: u64 = 500_031_347;
const STIRRED: u64 = 500_031_842;

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Mood {
    /// Unix time in seconds
    pub time: u64,
    /// 1 unpleasant, 2 neutral, 3 pleasant
    pub state: u8,
    /// How pleasant, and how stirred up, both 0 to 100
    pub pleasant: Option<f64>,
    pub stirred: Option<f64>,
}

/// Times in milliseconds. The watch gives a part of the list, and is asked again from where that ends.
pub fn request(sequence: u16, from: u64, to: u64) -> Tlv {
    let wanted = Tlv::new()
        .with(0x01, [1])
        .with(0x02, &MOODS.to_be_bytes()[1..])
        .with(0x05, from.to_be_bytes())
        .with(0x06, to.to_be_bytes())
        .with(0x0D, [1]);
    Tlv::new()
        .with(0x01, [water_app::DATA])
        .with(0x02, sequence.to_be_bytes())
        .with(0x03, PHONE_SIDE)
        .with(0x04, WATCH_SIDE)
        .with(0x05, PHONE_PRINT)
        .with(0x06, WATCH_PRINT)
        .with(0x07, [&[1], &wanted.serialize()[..]].concat())
}

/// The moods in a message, and the last moment in it in milliseconds. `None`: it is about something else.
pub fn read(message: &Tlv) -> Option<(Vec<Mood>, Option<u64>)> {
    if message.value(0x03) != Some(WATCH_SIDE) || message.int(0x01) != Some(u64::from(water_app::DATA)) {
        return None;
    }
    let (1, list) = message.value(0x07)?.split_first()? else { return None };
    let list = Tlv::parse(list).ok()?;
    if list.int(0x02) != Some(u64::from(MOODS)) {
        return None;
    }
    let inside = |tlv: &Tlv, tag: u8| -> Vec<Tlv> {
        tlv.items.iter().filter(|item| item.0 == tag).filter_map(|item| Tlv::parse(&item.1).ok()).collect()
    };
    let entries: Vec<Tlv> = inside(&list, 0x83).iter().flat_map(|block| inside(block, 0x84)).collect();
    let last = entries.iter().flat_map(|entry| [0x05, 0x06, 0x0C].map(|tag| entry.int(tag).unwrap_or(0))).max();
    let moods = entries.iter().filter_map(|entry| {
        let values: Vec<Tlv> = inside(entry, 0x87).iter().flat_map(|group| inside(group, 0x88)).collect();
        let number = |id: u64| {
            let value = values.iter().find(|value| value.int(0x09) == Some(id))?.value(0x0A)?;
            let number = match value.len() {
                8 => f64::from_be_bytes(value.try_into().ok()?),
                4 => f64::from(f32::from_be_bytes(value.try_into().ok()?)),
                _ => return None,
            };
            (0.0..=100.0).contains(&number).then_some(number)
        };
        let state = number(STATE)? as u8;
        Some(Mood { time: entry.int(0x05)? / 1000, state, pleasant: number(PLEASANT), stirred: number(STIRRED) })
    });
    Some((moods.collect(), last))
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// The watch's answer with these: milliseconds, state, how stirred up
    pub fn answer(list: &[(u64, f64, f64)]) -> Tlv {
        let value = |id: u64, value: f64| {
            Tlv::new().with(0x09, (id as u32).to_be_bytes()).with(0x0A, value.to_be_bytes()).serialize()
        };
        let block = list.iter().fold(Tlv::new(), |block, &(time, state, stirred)| {
            let values = Tlv::new().with(0x88, value(STATE, state)).with(0x88, value(STIRRED, stirred));
            let entry = Tlv::new().with(0x05, time.to_be_bytes()).with(0x06, (time + 60_000).to_be_bytes());
            block.with(0x84, entry.with(0x87, values.serialize()).serialize())
        });
        let all = Tlv::new().with(0x01, [1]).with(0x02, &MOODS.to_be_bytes()[1..]).with(0x83, block.serialize());
        Tlv::new()
            .with(0x01, [water_app::DATA])
            .with(0x02, [0, 9])
            .with(0x03, WATCH_SIDE)
            .with(0x04, PHONE_SIDE)
            .with(0x07, [&[1], &all.serialize()[..]].concat())
    }

    #[test]
    fn moods_are_read_with_their_numbers() {
        let (moods, last) = read(&answer(&[(1_798_000_000_000, 2.0, 41.5), (1_798_001_800_000, 3.0, 120.0)])).unwrap();
        assert_eq!(moods[0], Mood { time: 1_798_000_000, state: 2, pleasant: None, stirred: Some(41.5) });
        assert_eq!((moods[1].state, moods[1].stirred, last), (3, None, Some(1_798_001_860_000)));
        assert_eq!(read(&answer(&[])), Some((Vec::new(), None)));
    }

    #[test]
    fn other_messages_are_left_alone() {
        assert_eq!(read(&request(1, 2, 3)), None);
        assert_eq!(read(&Tlv::new().with(0x01, [2]).with(0x03, WATCH_SIDE).with(0x07, [1, 0x02, 0x01, 0x05])), None);
    }

    #[test]
    fn the_question_is_as_known() {
        let request = request(5, 1, 2);
        assert_eq!(&request.value(0x07).unwrap()[..9], &[1, 0x01, 1, 1, 0x02, 3, 0x07, 0xA1, 0x3F]);
    }
}
