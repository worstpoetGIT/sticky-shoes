//! Stress scores, which the watch works out from the time between heartbeats, about every half hour.

use crate::files::RHYTHM;
use crate::tlv::Tlv;

/// The only version of the file anyone has seen
const VERSION: u16 = 3;
const HEADER: usize = 48;
const ENTRY: usize = 66;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Stress {
    /// When the measurement ended, Unix time in seconds
    pub time: u32,
    /// 1 to 99. Huawei calls it relaxed below 30, normal below 60, medium below 80 and high above.
    pub score: u8,
}

pub fn open_request(from: u32, to: u32) -> Tlv {
    Tlv::new()
        .with(0x01, *b"rrisqi_data.bin")
        .with(0x02, [RHYTHM])
        .with(0x05, from.to_be_bytes())
        .with(0x06, to.to_be_bytes())
}

/// `None` for a file that is not understood.
/// An entry is start, end and algorithm (4 bytes each), score, level, four flags, and twelve numbers behind the score.
pub fn scores(file: &[u8]) -> Option<Vec<Stress>> {
    if file.is_empty() {
        return Some(Vec::new());
    }
    if file.get(10..12)? != VERSION.to_be_bytes() {
        return None;
    }
    let number = |entry: &[u8; ENTRY], at: usize| u32::from_be_bytes([entry[at], entry[at + 1], entry[at + 2], entry[at + 3]]);
    let mut all: Vec<Stress> = file
        .get(HEADER..)?
        .as_chunks::<ENTRY>()
        .0
        .iter()
        .filter(|entry| number(entry, 0) > 0)
        .map(|entry| Stress { time: number(entry, 4), score: entry[12] })
        .filter(|one| one.time > 0 && (1..=100).contains(&one.score))
        .collect();
    all.sort_by_key(|one| one.time);
    Some(all)
}

#[cfg(test)]
pub mod tests {
    use super::*;

    /// Two measurements, the later one first, and one that failed
    pub fn file() -> Vec<u8> {
        let mut file = vec![0; HEADER];
        file[11] = 3;
        for (end, score) in [(9000u32, 64u8), (7200, 27), (9100, 0)] {
            file.extend((end - 60).to_be_bytes());
            file.extend(end.to_be_bytes());
            file.extend([0; 4]);
            file.push(score);
            file.extend([0; ENTRY - 13]);
        }
        file.extend([0; 5]);
        file
    }

    #[test]
    fn scores_come_in_order_and_failed_ones_are_left_out() {
        assert_eq!(scores(&file()), Some(vec![Stress { time: 7200, score: 27 }, Stress { time: 9000, score: 64 }]));
        assert_eq!(scores(&[]), Some(Vec::new()));
    }

    #[test]
    fn another_version_or_half_a_header_is_not_guessed_at() {
        let mut other = file();
        other[11] = 4;
        assert_eq!(scores(&other), None);
        assert_eq!(scores(&file()[..20]), None);
    }
}
