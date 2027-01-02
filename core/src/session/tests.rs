//! A stand-in watch that plays the other side of a whole connection.

use serde_json::{Value, json};

use super::*;
use crate::faces::Face;
use crate::music::Playing;
use crate::apps::Package;
use crate::workouts::Heart;

const DEVICE: &str = "0123456789ABCDEF0123456789ABCDEF";
const PIN: &[u8] = b"654321";
const PIN_KEY: [u8; 16] =
    [0x70, 0xFB, 0x6C, 0x24, 0x03, 0x5F, 0xDB, 0x55, 0x2F, 0x38, 0x89, 0x8A, 0xEE, 0xDE, 0x3F, 0x69];
const PERMANENT: [u8; 32] = [7; 32];

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|byte| format!("{byte:02X}")).collect()
}

fn unhex(value: &Value) -> Vec<u8> {
    let text = value.as_str().unwrap();
    (0..text.len()).step_by(2).map(|at| u8::from_str_radix(&text[at..at + 2], 16).unwrap()).collect()
}

#[derive(Default, Clone, Copy, PartialEq)]
enum Installer {
    #[default]
    Works,
    Refuses(u8),
    Full,
    Silent,
}

#[derive(Default)]
struct Watch {
    reassembler: Reassembler,
    psk: [u8; 32],
    salts: Vec<u8>,
    operation: u64,
    session_key: Option<Vec<u8>>,
    asked: Vec<(u8, u8)>,
    goals: Vec<(Goal, u64)>,
    alerts: Vec<bool>,
    told: Vec<Tlv>,
    /// Sends file blocks without encryption, as some watches do
    plain: bool,
    /// The file that was opened last
    file: Vec<u8>,
    /// What came in of an uploaded app
    upload: Vec<u8>,
    upload_size: usize,
    installer: Installer,
    /// Everything about the weather and where it is that came in
    weather: Vec<(u8, u8, Tlv)>,
    /// Its answer to the start of the weather
    weather_word: u32,
    /// What "Raise to wake" was set to
    raise: Vec<u64>,
    /// Its words on a route: when it is offered, and once it is there. `None`: silence.
    courses: [Option<u32>; 2],
    /// The maps on it, what it says to a new one, and how often it is asked before it lists that one
    maps: Vec<crate::maps::OnWatch>,
    map_word: u8,
    map_slow: usize,
    map_coming: Option<u64>,
    apps: Vec<(String, String)>,
    /// The face it shows, and whether it lets go of it
    face: String,
    stubborn: bool,
    /// The codes it answers to the switches for emotions and for stress, when it does not agree
    moods: [Option<u32>; 2],
}

impl Watch {
    fn link() -> Link {
        Link { slice_size: 0xF4, auth_version: 1, support_type: 4, encrypt_method: 0 }
    }

    /// Takes the phone's frames, returns the watch's reply as bytes.
    fn reply(&mut self, frames: &[Vec<u8>]) -> Vec<u8> {
        let packets: Vec<Packet> =
            frames.iter().flat_map(|frame| self.reassembler.feed(frame)).map(Result::unwrap).collect();
        packets.iter().flat_map(|packet| self.reply_to(packet)).collect()
    }

    fn reply_to(&mut self, packet: &Packet) -> Vec<u8> {
        self.asked.push((packet.service, packet.command));
        if matches!(packet.service, 0x28 | 0x2A) {
            return self.apps(packet);
        }
        let mut request = Tlv::parse(&packet.body).unwrap();
        let encrypted = request.value(0x7E).is_some();
        if let Some(key) = &self.session_key
            && encrypted
        {
            request = link::open(request, key, &Self::link()).unwrap();
        }
        if (packet.service, packet.command) == (0x2C, 0x04) {
            assert_eq!(encrypted, !self.plain);
            return self.block(&request);
        }
        if (packet.service, packet.command) == (0x2C, 0x06) {
            return Vec::new();
        }
        if matches!((packet.service, packet.command), (0x18, 7) | (0x0B, 2)) {
            self.weather.push((packet.service, packet.command, request));
            return Vec::new();
        }
        let answer = self.answer(packet.service, packet.command, &request);
        if request.value(0x04) == Some(b"in.huawei.mapkit") {
            if request.int(0x01) == Some(3) {
                return Vec::new();
            }
            let data = request.value(0x07).unwrap();
            let body = Tlv::parse(&data[1..]).unwrap();
            let word = match data[0] {
                3 => {
                    if let Some(id) = self.map_coming {
                        if self.map_slow == 0 {
                            self.maps.push(crate::maps::OnWatch { id, version: 26_122_508 });
                            self.map_coming = None;
                        } else {
                            self.map_slow -= 1;
                        }
                    }
                    Some(crate::maps::tests::maps(&self.maps))
                }
                4 => Some(crate::maps::tests::said(4, Tlv::new().with(0x0C, [self.map_word]))),
                5 => {
                    let id = body.nested(0x90).unwrap().nested(0x91).unwrap().int(0x09).unwrap();
                    self.maps.retain(|map| map.id != id);
                    let one = Tlv::new().with(0x09, id.to_be_bytes()).with(0x12, [0]).serialize();
                    Some(crate::maps::tests::said(5, Tlv::new().with(0x90, Tlv::new().with(0x91, one).serialize())))
                }
                _ => self.told.is_empty().then(|| crate::maps::tests::said(7, Tlv::new())),
            };
            self.told.push(request.clone());
            let word = word.map(|word| self.say(0x34, 0x01, word)).unwrap_or_default();
            return [self.say(packet.service, packet.command, answer), word].concat();
        }
        if request.value(0x04) == Some(b"in.huawei.fitness") && request.int(0x01) == Some(3) {
            return Vec::new(); // our word that something has arrived
        }
        if request.value(0x04) == Some(b"in.huawei.fitness") && request.int(0x01) == Some(2) {
            let word = self.courses[0].map(|word| self.say(0x34, 0x01, crate::course::tests::answer(5, &[word, 300])));
            return [self.say(packet.service, packet.command, answer), word.unwrap_or_default()].concat();
        }
        let answer = match &self.session_key {
            Some(key) if encrypted => link::seal(&answer, key, &Self::link()).unwrap(),
            _ => answer,
        };
        Packet { service: packet.service, command: packet.command, body: answer.serialize() }.serialize()
    }

    fn say(&self, service: u8, command: u8, body: Tlv) -> Vec<u8> {
        let body = link::seal(&body, self.session_key.as_ref().unwrap(), &Self::link()).unwrap();
        Packet { service, command, body: body.serialize() }.serialize()
    }

    fn apps(&mut self, packet: &Packet) -> Vec<u8> {
        let key = self.session_key.as_ref().unwrap();
        let body = Tlv::parse(&packet.body).ok().filter(|body| body.value(0x7E).is_some());
        let plain = body.map_or(packet.body.clone(), |body| link::open_bytes(&body, key, &Self::link()).unwrap().unwrap());
        let ok = Tlv::new().with(0x7F, 100_000u32.to_be_bytes());
        let ask = |at: usize| Tlv::new().with(0x01, [4]).with(0x02, (at as u32).to_be_bytes()).with(0x03, 1000u32.to_be_bytes());
        if (packet.service, packet.command) == (0x28, 0x06) {
            assert_eq!(packet.body[0] == 0x7C, !self.plain);
            assert_eq!((plain[0], &plain[2..6]), (4, &(self.upload.len() as u32).to_be_bytes()[..]));
            self.upload.extend_from_slice(&plain[6..]);
            let whole = self.upload.len() == self.upload_size;
            return match self.upload.len() % 1000 {
                _ if whole => self.say(0x28, 0x07, Tlv::new().with(0x01, [4]).with(0x02, [1])),
                0 => self.say(0x28, 0x05, ask(self.upload.len())),
                _ => Vec::new(),
            };
        }
        let request = Tlv::parse(&plain).unwrap();
        let status = |watch: &Watch, status: u8| {
            watch.say(0x2A, 0x02, Tlv::new().with(0x01, [status]).with(0x02, *b"com.stickyshoes.water"))
        };
        match (packet.service, packet.command) {
            (0x28, 0x02) if self.installer == Installer::Full => {
                self.say(0x28, 0x02, Tlv::new().with(0x7F, 140_009u32.to_be_bytes()))
            }
            (0x28, 0x02) if request.value(0x09) == Some(b"in.huawei.mapkit") => {
                let name = String::from_utf8(request.value(0x01).unwrap().to_vec()).unwrap();
                self.map_coming = name.strip_suffix(".bin").unwrap().parse().ok();
                self.upload_size = request.int(0x02).unwrap() as usize;
                [self.say(0x28, 0x02, ok), self.say(0x28, 0x03, Tlv::new().with(0x01, [4]))].concat()
            }
            (0x28, 0x07) if self.map_coming.is_some() => Vec::new(),
            (0x28, 0x02) if request.value(0x01) == Some(b"byte.bin") => {
                assert_eq!((request.value(0x03), request.value(0x09)), (Some(&[7][..]), Some(&b"in.huawei.fitness"[..])));
                self.upload_size = request.int(0x02).unwrap() as usize;
                [self.say(0x28, 0x02, ok), self.say(0x28, 0x03, Tlv::new().with(0x01, [4]))].concat()
            }
            (0x28, 0x07) if self.upload.starts_with(&[6, 0, 0, 0]) => match self.courses[1] {
                Some(word) => self.say(0x34, 0x01, crate::course::tests::answer(6, &[word])),
                None => Vec::new(),
            },
            (0x28, 0x02) => {
                assert_eq!(request.value(0x01), Some(&b"com.stickyshoes.water_INSTALL"[..]));
                self.upload_size = request.int(0x02).unwrap() as usize;
                [self.say(0x28, 0x02, ok), self.say(0x28, 0x03, Tlv::new().with(0x01, [4]))].concat()
            }
            (0x28, 0x03) => {
                let terms = Tlv::new().with(0x01, [4]).with(0x05, [0x01, 0x2C]).with(0x09, [self.plain.into()]);
                self.say(0x28, 0x04, terms)
            }
            (0x28, 0x04) => self.say(0x28, 0x05, ask(0)),
            (0x28, 0x07) => match self.installer {
                Installer::Works => {
                    self.apps.push(("com.stickyshoes.water".into(), "0.1.10".into()));
                    [status(self, 101), status(self, 10), status(self, 50), status(self, 102)].concat()
                }
                Installer::Refuses(at) => [status(self, 101), status(self, at), status(self, 103)].concat(),
                _ => Vec::new(),
            },
            (0x2A, 0x03) => {
                let list = self.apps.iter().fold(Tlv::new(), |list, (package, version)| {
                    let app = Tlv::new().with(0x03, package.as_bytes()).with(0x04, version.as_bytes()).with(0x06, *b"Water");
                    list.with(0x82, app.serialize())
                });
                self.say(0x2A, 0x03, Tlv::new().with(0x81, list.serialize()))
            }
            (0x2A, 0x01) => {
                let package = request.value(0x02).unwrap().to_vec();
                self.apps.retain(|app| app.0.as_bytes() != package);
                [self.say(0x2A, 0x01, ok), status(self, 104), status(self, 105)].concat()
            }
            other => panic!("{other:?}"),
        }
    }

    /// A block of the sleep file in pieces of 50 bytes
    fn block(&self, request: &Tlv) -> Vec<u8> {
        let (at, size) = (request.int(0x02).unwrap() as usize, request.int(0x03).unwrap() as usize);
        self.file[at..at + size]
            .chunks(50)
            .flat_map(|chunk| {
                let raw = [&[9, 0, 0, 0, 0, 0][..], chunk].concat();
                let body = if self.plain {
                    raw
                } else {
                    let key = self.session_key.as_ref().unwrap();
                    let sealed = crypto::gcm_seal(key, &[5; 16], &raw, &[]).unwrap();
                    Tlv::new().with(0x7C, [1]).with(0x7D, [5; 16]).with(0x7E, sealed).serialize()
                };
                Packet { service: 0x2C, command: 0x05, body }.serialize()
            })
            .collect()
    }

    fn answer(&mut self, service: u8, command: u8, request: &Tlv) -> Tlv {
        let ok = Tlv::new().with(0x7F, 100_000u32.to_be_bytes());
        match (service, command) {
            (1, 1) => Tlv::new().with(0x02, [0xF4]).with(0x05, [0, 1].repeat(9)).with(0x07, [4]),
            (1, 0x33) => Tlv::new().with(0x02, [6]),
            (1, 0x2C) => {
                let sealed = crypto::cbc_encrypt(&PIN_KEY, &[3; 16], PIN).unwrap();
                Tlv::new().with(0x01, sealed).with(0x02, [3; 16])
            }
            (1, 0x28) => self.hichain(request),
            (1, 0x03) => {
                let flags = Tlv::new().with(0x02, [1]).with(0x04, [1, 1, 1]).with(0x02, [0x1A]).with(0x04, [1, 1]);
                Tlv::new().with(0x81, flags.serialize())
            }
            (1, 0x37) => {
                let mut bits = vec![0; 22];
                bits[109 / 8] |= 1 << (109 % 8);
                bits[154 / 8] |= 1 << (154 % 8);
                bits.resize(40, 0);
                bits[70 / 8] |= 1 << (70 % 8);
                bits[201 / 8] |= 1 << (201 % 8);
                bits[192 / 8] |= 1 << (192 % 8);
                bits[216 / 8] |= 1 << (216 % 8);
                Tlv::new().with(0x01, bits)
            }
            (1, 0x08) => Tlv::new().with(0x01, [85]),
            (7, 0x02) => ok,
            (0x0F, command) => {
                self.weather.push((service, command, request.clone()));
                match command {
                    0x09 if self.weather_word != 0 => Tlv::new().with(0x7F, self.weather_word.to_be_bytes()),
                    0x02 => Tlv::new().with(0x01, [0xFF]),
                    0x06 => Tlv::new().with(0x01, [0, 7]),
                    0x0A => Tlv::new().with(0x01, [0, 0, 0, 3]),
                    _ => ok,
                }
            }
            (0x37, 0x01) if request.value(0x02) == Some(b"findDevice") => {
                self.told.push(request.clone());
                ok.with(0x01, *b"findDevice")
            }
            (1, 0x09) => {
                self.raise.push(request.int(0x01).unwrap());
                ok
            }
            (7, 0x03) => {
                let part = Tlv::new().with(0x05, 4661u16.to_be_bytes()).with(0x06, [115]).serialize();
                Tlv::new().with(0x81, Tlv::new().with(0x83, part).serialize())
            }
            (7, 0x0A) => Tlv::new().with(0x81, Tlv::new().with(0x02, [2]).serialize()),
            (7, 0x0B) => {
                let entry = Tlv::new().with(0x05, [1]).with(0x06, [0x02, 0x00, 0x50]).serialize();
                let container = Tlv::new().with(0x03, 6000u32.to_be_bytes()).with(0x84, entry);
                Tlv::new().with(0x81, container.serialize())
            }
            (0x2C, 0x01) => {
                self.file = match request.value(0x01) {
                    Some(b"2_gps.bin") => workouts::tests::file(),
                    Some(b"rrisqi_data.bin") => stress::tests::file(),
                    _ => sleep::tests::file(),
                };
                let size = self.file.len() as u32;
                Tlv::new().with(0x02, [0x16]).with(0x03, [9]).with(0x04, size.to_be_bytes())
            }
            (0x2C, 0x03) => {
                let info = Tlv::new().with(0x01, [9]).with(0x02, [10]).with(0x04, 120u32.to_be_bytes());
                info.with(0x05, [self.plain.into()])
            }
            (0x17, 0x07) => {
                let entry = |number: u8| {
                    Tlv::new().with(0x06, [0, number]).with(0x07, [0, number]).with(0x0E, [number / 2]).serialize()
                };
                let list = Tlv::new().with(0x02, [0, 2]).with(0x85, entry(1)).with(0x85, entry(2)).with(0x85, entry(0));
                Tlv::new().with(0x81, list.serialize())
            }
            (0x17, 0x08) if request.nested(0x81).unwrap().int(0x02) == Some(1) => Tlv::new().with(0x7F, [1]),
            (0x17, 0x08) => {
                let totals = Tlv::new()
                    .with(0x04, 6000u32.to_be_bytes())
                    .with(0x05, 7800u32.to_be_bytes())
                    .with(0x06, 210u32.to_be_bytes())
                    .with(0x07, [0xFF; 4])
                    .with(0x08, 2431u32.to_be_bytes())
                    .with(0x0D, 118u32.to_be_bytes())
                    .with(0x11, 960u16.to_be_bytes())
                    .with(0x12, 1750u32.to_be_bytes())
                    .with(0x14, [140]);
                Tlv::new().with(0x81, totals.serialize())
            }
            (0x17, 0x0A) => {
                let index = request.nested(0x81).unwrap().int(0x03).unwrap();
                workouts::tests::record(if index == 0 { &[0, 88, 120] } else { &[164, 140] })
            }
            (0x19, 0x01) => ok,
            (0x20, 0x09) => self.mood(1),
            (0x27, 0x02) => {
                let face = |id: &str, kind: u8| {
                    let kind = kind | u8::from(self.face == id);
                    Tlv::new().with(0x03, id.as_bytes()).with(0x04, *b"1.0.1").with(0x05, [kind]).serialize()
                };
                Tlv::new().with(0x81, Tlv::new().with(0x82, face("111", 2)).with(0x82, face("222", 0)).serialize())
            }
            (0x27, 0x03) => {
                if !self.stubborn {
                    self.face = String::from_utf8(request.value(0x01).unwrap().to_vec()).unwrap();
                }
                ok
            }
            (0x27, 0x06) => {
                assert_eq!(request.nested(0x82).unwrap().items.len(), 2);
                let name = Tlv::new().with(0x04, *b"222").with(0x05, *b"Maximum Modules").serialize();
                Tlv::new().with(0x82, Tlv::new().with(0x83, name).serialize())
            }
            (0x34, 0x01) if request.value(0x04) == Some(b"hw.watch.health.filesync") => {
                self.told.push(request.clone());
                Tlv::new().with(0x01, [3]).with(0x02, request.value(0x02).unwrap()).with(0x08, [207])
            }
            (0x34, 0x01) => {
                self.told.push(request.clone());
                let code = if request.int(0x01) == Some(1) { 202 } else { 207 };
                Tlv::new().with(0x01, [3]).with(0x02, request.value(0x02).unwrap()).with(0x08, [code])
            }
            (0x37, 0x01) if request.value(0x02) == Some(b"hw.watch.health.emotion") => self
                .mood(0)
                .with(0x01, *b"hw.watch.health.emotion")
                .with(0x02, *b"hw.health.emotion"),
            (0x37, 0x01) => {
                self.goals.extend(goals::read(request));
                self.alerts.extend(goals::read_alert(request));
                ok.with(0x01, *b"in.huawei.motion").with(0x02, *b"hw.sport.config")
            }
            _ => ok,
        }
    }

    fn mood(&self, which: usize) -> Tlv {
        Tlv::new().with(0x7F, self.moods[which].unwrap_or(100_000).to_be_bytes())
    }

    fn hichain(&mut self, request: &Tlv) -> Tlv {
        let message: Value = serde_json::from_slice(request.value(0x01).unwrap()).unwrap();
        let payload = &message["payload"];
        let step = message["message"].as_u64().unwrap() & 0x0F;
        let watch_salt = [9; 16];
        let watch_id = b"the-watch";
        let reply = |payload: Value| {
            Tlv::new().with(0x04, [0]).with(0x01, json!({ "payload": payload }).to_string().into_bytes())
        };
        if step == 1 {
            self.operation = payload["operationCode"].as_u64().unwrap();
            let key = if self.operation == 1 { key_from_pin(PIN).to_vec() } else { PERMANENT.to_vec() };
            let phone_salt = unhex(&payload["isoSalt"]);
            self.psk = crypto::hmac(&key, &unhex(&payload["seed"]));
            self.salts = [&phone_salt[..], &watch_salt].concat();
            let proof = [&watch_salt[..], &phone_salt, DEVICE.as_bytes(), watch_id].concat();
            return reply(json!({
                "isoSalt": hex(&watch_salt),
                "peerAuthId": hex(watch_id),
                "token": hex(&crypto::hmac(&self.psk, &proof)),
            }));
        }
        let iso = crypto::hkdf32(&self.psk, &self.salts, "hichain_iso_session_key");
        if payload.get("token").is_some() {
            return reply(json!({ "returnCodeMac": hex(&crypto::hmac(&self.psk, &[0; 4])) }));
        }
        if payload.get("encData").is_some() {
            let challenge =
                crypto::gcm_open(&iso, &unhex(&payload["nonce"]), &unhex(&payload["encData"]), b"hichain_iso_exchange")
                    .unwrap();
            let sealed = crypto::gcm_seal(&iso, &[8; 12], &PERMANENT, &challenge).unwrap();
            return reply(json!({ "nonce": hex(&[8; 12]), "encAuthToken": hex(&sealed) }));
        }
        if self.operation == 2 {
            self.session_key = Some(crypto::hkdf32(&iso, &self.salts, "hichain_return_key").to_vec());
        }
        Tlv::new().with(0x04, [1])
    }
}

fn config(saved_key: Option<Vec<u8>>) -> Config {
    Config {
        device_id: DEVICE.to_string(),
        account_id: "12345678901234567".to_string(),
        watch_name: "Fit 4".to_string(),
        saved_key,
        now: 1_798_000_000,
        utc_offset: 0,
        max_write: 244,
    }
}

/// Keeps answering until the phone has nothing more to say.
fn run(session: &mut Session, watch: &mut Watch, mut out: Output) -> Vec<Event> {
    let mut events = std::mem::take(&mut out.events);
    while !out.frames.is_empty() {
        out = session.receive(&watch.reply(&out.frames));
        events.append(&mut out.events);
    }
    events
}

#[test]
fn pairs_for_the_first_time_then_syncs() {
    let mut watch = Watch::default();
    let (mut session, out) = Session::start(config(None));
    let events = run(&mut session, &mut watch, out);
    assert_eq!(events[..2], [Event::ConfirmOnWatch, Event::SaveKey(PERMANENT.to_vec())]);
    assert!(matches!(events[2..], [Event::Rings { supported: true, .. }, Event::Ready, Event::Battery(85)]));

    let out = session.sync(6000, 9000);
    let events = run(&mut session, &mut watch, out);
    let [Event::Totals { totals, .. }, Event::Samples(samples), Event::SyncDone] = events.as_slice() else {
        panic!("{events:?}")
    };
    assert_eq!((totals.steps, totals.calories), (4661, 115));
    assert_eq!(samples.len(), 2);
    assert_eq!(samples[0].steps, Some(80));
}

#[test]
fn an_unknown_kind_of_record_is_shown() {
    let (mut session, watch) = connected();
    session.stage = Stage::Samples { index: 0, count: 1, found: Vec::new() };
    let unknown = Tlv::new().with(0x81, Tlv::new().with(0x02, [0, 0]).with(0x85, [1, 2, 3]).serialize());
    let events = session.receive(&watch.say(7, 0x0B, unknown.clone())).events;
    let shown = Event::Other { service: 7, command: 0x0B, body: unknown.serialize() };
    assert_eq!(events, [shown, Event::Samples(Vec::new()), Event::SyncDone]);
}

#[test]
fn a_saved_key_skips_the_pin_and_runs_the_whole_setup() {
    let mut watch = Watch::default();
    let (mut session, out) = Session::start(config(Some(PERMANENT.to_vec())));
    assert!(run(&mut session, &mut watch, out).contains(&Event::Ready));
    assert!(!watch.asked.contains(&(1, 0x2C)));
    for setup in [(1, 0x05), (1, 0x03), (1, 0x37), (0x1A, 0x05), (1, 0x30), (1, 0x3E)] {
        assert!(watch.asked.contains(&setup), "{setup:?} missing");
    }
}

#[test]
fn a_stale_key_is_reported() {
    let mut watch = Watch::default();
    let (mut session, out) = Session::start(config(Some(vec![1; 32])));
    assert_eq!(run(&mut session, &mut watch, out), [Event::Failed(Failure::WrongKey)]);
}

#[test]
fn silence_is_a_failure() {
    let (mut session, _) = Session::start(config(None));
    assert_eq!(session.timed_out().events, [Event::Failed(Failure::NoAnswer("link parameters"))]);
    assert_eq!(session.timed_out(), Output::default());
}

fn connected() -> (Session, Watch) {
    let mut watch = Watch::default();
    let (mut session, out) = Session::start(config(Some(PERMANENT.to_vec())));
    run(&mut session, &mut watch, out);
    (session, watch)
}

#[test]
fn goals_reach_the_watch_and_a_zero_does_not() {
    let (mut session, mut watch) = connected();
    let out = session.send_goals(&[(Goal::Move, 600), (Goal::Steps, 0), (Goal::Exercise, 45)], 1_798_000_060);
    let events = run(&mut session, &mut watch, out);
    let answered = |goal| Event::GoalAnswered { goal, code: Some(SUCCESS) };
    assert_eq!(events, [answered(Goal::Move), answered(Goal::Exercise), Event::GoalsDone]);
    assert_eq!(watch.goals, [(Goal::Move, 600), (Goal::Exercise, 45)]);
}

#[test]
fn a_watch_silent_about_a_goal_can_still_sync() {
    let (mut session, mut watch) = connected();
    session.send_goals(&[(Goal::Move, 600)], 1_798_000_060);
    let events = session.timed_out().events;
    assert_eq!(events, [Event::GoalAnswered { goal: Goal::Move, code: None }, Event::GoalsDone]);
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn the_watch_is_told_who_wears_it_and_may_stay_silent() {
    let person = health::Person { height: 180, weight: 80, age: 40, born: 1986, female: false };
    let (mut session, mut watch) = connected();
    let out = session.tell_person(person);
    assert_eq!(run(&mut session, &mut watch, out), [Event::PersonAnswered(Some(SUCCESS))]);
    session.tell_person(person);
    assert_eq!(session.timed_out().events, [Event::PersonAnswered(None)]);
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_battery_level_that_comes_late_disturbs_nothing() {
    let (mut session, mut watch) = connected();
    let out = session.sync(6000, 9000);
    let body = link::seal(&Tlv::new().with(0x01, [42]), watch.session_key.as_ref().unwrap(), &Watch::link()).unwrap();
    let packet = Packet { service: 1, command: 0x27, body: body.serialize() };
    assert_eq!(session.receive(&packet.serialize()).events, [Event::Battery(42)]);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_goal_changed_on_the_watch_is_reported() {
    let (mut session, watch) = connected();
    let message = goals::request(Goal::Move, 610, 1);
    let body = link::seal(&message, watch.session_key.as_ref().unwrap(), &Watch::link()).unwrap();
    let packet = Packet { service: 0x37, command: 0x01, body: body.serialize() };
    assert_eq!(session.receive(&packet.serialize()).events, [Event::WatchGoal { goal: Goal::Move, value: 610 }]);
}

#[test]
fn a_night_is_read_in_blocks() {
    for plain in [false, true] {
        let (mut session, mut watch) = connected();
        watch.plain = plain;
        let out = session.sleep(1, 2);
        let events = run(&mut session, &mut watch, out);
        let [Event::Nights(nights)] = events.as_slice() else { panic!("{events:?}") };
        assert_eq!((nights.len(), nights[0].score), (1, Some(82)));
        assert!(watch.asked.iter().filter(|asked| **asked == (0x2C, 0x04)).count() > 1);
        let out = session.sync(6000, 9000);
        assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
    }
}

#[test]
fn a_watch_without_sleep_goes_on() {
    let (mut session, mut watch) = connected();
    session.sleep(1, 2);
    let skipped = Event::Skipped { what: "sleep", why: "no answer".into() };
    assert_eq!(session.timed_out().events, [skipped]);
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn stress_is_read_and_a_watch_without_it_goes_on() {
    let (mut session, mut watch) = connected();
    let out = session.stress(6000, 9500);
    let events = run(&mut session, &mut watch, out);
    assert_eq!(events, [Event::Stress(vec![Stress { time: 7200, score: 27 }, Stress { time: 9000, score: 64 }])]);

    session.stress(1, 2);
    assert_eq!(session.timed_out().events, [Event::Skipped { what: "stress", why: "no answer".into() }]);
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_workout_comes_with_its_heart_rate_and_route() {
    let (mut session, mut watch) = connected();
    let out = session.workouts(1, 2, vec![1]);
    let events = run(&mut session, &mut watch, out);
    let [Event::Workout(workout), Event::WorkoutsDone] = events.as_slice() else { panic!("{events:?}") };
    let expected = Workout {
        start: 6000,
        end: 7800,
        kind: Some(140),
        seconds: Some(1750),
        calories: Some(210),
        steps: Some(2431),
        heart: Some(Heart { low: 88, high: 164, average: Some(128) }),
        beats: vec![88, 120, 164, 140],
        load: Some(118),
        recovery: Some(960),
        route: workouts::route(&workouts::tests::file()),
        ..Workout::default()
    };
    assert_eq!((**workout).clone(), expected);
    assert_eq!(workout.route.len(), 2);

    // The next time only the list and the totals are read
    watch.asked.clear();
    let out = session.workouts(1, 2, vec![6000]);
    assert_eq!(run(&mut session, &mut watch, out), [Event::WorkoutsDone]);
    assert!(!watch.asked.contains(&(0x2C, 0x01)));
}

#[test]
fn a_workout_without_its_route_is_kept() {
    let (mut session, mut watch) = connected();
    let mut out = session.workouts(1, 2, Vec::new());
    // Up to the question for the route, which stays unanswered
    while !matches!(session.stage, Stage::FileOpen { .. }) {
        out = session.receive(&watch.reply(&out.frames));
    }
    let events = session.timed_out().events;
    let [Event::Workout(workout), Event::WorkoutsDone] = events.as_slice() else { panic!("{events:?}") };
    assert!(workout.route_missing && workout.heart.is_some());
}

#[test]
fn talks_with_the_watch_app() {
    let (mut session, mut watch) = connected();
    let out = session.ping_app();
    assert_eq!(run(&mut session, &mut watch, out), [Event::AppAnswered(Some(202))]);
    let long = "x".repeat(900);
    let out = session.tell_app(&long);
    assert!(out.frames.len() > 1);
    assert_eq!(run(&mut session, &mut watch, out), [Event::AppAnswered(Some(207))]);
    assert_eq!(watch.told[1].value(0x07), Some(long.as_bytes()));

    // The watch app speaks first, while we wait for something else
    session.sync(6000, 9000);
    let message = Tlv::new()
        .with(0x01, [2])
        .with(0x02, [0, 7])
        .with(0x03, *b"com.stickyshoes.water")
        .with(0x04, *b"com.stickyshoes.phone")
        .with(0x07, *b"{}");
    let body = link::seal(&message, watch.session_key.as_ref().unwrap(), &Watch::link()).unwrap();
    let out = session.receive(&Packet { service: 0x34, command: 1, body: body.serialize() }.serialize());
    assert_eq!((out.events, out.timeout, out.frames.len()), (vec![Event::AppSaid("{}".into())], None, 1));
    session.timed_out();
}

fn water() -> Package {
    Package::read(crate::apps::tests::package()).unwrap()
}

fn on_the_watch() -> Event {
    let (package, name, version) = ("com.stickyshoes.water".into(), "Water".into(), "0.1.10".into());
    Event::Apps(vec![Installed { package, name, version }])
}

#[test]
fn installs_an_app_and_removes_it() {
    for plain in [false, true] {
        let (mut session, mut watch) = connected();
        watch.plain = plain;
        let out = session.install(water());
        let events = run(&mut session, &mut watch, out);
        assert_eq!(watch.upload, water().data);
        assert!(events.contains(&Event::AppProgress { sending: true, percent: 100 }));
        assert!(events.contains(&Event::AppProgress { sending: false, percent: 50 }));
        assert_eq!(events[events.len() - 2..], [on_the_watch(), Event::AppsDone { problem: None }]);

        let out = session.remove_app("com.stickyshoes.water");
        assert_eq!(run(&mut session, &mut watch, out), [Event::Apps(Vec::new()), Event::AppsDone { problem: None }]);
        let out = session.sync(6000, 9000);
        assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
    }
}

#[test]
fn says_why_an_app_was_not_installed() {
    for (installer, says) in [
        (Installer::Refuses(10), "signed for this watch"),
        (Installer::Refuses(50), "already on the watch"),
        (Installer::Full, "no space"),
    ] {
        let (mut session, mut watch) = connected();
        watch.installer = installer;
        let out = session.install(water());
        let events = run(&mut session, &mut watch, out);
        let Some(Event::AppsDone { problem: Some(problem) }) = events.last() else { panic!("{events:?}") };
        assert!(problem.contains(says), "{problem}");
    }
}

#[test]
fn a_watch_silent_about_an_app_is_asked_for_its_list() {
    for there in [true, false] {
        let (mut session, mut watch) = connected();
        watch.installer = Installer::Silent;
        let out = session.install(water());
        run(&mut session, &mut watch, out);
        if there {
            watch.apps.push(("com.stickyshoes.water".into(), "0.1.10".into()));
        }
        let out = session.timed_out();
        let events = run(&mut session, &mut watch, out);
        let Some(Event::AppsDone { problem }) = events.last() else { panic!("{events:?}") };
        assert_eq!(problem.is_none(), there);
    }
    // Silent about the list as well
    let (mut session, _) = connected();
    session.apps();
    assert!(matches!(session.timed_out().events[..], [Event::AppsDone { problem: Some(_) }]));
}

fn two_faces(current: &str) -> Event {
    let face = |id: &str, name: &str, factory| Face {
        id: id.into(),
        version: "1.0.1".into(),
        name: name.into(),
        current: current == id,
        factory,
    };
    Event::Faces(vec![face("111", "", true), face("222", "Maximum Modules", false)])
}

#[test]
fn lists_the_faces_and_shows_another() {
    let (mut session, mut watch) = connected();
    watch.face = "111".into();
    let out = session.faces();
    assert_eq!(run(&mut session, &mut watch, out), [two_faces("111"), Event::FacesDone { problem: None }]);
    let out = session.show_face("222", "1.0.1");
    assert_eq!(run(&mut session, &mut watch, out), [two_faces("222"), Event::FacesDone { problem: None }]);

    watch.stubborn = true;
    let out = session.show_face("111", "1.0.1");
    let events = run(&mut session, &mut watch, out);
    assert!(matches!(&events[..], [_, Event::FacesDone { problem: Some(_) }]), "{events:?}");
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_watch_silent_about_its_faces_can_still_sync() {
    let (mut session, mut watch) = connected();
    session.faces();
    assert!(matches!(session.timed_out().events[..], [Event::FacesDone { problem: Some(_) }]));
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn the_music_goes_in_between() {
    let (mut session, mut watch) = connected();
    let sync = session.sync(6000, 9000);
    let asked = session.receive(&watch.say(0x25, 0x01, Tlv::new()));
    assert_eq!((asked.events, asked.timeout, asked.frames.len()), (vec![Event::MusicAsked], None, 1));
    let pressed = session.receive(&watch.say(0x25, 0x03, Tlv::new().with(0x01, [4])));
    assert_eq!(pressed.events, [Event::MusicPressed { button: Some(Button::Next), volume: None }]);
    let louder = session.receive(&watch.say(0x25, 0x03, Tlv::new().with(0x02, [9])));
    assert_eq!(louder.events, [Event::MusicPressed { button: None, volume: Some(9) }]);

    let now = Playing { artist: "A".into(), title: "B".into(), playing: Some(true), volume: 8, loudest: 16 };
    let told = session.tell_music(&now);
    assert_eq!((told.events.len(), told.timeout), (0, None));
    // Its answer is no news
    let answer = watch.reply(&told.frames);
    assert_eq!(watch.asked.last(), Some(&(0x25, 0x02)));
    assert_eq!(session.receive(&answer), Output::default());
    assert_eq!(run(&mut session, &mut watch, sync).last(), Some(&Event::SyncDone));
}

fn say_beats(watch: &Watch, beats: &[crate::calibration::Beat]) -> Vec<u8> {
    let list = beats.iter().fold(Tlv::new(), |list, beat| {
        list.with(0x83, Tlv::new().with(0x04, beat.gap.to_be_bytes()).with(0x05, [beat.quality]).serialize())
    });
    watch.say(0x19, 0x05, Tlv::new().with(0x82, list.serialize()))
}

fn said(part: &'static str, code: u64) -> Event {
    Event::StressAnswer { part, code: Some(code) }
}

#[test]
fn a_newer_watch_only_wants_the_switch_for_emotions() {
    for (moods, sure, problem) in [
        ([100_000, 107_001], false, None),
        ([107_001, 100_000], true, None),
        ([107_001, 107_001], true, Some("The watch did not take it (code 107001).".to_string())),
    ] {
        let (mut session, mut watch) = connected();
        watch.moods = moods.map(Some);
        session.listen(None);
        session.receive(&say_beats(&watch, &crate::calibration::tests::heart(850.0, 60.0, 4.0)));
        let out = session.stress_on(7200);
        let events = run(&mut session, &mut watch, out);
        let [emotions, stress] = moods.map(u64::from);
        assert_eq!(events, [said("emotions", emotions), said("stress", stress), Event::StressSet { on: true, sure, problem }]);
    }
}

#[test]
fn a_watch_that_is_silent_about_emotions_still_gets_the_other_switch() {
    let (mut session, watch) = connected();
    session.listen(None);
    session.receive(&say_beats(&watch, &crate::calibration::tests::heart(850.0, 60.0, 4.0)));
    session.stress_on(7200);
    let out = session.timed_out();
    assert_eq!(out.events, [Event::StressAnswer { part: "emotions", code: None }]);
    assert!(!out.frames.is_empty());
    let out = session.timed_out();
    assert!(matches!(out.events[..], [Event::StressAnswer { code: None, .. }, Event::StressSet { on: true, sure: false, problem: None }]));
}

#[test]
fn the_watch_is_told_the_country_before_the_minute() {
    let (mut session, mut watch) = connected();
    let out = session.listen(Some(("IE", 7)));
    assert_eq!(out.timeout, Some(25));
    run(&mut session, &mut watch, out);
    assert_eq!(watch.asked[watch.asked.len() - 2..], [(0x19, 0x01), (0x1A, 0x0A)]);
    let beats = crate::calibration::tests::heart(850.0, 60.0, 4.0);
    session.receive(&say_beats(&watch, &beats));
    let out = session.stress_on(7200);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::StressSet { on: true, sure: true, problem: None }));
}

#[test]
fn a_minute_of_heartbeats_turns_stress_on() {
    let (mut session, mut watch) = connected();
    let out = session.listen(None);
    assert_eq!(out.timeout, Some(25));
    run(&mut session, &mut watch, out);
    let beats = crate::calibration::tests::heart(850.0, 60.0, 4.0);
    for part in beats.chunks(5) {
        let heard = session.receive(&say_beats(&watch, part));
        assert!(matches!(heard.events[..], [Event::Beats { rate: Some(60..=80), .. }]), "{:?}", heard.events);
        assert_eq!(heard.timeout, Some(10));
    }
    let out = session.stress_on(7200);
    let events = run(&mut session, &mut watch, out);
    assert_eq!(events, [said("emotions", 100_000), said("stress", 100_000), Event::StressSet { on: true, sure: true, problem: None }]);
    assert_eq!(watch.asked[watch.asked.len() - 4..], [(0x19, 0x01), (0x19, 0x01), (0x37, 0x01), (0x20, 0x09)]);
    // Late beats are no news, and everything else goes on
    assert_eq!(session.receive(&say_beats(&watch, &beats[..2])), Output::default());
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
    let out = session.stress_off();
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::StressSet { on: false, sure: true, problem: None }));
}

#[test]
fn a_watch_that_forgot_it_is_told_again_without_the_minute() {
    let (mut session, mut watch) = connected();
    let out = session.stress_keep();
    assert_eq!(run(&mut session, &mut watch, out), [Event::StressKept { code: Some(100_000) }]);
    assert_eq!(watch.asked.last(), Some(&(0x37, 0x01)));
    watch.moods = [Some(107_001), None];
    let out = session.stress_keep();
    assert_eq!(run(&mut session, &mut watch, out), [Event::StressKept { code: Some(107_001) }]);
    // Silence is no reason to stop, and the scores are read right after it
    session.stress_keep();
    assert_eq!(session.timed_out().events, [Event::StressKept { code: None }]);
    let out = session.stress(6000, 9500);
    assert!(matches!(run(&mut session, &mut watch, out)[..], [Event::Stress(_)]));
}

#[test]
fn without_clear_heartbeats_nothing_is_turned_on() {
    let (mut session, mut watch) = connected();
    session.listen(None);
    assert!(matches!(session.timed_out().events[..], [Event::StressSet { on: false, problem: Some(_), .. }]));
    session.listen(None);
    let few = crate::calibration::tests::heart(850.0, 60.0, 4.0);
    session.receive(&say_beats(&watch, &few));
    assert!(matches!(session.listen_stop().events[..], [Event::StressSet { on: false, problem: Some(_), .. }]));
    session.listen(None);
    session.receive(&say_beats(&watch, &few[..12]));
    assert!(matches!(session.stress_on(7200).events[..], [Event::StressSet { on: false, problem: Some(_), .. }]));
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_dictionary_comes_in_parts_until_there_are_no_more() {
    let (mut session, mut watch) = connected();
    let start = 1_797_900_000u32;
    let at = |minutes: u64| (u64::from(start) + minutes * 60) * 1000;
    let out = session.dictionary(List::Moods, start, start + 86_400);
    // That it was received is not the list yet
    assert_eq!(run(&mut session, &mut watch, out), []);
    use crate::{dictionary::tests::answer, moods::STATE};
    let say = |watch: &Watch, list: &[(u64, &[(u64, f64)])]| watch.say(0x34, 0x01, answer(List::Moods, list));
    let out = session.receive(&say(&watch, &[(at(10), &[(STATE, 2.0)]), (at(40), &[(STATE, 3.0)])]));
    assert_eq!((out.events.len(), out.timeout), (0, Some(10)));
    run(&mut session, &mut watch, out);
    // Asked again from where the first part ended
    let asked = watch.told.last().unwrap().value(0x07).unwrap()[1..].to_vec();
    assert_eq!(Tlv::parse(&asked).unwrap().int(0x05), Some(at(40) + 61_000));
    let out = session.receive(&say(&watch, &[]));
    let [Event::Moods { list, done: true }] = &out.events[..] else { panic!("{:?}", out.events) };
    assert_eq!(list.iter().map(|mood| (mood.time, mood.state)).collect::<Vec<_>>(), [(at(10) / 1000, 2), (at(40) / 1000, 3)]);
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_watch_without_a_dictionary_does_not_hold_up_the_rest() {
    let (mut session, mut watch) = connected();
    let out = session.dictionary(List::Moods, 1, 2);
    run(&mut session, &mut watch, out);
    assert_eq!(session.timed_out().events, [Event::Moods { list: vec![], done: false }]);
    let out = session.dictionary(List::Breathing, 1, 2);
    run(&mut session, &mut watch, out);
    assert_eq!(session.timed_out().events, [Event::Breathing { list: vec![], done: false }]);
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_score_right_now_turns_nothing_on_or_off() {
    let (mut session, mut watch) = connected();
    let beats = crate::calibration::tests::heart(850.0, 60.0, 4.0);
    session.listen(None);
    session.receive(&say_beats(&watch, &beats));
    let asked = watch.asked.len();
    let out = session.stress_score();
    let expected = crate::calibration::calibrate(&beats).unwrap().score;
    assert_eq!(out.events, [Event::StressScore { score: Some(expected), problem: None }]);
    run(&mut session, &mut watch, out);
    // Only that it can stop measuring
    assert_eq!(watch.asked[asked..], [(0x19, 0x01)]);
    session.listen(None);
    session.receive(&say_beats(&watch, &beats[..12]));
    assert!(matches!(session.stress_score().events[..], [Event::StressScore { score: None, problem: Some(_) }]));
    assert_eq!(session.stress_score(), Output::default());
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn a_route_reaches_the_watch() {
    for plain in [false, true] {
        let (mut session, mut watch) = connected();
        (watch.plain, watch.courses) = (plain, [Some(1), Some(1)]);
        let out = session.send_course(crate::course::tests::square());
        let events = run(&mut session, &mut watch, out);
        assert_eq!(events.last(), Some(&Event::CourseDone { sure: true, problem: None }));
        assert!(events.contains(&Event::AppProgress { sending: true, percent: 100 }));
        assert_eq!((watch.upload.len(), &watch.upload[36..44]), (watch.upload_size, &[255, 255, 255, 255, 2, 0, 0, 0][..]));
        // And the connection goes on
        let out = session.sync(6000, 9000);
        assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
    }
}

#[test]
fn a_watch_without_room_for_a_route_says_so() {
    for (words, sure, says) in [
        ([Some(0), None], false, Some("does not want")),
        ([Some(1), Some(0)], false, Some("could not read")),
        ([None, None], false, Some("stopped answering")),
        // Everything arrived, only its last word is missing
        ([Some(1), None], false, None),
    ] {
        let (mut session, mut watch) = connected();
        watch.courses = words;
        let out = session.send_course(crate::course::tests::square());
        let mut events = run(&mut session, &mut watch, out);
        events.extend(session.timed_out().events);
        let Some(Event::CourseDone { sure: told, problem }) = events.last() else { panic!("{events:?}") };
        assert_eq!((*told, problem.is_some()), (sure, says.is_some()));
        assert!(says.is_none_or(|says| problem.as_ref().unwrap().contains(says)), "{problem:?}");
        assert!(matches!(session.stage, Stage::Ready));
    }
    let (mut session, _) = connected();
    session.support.courses = false;
    assert!(matches!(session.send_course(crate::course::tests::square()).events[..], [Event::CourseDone { problem: Some(_), .. }]));
}

fn dublin() -> Wish {
    Wish::Bring(Box::new(NewMap::new(crate::maps::OURS + 5, crate::apps::Upload::new(crate::maps::tests::file())).unwrap()))
}

#[test]
fn a_map_comes_to_the_watch_and_goes_again() {
    let there = crate::maps::OnWatch { id: crate::maps::OURS + 5, version: 26_122_508 };
    for (plain, slow) in [(false, 0), (true, 2)] {
        let (mut session, mut watch) = connected();
        (watch.plain, watch.map_slow) = (plain, slow);
        let out = session.maps(dublin(), "IE");
        let mut events = run(&mut session, &mut watch, out);
        for _ in 0..=slow {
            let out = session.timed_out();
            events.extend(run(&mut session, &mut watch, out));
        }
        assert_eq!(events[events.len() - 2..], [Event::Maps(vec![there]), Event::MapsDone { problem: None }]);
        assert_eq!(watch.upload, crate::maps::tests::file());
        // The same again is not sent a second time
        let out = session.maps(dublin(), "IE");
        assert!(!run(&mut session, &mut watch, out).iter().any(|event| matches!(event, Event::AppProgress { .. })));
        let out = session.maps(Wish::Remove(there.id), "IE");
        assert!(run(&mut session, &mut watch, out).ends_with(&[Event::Maps(Vec::new()), Event::MapsDone { problem: None }]));
        let out = session.sync(6000, 9000);
        assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
    }
}

#[test]
fn says_why_a_map_is_not_there() {
    let problem = |events: &[Event]| match events.last() {
        Some(Event::MapsDone { problem: Some(problem) }) => problem.clone(),
        _ => panic!("{events:?}"),
    };
    let (mut session, mut watch) = connected();
    watch.map_word = 1;
    let out = session.maps(dublin(), "IE");
    assert!(problem(&run(&mut session, &mut watch, out)).contains("space"));
    // It has all of it, but never lists it
    let (mut session, mut watch) = connected();
    watch.map_slow = 99;
    let out = session.maps(dublin(), "IE");
    let mut events = run(&mut session, &mut watch, out);
    for _ in 0..5 {
        let out = session.timed_out();
        events.extend(run(&mut session, &mut watch, out));
    }
    assert!(problem(&events).contains("does not list"));
    let (mut session, _) = connected();
    session.maps(Wish::Look, "IE");
    assert!(problem(&session.timed_out().events).contains("stopped answering"));
    assert!(NewMap::new(7, crate::apps::Upload::new(crate::maps::tests::file())).is_none(), "a number of Huawei's");
}

#[test]
fn raise_to_wake_is_turned_off_and_on() {
    let (mut session, mut watch) = connected();
    let out = session.raise_to_wake();
    let yes = Some(SUCCESS);
    assert_eq!(run(&mut session, &mut watch, out), [Event::RaiseSet { off: yes, on: yes }]);
    assert_eq!(watch.raise, [0, 1]);
    // Silence to the first does not leave it turned off
    session.raise_to_wake();
    let out = session.timed_out();
    assert_eq!(run(&mut session, &mut watch, out), [Event::RaiseSet { off: None, on: yes }]);
    assert_eq!(watch.raise.last(), Some(&1));
    session.raise_to_wake();
    session.timed_out();
    assert_eq!(session.timed_out().events, [Event::RaiseSet { off: None, on: None }]);
    assert!(matches!(session.stage, Stage::Ready));
}

#[test]
fn the_message_about_goals_is_turned_off_and_on() {
    let (mut session, mut watch) = connected();
    for on in [false, true] {
        let out = session.set_alert(on, 1_798_000_060);
        let events = run(&mut session, &mut watch, out);
        assert_eq!(events, [Event::AlertAnswered { on, code: Some(SUCCESS) }]);
    }
    assert_eq!((watch.alerts, watch.goals), (vec![false, true], vec![]));
    // Some watches never answer to these
    session.set_alert(false, 1_798_000_060);
    assert_eq!(session.timed_out().events, [Event::AlertAnswered { on: false, code: None }]);
    // Changed on the watch itself
    let own = goals::alert_request(false, 1);
    let changed = Tlv::new().with(0x01, *b"in.huawei.motion").with(0x02, *b"hw.sport.config").with(0x83, own.value(0x83).unwrap());
    let body = link::seal(&changed, watch.session_key.as_ref().unwrap(), &Watch::link()).unwrap();
    let packet = Packet { service: goals::SERVICE, command: goals::CONFIG, body: body.serialize() };
    assert_eq!(session.receive(&packet.serialize()).events, [Event::WatchAlert { on: false }]);
}

#[test]
fn the_weather_goes_to_the_watch() {
    let (mut session, mut watch) = connected();
    let out = session.send_weather(crate::weather::tests::sample());
    assert_eq!(run(&mut session, &mut watch, out), [Event::WeatherDone { problem: None }]);
    assert_eq!(watch.weather.iter().map(|one| one.1).collect::<Vec<_>>(), [9, 5, 2, 6, 0x0A, 1, 8]);
    let now = &watch.weather[5].2;
    assert_eq!((now.value(0x08), now.int(0x10), now.value(0x0F)), (Some(&b"Dublin"[..]), Some(82), None));
    // Where it is goes in between, and nobody waits for an answer
    let out = session.tell_position(53.35, -6.25, 1_798_200_000);
    assert_eq!((out.frames.len(), out.timeout), (1, None));
    watch.reply(&out.frames);
    assert_eq!(watch.weather.last().map(|one| (one.0, one.1)), Some((0x18, 7)));
}

#[test]
fn a_watch_without_weather_does_not_stop_the_sync() {
    let (mut session, mut watch) = connected();
    watch.weather_word = 100_001;
    let out = session.send_weather(crate::weather::tests::sample());
    let events = run(&mut session, &mut watch, out);
    assert!(matches!(&events[..], [Event::WeatherDone { problem: Some(problem) }] if problem.contains("100001")), "{events:?}");
    session.send_weather(crate::weather::tests::sample());
    assert!(matches!(session.timed_out().events[..], [Event::WeatherDone { problem: Some(_) }]));
    // It knows only the start: everything else is tried once, and then it is over
    let (mut session, mut watch) = connected();
    let out = session.send_weather(crate::weather::tests::sample());
    session.receive(&watch.reply(&out.frames));
    let ends = (0..6).map(|_| session.timed_out().events).collect::<Vec<_>>();
    assert!(ends[..5].iter().all(Vec::is_empty) && matches!(ends[5][..], [Event::WeatherDone { problem: Some(_) }]), "{ends:?}");
    let out = session.sync(6000, 9000);
    assert_eq!(run(&mut session, &mut watch, out).last(), Some(&Event::SyncDone));
}

#[test]
fn the_watch_asks_for_the_weather_and_the_phone() {
    let (mut session, mut watch) = connected();
    // In the middle of something else
    session.sync(6000, 9000);
    let out = session.receive(&watch.say(0x0F, 0x04, Tlv::new().with(0x01, [2]).with(0x02, [0])));
    assert_eq!((out.events, out.timeout, out.frames.len()), (vec![Event::WeatherAsked], None, 1));
    let answer = Packet { service: 0x0F, command: 4, body: vec![1, 4, 0, 1, 0x86, 0xA0] }.serialize();
    assert_eq!(out.frames[0], answer);
    // What it says to that is no new question: answering it went on for ever, and the water had to share the connection with it
    for again in 0..5 {
        let out = session.receive(&watch.say(0x0F, 0x04, Tlv::new().with(0x7F, 100_000u32.to_be_bytes())));
        assert!(out.frames.is_empty() && !out.events.contains(&Event::WeatherAsked), "{again}");
    }
    let events = |session: &mut Session, on: u8| session.receive(&watch.say(0x0B, 0x01, Tlv::new().with(0x01, [on]))).events;
    assert_eq!((events(&mut session, 1), events(&mut session, 0)), (vec![Event::PhoneWanted(true)], vec![Event::PhoneWanted(false)]));
    let out = session.phone_found();
    watch.reply(&out.frames);
    assert_eq!(watch.weather.last().map(|one| (one.0, one.1, one.2.int(0x01))), Some((0x0B, 2, Some(2))));
}

#[test]
fn the_watch_rings_and_is_quiet_again() {
    let (mut session, mut watch) = connected();
    for ring in [true, false] {
        let out = session.find_watch(ring);
        assert_eq!(run(&mut session, &mut watch, out), [Event::FindAnswered { ring, code: Some(SUCCESS) }]);
    }
    session.find_watch(true);
    assert_eq!(session.timed_out().events, [Event::FindAnswered { ring: true, code: None }]);
    let stopped = watch.say(0x37, 0x01, Tlv::new().with(0x01, *b"findDevice").with(0x02, *b"hw.unitedevice.finddevice"));
    assert_eq!(session.receive(&stopped).events, [Event::WatchFound]);
}
