//! One connection to the watch, from the first packet to the day's data.
//!
//! No Bluetooth and no timers in here. The app writes the returned frames to the watch, passes every
//! notification to [`Session::receive`], and calls [`Session::timed_out`] if nothing arrives in time.

use std::collections::VecDeque;

use self::apps::Reason;
use self::courses::Sending;
use self::daily::Bringing;
pub use self::maps::{NewMap, Wish};
use self::maps::Mapping;
use self::extras::Look;
use crate::apps::{Install, Installed};
use crate::crypto;
use crate::calibration::{self, Beat};
use crate::faces::{self, Face};
use crate::files::{self, File};
use crate::find;
use crate::goals::{self, Goal};
use crate::health::{self, Sample, Totals};
use crate::hichain::{HiChain, HiChainError, Next, Operation, Randomness, key_from_pin};
use crate::maps::OnWatch;
use crate::link::{self, Link, SUCCESS};
use crate::dictionary::{self, List};
use crate::moods::{self, Mood};
use crate::music::{self, Button};
use crate::packet::{Packet, Reassembler};
use crate::sleep::{self, Night};
use crate::stress::{self, Stress};
use crate::tlv::Tlv;
use crate::water_app;
use crate::weather;
use crate::workouts::{self, Entry, Workout};

const SET_TIME: u8 = 0x05;
const SUPPORTED_COMMANDS: u8 = 0x03;
const BATTERY: u8 = 0x08;
/// The watch says this by itself when the level changes
const BATTERY_CHANGED: u8 = 0x27;
const PHONE_INFO: u8 = 0x10;
const ACCEPT_AGREEMENT: u8 = 0x30;
const EXPAND_CAPABILITY: u8 = 0x37;
/// Weeks of them. More is a watch that repeats itself.
const MOST_ENTRIES: usize = 3000;
const SETUP_STATUS: u8 = 0x3E;
/// Whether the watch face comes up when the arm is raised
const RAISE_TO_WAKE: u8 = 0x09;
const ACCOUNT_SERVICE: u8 = 0x1A;
const COUNTRY: u8 = 0x0A;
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

#[derive(Debug, Clone, PartialEq)]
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
    /// The watch's answer to who wears it: `None` when it stayed silent
    PersonAnswered(Option<u64>),
    /// A goal the watch reported, for example after a change on the watch
    WatchGoal { goal: Goal, value: u64 },
    Nights(Vec<Night>),
    Stress(Vec<Stress>),
    /// One at a time, so that a connection that breaks off loses only the rest
    Workout(Box<Workout>),
    WorkoutsDone,
    /// Something the watch would not give. The connection goes on without it.
    Skipped { what: &'static str, why: String },
    /// The answer to a ping or message for our watch app: 200 not installed, 201 closed, 202 open,
    /// 207 received, `None` for silence
    AppAnswered(Option<u64>),
    AppSaid(String),
    /// How far an app is on its way to the watch, or its installer with it
    AppProgress { sending: bool, percent: u64 },
    /// The apps on the watch
    Apps(Vec<Installed>),
    /// Listing, installing or removing has ended, well when there is no problem
    AppsDone { problem: Option<String> },
    /// The watch wants to know the weather
    WeatherAsked,
    WeatherDone { problem: Option<String> },
    /// The watch's answer to ringing, or being quiet again. `None`: silence.
    FindAnswered { ring: bool, code: Option<u64> },
    /// Someone stopped the ringing on the watch itself, or it said something else about it
    WatchFound,
    /// The watch looks for the phone, or has stopped looking
    PhoneWanted(bool),
    /// The watch's answer to turning its message about reached goals on or off. `None`: silence.
    AlertAnswered { on: bool, code: Option<u64> },
    /// It was turned on or off on the watch
    WatchAlert { on: bool },
    /// The watch's answers to turning "Raise to wake" off and on again. `None`: silence.
    RaiseSet { off: Option<u64>, on: Option<u64> },
    /// The maps on the watch
    Maps(Vec<OnWatch>),
    /// Looking, bringing or removing has ended, well when there is no problem
    MapsDone { problem: Option<String> },
    /// A route was sent. `sure`: the watch said that it has it.
    CourseDone { sure: bool, problem: Option<String> },
    /// The faces on the watch
    Faces(Vec<Face>),
    /// Listing or showing one has ended, well when there is no problem
    FacesDone { problem: Option<String> },
    /// The music page of the watch wants to know what is playing
    MusicAsked,
    MusicPressed { button: Option<Button>, volume: Option<u8> },
    /// While the heart is listened to: how many beats so far, and beats a minute lately
    Beats { count: usize, rate: Option<u32> },
    /// The watch was told to measure stress by itself, or not to. `sure`: it said yes.
    StressSet { on: bool, sure: bool, problem: Option<String> },
    /// Worked out here from the heartbeats of the last minute
    StressScore { score: Option<u8>, problem: Option<String> },
    /// `done`: all of them. Else it fell silent.
    Moods { list: Vec<Mood>, done: bool },
    /// Unix times, and the level from 1 to 4
    Breathing { list: Vec<(u64, u8)>, done: bool },
    /// What the watch said to one of the two switches. Null: nothing.
    StressAnswer { part: &'static str, code: Option<u64> },
    /// It was told once more to measure by itself. Only the scores can tell whether it does.
    StressKept { code: Option<u64> },
    /// In percent
    Battery(u64),
    /// Anything else the watch said, decrypted, for the log
    Other { service: u8, command: u8, body: Vec<u8> },
    Failed(Failure),
}

#[derive(Debug, Default, PartialEq)]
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
    courses: bool,
    maps: bool,
    uv: bool,
    hourly: bool,
}

/// A workout of which the details are being read
struct Gathering {
    entry: Entry,
    workout: Workout,
    beats: Vec<u8>,
    rest: VecDeque<Entry>,
}

/// What a file is read for
enum Reading {
    Sleep,
    Stress,
    Route(Box<Gathering>),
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
    Person,
    FileOpen { why: Reading },
    FileInfo { why: Reading, id: u8, size: usize },
    FileBlock { why: Reading, file: File, asked: usize, found: Vec<u8> },
    WorkoutList,
    Workout { entry: Entry, rest: VecDeque<Entry> },
    Beats { index: u16, all: Box<Gathering> },
    App { sequence: u16 },
    Apps(Reason),
    Install(Box<Install>),
    Remove(String),
    Course(Box<Sending>),
    Maps(Box<Mapping>),
    /// Off first. `off`: what the watch said to that.
    RaiseOff,
    RaiseOn { off: Option<u64> },
    Alert { on: bool },
    Weather(Box<Bringing>),
    Find { ring: bool },
    Faces(Look),
    /// Until this moment, in milliseconds
    Dictionary { list: List, sequence: u16, to: u64, found: Vec<dictionary::Entry> },
    Listening { beats: Vec<Beat> },
    /// Emotions first, and then `switch`
    Emotion { on: bool, switch: Tlv },
    /// The same switch once more, for a watch that forgot it
    EmotionAgain,
    /// `agreed`: to the emotions
    StressSwitch { on: bool, agreed: bool },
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
    /// Number of the last message to our watch app
    messages: u16,
    /// How often the watch asked for the weather since it got some
    weather_asks: u8,
    /// Start times of workouts the app already has
    known: Vec<u64>,
}

/// `done`: false when the watch fell silent
fn dictionary_event(list: List, found: &[dictionary::Entry], done: bool) -> Event {
    match list {
        List::Moods => Event::Moods { list: moods::moods(found), done },
        List::Breathing => Event::Breathing { list: sleep::breathing(found), done },
    }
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
            messages: 0,
            weather_asks: 0,
            known: Vec::new(),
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

    /// Tell the watch who wears it. Only once `Ready`.
    pub fn tell_person(&mut self, person: health::Person) -> Output {
        self.begin(Stage::Person, health::SERVICE, health::PERSON, health::person_request(person))
    }

    /// Ask for the nights between two Unix times. Only once `Ready`, like the ones below.
    pub fn sleep(&mut self, from: u32, to: u32) -> Output {
        self.begin(Stage::FileOpen { why: Reading::Sleep }, files::SERVICE, files::OPEN, files::open_request(sleep::DETAILS, from, to))
    }

    /// The stress scores between two Unix times
    pub fn stress(&mut self, from: u32, to: u32) -> Output {
        self.begin(Stage::FileOpen { why: Reading::Stress }, files::SERVICE, files::OPEN, stress::open_request(from, to))
    }

    /// Of the workouts that began at the `known` times, nothing more is read
    pub fn workouts(&mut self, from: u32, to: u32, known: Vec<u64>) -> Output {
        self.known = known;
        self.begin(Stage::WorkoutList, workouts::SERVICE, workouts::LIST, workouts::list_request(from, to))
    }

    /// Is our watch app open? Huawei says this also opens it.
    pub fn ping_app(&mut self) -> Output {
        self.message_app(water_app::PING, &[])
    }

    pub fn tell_app(&mut self, message: &str) -> Output {
        self.message_app(water_app::DATA, message.as_bytes())
    }

    fn message_app(&mut self, kind: u8, data: &[u8]) -> Output {
        self.messages = self.messages % 32_000 + 1;
        let request = water_app::request(kind, self.messages, data);
        self.begin(Stage::App { sequence: self.messages }, water_app::SERVICE, water_app::MESSAGE, request)
    }

    /// Times in seconds. The answer is an event of the list's own.
    pub fn dictionary(&mut self, list: List, from: u32, to: u32) -> Output {
        let to = u64::from(to) * 1000;
        self.messages = self.messages % 32_000 + 1;
        let stage = Stage::Dictionary { list, sequence: self.messages, to, found: Vec::new() };
        let request = dictionary::request(list, self.messages, u64::from(from) * 1000, to);
        self.begin(stage, water_app::SERVICE, water_app::MESSAGE, request)
    }

    /// A part of it. An empty one is the end.
    fn more_entries(&mut self, out: &mut Output, new: Vec<dictionary::Entry>, last: Option<u64>) -> Result<(), Failure> {
        let Stage::Dictionary { list, to, mut found, .. } = std::mem::replace(&mut self.stage, Stage::Ready) else {
            return Ok(());
        };
        found.extend(new);
        let Some(last) = last.filter(|&last| last < to && found.len() < MOST_ENTRIES) else {
            self.settle(out, dictionary_event(list, &found, true));
            return Ok(());
        };
        self.messages = self.messages % 32_000 + 1;
        self.stage = Stage::Dictionary { list, sequence: self.messages, to, found };
        let request = dictionary::request(list, self.messages, last + 1000, to);
        self.send(out, water_app::SERVICE, water_app::MESSAGE, request, 10)
    }

    pub fn set_alert(&mut self, on: bool, now: u32) -> Output {
        self.begin(Stage::Alert { on }, goals::SERVICE, goals::CONFIG, goals::alert_request(on, now))
    }

    /// Turns "Raise to wake" off and then on, so that a watch which only believes it is on has something to change
    pub fn raise_to_wake(&mut self) -> Output {
        self.begin(Stage::RaiseOff, link::SERVICE, RAISE_TO_WAKE, Tlv::new().with(0x01, [0]))
    }

    /// `code` is `None` when the watch stayed silent. It goes on either way: it must not end up turned off.
    fn raise_answered(&mut self, out: &mut Output, code: Option<u64>) -> Result<(), Failure> {
        if let Stage::RaiseOn { off } = self.stage {
            self.settle(out, Event::RaiseSet { off, on: code });
            return Ok(());
        }
        self.stage = Stage::RaiseOn { off: code };
        self.send(out, link::SERVICE, RAISE_TO_WAKE, Tlv::new().with(0x01, [1]), 6)
    }

    fn begin(&mut self, stage: Stage, service: u8, command: u8, request: Tlv) -> Output {
        let mut out = Output::default();
        if matches!(self.stage, Stage::Ready) {
            self.stage = stage;
            if let Err(failure) = self.send(&mut out, service, command, request, 6) {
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
            Stage::App { .. } => {
                self.settle(&mut out, Event::AppAnswered(None));
                Ok(())
            }
            Stage::Dictionary { list, ref mut found, .. } => {
                let found = std::mem::take(found);
                self.settle(&mut out, dictionary_event(list, &found, false));
                Ok(())
            }
            Stage::Person => {
                self.settle(&mut out, Event::PersonAnswered(None));
                Ok(())
            }
            Stage::Apps(_) | Stage::Install(_) | Stage::Remove(_) => self.apps_timed_out(&mut out),
            Stage::Weather(_) => match std::mem::replace(&mut self.stage, Stage::Ready) {
                Stage::Weather(bringing) => self.weather_answered(&mut out, bringing, None),
                _ => Ok(()),
            },
            Stage::Find { ring } => {
                self.settle(&mut out, Event::FindAnswered { ring, code: None });
                Ok(())
            }
            Stage::Alert { on } => {
                self.settle(&mut out, Event::AlertAnswered { on, code: None });
                Ok(())
            }
            Stage::Maps(_) => self.maps_silent(&mut out),
            Stage::RaiseOff | Stage::RaiseOn { .. } => self.raise_answered(&mut out, None),
            Stage::Course(_) => {
                self.course_silent(&mut out);
                Ok(())
            }
            Stage::Faces(_) => match std::mem::replace(&mut self.stage, Stage::Ready) {
                Stage::Faces(look) => self.faces_message(&mut out, look, None),
                _ => Ok(()),
            },
            Stage::Listening { .. } => self.listened(&mut out, None),
            Stage::Emotion { .. } => self.emotion_answered(&mut out, None),
            Stage::EmotionAgain => {
                self.settle(&mut out, Event::StressKept { code: None });
                Ok(())
            }
            Stage::StressSwitch { .. } => {
                self.switch_answered(&mut out, None);
                Ok(())
            }
            Stage::Beats { .. } => self.after_beats(&mut out),
            Stage::FileOpen { .. }
            | Stage::FileInfo { .. }
            | Stage::FileBlock { .. }
            | Stage::WorkoutList
            | Stage::Workout { .. } => {
                self.skip(&mut out, "no answer");
                Ok(())
            }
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

    /// Done with something the app asked for
    fn settle(&mut self, out: &mut Output, event: Event) {
        self.stage = Stage::Ready;
        out.timeout = None;
        out.events.push(event);
    }

    fn skip(&mut self, out: &mut Output, why: impl Into<String>) {
        let what = self.waiting_for();
        let stage = std::mem::replace(&mut self.stage, Stage::Ready);
        // Without its route a workout is still worth having
        if let Stage::FileOpen { why: Reading::Route(mut all) }
        | Stage::FileInfo { why: Reading::Route(mut all), .. }
        | Stage::FileBlock { why: Reading::Route(mut all), .. } = stage
        {
            all.workout.route_missing = true;
            if let Err(failure) = self.workout_done(out, *all) {
                self.fail(out, failure);
            }
            return;
        }
        self.settle(out, Event::Skipped { what, why: why.into() });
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
            Stage::Person => "person",
            Stage::FileOpen { why: Reading::Stress }
            | Stage::FileInfo { why: Reading::Stress, .. }
            | Stage::FileBlock { why: Reading::Stress, .. } => "stress",
            Stage::FileOpen { .. } | Stage::FileInfo { .. } | Stage::FileBlock { .. } => "sleep",
            Stage::WorkoutList | Stage::Workout { .. } | Stage::Beats { .. } => "workouts",
            Stage::App { .. } => "watch app",
            Stage::Dictionary { list: List::Moods, .. } => "moods",
            Stage::Dictionary { list: List::Breathing, .. } => "breathing",
            Stage::Apps(_) | Stage::Install(_) | Stage::Remove(_) => "apps",
            Stage::Course(_) => "route",
            Stage::Maps(_) => "maps",
            Stage::RaiseOff | Stage::RaiseOn { .. } => "raise to wake",
            Stage::Alert { .. } => "goal message",
            Stage::Weather(_) => "weather",
            Stage::Find { .. } => "finding the watch",
            Stage::Faces(_) => "watch faces",
            Stage::Listening { .. } | Stage::Emotion { .. } | Stage::EmotionAgain | Stage::StressSwitch { .. } => "stress",
            Stage::Ready | Stage::Dead => "nothing",
        }
    }

    fn expected(&self) -> Option<(u8, u8)> {
        Some(match &self.stage {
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
            Stage::Goal { .. } | Stage::Alert { .. } | Stage::Find { .. } => (goals::SERVICE, goals::CONFIG),
            Stage::Weather(bringing) => (weather::SERVICE, bringing.command()),
            Stage::Person => (health::SERVICE, health::PERSON),
            Stage::RaiseOff | Stage::RaiseOn { .. } => (link::SERVICE, RAISE_TO_WAKE),
            Stage::FileOpen { .. } => (files::SERVICE, files::OPEN),
            Stage::FileInfo { .. } => (files::SERVICE, files::INFO),
            Stage::FileBlock { .. } => (files::SERVICE, files::BLOCK),
            Stage::WorkoutList => (workouts::SERVICE, workouts::LIST),
            Stage::Workout { .. } => (workouts::SERVICE, workouts::TOTALS),
            Stage::Beats { .. } => (workouts::SERVICE, workouts::RECORDS),
            Stage::Faces(look) => (faces::SERVICE, Self::faces_command(look)),
            Stage::Listening { .. } => (calibration::HEART, calibration::MEASURE),
            Stage::Emotion { .. } | Stage::EmotionAgain => (goals::SERVICE, goals::CONFIG),
            Stage::StressSwitch { .. } => (calibration::SERVICE, calibration::SWITCH),
            // What is about apps is sorted out before anyone asks what is expected
            Stage::App { .. }
            | Stage::Dictionary { .. }
            | Stage::Apps(_)
            | Stage::Install(_)
            | Stage::Remove(_)
            | Stage::Course(_)
            | Stage::Maps(_)
            | Stage::Ready
            | Stage::Dead => return None,
        })
    }

    fn handle(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        match (packet.service, packet.command) {
            (water_app::SERVICE, water_app::MESSAGE) => return self.app_message(packet, out),
            (files::SERVICE, files::BLOCK) => return self.file_piece(packet, out),
            (calibration::HEART, calibration::BEATS) if self.session_key.is_some() => return self.beats_message(packet, out),
            (calibration::HEART, calibration::MEASURE) if !matches!(self.stage, Stage::Listening { .. }) => {
                return self.beats_message(packet, out);
            }
            (weather::SERVICE, command)
                if self.session_key.is_some() && self.expected() != Some((weather::SERVICE, command)) =>
            {
                return self.weather_message(packet, out);
            }
            (find::PHONE, _) if self.session_key.is_some() => {
                self.phone_wanted(packet, out);
                return Ok(());
            }
            (music::SERVICE, _) if self.session_key.is_some() => return self.music_message(packet, out),
            _ => {}
        }
        if packet.service == crate::apps::UPLOAD && matches!(self.stage, Stage::Course(_)) {
            return self.course_upload(packet, out);
        }
        if packet.service == crate::apps::UPLOAD && matches!(self.stage, Stage::Maps(_)) {
            return self.maps_upload(packet, out);
        }
        if self.is_about_apps(packet) {
            return self.apps_message(packet, out);
        }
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
        if matches!(self.stage, Stage::Goal { .. } | Stage::Alert { .. }) && !goals::is_about_goals(&body)
            || matches!(self.stage, Stage::Find { .. }) && !find::is_about_the_watch(&body)
            || matches!(self.stage, Stage::Emotion { .. } | Stage::EmotionAgain) && !calibration::is_about_emotions(&body)
        {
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

    fn app_message(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let Ok(message) = self.open(packet) else { return Ok(()) };
        if let Stage::App { sequence } = self.stage
            && message.int(0x01) != Some(u64::from(water_app::DATA))
            && message.int(0x02) == Some(u64::from(sequence))
        {
            // One byte from some watches, four from others
            let code = message.int(0x08).map(|code| code & 0xFF);
            self.settle(out, Event::AppAnswered(code));
            return Ok(());
        }
        // The list itself comes in a message of its own
        if let Stage::Dictionary { sequence, .. } = self.stage
            && message.int(0x01) != Some(u64::from(water_app::DATA))
            && message.int(0x02) == Some(u64::from(sequence))
        {
            return Ok(());
        }
        if self.session_key.is_none() {
            return Ok(());
        }
        if let Some(answer) = water_app::answer(&message) {
            self.send_aside(out, water_app::SERVICE, water_app::MESSAGE, answer)?;
        }
        if self.course_message(&message, out)? || self.maps_message(&message, out)? {
            return Ok(());
        }
        if let Stage::Dictionary { list, .. } = self.stage
            && let Some((new, last)) = dictionary::read(list, &message)
        {
            return self.more_entries(out, new, last);
        }
        match water_app::text(&message) {
            Some(text) => out.events.push(Event::AppSaid(text)),
            None => self.overheard(packet, out),
        }
        Ok(())
    }

    fn file_piece(&mut self, packet: &Packet, out: &mut Output) -> Result<(), Failure> {
        let stage = std::mem::replace(&mut self.stage, Stage::Ready);
        let Stage::FileBlock { why, file, asked, mut found } = stage else {
            self.stage = stage;
            return Ok(()); // late, after we gave up on it
        };
        let opened = match (&self.session_key, &self.link) {
            (Some(key), Some(link)) if packet.body.starts_with(&[0x7C, 0x01, 0x01]) => {
                Tlv::parse(&packet.body).ok().and_then(|body| link::open_bytes(&body, key, link).ok().flatten())
            }
            _ => Some(packet.body.clone()),
        };
        let part = opened.as_deref().and_then(files::piece).filter(|(id, _)| *id == file.id);
        let Some((_, data)) = part else {
            self.stage = Stage::FileBlock { why, file, asked, found };
            self.skip(out, "an unreadable piece");
            return Ok(());
        };
        found.extend_from_slice(data);
        if found.len() < asked {
            out.timeout = Some(file.patience);
            self.stage = Stage::FileBlock { why, file, asked, found };
            return Ok(());
        }
        self.next_block(out, why, file, found)
    }

    fn next_block(&mut self, out: &mut Output, why: Reading, file: File, found: Vec<u8>) -> Result<(), Failure> {
        if found.len() >= file.size {
            self.send(out, files::SERVICE, files::DONE, files::done_request(file.id), 5)?;
            return self.file_done(out, why, &found);
        }
        let kind = matches!(why, Reading::Sleep).then_some(sleep::DETAILS);
        let request = files::block_request(&file, kind, found.len());
        if file.plain {
            let packet = Packet { service: files::SERVICE, command: files::ASK_BLOCK, body: request.serialize() };
            out.frames.push(packet.serialize());
            out.timeout = Some(file.patience);
        } else {
            self.send(out, files::SERVICE, files::ASK_BLOCK, request, file.patience)?;
        }
        let asked = file.size.min(found.len() + file.block);
        self.stage = Stage::FileBlock { why, file, asked, found };
        Ok(())
    }

    fn file_done(&mut self, out: &mut Output, why: Reading, file: &[u8]) -> Result<(), Failure> {
        match why {
            Reading::Sleep => {
                self.settle(out, Event::Nights(sleep::nights(file)));
                Ok(())
            }
            Reading::Stress => {
                let scores = stress::scores(file).unwrap_or_else(|| {
                    // Shown as it came, so that a format not known yet can be studied
                    let body = file[..file.len().min(256)].to_vec();
                    out.events.push(Event::Other { service: files::SERVICE, command: files::BLOCK, body });
                    Vec::new()
                });
                self.settle(out, Event::Stress(scores));
                Ok(())
            }
            Reading::Route(mut all) => {
                all.workout.route = workouts::route(file);
                self.workout_done(out, *all)
            }
        }
    }

    fn next_workout(&mut self, out: &mut Output, mut rest: VecDeque<Entry>) -> Result<(), Failure> {
        let Some(entry) = rest.pop_front() else {
            self.settle(out, Event::WorkoutsDone);
            return Ok(());
        };
        self.stage = Stage::Workout { entry, rest };
        self.send(out, workouts::SERVICE, workouts::TOTALS, workouts::totals_request(entry.number), 6)
    }

    fn next_beats(&mut self, out: &mut Output, index: u16, all: Gathering) -> Result<(), Failure> {
        let entry = all.entry;
        self.stage = Stage::Beats { index, all: Box::new(all) };
        if index >= entry.records {
            return self.after_beats(out);
        }
        self.send(out, workouts::SERVICE, workouts::RECORDS, workouts::records_request(entry.number, index), 6)
    }

    /// All heart rates are in, or the watch stopped giving them: the route is next
    fn after_beats(&mut self, out: &mut Output) -> Result<(), Failure> {
        let stage = std::mem::replace(&mut self.stage, Stage::Ready);
        let Stage::Beats { mut all, .. } = stage else { return Ok(()) };
        all.workout.heart = workouts::heart(&all.beats).or(all.workout.heart);
        all.workout.beats = std::mem::take(&mut all.beats);
        if !all.entry.route {
            return self.workout_done(out, *all);
        }
        let request = files::open_route_request(all.entry.number);
        self.stage = Stage::FileOpen { why: Reading::Route(all) };
        self.send(out, files::SERVICE, files::OPEN, request, 6)
    }

    fn workout_done(&mut self, out: &mut Output, all: Gathering) -> Result<(), Failure> {
        out.events.push(Event::Workout(Box::new(all.workout)));
        self.next_workout(out, all.rest)
    }

    /// The watch talks about many things nobody asked for. None of it may end the connection.
    fn overheard(&self, packet: &Packet, out: &mut Output) {
        let Ok(body) = self.open(packet) else { return };
        if packet.service == link::SERVICE
            && matches!(packet.command, BATTERY | BATTERY_CHANGED)
            && let Some(level) = body.int(0x01).filter(|level| (1..=100).contains(level))
        {
            out.events.push(Event::Battery(level));
            return;
        }
        if packet.service == goals::SERVICE && packet.command == goals::CONFIG && find::is_about_the_watch(&body) {
            out.events.push(Event::WatchFound);
            return;
        }
        let goals = if packet.service == goals::SERVICE { goals::read(&body) } else { Vec::new() };
        let alert = goals::read_alert(&body).filter(|_| packet.service == goals::SERVICE);
        if goals.is_empty() && alert.is_none() {
            let (service, command) = (packet.service, packet.command);
            out.events.push(Event::Other { service, command, body: body.serialize() });
        }
        out.events.extend(goals.into_iter().map(|(goal, value)| Event::WatchGoal { goal, value }));
        out.events.extend(alert.map(|on| Event::WatchAlert { on }));
    }

    fn advance(&mut self, reply: Tlv, out: &mut Output) -> Result<(), Failure> {
        let code = reply.int(0x7F).filter(|&code| code != SUCCESS);
        let stage = std::mem::replace(&mut self.stage, Stage::Dead);
        // HiChain reads its own error codes; the negotiation reply uses 0x7F for the pairing type
        if let Some(code) = code
            && matches!(stage, Stage::FileOpen { .. } | Stage::FileInfo { .. } | Stage::WorkoutList)
        {
            self.stage = stage;
            self.skip(out, format!("code {code}"));
            return Ok(());
        }
        if let Some(code) = code
            && !matches!(
                stage,
                Stage::Chain(..)
                    | Stage::Negotiate
                    | Stage::Goal { .. }
                    | Stage::Person
                    | Stage::RaiseOff
                    | Stage::Alert { .. }
                    | Stage::Weather(_)
                    | Stage::Find { .. }
                    | Stage::RaiseOn { .. }
                    | Stage::Faces(_)
                    | Stage::Listening { .. }
                    | Stage::Emotion { .. }
                    | Stage::EmotionAgain
                    | Stage::StressSwitch { .. }
                    | Stage::Workout { .. }
                    | Stage::Beats { .. }
            )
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
                // The second: with heights, the only kind we make
                self.support.courses = has(70) && has(216);
                self.support.maps = has(201);
                self.support.uv = has(47);
                self.support.hourly = has(192);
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
                let samples = health::samples(&reply);
                // The watch counted a record here. Shown as it came, so that a format not known yet can be studied.
                if samples.is_empty() && found.is_empty() {
                    let body = reply.serialize();
                    out.events.push(Event::Other { service: health::SERVICE, command: health::SAMPLES, body });
                }
                found.extend(samples);
                self.next_samples(out, index + 1, count, found)
            }
            Stage::Goal { sent, rest } => {
                let code = reply.int(0x7F).or(Some(SUCCESS));
                out.events.push(Event::GoalAnswered { goal: sent, code });
                out.events.extend(goals::read(&reply).into_iter().map(|(goal, value)| Event::WatchGoal { goal, value }));
                self.next_goal(out, rest)
            }
            Stage::Person => {
                self.settle(out, Event::PersonAnswered(reply.int(0x7F).or(Some(SUCCESS))));
                Ok(())
            }
            Stage::Weather(bringing) => self.weather_answered(out, bringing, Some(&reply)),
            Stage::Find { ring } => {
                self.settle(out, Event::FindAnswered { ring, code: Some(code.unwrap_or(SUCCESS)) });
                Ok(())
            }
            Stage::Alert { on } => {
                self.settle(out, Event::AlertAnswered { on, code: Some(code.unwrap_or(SUCCESS)) });
                Ok(())
            }
            stage @ (Stage::RaiseOff | Stage::RaiseOn { .. }) => {
                self.stage = stage;
                self.raise_answered(out, reply.int(0x7F).or(Some(SUCCESS)))
            }
            Stage::Faces(look) => self.faces_message(out, look, Some(&reply)),
            Stage::Listening { beats } => {
                if let Some(code) = code {
                    let problem = Some(format!("The watch did not want to measure (code {code})."));
                    self.settle(out, Event::StressSet { on: false, sure: true, problem });
                } else {
                    self.stage = Stage::Listening { beats };
                }
                Ok(())
            }
            Stage::EmotionAgain => {
                self.settle(out, Event::StressKept { code: Some(code.unwrap_or(SUCCESS)) });
                Ok(())
            }
            stage @ Stage::Emotion { .. } => {
                self.stage = stage;
                self.emotion_answered(out, Some(code.unwrap_or(SUCCESS)))
            }
            stage @ Stage::StressSwitch { .. } => {
                self.stage = stage;
                self.switch_answered(out, Some(code.unwrap_or(SUCCESS)));
                Ok(())
            }
            Stage::FileOpen { why } => match files::opened(&reply) {
                Some((id, size)) if size > 0 => {
                    self.stage = Stage::FileInfo { why, id, size };
                    self.send(out, files::SERVICE, files::INFO, files::info_request(id), 8)
                }
                Some((id, _)) => {
                    self.send(out, files::SERVICE, files::DONE, files::done_request(id), 5)?;
                    self.file_done(out, why, &[])
                }
                None => {
                    self.stage = Stage::FileOpen { why };
                    self.skip(out, "nothing stored");
                    Ok(())
                }
            },
            Stage::FileInfo { why, id, size } => match files::info(id, size, &reply) {
                Some(file) => self.next_block(out, why, file, Vec::new()),
                None => {
                    self.stage = Stage::FileOpen { why };
                    self.skip(out, "no block size");
                    Ok(())
                }
            },
            Stage::WorkoutList => self.next_workout(out, workouts::list(&reply).into()),
            Stage::Workout { entry, rest } => match workouts::totals(&reply) {
                Some(workout) if !self.known.contains(&workout.start) => {
                    self.next_beats(out, 0, Gathering { entry, workout, beats: Vec::new(), rest })
                }
                _ => self.next_workout(out, rest),
            },
            Stage::Beats { index, mut all } => {
                all.beats.extend(workouts::beats(&reply));
                self.next_beats(out, index + 1, *all)
            }
            Stage::FileBlock { .. }
            | Stage::App { .. }
            | Stage::Dictionary { .. }
            | Stage::Apps(_)
            | Stage::Install(_)
            | Stage::Remove(_)
            | Stage::Course(_)
            | Stage::Maps(_)
            | Stage::Ready
            | Stage::Dead => Ok(()),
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
        // Nice to know, so nobody waits for the answer or minds when there is none
        let _ = self.send_aside(out, link::SERVICE, BATTERY, Tlv::new().with(0x01, []));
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
        self.send_aside(out, link::SERVICE, PHONE_INFO, answer)
    }

    /// The timeout of whatever we are waiting for stays as it is
    fn send_aside(&mut self, out: &mut Output, service: u8, command: u8, body: Tlv) -> Result<(), Failure> {
        let waiting = out.timeout;
        self.send(out, service, command, body, 0)?;
        out.timeout = waiting;
        Ok(())
    }

    fn slice_size(&self) -> usize {
        self.link.map_or(0xF4, |link| link.slice_size as usize).min(self.config.max_write)
    }

    /// Encrypts once a session key exists. Pairing messages are never encrypted. They and messages
    /// to our watch app are long, so those are sliced.
    fn send(&mut self, out: &mut Output, service: u8, command: u8, body: Tlv, seconds: u64) -> Result<(), Failure> {
        let pairing = service == link::SERVICE && command == link::HICHAIN;
        let body = match (&self.session_key, &self.link) {
            (Some(key), Some(link)) if !pairing => link::seal(&body, key, link).map_err(|_| Failure::Crypto)?,
            _ => body,
        };
        let packet = Packet { service, command, body: body.serialize() };
        if pairing || service == water_app::SERVICE {
            out.frames.extend(packet.serialize_sliced(self.slice_size()));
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

mod apps;
mod courses;
mod daily;
mod extras;
mod maps;
mod rest;

#[cfg(test)]
mod tests;
