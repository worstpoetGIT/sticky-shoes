//! Tag-length-value lists, the body format of almost every watch command.
//! Lengths are big-endian variable-length integers, 7 bits per byte.

#[derive(Debug, PartialEq, Eq)]
pub struct Malformed;

#[derive(Debug, Default, Clone, PartialEq, Eq)]
pub struct Tlv {
    pub items: Vec<(u8, Vec<u8>)>,
}

impl Tlv {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn with(mut self, tag: u8, value: impl Into<Vec<u8>>) -> Self {
        self.items.push((tag, value.into()));
        self
    }

    pub fn serialize(&self) -> Vec<u8> {
        let mut out = Vec::new();
        for (tag, value) in &self.items {
            out.push(*tag);
            encode_varint(value.len(), &mut out);
            out.extend_from_slice(value);
        }
        out
    }

    pub fn parse(bytes: &[u8]) -> Result<Self, Malformed> {
        let mut tlv = Self::new();
        let mut rest = bytes;
        while let Some((&tag, after_tag)) = rest.split_first() {
            // Encrypted payloads may end with one extra 0x00
            if after_tag.is_empty() && tag == 0 {
                break;
            }
            let (length, used) = decode_varint(after_tag).ok_or(Malformed)?;
            let value = after_tag[used..].get(..length).ok_or(Malformed)?;
            tlv.items.push((tag, value.to_vec()));
            rest = &after_tag[used + length..];
        }
        Ok(tlv)
    }

    pub fn value(&self, tag: u8) -> Option<&[u8]> {
        self.items.iter().find(|item| item.0 == tag).map(|item| item.1.as_slice())
    }

    pub fn int(&self, tag: u8) -> Option<u64> {
        let value = self.value(tag)?;
        if value.is_empty() || value.len() > 8 {
            return None;
        }
        Some(value.iter().fold(0, |sum, &byte| sum << 8 | u64::from(byte)))
    }

    /// A value that is itself a TLV list.
    pub fn nested(&self, tag: u8) -> Option<Tlv> {
        Tlv::parse(self.value(tag)?).ok()
    }
}

fn encode_varint(mut value: usize, out: &mut Vec<u8>) {
    let mut bytes = vec![(value & 0x7F) as u8];
    value >>= 7;
    while value != 0 {
        bytes.push((value & 0x7F) as u8 | 0x80);
        value >>= 7;
    }
    out.extend(bytes.iter().rev());
}

/// Returns the value and how many bytes it took.
fn decode_varint(bytes: &[u8]) -> Option<(usize, usize)> {
    let mut value = 0usize;
    for (index, &byte) in bytes.iter().enumerate() {
        value = value.checked_mul(128)? + usize::from(byte & 0x7F);
        if byte & 0x80 == 0 {
            return Some((value, index + 1));
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_with_a_long_value() {
        let tlv = Tlv::new().with(0x01, []).with(0x02, vec![7; 300]);
        let bytes = tlv.serialize();
        assert_eq!(&bytes[..5], &[0x01, 0x00, 0x02, 0x82, 0x2C]);
        assert_eq!(Tlv::parse(&bytes), Ok(tlv));
    }

    #[test]
    fn truncated_value_is_an_error() {
        assert_eq!(Tlv::parse(&[0x01, 0x05, 0x00]), Err(Malformed));
    }

    #[test]
    fn a_huge_length_does_not_overflow() {
        assert_eq!(Tlv::parse(&[0x01; 1].iter().copied().chain([0xFF; 20]).collect::<Vec<_>>()), Err(Malformed));
    }
}
