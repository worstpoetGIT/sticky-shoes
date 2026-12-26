//! What newer watches measure by themselves and keep in a "dictionary": moods, and the breathing in one's sleep.
//! It is asked for like our watch app is spoken to (service 0x34), from the watch's file sync service.
//! The names and numbers are known from Gadgetbridge (AGPL-3.0).

use crate::{tlv::Tlv, water_app};

const PHONE_SIDE: &[u8] = b"hw.unitedevice.datadictionarysync";
const PHONE_PRINT: &[u8] = b"UniteDeviceManagement";
const WATCH_SIDE: &[u8] = b"hw.watch.health.filesync";
const WATCH_PRINT: &[u8] = b"SystemApp";

/// The lists, by their number
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum List {
    Moods = 500_031,
    Breathing = 500_002,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Entry {
    /// Unix time in seconds
    pub time: u64,
    values: Vec<(u64, f64)>,
}

impl Entry {
    pub fn number(&self, id: u64) -> Option<f64> {
        self.values.iter().find(|value| value.0 == id).map(|value| value.1)
    }
}

/// Times in milliseconds. The watch gives a part of the list, and is asked again from where that ends.
pub fn request(list: List, sequence: u16, from: u64, to: u64) -> Tlv {
    let wanted = Tlv::new()
        .with(0x01, [1])
        .with(0x02, &(list as u32).to_be_bytes()[1..])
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

/// What a message has of this list, and the last moment in it in milliseconds. `None`: it is about something else.
pub fn read(list: List, message: &Tlv) -> Option<(Vec<Entry>, Option<u64>)> {
    if message.value(0x03) != Some(WATCH_SIDE) || message.int(0x01) != Some(u64::from(water_app::DATA)) {
        return None;
    }
    let (1, answer) = message.value(0x07)?.split_first()? else { return None };
    let answer = Tlv::parse(answer).ok()?;
    if answer.int(0x02) != Some(list as u64) {
        return None;
    }
    let inside = |tlv: &Tlv, tag: u8| -> Vec<Tlv> {
        tlv.items.iter().filter(|item| item.0 == tag).filter_map(|item| Tlv::parse(&item.1).ok()).collect()
    };
    let all: Vec<Tlv> = inside(&answer, 0x83).iter().flat_map(|block| inside(block, 0x84)).collect();
    let last = all.iter().flat_map(|entry| [0x05, 0x06, 0x0C].map(|tag| entry.int(tag).unwrap_or(0))).max();
    let entries = all.iter().filter_map(|entry| {
        let all: Vec<Tlv> = inside(entry, 0x87).iter().flat_map(|group| inside(group, 0x88)).collect();
        let values = all.iter().filter_map(|value| {
            let bytes = value.value(0x0A)?;
            let number = match bytes.len() {
                8 => f64::from_be_bytes(bytes.try_into().ok()?),
                4 => f64::from(f32::from_be_bytes(bytes.try_into().ok()?)),
                _ => return None,
            };
            Some((value.int(0x09)?, number))
        });
        Some(Entry { time: entry.int(0x05)? / 1000, values: values.collect() })
    });
    Some((entries.collect(), last))
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// The watch's answer with these: milliseconds, and numbers by their id
    pub fn answer(list: List, entries: &[(u64, &[(u64, f64)])]) -> Tlv {
        let block = entries.iter().fold(Tlv::new(), |block, &(time, numbers)| {
            let values = numbers.iter().fold(Tlv::new(), |values, &(id, number)| {
                let value = Tlv::new().with(0x09, (id as u32).to_be_bytes()).with(0x0A, number.to_be_bytes());
                values.with(0x88, value.serialize())
            });
            let entry = Tlv::new().with(0x05, time.to_be_bytes()).with(0x06, (time + 60_000).to_be_bytes());
            block.with(0x84, entry.with(0x87, values.serialize()).serialize())
        });
        let all = Tlv::new().with(0x01, [1]).with(0x02, &(list as u32).to_be_bytes()[1..]).with(0x83, block.serialize());
        Tlv::new()
            .with(0x01, [water_app::DATA])
            .with(0x02, [0, 9])
            .with(0x03, WATCH_SIDE)
            .with(0x04, PHONE_SIDE)
            .with(0x07, [&[1], &all.serialize()[..]].concat())
    }

    #[test]
    fn a_list_is_only_read_as_itself() {
        let message = answer(List::Breathing, &[(1_798_000_000_000, &[(7, 2.0)])]);
        let (entries, last) = read(List::Breathing, &message).unwrap();
        assert_eq!((entries[0].time, entries[0].number(7), entries[0].number(8)), (1_798_000_000, Some(2.0), None));
        assert_eq!(last, Some(1_798_000_060_000));
        assert_eq!(read(List::Moods, &message), None);
        assert_eq!(read(List::Moods, &answer(List::Moods, &[])), Some((Vec::new(), None)));
    }

    #[test]
    fn other_messages_are_left_alone() {
        assert_eq!(read(List::Moods, &request(List::Moods, 1, 2, 3)), None);
        assert_eq!(read(List::Moods, &Tlv::new().with(0x01, [2]).with(0x03, WATCH_SIDE).with(0x07, [1, 0x02, 0x01, 0x05])), None);
    }

    #[test]
    fn the_question_is_as_known() {
        let start = |list| request(list, 5, 1, 2).value(0x07).unwrap()[..9].to_vec();
        assert_eq!(start(List::Moods), [1, 0x01, 1, 1, 0x02, 3, 0x07, 0xA1, 0x3F]);
        assert_eq!(start(List::Breathing), [1, 0x01, 1, 1, 0x02, 3, 0x07, 0xA1, 0x22]);
    }
}
