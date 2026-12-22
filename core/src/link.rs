//! Opening a connection (link parameters, security negotiation, PIN) and the encrypted body wrapper.

use crate::crypto::{self, CryptoError};
use crate::tlv::Tlv;

pub const SERVICE: u8 = 0x01;
pub const LINK_PARAMS: u8 = 0x01;
pub const HICHAIN: u8 = 0x28;
pub const PIN: u8 = 0x2C;
pub const NEGOTIATION: u8 = 0x33;

pub const SUCCESS: u64 = 0x186A0;

/// Key the watch wraps its PIN with, for auth version 1 (what the Fit 4 reports).
const PIN_KEY_V1: [u8; 16] =
    [0x70, 0xFB, 0x6C, 0x24, 0x03, 0x5F, 0xDB, 0x55, 0x2F, 0x38, 0x89, 0x8A, 0xEE, 0xDE, 0x3F, 0x69];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Link {
    pub slice_size: u64,
    pub auth_version: u8,
    pub support_type: u64,
    pub encrypt_method: u64,
}

impl Link {
    pub fn parse(reply: &Tlv) -> Self {
        Link {
            slice_size: reply.int(0x02).unwrap_or(0xF4),
            auth_version: reply.value(0x05).and_then(|value| value.get(1).copied()).unwrap_or(0),
            support_type: reply.int(0x07).unwrap_or(0),
            encrypt_method: reply.int(0x0C).unwrap_or(0),
        }
    }

    pub fn uses_gcm(&self) -> bool {
        self.encrypt_method == 1 || self.support_type == 4
    }
}

pub fn link_request() -> Tlv {
    Tlv::new().with(0x01, []).with(0x02, []).with(0x03, []).with(0x04, [])
}

pub fn negotiation_request(link: &Link, device_id: &str, phone_model: &str) -> Tlv {
    let mode = if link.support_type == 4 { 0x04 } else { 0x02 };
    let mut request = Tlv::new()
        .with(0x01, [mode])
        .with(0x02, [0x01])
        .with(0x05, device_id.as_bytes())
        .with(0x03, [0x01])
        .with(0x04, [0x00]);
    if mode == 0x04 {
        request = request.with(0x06, []).with(0x07, phone_model.as_bytes());
    }
    if link.encrypt_method == 1 {
        request = request.with(0x0D, [0x01]);
    }
    request
}

/// Whether the watch's answer asks for HiChain, the only pairing method ported so far.
pub fn wants_hichain(reply: &Tlv) -> bool {
    let first = |tag| reply.value(tag).and_then(|value| value.first().copied());
    let mut kind: i64 = -1;
    let mut password = -1;
    match first(0x01) {
        Some(0x01) => kind = SUCCESS as i64,
        Some(0x04) => password = 4,
        _ => {}
    }
    if let Some(byte) = first(0x02) {
        kind = i64::from(byte as i8);
        if password != -1 {
            kind ^= password;
        }
    }
    if let Some(byte) = first(0x7F) {
        kind = i64::from(byte as i8);
    }
    kind == SUCCESS as i64 || (kind ^ 0x01) == 0x04 || (kind ^ 0x02) == 0x04
}

pub fn decrypt_pin(reply: &Tlv, link: &Link) -> Result<Vec<u8>, CryptoError> {
    if link.auth_version != 1 {
        return Err(CryptoError);
    }
    let (Some(sealed), Some(iv)) = (reply.value(0x01), reply.value(0x02)) else { return Err(CryptoError) };
    if link.encrypt_method == 1 {
        crypto::gcm_open(&PIN_KEY_V1, iv, sealed, &[])
    } else {
        crypto::cbc_decrypt(&PIN_KEY_V1, iv, sealed)
    }
}

/// `7C=1, 7D=iv, 7E=ciphertext`
pub fn seal(body: &Tlv, key: &[u8], link: &Link) -> Result<Tlv, CryptoError> {
    seal_bytes(&body.serialize(), key, link)
}

pub fn seal_bytes(plain: &[u8], key: &[u8], link: &Link) -> Result<Tlv, CryptoError> {
    let iv = crypto::random::<16>()?;
    let sealed =
        if link.uses_gcm() { crypto::gcm_seal(key, &iv, plain, &[])? } else { crypto::cbc_encrypt(key, &iv, plain)? };
    Ok(Tlv::new().with(0x7C, [0x01]).with(0x7D, iv).with(0x7E, sealed))
}

/// Returns a body that was not encrypted unchanged.
pub fn open(body: Tlv, key: &[u8], link: &Link) -> Result<Tlv, CryptoError> {
    match open_bytes(&body, key, link)? {
        Some(plain) => Tlv::parse(&plain).map_err(|_| CryptoError),
        None => Ok(body),
    }
}

/// `None` when the body was not encrypted.
pub fn open_bytes(body: &Tlv, key: &[u8], link: &Link) -> Result<Option<Vec<u8>>, CryptoError> {
    let (Some(iv), Some(sealed)) = (body.value(0x7D), body.value(0x7E)) else { return Ok(None) };
    let plain =
        if link.uses_gcm() { crypto::gcm_open(key, iv, sealed, &[])? } else { crypto::cbc_decrypt(key, iv, sealed)? };
    Ok(Some(plain))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// What the Fit 4 reports: auth version 1, support type 4.
    fn fit4() -> Link {
        Link { slice_size: 0xF4, auth_version: 1, support_type: 4, encrypt_method: 0 }
    }

    #[test]
    fn sealed_body_opens_again_and_tampering_is_caught() {
        let body = Tlv::new().with(0x01, [1, 2, 3]);
        let sealed = seal(&body, &[9; 32], &fit4()).unwrap();
        assert_eq!(open(sealed.clone(), &[9; 32], &fit4()), Ok(body));
        let mut damaged = sealed;
        damaged.items[2].1[0] ^= 1;
        assert_eq!(open(damaged, &[9; 32], &fit4()), Err(CryptoError));
    }

    #[test]
    fn reads_the_pin() {
        let sealed = crypto::cbc_encrypt(&PIN_KEY_V1, &[5; 16], b"123456").unwrap();
        let reply = Tlv::new().with(0x01, sealed).with(0x02, [5; 16]);
        assert_eq!(decrypt_pin(&reply, &fit4()), Ok(b"123456".to_vec()));
    }

    #[test]
    fn recognises_the_hichain_request() {
        // The Fit 4 asked for type 6
        assert!(wants_hichain(&Tlv::new().with(0x02, [0x06])));
        assert!(!wants_hichain(&Tlv::new().with(0x02, [0x01])));
    }
}
