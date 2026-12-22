//! One connection to the watch, from the first packet to the day's data.
//!
//! No Bluetooth and no timers in here. The app writes the returned frames to the watch, passes every
//! notification to [`Session::receive`], and calls [`Session::timed_out`] if nothing arrives in time.

use std::collections::VecDeque;

use crate::crypto;
use crate::goals::{self, Goal};
use crate::health::{self, Sample, Totals};
use crate::hichain::{HiChain, HiChainError, Next, Operation, Randomness, key_from_pin};
use crate::link::{self, Link, SUCCESS};
use crate::packet::{Packet, Reassembler};
use crate::tlv::Tlv;

const SET_TIME: u8 = 0x05;
const SUPPORTED_COMMANDS: u8 = 0x03;
const PHONE_INFO: u8 = 0x10;
const ACCEPT_AGREEMENT: u8 = 0x30;
const EXPAND_CAPABILITY: u8 = 0x37;
const SETUP_STATUS: u8 = 0x3E;
const ACCOUNT_SERVICE: u8 = 0x1A;
const ACCOUNT: u8 = 0x05;
const ACCOUNT_SWITCH: u8 = 0x06;

/// The watch is told it is talking to an Android phone, as HuaSideload does.
const PHONE_MODEL: &str = "SM-S918B";

pub struct Config {
    /// 32 hex characters, made once per install and kept
    pub device_id: String,
    /// Huawei account ID the watch was set up with. Empty only for a watch never paired with Huawei Health:
    /// a wrong value can make the watch reset itself.
    pub account_id: String,
    pub watch_name: String,
    /// The permanent key from an earlier pairing
    pub saved_key: Option<Vec<u8>>,
    /// Unix time in seconds
    pub now: u64,
    /// Seconds east of UTC
    pub utc_offset: i32,
    /// Largest write the Bluetooth link accepts
    pub max_write: usize,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Failure {
    Frame,
    Crypto,
    /// The watch refused a request: what it was, and its code
    Rejected(&'static str, u64),
    NoAnswer(&'static str),
    UnsupportedPairing,
    PairingReplaced,
    WrongKey,
    Unexpected(String),
}

impl From<HiChainError> for Failure {
    fn from(error: HiChainError) -> Self {
        match error {
            HiChainError::PairingReplaced => Failure::PairingReplaced,
            HiChainError::BadProof => Failure::WrongKey,
            HiChainError::Crypto => Failure::Crypto,
            HiChainError::Watch(code) => Failure::Unexpected(format!("watch error {code}")),
            HiChainError::Unexpected(what) => Failure::Unexpected(what.to_string()),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Event {
    /// The watch may now be showing a confirmation to accept
    ConfirmOnWatch,
    /// Keep this in the Keychain and pass it back as `saved_key`
    SaveKey(Vec<u8>),
    Ready,
    /// `raw` is the whole reply, kept so that fields not understood yet can be studied
    Totals { totals: Totals, raw: Vec<u8> },
    Samples(Vec<Sample>),
    SyncDone,
    /// Whether the watch has the three rings, and its capability bits for the log
    Rings { supported: bool, capabilities: Vec<u8> },
    /// The watch's answer to a goal: `None` when it stayed silent
    GoalAnswered { goal: Goal, code: Option<u64> },
    GoalsDone,
    /// A goal the watch reported, for example after a change on the watch
    WatchGoal { goal: Goal, value: u64 },
    /// Anything else the watch said, decrypted, for the log
    Other { service: u8, command: u8, body: Vec<u8> },
    Failed(Failure),
}

#[derive(Debug, Default, PartialEq, Eq)]
pub struct Output {
    /// Write these to the watch, in order
    pub frames: Vec<Vec<u8>>,
    pub events: Vec<Event>,
    /// Seconds to wait for the next reply before calling `timed_out`
    pub timeout: Option<u64>,
}

#[derive(Default)]
struct Support {
    account: bool,
    agreements: bool,
    expand: bool,
    setup_status: bool,
    different_account: bool,
    rings: bool,
}

enum Stage {
    Link,
    Negotiate,
    Pin,
    Chain(Box<HiChain>, Operation),
    SetTime,
    Commands,
    Expand,
    Account,
    Agreements,
    SetupStatus,
    Ready,
    Totals { from: u32, to: u32 },
    Count,
    Samples { index: u64, count: u64, found: Vec<Sample> },
    Goal { sent: Goal, rest: VecDeque<(Goal, u32)> },
    Dead,
}

pub struct Session {
    config: Config,
    link: Option<Link>,
    session_key: Option<Vec<u8>>,
    /// A permanent key received now, saved only once binding with it has worked
    new_key: Option<Vec<u8>>,
    support: Support,
    stage: Stage,
    reassembler: Reassembler,
}

impl Session {
    pub fn start(config: Config) -> (Self, Output) {
        let mut session = Session {
            config,
            link: None,
            session_key: None,
            new_key: None,
            support: Support::default(),
            stage: Stage::Link,
            reassembler: Reassembler::default(),
        };
        let mut out = Output::default();
        if let Err(failure) = session.send(&mut out, link::SERVICE, link::LINK_PARAMS, link::link_request(), 10) {
            session.fail(&mut out, failure);
        }
        (session, out)
    }

    /// Ask for today's totals and the per-minute samples between two Unix times. Only once `Ready`.
    pub fn sync(&mut self, from: u32, to: u32) -> Output {
        let mut out = Output::default();
        if matches!(self.stage, Stage::Ready) {
            self.stage = Stage::Totals { from, to };
            if let Err(failure) = self.send(&mut out, health::SERVICE, health::TOTALS, health::totals_request(), 10) {
                self.fail(&mut out, failure);
            }
        }
        out
    }

    /// Set goals on the watch, one after the other. Only once `Ready`; values the watch must not get are skipped.
    pub fn send_goals(&mut self, wanted: &[(Goal, u32)], now: u64) -> Output {
        let mut out = Output::default();
        if matches!(self.stage, Stage::Ready) {
            self.config.now = now; // the watch may compare it with its own last change
            let rest = wanted.iter().copied().filter(|(goal, value)| goal.accepts(*value)).collect();
            if let Err(failure) = self.next_goal(&mut out, rest) {
                self.fail(&mut out, failure);
            }
        }
        out
    }

    pub fn receive(&mut self, bytes: &[u8]) -> Output {
        let mut out = Output::default();
        for result in self.reassembler.feed(bytes) {
            if matches!(self.stage, Stage::Dead) {
                break;
            }
            let handled = result.map_err(|_| Failure::Frame).and_then(|packet| self.handle(&packet, &mut out));
            if let Err(failure) = handled {
                self.fail(&mut out, failure);
            }
        }
        out
    }

    pub fn timed_out(&mut self) -> Output {
        let mut out = Output::default();
        // A silent goal is worth knowing about, but no reason to end the connection
        if let Stage::Goal { sent, rest } = &mut self.stage {
            let (goal, rest) = (*sent, std::mem::take(rest));
            out.events.push(Event::GoalAnswered { goal, code: None });
            if let Err(failure) = self.next_goal(&mut out, rest) {
                self.fail(&mut out, failure);
            }
            return out;
        }
        let result = match self.stage {
            Stage::Ready | Stage::Dead => Ok(()),
            // Some watches apply the setup status without ever answering
            Stage::SetupStatus => {
                self.ready(&mut out);
                Ok(())
            }
            _ => Err(Failure::NoAnswer(self.waiting_for())),
        };
        if let Err(failure) = result {
            self.fail(&mut out, failure);
        }
        out
    }

    fn fail(&mut self, out: &mut Output, failure: Failure) {
        self.stage = Stage::Dead;
        out.timeout = None;
        out.events.push(Event::Failed(failure));
    }

    fn waiting_for(&self) -> &'static str {
        match self.stage {
            Stage::Link => "link parameters",
            Stage::Negotiate => "security negotiation",
            Stage::Pin => "PIN",
            Stage::Chain(..) => "pairing",
            Stage::SetTime => "set time",
            Stage::Commands => "supported commands",
            Stage::Expand => "capabilities",
            Stage::Account => "account",
            Stage::Agreements => "agreements",
            Stage::SetupStatus => "setup status",
            Stage::Totals { .. } => "today's totals",
            Stage::Count | Stage::Samples { .. } => "health records",
            Stage::Goal { .. } => "goal",
            Stage::Ready | Stage::Dead => "nothing",
        }
    }

    fn expected(&self) -> Option<(u8, u8)> {
        Some(match self.stage {
            Stage::Link => (link::SERVICE, link::LINK_PARAMS),
            Stage::Negotiate => (link::SERVICE, link::NEGOTIATION),
            Stage::Pin => (link::SERVICE, link::PIN),
            Stage::Chain(..) => (link::SERVICE, link::HICHAIN),
            Stage::SetTime => (link::SERVICE, SET_TIME),
            Stage::Commands => (link::SERVICE, SUPPORTED_COMMANDS),
            Stage::Expand => (link::SERVICE, EXPAND_CAPABILITY),
            Stage::Account => (ACCOUNT_SERVICE, ACCOUNT),
            Stage::Agreements => (link::SERVICE, ACCEPT_AGREEMENT),
            Stage::SetupStatus => (link::SERVICE, SETUP_STATUS),
            Stage::Totals { .. } => (health::SERVICE, health::TOTALS),
            Stage::Count => (health::SERVICE, health::SAMPLE_COUNT),
            Stage::Samples { .. } => (health::SERVICE, health::SAMPLES),
            Stage::Goal { .. } => (goals::SERVICE, goals::CONFIG),
            Stage::Ready | Stage::Dead => return None,
        })
    }

    fn handle(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let asked = self.expected() == Some((packet.service, packet.command));
        let phone_info = (packet.service, packet.command) == (link::SERVICE, PHONE_INFO);
        if !asked && !phone_info {
            self.overheard(packet, out);
            return Ok(());
        }
        let body = self.open(packet)?;
        if phone_info {
            return self.answer_phone_info(&body, out);
        }
        if matches!(self.stage, Stage::Goal { .. }) && !goals::is_about_goals(&body) {
            self.overheard(packet, out); // another part of the watch using the same command
            return Ok(());
        }
        self.advance(body, out)
    }

    fn open(&self, packet: &Packet) -> Result<Tlv, Failure> {
        let body = Tlv::parse(&packet.body).map_err(|_| Failure::Frame)?;
        match (&self.session_key, &self.link) {
            (Some(key), Some(link)) => link::open(body, key, link).map_err(|_| Failure::Crypto),
            _ => Ok(body),
        }
    }

    /// The watch talks about many things nobody asked for. None of it may end the connection.
    fn overheard(&self, packet: &Packet, out: &mut Output) {
        let Ok(body) = self.open(packet) else { return };
        let goals = if packet.service == goals::SERVICE { goals::read(&body) } else { Vec::new() };
        if goals.is_empty() {
            let (service, command) = (packet.service, packet.command);
            out.events.push(Event::Other { service, command, body: body.serialize() });
        }
        out.events.extend(goals.into_iter().map(|(goal, value)| Event::WatchGoal { goal, value }));
    }

    fn advance(&mut self, reply: Tlv, out: &mut Output) -> Result<(), Failure> {
        let code = reply.int(0x7F).filter(|&code| code != SUCCESS);
        let stage = std::mem::replace(&mut self.stage, Stage::Dead);
        // HiChain reads its own error codes; the negotiation reply uses 0x7F for the pairing type
        if let Some(code) = code
            && !matches!(stage, Stage::Chain(..) | Stage::Negotiate | Stage::Goal { .. })
        {
            self.stage = stage;
            return Err(Failure::Rejected(self.waiting_for(), code));
        }
        match stage {
            Stage::Link => {
                let link = Link::parse(&reply);
                self.link = Some(link);
                self.stage = Stage::Negotiate;
                let request = link::negotiation_request(&link, &self.config.device_id, PHONE_MODEL);
                self.send(out, link::SERVICE, link::NEGOTIATION, request, 10)
            }
            Stage::Negotiate => {
                if !link::wants_hichain(&reply) {
                    return Err(Failure::UnsupportedPairing);
                }
                if let Some(key) = self.config.saved_key.clone() {
                    self.chain(out, Operation::Bind, &key)
                } else {
                    self.stage = Stage::Pin;
                    self.send(out, link::SERVICE, link::PIN, Tlv::new().with(0x01, []), 10)
                }
            }
            Stage::Pin => {
                let link = self.link.ok_or(Failure::Frame)?;
                let pin = link::decrypt_pin(&reply, &link).map_err(|_| Failure::Crypto)?;
                out.events.push(Event::ConfirmOnWatch);
                self.chain(out, Operation::Authenticate, &key_from_pin(&pin))
            }
            Stage::Chain(mut chain, operation) => match chain.receive(&reply)? {
                Next::Send(request) => {
                    self.stage = Stage::Chain(chain, operation);
                    self.send(out, link::SERVICE, link::HICHAIN, request, 10)
                }
                Next::Done(key) if operation == Operation::Authenticate => {
                    self.new_key = Some(key.clone());
                    self.chain(out, Operation::Bind, &key)
                }
                Next::Done(key) => {
                    self.session_key = Some(key);
                    if let Some(key) = self.new_key.take() {
                        out.events.push(Event::SaveKey(key));
                    }
                    self.stage = Stage::SetTime;
                    let request = time_request(self.config.now, self.config.utc_offset);
                    self.send(out, link::SERVICE, SET_TIME, request, 6)
                }
            },
            Stage::SetTime => {
                self.stage = Stage::Commands;
                self.send(out, link::SERVICE, SUPPORTED_COMMANDS, commands_request(), 10)
            }
            Stage::Commands => {
                self.support = read_commands(&reply);
                if self.support.expand {
                    self.stage = Stage::Expand;
                    self.send(out, link::SERVICE, EXPAND_CAPABILITY, Tlv::new().with(0x01, []), 10)
                } else {
                    self.send_account(out)
                }
            }
            Stage::Expand => {
                let bits = reply.value(0x01).unwrap_or_default();
                let has = |bit: usize| bits.get(bit / 8).is_some_and(|byte| byte & (1 << (bit % 8)) != 0);
                self.support.setup_status = has(109);
                self.support.different_account = has(0xAC);
                self.support.rings = has(154) || has(156);
                out.events.push(Event::Rings { supported: self.support.rings, capabilities: bits.to_vec() });
                self.send_account(out)
            }
            Stage::Account => self.send_agreements(out),
            Stage::Agreements => self.send_setup_status(out),
            Stage::SetupStatus => {
                self.ready(out);
                Ok(())
            }
            Stage::Totals { from, to } => {
                let totals = health::totals(&reply);
                out.events.push(Event::Totals { totals, raw: reply.serialize() });
                self.stage = Stage::Count;
                self.send(out, health::SERVICE, health::SAMPLE_COUNT, health::count_request(from, to), 10)
            }
            Stage::Count => self.next_samples(out, 0, health::count(&reply), Vec::new()),
            Stage::Samples { index, count, mut found } => {
                found.extend(health::samples(&reply));
                self.next_samples(out, index + 1, count, found)
            }
            Stage::Goal { sent, rest } => {
                let code = reply.int(0x7F).or(Some(SUCCESS));
                out.events.push(Event::GoalAnswered { goal: sent, code });
                out.events.extend(goals::read(&reply).into_iter().map(|(goal, value)| Event::WatchGoal { goal, value }));
                self.next_goal(out, rest)
            }
            Stage::Ready | Stage::Dead => Ok(()),
        }
    }

    fn next_goal(&mut self, out: &mut Output, mut rest: VecDeque<(Goal, u32)>) -> Result<(), Failure> {
        let Some((goal, value)) = rest.pop_front() else {
            self.stage = Stage::Ready;
            out.timeout = None;
            out.events.push(Event::GoalsDone);
            return Ok(());
        };
        self.stage = Stage::Goal { sent: goal, rest };
        let request = goals::request(goal, value, self.config.now as u32);
        self.send(out, goals::SERVICE, goals::CONFIG, request, 5)
    }

    fn chain(&mut self, out: &mut Output, operation: Operation, key: &[u8]) -> Result<(), Failure> {
        let random = Randomness::new(self.config.now * 1000).map_err(|_| Failure::Crypto)?;
        let chain = HiChain::new(operation, key, &self.config.device_id, random);
        let request = chain.start();
        self.stage = Stage::Chain(Box::new(chain), operation);
        // The first message of a new pairing waits for the wearer to accept on the watch
        let seconds = if operation == Operation::Authenticate { 60 } else { 10 };
        self.send(out, link::SERVICE, link::HICHAIN, request, seconds)
    }

    fn send_account(&mut self, out: &mut Output) -> Result<(), Failure> {
        if !self.support.account {
            return self.send_agreements(out);
        }
        let id = self.config.account_id.trim();
        let mut request = Tlv::new().with(0x01, if id.is_empty() { vec![0] } else { id.as_bytes().to_vec() });
        if self.support.different_account {
            request = request.with(0x03, [0x01]);
        }
        self.stage = Stage::Account;
        self.send(out, ACCOUNT_SERVICE, ACCOUNT, request, 6)
    }

    fn send_agreements(&mut self, out: &mut Output) -> Result<(), Failure> {
        if !self.support.agreements {
            return self.send_setup_status(out);
        }
        self.stage = Stage::Agreements;
        let request = agreements_request(self.config.now);
        self.send(out, link::SERVICE, ACCEPT_AGREEMENT, request, 6)
    }

    fn send_setup_status(&mut self, out: &mut Output) -> Result<(), Failure> {
        if !self.support.setup_status {
            self.ready(out);
            return Ok(());
        }
        self.stage = Stage::SetupStatus;
        let request =
            Tlv::new().with(0x01, [0x01]).with(0x02, self.config.watch_name.as_bytes()).with(0x03, [0x00]);
        self.send(out, link::SERVICE, SETUP_STATUS, request, 3)
    }

    fn ready(&mut self, out: &mut Output) {
        self.stage = Stage::Ready;
        out.timeout = None;
        out.events.push(Event::Ready);
    }

    fn next_samples(&mut self, out: &mut Output, index: u64, count: u64, found: Vec<Sample>) -> Result<(), Failure> {
        if index >= count.min(u64::from(u16::MAX)) {
            self.stage = Stage::Ready;
            out.timeout = None;
            out.events.push(Event::Samples(found));
            out.events.push(Event::SyncDone);
            return Ok(());
        }
        self.stage = Stage::Samples { index, count, found };
        self.send(out, health::SERVICE, health::SAMPLES, health::samples_request(index as u16), 10)
    }

    fn answer_phone_info(&mut self, request: &Tlv, out: &mut Output) -> Result<(), Failure> {
        // A lone success code is an acknowledgement, not a question
        if self.session_key.is_none() || (request.items.len() == 1 && request.int(0x7F) == Some(SUCCESS)) {
            return Ok(());
        }
        let mut answer = Tlv::new();
        for &(tag, _) in &request.items {
            answer = match tag {
                0x00 | 0x0F => answer,
                0x02 | 0x04 | 0x15 => answer.with(tag, []),
                0x08 => answer.with(tag, *b"14"),
                // Huawei Health 16.1.3.320
                0x11 => answer.with(tag, 1_600_103_320u32.to_be_bytes()),
                _ => answer.with(tag, [0x00]),
            };
        }
        // Sent on the side: the timeout of whatever we are waiting for stays as it is
        let waiting = out.timeout;
        self.send(out, link::SERVICE, PHONE_INFO, answer, 10)?;
        out.timeout = waiting;
        Ok(())
    }

    /// Encrypts once a session key exists. Pairing messages are never encrypted, and may be sliced.
    fn send(&mut self, out: &mut Output, service: u8, command: u8, body: Tlv, seconds: u64) -> Result<(), Failure> {
        let pairing = service == link::SERVICE && command == link::HICHAIN;
        let body = match (&self.session_key, &self.link) {
            (Some(key), Some(link)) if !pairing => link::seal(&body, key, link).map_err(|_| Failure::Crypto)?,
            _ => body,
        };
        let packet = Packet { service, command, body: body.serialize() };
        if pairing {
            let slice = self.link.map_or(0xF4, |link| link.slice_size as usize).min(self.config.max_write);
            out.frames.extend(packet.serialize_sliced(slice));
        } else {
            out.frames.push(packet.serialize());
        }
        out.timeout = Some(seconds);
        Ok(())
    }
}

/// Unix time, then the UTC offset as hours (plus 128 when negative) and minutes, as Java casts them.
fn time_request(now: u64, offset: i32) -> Tlv {
    let hours = if offset < 0 { -offset / 3600 + 128 } else { offset / 3600 };
    let minutes = offset / 60 % 60;
    Tlv::new().with(0x01, (now as u32).to_be_bytes()).with(0x02, [hours as u8, minutes as u8])
}

fn commands_request() -> Tlv {
    let query = Tlv::new()
        .with(0x02, [link::SERVICE])
        .with(0x03, [ACCEPT_AGREEMENT, EXPAND_CAPABILITY, SETUP_STATUS])
        .with(0x02, [ACCOUNT_SERVICE])
        .with(0x03, [ACCOUNT, ACCOUNT_SWITCH]);
    Tlv::new().with(0x81, query.serialize())
}

/// `81 { 02 service, 04 one flag per asked command } ...`
fn read_commands(reply: &Tlv) -> Support {
    let mut support = Support::default();
    let Some(container) = reply.nested(0x81) else { return support };
    let mut service = None;
    for (tag, value) in &container.items {
        let flag = |at: usize| value.get(at) == Some(&1);
        match (tag, service) {
            (0x02, _) => service = value.first().copied(),
            (0x04, Some(link::SERVICE)) => {
                support.agreements = flag(0);
                support.expand = flag(1);
            }
            (0x04, Some(ACCOUNT_SERVICE)) => support.account = flag(0) && flag(1),
            _ => {}
        }
    }
    support
}

fn agreements_request(now: u64) -> Tlv {
    let timestamp = (now * 1000).to_string();
    let names = ["software_update_service_statement", "device_information_management", "user_license_agreement"];
    let list = names.iter().fold(Tlv::new(), |list, name| {
        let item = Tlv::new()
            .with(0x03, name.as_bytes())
            .with(0x04, [0x01])
            .with(0x05, *b"20230508-20230508-0-0")
            .with(0x06, timestamp.as_bytes());
        list.with(0x82, item.serialize())
    });
    Tlv::new().with(0x81, list.serialize())
}

/// A fresh identity for this install, to be stored and reused.
pub fn new_device_id() -> Option<String> {
    let bytes = crypto::random::<16>().ok()?;
    Some(bytes.iter().map(|byte| format!("{byte:02X}")).collect())
}

#[cfg(test)]
mod tests;
