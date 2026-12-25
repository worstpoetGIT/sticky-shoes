//! The daily goals of the three rings, and steps (service 0x37, "data sync").
//!
//! The watch keeps one value per goal, with no weekday. It uses the same message to report a goal
//! changed on the watch itself.

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x37;
pub const CONFIG: u8 = 0x01;
const PHONE_SIDE: &[u8] = b"hw.sport.config";
const WATCH_SIDE: &[u8] = b"in.huawei.motion";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Goal {
    Steps,
    /// Kilocalories
    Move,
    /// Minutes
    Exercise,
    /// Hours
    Stand,
}

impl Goal {
    pub const ALL: [Goal; 4] = [Goal::Steps, Goal::Move, Goal::Exercise, Goal::Stand];

    fn id(self) -> u32 {
        match self {
            Goal::Steps => 900_200_006,
            Goal::Move => 900_200_007,
            Goal::Exercise => 900_200_008,
            Goal::Stand => 900_200_009,
        }
    }

    pub fn name(self) -> &'static str {
        match self {
            Goal::Steps => "steps",
            Goal::Move => "move",
            Goal::Exercise => "exercise",
            Goal::Stand => "stand",
        }
    }

    /// The watch counts calories, everyone else kilocalories
    fn scale(self) -> u32 {
        if self == Goal::Move { 1000 } else { 1 }
    }

    /// Zero means "not set" in the app, and must never reach the watch.
    pub fn accepts(self, value: u32) -> bool {
        let most = match self {
            Goal::Steps => 100_000,
            Goal::Move => 10_000,
            Goal::Exercise => 24 * 60,
            Goal::Stand => 24,
        };
        (1..=most).contains(&value)
    }
}

/// Whether the watch tells when a goal is reached
const REACHED: u32 = 900_200_011;

pub fn request(goal: Goal, value: u32, now: u32) -> Tlv {
    config(goal.id(), value * goal.scale(), now)
}

pub fn alert_request(on: bool, now: u32) -> Tlv {
    config(REACHED, on.into(), now)
}

fn config(id: u32, value: u32, now: u32) -> Tlv {
    let data = Tlv::new().with(0x01, now.to_be_bytes()).with(0x02, value.to_be_bytes());
    let config = Tlv::new().with(0x05, id.to_be_bytes()).with(0x06, [1]).with(0x07, data.serialize());
    Tlv::new()
        .with(0x01, PHONE_SIDE)
        .with(0x02, WATCH_SIDE)
        .with(0x83, Tlv::new().with(0x84, config.serialize()).serialize())
}

/// Whether a data sync message is about goals at all: watch faces, ECG and more share the command.
pub fn is_about_goals(message: &Tlv) -> bool {
    message.value(0x01) == Some(WATCH_SIDE)
}

/// Goals named in a message from the watch, with their values.
pub fn read(message: &Tlv) -> Vec<(Goal, u64)> {
    let goal = |id| Goal::ALL.into_iter().find(|goal| u64::from(goal.id()) == id);
    values(message).into_iter().filter_map(|(id, value)| goal(id).map(|goal| (goal, value / u64::from(goal.scale())))).collect()
}

/// Whether it tells when a goal is reached. `None`: the message is not about that.
pub fn read_alert(message: &Tlv) -> Option<bool> {
    values(message).into_iter().find(|(id, _)| *id == u64::from(REACHED)).map(|(_, value)| value != 0)
}

fn values(message: &Tlv) -> Vec<(u64, u64)> {
    let Some(list) = message.nested(0x83) else { return Vec::new() };
    list.items
        .iter()
        .filter(|item| item.0 == 0x84)
        .filter_map(|(_, value)| {
            let config = Tlv::parse(value).ok()?;
            Some((config.int(0x05)?, config.nested(0x07)?.int(0x02)?))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_move_goal_is_sent_in_calories() {
        let bytes = request(Goal::Move, 600, 1).serialize();
        let expected: Vec<u8> = [
            &[0x01, 15][..],
            b"hw.sport.config",
            &[0x02, 16],
            b"in.huawei.motion",
            &[0x83, 25, 0x84, 23, 0x05, 4, 0x35, 0xA7, 0xF6, 0x47, 0x06, 1, 1, 0x07, 12],
            &[0x01, 4, 0, 0, 0, 1, 0x02, 4, 0x00, 0x09, 0x27, 0xC0],
        ]
        .concat();
        assert_eq!(bytes, expected);
    }

    #[test]
    fn reads_back_what_it_writes() {
        for goal in Goal::ALL {
            assert_eq!((read(&request(goal, 12, 1)), read_alert(&request(goal, 12, 1))), (vec![(goal, 12)], None));
        }
        for on in [true, false] {
            let message = alert_request(on, 1);
            assert_eq!((read(&message), read_alert(&message)), (vec![], Some(on)));
        }
    }

    #[test]
    fn zero_and_nonsense_are_refused() {
        assert!(!Goal::Move.accepts(0));
        assert!(!Goal::Stand.accepts(25));
        assert!(Goal::Move.accepts(600));
    }
}
