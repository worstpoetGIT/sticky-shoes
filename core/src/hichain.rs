//! The HiChain handshake: four JSON messages in which phone and watch prove they hold the same key.
//!
//! It runs twice on a first pairing. `Authenticate` starts from the PIN and yields a permanent key.
//! `Bind` starts from that key and yields the session key; later connections only need `Bind`.
//! This module does no Bluetooth: feed it the watch's replies and send what it returns.

use serde_json::{Map, Value, json};

use crate::crypto::{self, CryptoError};
use crate::link::SUCCESS;
use crate::tlv::Tlv;

const GROUP_ID: &str = "7B0BC0CBCE474F6C238D9661C63400B797B166EA7849B3A370FC73A9A236E989";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Operation {
    Authenticate = 1,
    Bind = 2,
}

#[derive(Debug, PartialEq, Eq)]
pub enum HiChainError {
    /// The watch forgot this phone, usually because it was paired with another app since. Pair again.
    PairingReplaced,
    /// The watch answered with an error code
    Watch(String),
    /// The reply is missing something or arrived out of order
    Unexpected(&'static str),
    /// The watch could not prove it holds the key: wrong PIN or stale saved key
    BadProof,
    Crypto,
}

impl From<CryptoError> for HiChainError {
    fn from(_: CryptoError) -> Self {
        HiChainError::Crypto
    }
}

/// Fresh random values for one handshake. Passed in so that tests can fix them.
pub struct Randomness {
    pub request_id: u64,
    pub seed: [u8; 32],
    pub salt: [u8; 16],
    pub challenge: [u8; 16],
    pub nonce_three: [u8; 12],
    pub nonce_four: [u8; 12],
}

impl Randomness {
    pub fn new(request_id: u64) -> Result<Self, CryptoError> {
        Ok(Randomness {
            request_id,
            seed: crypto::random()?,
            salt: crypto::random()?,
            challenge: crypto::random()?,
            nonce_three: crypto::random()?,
            nonce_four: crypto::random()?,
        })
    }
}

#[derive(Debug, PartialEq, Eq)]
pub enum Next {
    Send(Tlv),
    /// The permanent key after `Authenticate`, the session key after `Bind`
    Done(Vec<u8>),
}

#[derive(Debug, Clone, Copy)]
enum State {
    AwaitToken,
    AwaitMac,
    AwaitKey,
    AwaitEnd,
    Finished,
}

pub struct HiChain {
    operation: Operation,
    key: Vec<u8>,
    device_id: String,
    random: Randomness,
    state: State,
    psk: [u8; 32],
    iso_key: [u8; 32],
    session_salt: Vec<u8>,
    permanent_key: Option<Vec<u8>>,
}

/// The key `Authenticate` starts from.
pub fn key_from_pin(pin: &[u8]) -> [u8; 32] {
    crypto::sha256(hex(pin).as_bytes())
}

impl HiChain {
    pub fn new(operation: Operation, key: &[u8], device_id: &str, random: Randomness) -> Self {
        HiChain {
            operation,
            key: key.to_vec(),
            device_id: device_id.to_string(),
            random,
            state: State::AwaitToken,
            psk: [0; 32],
            iso_key: [0; 32],
            session_salt: Vec::new(),
            permanent_key: None,
        }
    }

    pub fn start(&self) -> Tlv {
        let mut payload = json!({
            "isoSalt": hex(&self.random.salt),
            "peerAuthId": hex(self.device_id.as_bytes()),
            "operationCode": self.operation as u8,
            "seed": hex(&self.random.seed),
            "peerUserType": 0,
        });
        if self.operation == Operation::Bind {
            payload["pkgName"] = json!("com.huawei.devicegroupmanage");
            payload["serviceType"] = json!(GROUP_ID);
            payload["keyLength"] = json!(32);
        }
        self.message(1, payload, self.operation == Operation::Bind)
    }

    /// Takes the watch's reply (already decoded into TLV) and says what to do next.
    pub fn receive(&mut self, reply: &Tlv) -> Result<Next, HiChainError> {
        let state = std::mem::replace(&mut self.state, State::Finished);
        if reply.int(0x7F).is_some_and(|code| code != SUCCESS) {
            return Err(HiChainError::Watch(format!("{:#x}", reply.int(0x7F).unwrap_or(0))));
        }
        let kind = reply.value(0x04).and_then(|value| value.first());
        if matches!(state, State::AwaitEnd) {
            return match kind {
                Some(&0) | None => Err(HiChainError::Unexpected("the watch did not end the handshake")),
                Some(_) => Ok(Next::Done(match self.permanent_key.take() {
                    Some(key) => key,
                    None => crypto::hkdf32(&self.iso_key, &self.session_salt, "hichain_return_key").to_vec(),
                })),
            };
        }
        if kind != Some(&0) {
            return Err(HiChainError::Unexpected("the handshake ended early"));
        }
        let payload = payload(reply.value(0x01).ok_or(HiChainError::Unexpected("no JSON"))?)?;
        match state {
            State::AwaitToken => self.check_token(&payload),
            State::AwaitMac => self.check_mac(&payload),
            State::AwaitKey => self.take_key(&payload),
            State::AwaitEnd | State::Finished => Err(HiChainError::Unexpected("reply after the end")),
        }
    }

    fn check_token(&mut self, payload: &Map<String, Value>) -> Result<Next, HiChainError> {
        let salt = field(payload, "isoSalt")?;
        let watch_id = field(payload, "peerAuthId")?;
        let token = field(payload, "token")?;
        let me = self.device_id.as_bytes();

        self.psk = crypto::hmac(&self.key, &self.random.seed);
        let watch_proof = [&salt[..], &self.random.salt, me, &watch_id].concat();
        if !crypto::hmac_matches(&self.psk, &watch_proof, &token) {
            return Err(HiChainError::BadProof);
        }
        self.session_salt = [&self.random.salt[..], &salt].concat();
        let proof = crypto::hmac(&self.psk, &[&self.random.salt[..], &salt, &watch_id, me].concat());

        self.state = State::AwaitMac;
        let payload = json!({ "peerAuthId": hex(me), "token": hex(&proof) });
        Ok(Next::Send(self.message(2, payload, self.operation == Operation::Bind)))
    }

    fn check_mac(&mut self, payload: &Map<String, Value>) -> Result<Next, HiChainError> {
        if !crypto::hmac_matches(&self.psk, &[0; 4], &field(payload, "returnCodeMac")?) {
            return Err(HiChainError::BadProof);
        }
        self.iso_key = crypto::hkdf32(&self.psk, &self.session_salt, "hichain_iso_session_key");
        if self.operation == Operation::Bind {
            return self.report();
        }
        let sealed = crypto::gcm_seal(
            &self.iso_key,
            &self.random.nonce_three,
            &self.random.challenge,
            b"hichain_iso_exchange",
        )?;
        self.state = State::AwaitKey;
        let payload = json!({ "nonce": hex(&self.random.nonce_three), "encData": hex(&sealed) });
        Ok(Next::Send(self.message(3, payload, false)))
    }

    fn take_key(&mut self, payload: &Map<String, Value>) -> Result<Next, HiChainError> {
        let key = crypto::gcm_open(
            &self.iso_key,
            &field(payload, "nonce")?,
            &field(payload, "encAuthToken")?,
            &self.random.challenge,
        )?;
        self.permanent_key = Some(key);
        self.report()
    }

    fn report(&mut self) -> Result<Next, HiChainError> {
        let sealed = crypto::gcm_seal(&self.iso_key, &self.random.nonce_four, &[0; 4], b"hichain_iso_result")?;
        let payload = json!({
            "nonce": hex(&self.random.nonce_four),
            "encResult": hex(&sealed),
            "operationCode": self.operation as u8,
        });
        self.state = State::AwaitEnd;
        // Binding skips step 3, yet this message keeps number 3
        let number = if self.operation == Operation::Authenticate { 4 } else { 3 };
        Ok(Next::Send(self.message(number, payload, false)))
    }

    /// Key order matters: it mirrors what Huawei Health sends.
    fn message(&self, number: u8, payload: Value, device_level: bool) -> Tlv {
        let mut full = json!({ "version": { "minVersion": "1.0.0", "currentVersion": "2.0.16" } });
        if let (Some(full), Value::Object(fields)) = (full.as_object_mut(), payload) {
            full.extend(fields);
        }
        let number = if self.operation == Operation::Bind { number | 0x10 } else { number };
        let mut message = json!({
            "authForm": 0,
            "payload": full,
            "groupAndModuleVersion": "2.0.1",
            "message": number,
        });
        if self.operation == Operation::Authenticate {
            message["requestId"] = json!(self.random.request_id.to_string());
            message["groupId"] = json!(GROUP_ID);
            message["groupName"] = json!("health_group_name");
            message["groupOp"] = json!(2);
            message["groupType"] = json!(256);
            message["peerDeviceId"] = json!(self.device_id);
            message["connDeviceId"] = json!(self.device_id);
            message["appId"] = json!("com.huawei.health");
            message["ownerName"] = json!("");
        }
        if device_level {
            message["isDeviceLevel"] = json!(false);
        }
        Tlv::new()
            .with(0x01, message.to_string().into_bytes())
            .with(0x02, [self.operation as u8])
            .with(0x03, self.random.request_id.to_be_bytes())
    }
}

/// The `payload` object of a reply. The watch may add a NUL or other bytes after the JSON.
fn payload(raw: &[u8]) -> Result<Map<String, Value>, HiChainError> {
    let start = raw.iter().position(|&byte| byte == b'{').ok_or(HiChainError::Unexpected("no JSON"))?;
    let mut value = serde_json::Deserializer::from_slice(&raw[start..])
        .into_iter::<Value>()
        .next()
        .and_then(Result::ok)
        .ok_or(HiChainError::Unexpected("unreadable JSON"))?;
    if value.get("groupErrorMsg").is_some() {
        return Err(HiChainError::PairingReplaced);
    }
    let payload = match value.get_mut("payload").map(Value::take) {
        Some(Value::Object(payload)) => Some(payload),
        _ => None,
    };
    let code = value.get("errorCode").or_else(|| payload.as_ref()?.get("errorCode"));
    if let Some(code) = code {
        return Err(HiChainError::Watch(code.to_string()));
    }
    payload.ok_or(HiChainError::Unexpected("no payload"))
}

fn field(payload: &Map<String, Value>, name: &'static str) -> Result<Vec<u8>, HiChainError> {
    let text = payload.get(name).and_then(Value::as_str).ok_or(HiChainError::Unexpected(name))?;
    unhex(text).ok_or(HiChainError::Unexpected(name))
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02X}")).collect()
}

fn unhex(text: &str) -> Option<Vec<u8>> {
    if !text.len().is_multiple_of(2) || !text.bytes().all(|byte| byte.is_ascii_hexdigit()) {
        return None;
    }
    (0..text.len()).step_by(2).map(|at| u8::from_str_radix(&text[at..at + 2], 16).ok()).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const DEVICE: &str = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

    fn fixed() -> Randomness {
        Randomness {
            request_id: 7,
            seed: [1; 32],
            salt: [2; 16],
            challenge: [4; 16],
            nonce_three: [5; 12],
            nonce_four: [6; 12],
        }
    }

    fn reply(payload: Value) -> Tlv {
        let mut json = json!({ "payload": payload }).to_string().into_bytes();
        json.push(0);
        Tlv::new().with(0x04, [0]).with(0x01, json)
    }

    // Computed independently with Python's hmac and hashlib
    const WATCH_TOKEN: &str = "4ae919e3dbcf10c2a11e3d1daf5a3f1003ad781eb53917fe54d1eabe0d2d4aba";
    const PHONE_TOKEN: &str = "7bc857cce3e171e1b3125d32ce1ac05db79a87740fb2e961421e89b3c2356b5e";
    const RETURN_MAC: &str = "3e6d726b4cfbd9defd3fc0995f9bae6eeedb8e4d80f3565ab4a8ee4373f20e2e";
    const SESSION_KEY: &str = "3006e445a89b4c781c9fa1d5a718b2c453443012cf8c56996ee4796c02860748";

    fn token_reply(token: &str) -> Tlv {
        reply(json!({ "isoSalt": hex(&[3; 16]), "peerAuthId": hex(b"watch-id"), "token": token }))
    }

    #[test]
    fn binds_and_derives_the_reference_session_key() {
        let key: Vec<u8> = (0..32).collect();
        let mut chain = HiChain::new(Operation::Bind, &key, DEVICE, fixed());

        let Ok(Next::Send(second)) = chain.receive(&token_reply(WATCH_TOKEN)) else { panic!("step 2") };
        let sent = String::from_utf8(second.value(0x01).unwrap().to_vec()).unwrap();
        assert!(sent.contains(&PHONE_TOKEN.to_uppercase()), "{sent}");
        assert!(sent.starts_with(r#"{"authForm":0,"payload":{"version":"#), "{sent}");

        assert!(matches!(chain.receive(&reply(json!({ "returnCodeMac": RETURN_MAC }))), Ok(Next::Send(_))));
        let done = chain.receive(&Tlv::new().with(0x04, [1]));
        assert_eq!(done, Ok(Next::Done(unhex(SESSION_KEY).unwrap())));
    }

    #[test]
    fn authenticating_returns_the_key_the_watch_sends() {
        let key: Vec<u8> = (0..32).collect();
        let mut chain = HiChain::new(Operation::Authenticate, &key, DEVICE, fixed());
        chain.receive(&token_reply(WATCH_TOKEN)).unwrap();
        chain.receive(&reply(json!({ "returnCodeMac": RETURN_MAC }))).unwrap();

        let sealed = crypto::gcm_seal(&chain.iso_key, &[8; 12], b"permanent-key", &[4; 16]).unwrap();
        let third = reply(json!({ "nonce": hex(&[8; 12]), "encAuthToken": hex(&sealed) }));
        assert!(matches!(chain.receive(&third), Ok(Next::Send(_))));
        assert_eq!(chain.receive(&Tlv::new().with(0x04, [1])), Ok(Next::Done(b"permanent-key".to_vec())));
    }

    #[test]
    fn refuses_a_watch_that_does_not_hold_the_key() {
        let mut chain = HiChain::new(Operation::Bind, &[0; 32], DEVICE, fixed());
        assert_eq!(chain.receive(&token_reply(WATCH_TOKEN)), Err(HiChainError::BadProof));
        // and stays dead afterwards
        assert!(chain.receive(&token_reply(WATCH_TOKEN)).is_err());
    }

    #[test]
    fn reports_a_replaced_pairing() {
        let mut chain = HiChain::new(Operation::Bind, &[0; 32], DEVICE, fixed());
        let reply = Tlv::new().with(0x04, [0]).with(0x01, br#"{"groupErrorMsg":1}"#.to_vec());
        assert_eq!(chain.receive(&reply), Err(HiChainError::PairingReplaced));
    }
}
