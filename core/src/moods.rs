//! What the watch thinks of the wearer's mood. Newer watches measure it by themselves, see `dictionary`.
//! The meaning of the states is known from OpenWatch (AGPL-3.0).

use crate::dictionary::Entry;

pub const STATE: u64 = 500_031_195;
const PLEASANT: u64 = 500_031_347;
pub const STIRRED: u64 = 500_031_842;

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

pub fn moods(entries: &[Entry]) -> Vec<Mood> {
    let mood = |entry: &Entry| {
        let number = |id: u64| entry.number(id).filter(|number| (0.0..=100.0).contains(number));
        Some(Mood { time: entry.time, state: number(STATE)? as u8, pleasant: number(PLEASANT), stirred: number(STIRRED) })
    };
    entries.iter().filter_map(mood).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::dictionary::{List, read, tests::answer};

    #[test]
    fn moods_are_read_with_their_numbers() {
        let message = answer(
            List::Moods,
            &[
                (1_798_000_000_000, &[(STATE, 2.0), (STIRRED, 41.5)]),
                (1_798_001_800_000, &[(STATE, 3.0), (STIRRED, 120.0)]),
                (1_798_003_600_000, &[(STIRRED, 10.0)]),
            ],
        );
        let moods = moods(&read(List::Moods, &message).unwrap().0);
        assert_eq!(moods[0], Mood { time: 1_798_000_000, state: 2, pleasant: None, stirred: Some(41.5) });
        assert_eq!((moods.len(), moods[1].state, moods[1].stirred), (2, 3, None));
    }
}
