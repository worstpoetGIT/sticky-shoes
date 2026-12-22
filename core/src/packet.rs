//! Framing: `5A | length | 00 | service | command | body | CRC16`.
//! Large bodies are split into slices that carry a slice type (1 first, 2 middle, 3 last) and a counter.

const MAGIC: u8 = 0x5A;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Packet {
    pub service: u8,
    pub command: u8,
    pub body: Vec<u8>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum FrameError {
    BadMagic(u8),
    BadLength(usize),
    BadChecksum,
}

/// CRC-16/XMODEM
pub fn crc16(data: &[u8]) -> u16 {
    data.iter().fold(0u16, |mut crc, &byte| {
        crc ^= u16::from(byte) << 8;
        for _ in 0..8 {
            crc = if crc & 0x8000 != 0 { (crc << 1) ^ 0x1021 } else { crc << 1 };
        }
        crc
    })
}

impl Packet {
    /// One unsliced frame. `body` must fit the 16-bit length field.
    pub fn serialize(&self) -> Vec<u8> {
        let length = (self.body.len() + 3) as u16;
        let mut bytes = vec![MAGIC];
        bytes.extend_from_slice(&length.to_be_bytes());
        bytes.extend_from_slice(&[0x00, self.service, self.command]);
        bytes.extend_from_slice(&self.body);
        let crc = crc16(&bytes);
        bytes.extend_from_slice(&crc.to_be_bytes());
        bytes
    }
}

/// Reassembles Bluetooth notification bytes into complete packets.
#[derive(Debug, Default)]
pub struct Reassembler {
    pending: Vec<u8>,
    slices: Vec<u8>,
}

impl Reassembler {
    pub fn feed(&mut self, data: &[u8]) -> Vec<Result<Packet, FrameError>> {
        self.pending.extend_from_slice(data);
        let mut results = Vec::new();

        while let Some(&first) = self.pending.first() {
            if first != MAGIC {
                results.push(Err(FrameError::BadMagic(first)));
                self.reset();
                break;
            }
            if self.pending.len() < 3 {
                break;
            }
            let length = usize::from(u16::from_be_bytes([self.pending[1], self.pending[2]]));
            if !(1..=0x7FFF).contains(&length) {
                results.push(Err(FrameError::BadLength(length)));
                self.reset();
                break;
            }
            if self.pending.len() < length + 5 {
                break;
            }
            let frame: Vec<u8> = self.pending.drain(..length + 5).collect();
            if let Some(result) = self.take(&frame, length) {
                results.push(result);
            }
        }
        results
    }

    fn reset(&mut self) {
        self.pending.clear();
        self.slices.clear();
    }

    /// `None` while a sliced packet is still incomplete.
    fn take(&mut self, frame: &[u8], length: usize) -> Option<Result<Packet, FrameError>> {
        let (signed, crc) = frame.split_at(length + 3);
        if crc16(signed).to_be_bytes() != crc {
            self.slices.clear();
            return Some(Err(FrameError::BadChecksum));
        }
        let slice = *signed.get(3)?;
        let header = if (1..=3).contains(&slice) { 5 } else { 4 };
        let Some(payload) = signed.get(header..) else {
            return Some(Err(FrameError::BadLength(length)));
        };
        let payload = if header == 5 {
            self.slices.extend_from_slice(payload);
            if slice != 3 {
                return None;
            }
            std::mem::take(&mut self.slices)
        } else {
            payload.to_vec()
        };
        Some(match payload.as_slice() {
            [service, command, body @ ..] => Ok(Packet { service: *service, command: *command, body: body.to_vec() }),
            _ => Err(FrameError::BadLength(payload.len())),
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn packet() -> Packet {
        Packet { service: 0x07, command: 0x03, body: vec![0x01, 0x00] }
    }

    #[test]
    fn crc_matches_the_standard_check_value() {
        assert_eq!(crc16(b"123456789"), 0x31C3);
    }

    #[test]
    fn reassembles_a_frame_that_arrives_in_pieces() {
        let bytes = packet().serialize();
        let mut reassembler = Reassembler::default();
        assert!(reassembler.feed(&bytes[..4]).is_empty());
        assert_eq!(reassembler.feed(&bytes[4..]), vec![Ok(packet())]);
    }

    #[test]
    fn joins_two_slices() {
        let slice = |kind: u8, counter: u8, payload: &[u8]| {
            let mut bytes = vec![MAGIC];
            bytes.extend_from_slice(&((payload.len() + 2) as u16).to_be_bytes());
            bytes.extend_from_slice(&[kind, counter]);
            bytes.extend_from_slice(payload);
            let crc = crc16(&bytes);
            bytes.extend_from_slice(&crc.to_be_bytes());
            bytes
        };
        let mut reassembler = Reassembler::default();
        assert!(reassembler.feed(&slice(1, 0, &[0x07, 0x03, 0x01])).is_empty());
        assert_eq!(reassembler.feed(&slice(3, 1, &[0x00])), vec![Ok(packet())]);
    }

    #[test]
    fn rejects_a_damaged_frame() {
        let mut bytes = packet().serialize();
        bytes[5] ^= 1;
        assert_eq!(Reassembler::default().feed(&bytes), vec![Err(FrameError::BadChecksum)]);
    }
}
