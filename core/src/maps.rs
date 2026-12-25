//! Offline maps on the watch: which ones it has, bringing one, and removing one.
//!
//! The watch's map app is spoken to over service 0x34, with a type byte and tags. A map itself is uploaded like an app
//! (service 0x28) under its number. Known from Gadgetbridge (AGPL-3.0).

use crate::{apps::Upload, tlv::Tlv, water_app};

const PHONE_SIDE: &[u8] = b"hw.unitedevice.mapkit";
const PHONE_PRINT: &[u8] = b"UniteDeviceManagement";
const WATCH_SIDE: &[u8] = b"in.huawei.mapkit";
const WATCH_PRINT: &[u8] = b"SystemApp";

const FRIENDLY: u8 = 2;
const LIST: u8 = 3;
const OFFER: u8 = 4;
const REMOVE: u8 = 5;
const FRIENDLY_ASKED: u8 = 7;
const FILE_TYPE: u8 = 7;
const HEADER: usize = 0x440;

/// Huawei's numbers are all below 2^60. Ours are above, so that they never replace one of theirs.
pub const OURS: u64 = 1 << 60;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct OnWatch {
    pub id: u64,
    pub version: u32,
}

/// `country`: two letters. Some borders are drawn differently for each.
fn message(sequence: u16, kind: u8, body: Tlv) -> Tlv {
    Tlv::new()
        .with(0x01, [water_app::DATA])
        .with(0x02, sequence.to_be_bytes())
        .with(0x03, PHONE_SIDE)
        .with(0x04, WATCH_SIDE)
        .with(0x05, PHONE_PRINT)
        .with(0x06, WATCH_PRINT)
        .with(0x07, [&[kind], &body.serialize()[..]].concat())
}

pub fn list(sequence: u16) -> Tlv {
    message(sequence, LIST, Tlv::new().with(0x13, u32::from(sequence).to_be_bytes()))
}

pub fn friendly(sequence: u16, country: &str) -> Tlv {
    message(sequence, FRIENDLY, Tlv::new().with(0x02, country.as_bytes()).with(0x14, []).with(0x13, u32::from(sequence).to_be_bytes()))
}

pub fn offer(sequence: u16, country: &str, size: usize, there: bool) -> Tlv {
    let megabytes = size.div_ceil(1 << 20).min(usize::from(u16::MAX)) as u16;
    let body = Tlv::new()
        .with(0x02, country.as_bytes())
        .with(0x14, [])
        .with(0x0D, megabytes.to_be_bytes())
        .with(0x0A, [0]) // streets, and not heights or the whole world
        .with(0x0E, [u8::from(there)])
        .with(0x13, u32::from(sequence).to_be_bytes())
        .with(0x16, [0]);
    message(sequence, OFFER, body)
}

pub fn remove(sequence: u16, id: u64) -> Tlv {
    let one = Tlv::new().with(0x09, id.to_be_bytes()).with(0x0A, [0]).with(0x0B, [4]);
    let body = Tlv::new()
        .with(0x04, [1])
        .with(0x05, [0])
        .with(0x06, 1u32.to_be_bytes())
        .with(0x13, u32::from(sequence).to_be_bytes())
        .with(0x90, Tlv::new().with(0x91, one.serialize()).serialize());
    message(sequence, REMOVE, body)
}

pub fn file_request(id: u64, size: usize) -> Tlv {
    Tlv::new()
        .with(0x01, format!("{id}.bin"))
        .with(0x02, (size as u32).to_be_bytes())
        .with(0x03, [FILE_TYPE])
        .with(0x08, PHONE_SIDE)
        .with(0x09, WATCH_SIDE)
        .with(0x0A, [])
        .with(0x0B, PHONE_PRINT)
        .with(0x0C, WATCH_PRINT)
}

/// The version of a map file, `None` when it is no map
pub fn version(file: &Upload) -> Option<u32> {
    let head = file.beginning(HEADER);
    let number = |at: usize| Some(u32::from_le_bytes(head.get(at..at + 4)?.try_into().ok()?));
    (head.len() == HEADER && head.starts_with(b"offvmp") && (number(10)? as usize) < file.size()).then(|| number(6))?
}

#[derive(Debug, PartialEq)]
pub enum Said {
    /// `all`: how many there are, this may be a part of them
    Maps { all: usize, maps: Vec<OnWatch> },
    /// 0 is yes
    Offered(u64),
    Removed(bool),
    /// It wants to hear the country again
    Country,
    Other,
}

/// `None`: it is not from the watch's map app
pub fn read(message: &Tlv) -> Option<Said> {
    if message.value(0x03) != Some(WATCH_SIDE) || message.int(0x01) != Some(u64::from(water_app::DATA)) {
        return None;
    }
    let (kind, body) = message.value(0x07)?.split_first()?;
    let body = Tlv::parse(body).ok()?;
    let inside = |outer: u8, inner: u8| -> Vec<Tlv> {
        let list = body.nested(outer).unwrap_or_default();
        list.items.iter().filter(|item| item.0 == inner).filter_map(|item| Tlv::parse(&item.1).ok()).collect()
    };
    Some(match *kind {
        LIST => {
            let one = |map: &Tlv| Some(OnWatch { id: map.int(0x09)?, version: map.int(0x0B).unwrap_or(0) as u32 });
            Said::Maps { all: body.int(0x06).unwrap_or(0) as usize, maps: inside(0x87, 0x88).iter().filter_map(one).collect() }
        }
        OFFER => Said::Offered(body.int(0x0C).unwrap_or(u64::MAX)),
        REMOVE => Said::Removed(inside(0x90, 0x91).iter().all(|map| map.int(0x12).unwrap_or(0) == 0)),
        FRIENDLY_ASKED => Said::Country,
        _ => Said::Other,
    })
}

pub fn why_not(code: u64) -> String {
    match code {
        1 => "There is not enough space on the watch. Remove a map first.".into(),
        2 => "The watch has this map already.".into(),
        3 => "The watch is using this map now. End the workout first.".into(),
        _ => format!("The watch does not want the map (code {code})."),
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;

    pub fn file() -> Vec<u8> {
        let mut file = [&b"offvmp"[..], &26_122_508u32.to_le_bytes(), &1100u32.to_le_bytes()].concat();
        file.resize(3500, 7);
        file
    }

    pub fn said(kind: u8, body: Tlv) -> Tlv {
        Tlv::new()
            .with(0x01, [water_app::DATA])
            .with(0x02, [0, 9])
            .with(0x03, WATCH_SIDE)
            .with(0x04, PHONE_SIDE)
            .with(0x07, [&[kind], &body.serialize()[..]].concat())
    }

    pub fn maps(all: &[OnWatch]) -> Tlv {
        let list = all.iter().fold(Tlv::new(), |list, map| {
            list.with(0x88, Tlv::new().with(0x09, map.id.to_be_bytes()).with(0x0B, map.version.to_be_bytes()).serialize())
        });
        said(LIST, Tlv::new().with(0x06, (all.len() as u32).to_be_bytes()).with(0x87, list.serialize()))
    }

    #[test]
    fn only_maps_are_maps() {
        assert_eq!(version(&Upload::new(file())), Some(26_122_508));
        assert_eq!(version(&Upload::new(b"offvmp".to_vec())), None);
        assert_eq!(version(&Upload::new(vec![0; 5000])), None);
    }

    #[test]
    fn the_words_of_the_watch() {
        let two = [OnWatch { id: OURS + 1, version: 5 }, OnWatch { id: 7, version: 6 }];
        assert_eq!(read(&maps(&two)), Some(Said::Maps { all: 2, maps: two.to_vec() }));
        assert_eq!(read(&maps(&[])), Some(Said::Maps { all: 0, maps: Vec::new() }));
        assert_eq!(read(&said(4, Tlv::new().with(0x0C, [1]))), Some(Said::Offered(1)));
        assert_eq!(read(&said(7, Tlv::new())), Some(Said::Country));
        assert_eq!(read(&list(1)), None);
    }

    #[test]
    fn a_file_on_disk_is_sent_like_one_in_memory() {
        let path = std::env::temp_dir().join(format!("sticky-map-{}", std::process::id()));
        std::fs::write(&path, file()).unwrap();
        let (mut disk, mut memory) = (Upload::open(path.to_str().unwrap()).unwrap(), Upload::new(file()));
        let asked = Tlv::new().with(0x01, [4]).with(0x02, 1000u32.to_be_bytes()).with(0x03, 9000u32.to_be_bytes());
        let terms = Tlv::new().with(0x01, [4]).with(0x05, [1, 44]);
        assert_eq!(disk.hash(&asked), memory.hash(&asked));
        assert_eq!(disk.consult(&terms), memory.consult(&terms));
        assert_eq!(disk.chunk(&asked), memory.chunk(&asked));
        assert_eq!(disk.chunk(&asked).unwrap().0.concat().len(), 2500 + 9 * 6);
        std::fs::remove_file(path).unwrap();
    }
}
