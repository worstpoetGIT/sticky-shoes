//! The primitives the watch protocol needs. The algorithms come from RustCrypto, not from this project.

use aes_gcm::aead::consts::{U12, U16};
use aes_gcm::aead::{Aead, KeyInit, Payload};
use aes_gcm::aes::{Aes128, Aes256};
use aes_gcm::{AesGcm, Nonce};
use cbc::cipher::{BlockModeDecrypt, BlockModeEncrypt, KeyIvInit, block_padding::Pkcs7};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};

/// Deliberately vague: a failed decryption should not say why.
#[derive(Debug, PartialEq, Eq)]
pub struct CryptoError;

pub fn random<const N: usize>() -> Result<[u8; N], CryptoError> {
    let mut bytes = [0u8; N];
    getrandom::fill(&mut bytes).map_err(|_| CryptoError)?;
    Ok(bytes)
}

pub fn sha256(data: &[u8]) -> [u8; 32] {
    Sha256::digest(data).into()
}

/// Of something that comes in parts
pub fn sha256_of(parts: impl Iterator<Item = Vec<u8>>) -> [u8; 32] {
    parts.fold(Sha256::new(), |sum, part| sum.chain_update(part)).finalize().into()
}

fn mac(key: &[u8], message: &[u8]) -> Hmac<Sha256> {
    let mut mac = <Hmac<Sha256> as hmac::KeyInit>::new_from_slice(key).expect("HMAC takes any key length");
    mac.update(message);
    mac
}

pub fn hmac(key: &[u8], message: &[u8]) -> [u8; 32] {
    mac(key, message).finalize().into_bytes().into()
}

/// Constant-time comparison, for checking what the watch sent.
pub fn hmac_matches(key: &[u8], message: &[u8], expected: &[u8]) -> bool {
    mac(key, message).verify_slice(expected).is_ok()
}

pub fn hkdf32(input: &[u8], salt: &[u8], info: &str) -> [u8; 32] {
    let mut out = [0u8; 32];
    Hkdf::<Sha256>::new(Some(salt), input).expand(info.as_bytes(), &mut out).expect("32 bytes is a valid length");
    out
}

/// AES-128 or AES-256 by key length, with the 12- or 16-byte nonce the watch uses.
/// The 16-byte tag is appended to the ciphertext.
fn gcm(encrypt: bool, key: &[u8], nonce: &[u8], data: &[u8], aad: &[u8]) -> Result<Vec<u8>, CryptoError> {
    macro_rules! run {
        ($aes:ty, $size:ty) => {{
            let cipher = AesGcm::<$aes, $size>::new_from_slice(key).map_err(|_| CryptoError)?;
            let nonce = <&Nonce<$size>>::try_from(nonce).map_err(|_| CryptoError)?;
            let payload = Payload { msg: data, aad };
            if encrypt { cipher.encrypt(nonce, payload) } else { cipher.decrypt(nonce, payload) }
        }};
    }
    let result = match (key.len(), nonce.len()) {
        (16, 12) => run!(Aes128, U12),
        (16, 16) => run!(Aes128, U16),
        (32, 12) => run!(Aes256, U12),
        (32, 16) => run!(Aes256, U16),
        _ => return Err(CryptoError),
    };
    result.map_err(|_| CryptoError)
}

pub fn gcm_seal(key: &[u8], nonce: &[u8], plain: &[u8], aad: &[u8]) -> Result<Vec<u8>, CryptoError> {
    gcm(true, key, nonce, plain, aad)
}

pub fn gcm_open(key: &[u8], nonce: &[u8], sealed: &[u8], aad: &[u8]) -> Result<Vec<u8>, CryptoError> {
    gcm(false, key, nonce, sealed, aad)
}

/// AES-128-CBC with PKCS#7 padding.
pub fn cbc_encrypt(key: &[u8], iv: &[u8], plain: &[u8]) -> Result<Vec<u8>, CryptoError> {
    let cipher = cbc::Encryptor::<Aes128>::new_from_slices(key, iv).map_err(|_| CryptoError)?;
    let mut buffer = vec![0u8; plain.len() + 16];
    buffer[..plain.len()].copy_from_slice(plain);
    let sealed = cipher.encrypt_padded::<Pkcs7>(&mut buffer, plain.len()).map_err(|_| CryptoError)?;
    Ok(sealed.to_vec())
}

pub fn cbc_decrypt(key: &[u8], iv: &[u8], sealed: &[u8]) -> Result<Vec<u8>, CryptoError> {
    let cipher = cbc::Decryptor::<Aes128>::new_from_slices(key, iv).map_err(|_| CryptoError)?;
    let mut buffer = sealed.to_vec();
    let plain = cipher.decrypt_padded::<Pkcs7>(&mut buffer).map_err(|_| CryptoError)?;
    Ok(plain.to_vec())
}
