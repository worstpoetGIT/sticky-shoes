//! Finding the watch from the phone (service 0x37), and the phone from the watch (service 0x0B).
//! Known from Gadgetbridge (AGPL-3.0).

use crate::tlv::Tlv;

pub const PHONE: u8 = 0x0B;
/// The watch looks for the phone, or has stopped
pub const LOOKING: u8 = 0x01;
/// The phone was found
pub const FOUND: u8 = 0x02;

const PHONE_SIDE: &[u8] = b"hw.unitedevice.finddevice";
const WATCH_SIDE: &[u8] = b"findDevice";
const FIND: u32 = 900_100_002;
const STOP: u8 = 1;
const START: u8 = 2;

/// Lets the watch ring, or be quiet again
pub fn watch_request(ring: bool) -> Tlv {
    let action = if ring { START } else { STOP };
    let config = Tlv::new().with(0x05, FIND.to_be_bytes()).with(0x06, [action]);
    Tlv::new()
        .with(0x01, PHONE_SIDE)
        .with(0x02, WATCH_SIDE)
        .with(0x83, Tlv::new().with(0x84, config.serialize()).serialize())
}

pub fn is_about_the_watch(message: &Tlv) -> bool {
    message.value(0x01) == Some(WATCH_SIDE)
}

pub fn found() -> Tlv {
    Tlv::new().with(0x01, [2])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_watch_is_told_to_ring() {
        let request = watch_request(true);
        let config = request.nested(0x83).unwrap().nested(0x84).unwrap();
        assert_eq!((config.int(0x05), config.int(0x06), config.value(0x07)), (Some(900_100_002), Some(2), None));
        assert!(!is_about_the_watch(&request) && is_about_the_watch(&Tlv::new().with(0x01, *b"findDevice")));
    }
}
