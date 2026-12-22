//! Files the watch keeps, read block by block (service 0x2C). Sleep and routes come this way.

use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x2C;
pub const OPEN: u8 = 0x01;
pub const INFO: u8 = 0x03;
pub const ASK_BLOCK: u8 = 0x04;
pub const BLOCK: u8 = 0x05;
pub const DONE: u8 = 0x06;

const SEQUENCE_DATA: u8 = 0x16;
const ROUTE: u8 = 0x11;
/// The time between heartbeats, and the stress worked out from it
pub const RHYTHM: u8 = 0x10;
/// Far more than a month of sleep or a day of walking
const LARGEST: u64 = 4 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct File {
    pub id: u8,
    pub size: usize,
    pub block: usize,
    /// Some watches refuse an encrypted request for a block
    pub plain: bool,
    /// Seconds to wait for the next piece
    pub patience: u64,
}

pub fn open_request(kind: u32, from: u32, to: u32) -> Tlv {
    Tlv::new()
        .with(0x01, *b"sequence_data")
        .with(0x02, [SEQUENCE_DATA])
        .with(0x05, from.to_be_bytes())
        .with(0x06, to.to_be_bytes())
        .with(0x0C, kind.to_be_bytes())
}

pub fn open_route_request(workout: u16) -> Tlv {
    Tlv::new()
        .with(0x01, format!("{workout}_gps.bin"))
        .with(0x02, [ROUTE])
        .with(0x05, [0; 4])
        .with(0x06, [0; 4])
}

/// The file's number and size. A size of 0xFFFFFFFF is how the watch says it has nothing.
pub fn opened(reply: &Tlv) -> Option<(u8, usize)> {
    let size = reply.int(0x04).filter(|&size| size <= LARGEST)?;
    Some((*reply.value(0x03)?.first()?, size as usize))
}

pub fn info_request(id: u8) -> Tlv {
    Tlv::new().with(0x01, [id]).with(0x02, []).with(0x03, []).with(0x04, []).with(0x05, [])
}

pub fn info(id: u8, size: usize, reply: &Tlv) -> Option<File> {
    Some(File {
        id,
        size,
        block: reply.int(0x04).filter(|&block| block > 0)?.min(LARGEST) as usize,
        plain: reply.int(0x05) == Some(1),
        patience: reply.int(0x02).unwrap_or(0).clamp(8, 30),
    })
}

/// Only sequence data has a kind
pub fn block_request(file: &File, kind: Option<u32>, at: usize) -> Tlv {
    let size = file.block.min(file.size - at);
    let request = Tlv::new()
        .with(0x01, [file.id])
        .with(0x02, (at as u32).to_be_bytes())
        .with(0x03, (size as u32).to_be_bytes());
    match kind {
        Some(kind) => request.with(0x04, kind.to_be_bytes()),
        None => request,
    }
}

/// `file number, offset (4 bytes), unknown, data`: not a tag list, unlike everything else
pub fn piece(body: &[u8]) -> Option<(u8, &[u8])> {
    Some((*body.first()?, body.get(6..)?))
}

pub fn done_request(id: u8) -> Tlv {
    Tlv::new().with(0x01, [id]).with(0x02, [0x01])
}
