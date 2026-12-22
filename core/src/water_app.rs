//! Messages to and from our own app on the watch (service 0x34, "P2P").
//!
//! Both sides check the other's package and fingerprint. The watch app's fingerprint is its package and
//! the public key of its developer certificate. Ours is made up, and the same in the watch app's `bridge.js`.

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x34;
pub const MESSAGE: u8 = 0x01;

pub const PING: u8 = 1;
pub const DATA: u8 = 2;
const ANSWER: u8 = 3;
/// Codes of an answer: "it is here", and "received"
const PRESENT: u32 = 0xCD;
const RECEIVED: u32 = 0xCF;

const PHONE: &str = "com.stickyshoes.phone";
const PHONE_PRINT: &str = "CA612C488CBB19EE1601EAFFFE084ED6AC674AF264A861D9101CF1A3A191693E";
const WATCH: &str = "com.stickyshoes.water";
const WATCH_KEY: &str = "BLbgZOLsM9H1I+WT+HgJaPWc1oGezFhzY8Yi1ijtmzgQd/GTyeSHDmy5j5gfi4ut50C0y2jbMy0j5V0u4tv9Wtw=";

pub fn request(kind: u8, sequence: u16, data: &[u8]) -> Tlv {
    let request = Tlv::new()
        .with(0x01, [kind])
        .with(0x02, sequence.to_be_bytes())
        .with(0x03, PHONE.as_bytes())
        .with(0x04, WATCH.as_bytes());
    if kind != DATA {
        return request;
    }
    request.with(0x05, PHONE_PRINT.as_bytes()).with(0x06, format!("{WATCH}_{WATCH_KEY}").into_bytes()).with(0x07, data)
}

/// What the watch wants from us, and what to answer. `None` for an answer to something we asked.
pub fn answer(message: &Tlv) -> Option<Tlv> {
    let kind = message.int(0x01)? as u8;
    let code = match kind {
        PING => PRESENT,
        DATA => RECEIVED,
        _ => return None,
    };
    Some(
        Tlv::new()
            .with(0x01, [ANSWER])
            .with(0x02, message.value(0x02)?)
            .with(0x03, message.value(0x04)?)
            .with(0x04, message.value(0x03)?)
            .with(0x08, code.to_be_bytes()),
    )
}

/// Text sent by our watch app. Other apps on the watch use the same service.
pub fn text(message: &Tlv) -> Option<String> {
    let ours = message.value(0x03) == Some(WATCH.as_bytes());
    if !ours || message.int(0x01) != Some(u64::from(DATA)) {
        return None;
    }
    String::from_utf8(message.value(0x07)?.to_vec()).ok()
}
